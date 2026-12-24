// Whole devices without a screen: a disk, the app's engine, its half of the exchange, and a server between them.
import { expect } from 'vitest';
import { BetweenDevices } from '../../src/app/between.ts';
import { Core, type Disk } from '../../src/app/core.ts';
import type { Action } from '../../src/app/protocol.ts';
import type { SealedMessage } from '../../src/core/backend.ts';
import { deriveKeys } from '../../src/core/crypto.ts';
import { momentOf } from '../../src/core/day.ts';
import { exchange, type Space, type Wire } from '../../src/core/exchange.ts';
import type { LogEvent } from '../../src/core/log/event.ts';
import { MarkBox } from '../../src/core/log/marks.ts';
import { change, type Change } from '../../src/core/model/read.ts';

export const TZ = 'Europe/Paris', DAY = '2026-11-12', at = (minute: number, day = DAY, tz = TZ) => ({ now: momentOf(day, minute, tz), tz });
export const keys = await deriveKeys('six simple words of a test', new Uint8Array(16));
export const SPACE: Space = { spaceId: 'space-1', dataKey: keys.dataKey };

/** The server, as it really is: it stores each name once, in the order of arrival, 500 at a time. */
export class Server implements Wire {
  kept: (SealedMessage & { seq: number })[] = []; /** What happens to the next calls. */ fate: ('ok' | 'down' | 'lost answer')[] = [];
  #meet(): 'ok' | 'lost answer' { const f = this.fate.shift() ?? 'ok'; if (f === 'down') throw new Error('offline'); return f; }
  async push(items: SealedMessage[]) { const f = this.#meet(); for (const i of items) { expect(i.body.length).toBeLessThanOrEqual(262_144); if (!this.kept.some((k) => k.id === i.id)) this.kept.push({ ...i, seq: this.kept.length + 1 }); } if (f === 'lost answer') throw new Error('offline'); }
  async pull(after: number) { if (this.#meet() === 'lost answer') throw new Error('offline'); return this.kept.filter((k) => k.seq > after).slice(0, 500); }
}
export class Memory implements Disk { events = new Map<string, LogEvent>(); full = false; append(l: readonly LogEvent[]) { if (this.full) return Promise.reject(new Error('disk full')); for (const e of l) this.events.set(e.id, e); return Promise.resolve(); } load() { return Promise.resolve({ events: [...this.events.values()], damaged: 0 }); } }
export class Device {
  core!: Core; between!: BetweenDevices; readonly disk = new Memory(); readonly marks = new MarkBox(); #n = 0; readonly name: string; readonly server: Wire; readonly space: Space;
  constructor(name: string, server: Wire, space = SPACE) { this.name = name; this.server = server; this.space = space; }
  static async on(name: string, server: Wire, space = SPACE): Promise<Device> { const d = new Device(name, server, space); await d.restart(); return d; }
  /** The app is killed and opened again: only the disk is left. */
  async restart(): Promise<void> { this.core = await Core.open(this.disk, () => `${this.name}-${this.#n++}`, this.name); this.between = new BetweenDevices(this.core, this.marks); }
  act(a: Action, minute = 1200, day = DAY, tz = TZ) { return this.core.act(a, at(minute, day, tz)); }
  /** One exchange. `die`: the app is killed at this step. */
  async trip(minute = 1300, die = Infinity, day = DAY) {
    let n = 0; const go = async <T>(step: Parameters<BetweenDevices['do']>[0]): Promise<T> => { if (n++ >= die) throw new Error('killed'); return this.between.do(step, at(minute, day)) as Promise<T>; };
    let { cursor } = await go<{ cursor: number }>({ step: 'start', space: this.space.spaceId });
    const t = await exchange(this.space, this.server, { waiting: () => go({ step: 'waiting' }), sent: (ids) => go({ step: 'sent', ids }), cursor: async () => cursor, take: async (events, c) => { await go({ step: 'take', events, cursor: c }); cursor = c; } });
    const end = await go<{ waiting: number }>({ step: 'end', whole: !t.newer }); return { ...t, left: end.waiting };
  }
  get face(): string { return this.core.app.state.fingerprint(); }
}
export const dream = (key: string, title = key): Change => change('dream', key, { title, deadlineAge: 30, importance: 4 }) as Change;
/** Until nobody has anything new to say. A loop that never ends is a fault. */
export async function calm(...all: Device[]): Promise<number> { for (let round = 1; round < 12; round++) { let moved = 0; for (const d of all) { const t = await d.trip(); moved += t.sent + t.taken + t.left; } if (!moved) return round; } throw new Error('The devices answer each other for ever'); }
export const ME: Change[] = [change('profile', 'me', { wake: 420, bed: 1380 }) as Change, change('exam', 'e1', { day: '2026-11-18', subject: 'maths', title: 'Maths test' }) as Change];
