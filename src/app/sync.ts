// The exchange between my devices, and what Zeus will say when the app is closed. It starts by itself, never blocks a screen, and always says the truth about itself.
import { BackendError, pullMessages, pushMessages, replaceQueue } from '../core/backend.ts';
import { importNoteKey, seal } from '../core/crypto.ts';
import { exchange } from '../core/exchange.ts';
import type { LogEvent } from '../core/log/event.ts';
import { loadNote, type Membership } from '../core/keystore.ts';
import type { Between, Step } from './between.ts';
import type { Call } from './calls.ts';
import { AppError, client } from './client.ts';
import { finishLink, linkOf, membership, type Link } from './link.ts';
import { keepCalls } from './push.ts';

export type Trouble = 'offline' | 'server' | 'words' | 'spaces' | 'full' | 'newer' | 'broken';
export interface SyncState { link: Link | null; busy: boolean; /** Entries that wait for internet. */ waiting: number; last: number | null; trouble: Trouble | null; /** What will ring by itself. */ queue: Between['queue']; /** Received since the start, while it goes on. */ taken: number }
const SOON = 1_500, OFTEN = 60_000, RETRY = [5_000, 20_000, 60_000, 300_000, 900_000];
const troubleOf = (e: unknown): Trouble => (e instanceof BackendError ? ({ offline: 'offline', wrong_passphrase: 'words', spaces_full: 'spaces', server: 'server' } as const)[e.kind] : e instanceof AppError && e.code === 'full' ? 'full' : 'broken');

