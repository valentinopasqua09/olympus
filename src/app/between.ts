// The worker's half of the exchange between my devices: what is still to send, what was received. The network is on the other side.
import type { Day } from '../core/day.ts';
import { pack } from '../core/exchange.ts';
import type { LogEvent } from '../core/log/event.ts';
import { FRESH, type Marks, type Meta } from '../core/log/marks.ts';
import { rows } from '../core/model/read.ts';
import { callsOf, type Call } from './calls.ts';
import type { Core } from './core.ts';
import type { At } from './olympus.ts';

export type Step =
  | { step: 'start'; space: string } | { step: 'waiting' } | { step: 'sent'; ids: string[] } | { step: 'take'; events: LogEvent[]; cursor: number } | { step: 'end'; whole: boolean }
  | { step: 'calls' } | { step: 'rang'; queue: Meta['queue'] } | { step: 'state' } | /** Everything is asked for again: something is missing here. */ { step: 'again' };
export interface Between { cursor: number; /** Entries only on this device. */ waiting: number; last: number | null; queue: Meta['queue'] }

/** What I do myself about a day, as opposed to what Zeus deduces from it. */
const mineDay = (e: LogEvent): Day | null => { const { key } = e.payload; return e.type === 'dayText' || e.type === 'dayEdit' || e.type === 'dayFix' || e.type === 'question' || (e.type === 'block' && 'fta'.includes(key[11] ?? '-')) ? key.slice(0, 10) : null; };

export class BetweenDevices {
  readonly #core: Core; readonly #marks: Marks; #known: { meta: Meta; sent: Set<string> } | null = null;
  constructor(core: Core, marks: Marks) { this.#core = core; this.#marks = marks; }
  async #open(): Promise<{ meta: Meta; sent: Set<string> }> { return (this.#known ??= await this.#marks.load()); }
  async do(q: Step, at: At): Promise<unknown> {
    const k = await this.#open(), { state } = this.#core.app;
    switch (q.step) {
      // Another space: nothing I sent before counts any more.
      case 'start': if (await this.#marks.peek() !== k.meta.turn) { this.#known = null; await this.#open(); }
        if (this.#known!.meta.space !== q.space) { const meta = { ...FRESH(q.space), turn: this.#known!.meta.turn + 1 }; await this.#marks.clear(meta); this.#known = { meta, sent: new Set() }; } return this.#state();
      case 'waiting': return pack((function* () { for (const e of state.events()) if (!k.sent.has(e.id)) yield e; })());
      case 'sent': await this.#marks.sent(q.ids); for (const id of q.ids) k.sent.add(id); return null;
      case 'take': {
        const days = new Set<string>(k.meta.touched); let here: Set<string> | null = null;
        const added = await this.#core.take(q.events, (missing) => { for (const e of missing) { const day = mineDay(e); if (!day || days.has(day)) continue; here ??= new Set([...rows(state, 'dayText').map((t) => t.day), ...rows(state, 'dayFix').map((t) => t.key), ...rows(state, 'block').map((b) => b.day)]); if (here.has(day)) days.add(day); } });
        await this.#marks.sent(q.events.map((e) => e.id)); for (const e of q.events) k.sent.add(e.id);
        k.meta = { ...k.meta, cursor: Math.max(k.meta.cursor, q.cursor), touched: [...days] }; await this.#marks.meta(k.meta); return added;
      }
      case 'end': {
        if (k.meta.touched.length) await this.#core.act({ do: 'mend', days: k.meta.touched }, at);
        k.meta = { ...k.meta, turn: k.meta.turn + 1, touched: [], ...(q.whole ? { last: at.now } : {}) }; await this.#marks.meta(k.meta); return this.#state();
      }
      case 'calls': return callsOf(this.#core.app, at) satisfies Promise<Call[] | null>;
      case 'rang': k.meta = { ...k.meta, queue: q.queue }; await this.#marks.meta(k.meta); return null;
      case 'again': k.meta = { ...k.meta, cursor: 0 }; await this.#marks.meta(k.meta); return null;
      case 'state': return this.#state();
    }
  }
  #state(): Between { const { meta, sent } = this.#known!, { size } = this.#core.app.state; return { cursor: meta.cursor, waiting: Math.max(0, size - sent.size), last: meta.last, queue: meta.queue }; }
}
