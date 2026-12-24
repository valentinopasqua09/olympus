// The exchange between my devices. It knows neither the network nor the disk: both are given, so every disaster can be played in a test.
// The server only holds sealed packs. A pack is a few hundred entries of the log. Giving or taking the same pack twice changes nothing.
import type { SealedMessage } from './backend.ts';
import { NewerFormatError, openPack, sealPack } from './crypto.ts';
import { parseEvent, type LogEvent } from './log/event.ts';

export interface Wire { push(items: SealedMessage[]): Promise<unknown>; /** In the order of arrival, after this number. */ pull(after: number): Promise<(SealedMessage & { seq: number })[]> }
/** What this device knows. "Saved" always means on the disk. */
export interface Shelf {
  /** Entries the server does not have yet, a pack at most. */ waiting(): Promise<LogEvent[]>;
  sent(ids: string[]): Promise<void>;
  /** The last number taken from the server. */ cursor(): Promise<number>;
  /** Saves the entries first, then the number: stopped in between, the same pack simply comes again. */ take(events: LogEvent[], cursor: number): Promise<void>;
}
export interface Trip { sent: number; taken: number; /** Packs that nobody can open any more. */ damaged: number; /** Packs written by a newer Olympus: they wait for the update. */ newer: boolean }

/** At most this much in one pack, before it is made smaller. Even if it did not get smaller at all, the server takes it (262,144 letters). */
const ROOM = 180_000, MANY = 400;
export function pack(events: Iterable<LogEvent>): LogEvent[] {
  const out: LogEvent[] = []; let size = 20;
  for (const e of events) { const n = new TextEncoder().encode(JSON.stringify(e)).length + 1; if (out.length && (size + n > ROOM || out.length >= MANY)) break; out.push(e); size += n; }
  return out;
}
/** The same entries always make a pack with the same name: sent twice because the answer was lost, it is stored once. */
export async function nameOf(events: readonly LogEvent[]): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(events.map((e) => e.id).sort().join(' ')))).slice(0, 16);
  h[6] = (h[6]! & 0x0f) | 0x80; h[8] = (h[8]! & 0x3f) | 0x80;
  const x = Array.from(h, (b) => b.toString(16).padStart(2, '0')).join(''); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
export interface Space { spaceId: string; dataKey: CryptoKey }
/** Takes what is new, then gives what is missing. It stops at the first refusal and can start again at any time. */
export async function exchange(space: Space, wire: Wire, shelf: Shelf, step: (t: Trip) => void = () => {}): Promise<Trip> {
  const trip: Trip = { sent: 0, taken: 0, damaged: 0, newer: false }, mine = new Set<string>(), at = (id: string) => `${space.spaceId}/${id}`;
  const takeAll = async (): Promise<void> => {
    for (let after = await shelf.cursor(); ;) {
      const page = await wire.pull(after); if (!page.length) return;
      for (const m of page) {
        if (m.seq <= after) throw new Error('The server answered in a wrong order.');
        let events: LogEvent[] = [];
        if (!mine.has(m.id)) try {
          const held = await openPack(space.dataKey, m.body, at(m.id)) as { events?: unknown[] }, list = Array.isArray(held?.events) ? held.events : [];
          events = list.map(parseEvent).filter((e) => e !== null); if (events.length < list.length || !list.length) trip.damaged++;
        } catch (e) { if (e instanceof NewerFormatError) { trip.newer = true; return; } /* one bad pack must not hide the next ones */ trip.damaged++; }
        await shelf.take(events, m.seq); after = m.seq; trip.taken += events.length; step(trip);
      }
    }
  };
  await takeAll();
  for (;;) {
    const events = await shelf.waiting(); if (!events.length) break;
    const id = await nameOf(events); await wire.push([{ id, body: await sealPack(space.dataKey, { events }, at(id)) }]);
    mine.add(id); await shelf.sent(events.map((e) => e.id)); trip.sent += events.length; step(trip);
  }
  if (trip.sent && !trip.newer) await takeAll();
  return trip;
}