class Sync {
  state: SyncState = { link: null, busy: false, waiting: 0, last: null, trouble: null, queue: null, taken: 0 };
  readonly #listeners = new Set<() => void>(); #timer: ReturnType<typeof setTimeout> | undefined; #due = 0; #failed = 0; #turn: Promise<void> | null = null; #again = false; #seen = -1;
  listen(f: () => void): () => void { this.#listeners.add(f); return () => this.#listeners.delete(f); }
  #set(s: Partial<SyncState>): void { this.state = { ...this.state, ...s }; for (const f of this.#listeners) f(); }
  /** Reads the link, then exchanges without being asked: when I open the app, after each change, when internet is back, and every minute on the screen. */
  async start(): Promise<void> {
    client.listen(() => { if (this.state.link && client.version !== this.#seen) this.#plan(SOON); });
    addEventListener('online', () => this.now()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state.waiting) void this.now(); } else this.#plan(300); });
    setInterval(() => { if (!document.hidden) this.#plan(SOON); }, OFTEN);
    await this.look();
  }
  /** Looks at the link again: just made, joined, or left. */
  async look(): Promise<void> { try { const link = await linkOf(); this.#set({ link, ...(link ? {} : { trouble: null, waiting: 0, last: null, queue: null }) }); } catch { this.#set({ link: null, trouble: 'broken' }); } }
  /** The closest moment asked for is the one that counts. After a failure, not before its turn. */
  #plan(ms: number): void { if (!this.state.link) return; const at = Date.now() + (this.#failed ? Math.max(ms, RETRY[Math.min(this.#failed, RETRY.length) - 1]!) : ms); if (this.#timer && this.#due <= at) return; clearTimeout(this.#timer); this.#due = at; this.#timer = setTimeout(() => { this.#timer = undefined; void this.now(); }, at - Date.now()); }
  now(): Promise<void> { if (this.#turn) { this.#again = true; return this.#turn; } clearTimeout(this.#timer); this.#timer = undefined; return (this.#turn = this.#go().finally(() => { this.#turn = null; if (this.#again) { this.#again = false; this.#plan(SOON); } })); }
  /** Asks for everything again, because something is missing here. An exchange already running did not ask for it: it ends first. */
  async all(): Promise<void> {
    while (this.#turn) await this.#turn; clearTimeout(this.#timer); this.#timer = undefined; this.#again = false;
    await (this.#turn = this.#go(true).finally(() => { this.#turn = null; }));
  }
  /** What my other devices did, before Zeus plans anything. Never longer than this: without internet, the day starts at once. */
  async first(ms: number): Promise<void> {
    if (!this.state.link?.online || !navigator.onLine) return; const { last } = this.state, go = this.now(); let off = (): void => {};
    await Promise.race([go, new Promise<void>((ok) => { off = this.listen(() => { if (this.state.last !== last) ok(); }); }), new Promise((ok) => setTimeout(ok, ms))]); off();
  }
  async #go(all = false): Promise<void> {
    const m = await membership().catch(() => null); if (!m) return;
    const ask = <T>(step: Step) => client.between<T>(step);
    if (!navigator.onLine) { this.#set({ trouble: 'offline', waiting: (await ask<Between>({ step: 'state' })).waiting }); return; }
    // One tab at a time. The others receive what it saves.
    const alone = <T>(work: () => Promise<T>): Promise<T | undefined> => (navigator.locks ? navigator.locks.request('olympus-sync', { ifAvailable: !all }, (lock) => (lock ? work() : undefined)) as Promise<T | undefined> : work());
    this.#set({ busy: true, taken: 0 });
    try {
      await alone(async () => {
        const space = await finishLink(m); if (!m.spaceId) await this.look();
        if (all) await ask({ step: 'again' });
        const start = await ask<Between>({ step: 'start', space: space.spaceId }); let cursor = start.cursor;
        const trip = await exchange(space, { push: (items) => pushMessages(space, items), pull: (after) => pullMessages(space, after) }, {
          waiting: () => ask<LogEvent[]>({ step: 'waiting' }), sent: (ids) => ask({ step: 'sent', ids }), cursor: async () => cursor,
          take: async (events, n) => { await ask({ step: 'take', events, cursor: n }); cursor = n; if (events.length) this.#set({ taken: this.state.taken + events.length }); },
        });
        const end = await ask<Between>({ step: 'end', whole: !trip.newer }); if (trip.taken) await client.act({ do: 'open' }); if (end.waiting && !trip.newer) this.#again = true;
        this.#set({ waiting: end.waiting, last: end.last, queue: end.queue, trouble: trip.newer ? 'newer' : null });
        if (!trip.newer) await this.#ring(space, end.queue); await keepCalls(space);
      });
      this.#failed = 0;
    } catch (e) { this.#failed++; this.#set({ trouble: troubleOf(e), waiting: await ask<Between>({ step: 'state' }).then((s) => s.waiting, () => this.state.waiting) }); if (!document.hidden) this.#plan(0); }
    this.#seen = client.version; this.#set({ busy: false });
  }
  /** One real call in a minute, to hear it ring. */
  async test(): Promise<boolean> {
    try {
      const m = await membership(), note = await loadNote(); if (!m || !note) return false; const space = await finishLink(m); await keepCalls(space);
      const calls = (await client.between<Call[] | null>({ step: 'calls' })) ?? [], at = Date.now() + 60_000; await this.#send(space, note.noteKey, [{ key: `test/${at}`, at, title: 'Zeus', body: 'I can reach you. The test worked.', to: '#/' }, ...calls]); return true;
    } catch { return false; }
  }
  async #send(space: Membership, noteKey: Uint8Array<ArrayBuffer>, calls: Call[]): Promise<void> { const key = await importNoteKey(noteKey); await replaceQueue(space, await Promise.all(calls.slice(0, 40).map(async (c) => { const id = await hash(noteKey, c.key); return { id, send_at: new Date(c.at).toISOString(), body: await seal(key, { title: c.title, body: c.body, to: c.to }, `${space.spaceId}/${id}`) }; }))); }
  /** The next 7 days of Zeus, locked. Everything not sent yet is replaced, so what became useless never rings. */
  async #ring(space: Membership, old: Between['queue']): Promise<void> {
    const calls = await client.between<Call[] | null>({ step: 'calls' }), note = await loadNote(); if (!calls || !note) return;
    const mark = await hash(note.noteKey, JSON.stringify(calls)); if (old?.mark === mark) return;
    await this.#send(space, note.noteKey, calls); const queue = { mark, count: calls.length, until: calls.at(-1)?.at ?? 0 };
    await client.between({ step: 'rang', queue }); this.#set({ queue });
  }
}
/** A name nobody can guess without my key, in the shape the server wants. */
async function hash(key: Uint8Array<ArrayBuffer>, text: string): Promise<string> {
  const mac = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), h = new Uint8Array(await crypto.subtle.sign('HMAC', mac, new TextEncoder().encode(text))).slice(0, 16);
  h[6] = (h[6]! & 0x0f) | 0x80; h[8] = (h[8]! & 0x3f) | 0x80; const x = Array.from(h, (b) => b.toString(16).padStart(2, '0')).join(''); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
export const sync = new Sync();
