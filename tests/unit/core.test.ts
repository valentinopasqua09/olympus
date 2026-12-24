// The heart of the app: what is saved, undone, restored. The disk here is a list in memory that can be full.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Core, type Disk } from '../../src/app/core.ts';
import type { At } from '../../src/app/olympus.ts';
import type { Action } from '../../src/app/protocol.ts';
import type { ViewName } from '../../src/app/views/index.ts';
import { momentOf } from '../../src/core/day.ts';
import type { LogEvent } from '../../src/core/log/event.ts';
import { change, rows, type Change } from '../../src/core/model/read.ts';
import { TZ } from './world.ts';

const at = (day: string, minute: number): At => ({ now: momentOf(day, minute, TZ), tz: TZ });
const SCREENS: ViewName[] = ['home', 'day', 'job', 'money', 'hercules', 'life', 'week', 'month', 'days', 'inbox', 'settings'];

const TODAY = '2026-11-12';
class Memory implements Disk { events: LogEvent[] = []; full = false; append(l: readonly LogEvent[]) { if (this.full) return Promise.reject(new Error('disk full')); this.events.push(...structuredClone(l)); return Promise.resolve(); } load() { return Promise.resolve({ events: structuredClone(this.events), damaged: 0 }); } }
const start = async (disk = new Memory()) => { let n = 0; const core = await Core.open(disk, () => `x${n++}`, 'mac'); return { core, disk }; };
const me = change('profile', 'me', { wake: 450, bed: 1380 }) as Change;
const see = (core: Core) => JSON.stringify(SCREENS.filter((s) => s !== 'inbox').map((s) => { const v = core.view(s, at(TODAY, 1305)); return s === 'settings' ? { ...(v as object), size: 0 } : v; })); // the log itself only grows

describe('the heart of the app', () => {
  it('saves before it says "saved", and shows the same thing after a restart', async () => {
    const { core, disk } = await start(); await core.act({ do: 'form', changes: [me] }, at(TODAY, 480)); await core.act({ do: 'open' }, at(TODAY, 481)); await core.act({ do: 'tell', day: TODAY, text: 'maths from 9 to 10, gym 14 to 15, scrolled 1h' }, at(TODAY, 1300));
    const again = await start(disk); expect(see(again.core)).toBe(see(core));
  });
  it('keeps nothing of an action that could not be written', async () => {
    const { core, disk } = await start(); await core.act({ do: 'form', changes: [me] }, at(TODAY, 480)); const before = see(core); disk.full = true;
    await expect(core.act({ do: 'tell', day: TODAY, text: 'maths from 9 to 10' }, at(TODAY, 1300))).rejects.toThrow('disk full'); expect(see(core)).toBe(before);
    disk.full = false; await core.act({ do: 'tell', day: TODAY, text: 'maths from 9 to 10' }, at(TODAY, 1300)); expect(rows(core.app.state, 'block')).toHaveLength(1);
  });
  it('undoes the last thing exactly', async () => {
    const { core } = await start(); await core.act({ do: 'form', changes: [me] }, at(TODAY, 480)); await core.act({ do: 'open' }, at(TODAY, 481)); await core.act({ do: 'tell', day: TODAY, text: 'maths from 9 to 10, gym 14 to 15' }, at(TODAY, 1000));
    const key = rows(core.app.state, 'block')[0]!.key;
    for (const act of [{ do: 'remove', key }, { do: 'edit', key, start: 600, end: 700 }, { do: 'quick', day: TODAY, tap: { mood: 4, drinks: 2 } }, { do: 'tick', day: TODAY, index: 0, share: 1 }, { do: 'form', changes: [change('dream', 'd', { title: 'Sail', deadlineAge: 25, importance: 4 }) as Change] }] as Action[]) {
      const before = see(core), done = await core.act(act, at(TODAY, 1010)); expect(done.undo, act.do).toBeGreaterThan(0); expect(see(core), act.do).not.toBe(before); await core.act({ do: 'undo', id: done.undo }, at(TODAY, 1011)); expect(see(core), `after undoing "${act.do}"`).toBe(before);
    }
  });
  it('undoes anything, in any order of taps', async () => {
    const day = fc.constantFrom(TODAY, '2026-11-11'), minute = fc.integer({ min: 0, max: 1300 }), n = fc.nat({ max: 20 });
    type Make = (c: Core) => Action; const one = fc.oneof(
      fc.record({ day, text: fc.constantFrom('maths from 9 to 10', 'gym 14 to 15, no maths', 'physique de 17h à 18h, 2 bières', 'scrolled 1h, bed at 1am', 'malade, au lit', 'up at 10') }).map((a) => () => ({ do: 'tell', ...a }) as Action),
      fc.record({ day, tap: fc.oneof(fc.record({ mood: fc.integer({ min: 1, max: 5 }) }), fc.record({ drinks: fc.nat({ max: 5 }) }), fc.record({ wake: minute }), fc.record({ sick: fc.boolean() }), fc.record({ habit: fc.record({ key: fc.constantFrom('scrolling', 'alcohol'), times: fc.nat({ max: 3 }) }) })) }).map((a) => () => ({ do: 'quick', ...a }) as Action),
      fc.record({ day, index: fc.nat({ max: 5 }), share: fc.constantFrom(0, 0.5, 1) }).map((a) => () => ({ do: 'tick', ...a }) as Action), fc.record({ day, habit: fc.constantFrom('scrolling', 'alcohol', 'late-bed') }).map((a) => () => ({ do: 'not-me', ...a }) as Action),
      fc.tuple(n, minute, fc.constantFrom('edit', 'remove')).map(([i, m, what]): Make => (c) => { const l = rows(c.app.state, 'block'), b = l[i % Math.max(1, l.length)]; return b ? (what === 'edit' ? { do: 'edit', key: b.key, start: m, end: m + 45 } : { do: 'remove', key: b.key }) : { do: 'replan' }; }),
      fc.constantFrom<Action>({ do: 'replan' }, { do: 'close', day: TODAY }, { do: 'seal', day: TODAY }, { do: 'close', day: '2026-11-11' }).map((a): Make => () => a),
    );
    await fc.assert(fc.asyncProperty(fc.array(one, { minLength: 1, maxLength: 7 }), async (list) => {
      const { core } = await start(); await core.act({ do: 'form', changes: [me] }, at('2026-11-11', 480)); await core.act({ do: 'open' }, at('2026-11-11', 481)); await core.act({ do: 'open' }, at(TODAY, 481));
      for (const [i, make] of list.slice(0, -1).entries()) await core.act(make(core), at(TODAY, 900 + 10 * i));
      const before = JSON.parse(see(core)), done = await core.act(list.at(-1)!(core), at(TODAY, 1000)); if (done.undo) await core.act({ do: 'undo', id: done.undo }, at(TODAY, 1001));
      const after = JSON.parse(see(core)); // points won stay won
      for (const v of [before, after]) for (const x of v) { delete x.agents; delete x.zeus; if (x.head) delete x.head.rank; } expect(after).toEqual(before);
    }), { numRuns: 150 });
  }, 240_000 /* GitHub's machine is three to four times slower than the Mac */);
  it('gives the whole life back from its file, on a new device', async () => {
    const { core } = await start(); await core.act({ do: 'form', changes: [me] }, at(TODAY, 480)); await core.act({ do: 'open' }, at(TODAY, 481)); await core.act({ do: 'tell', day: TODAY, text: 'maths from 9 to 10, gym 14 to 15' }, at(TODAY, 1300)); const file = await core.backup(at(TODAY, 1301));
    const other = await start(); expect(await other.core.act({ do: 'restore', text: file }, at(TODAY, 1302))).toMatchObject({ damaged: 0 }); expect(see(other.core)).toBe(see(core)); expect(await other.core.act({ do: 'restore', text: file }, at(TODAY, 1303))).toMatchObject({ added: 0 });
    await expect(other.core.act({ do: 'restore', text: 'hello' }, at(TODAY, 1304))).rejects.toThrow(); expect(see(other.core)).toBe(see(core));
  });
  it('a new device that was opened first never spoils the backup', async () => {
    const { core } = await start(); await core.act({ do: 'form', changes: [me] }, at(TODAY, 480)); await core.act({ do: 'open' }, at(TODAY, 481)); const file = await core.backup(at(TODAY, 1200)), before = core.view('day', at(TODAY, 1370));
    const other = await start(); await other.core.act({ do: 'open' }, at(TODAY, 1370)); await other.core.act({ do: 'restore', text: file }, at(TODAY, 1370)); await other.core.act({ do: 'open' }, at(TODAY, 1370)); expect((before as { planned: unknown[] }).planned.length).toBeGreaterThan(0); expect(other.core.view('day', at(TODAY, 1370))).toEqual(before);
  });
  it('a write that fails never takes the next tap with it', async () => {
    const { core, disk } = await start(); await core.act({ do: 'form', changes: [me] }, at(TODAY, 480));
    const write = disk.append.bind(disk); let n = 0; disk.append = async (l) => { const mine = n++; await new Promise((r) => setTimeout(r, mine ? 20 : 1)); if (!mine) throw new Error('disk busy'); return write(l); };
    const [first, second] = await Promise.allSettled([core.act({ do: 'quick', day: TODAY, tap: { mood: 2 } }, at(TODAY, 900)), core.act({ do: 'quick', day: TODAY, tap: { drinks: 1 } }, at(TODAY, 901))]);
    expect([first.status, second.status]).toEqual(['rejected', 'fulfilled']); expect(rows(core.app.state, 'mood')).toEqual([]); expect(rows(core.app.state, 'healthDay')[0]?.drinks).toBe(1);
    expect(see((await start(disk)).core)).toBe(see(core));
  });
  it('does taps one after the other, even when they come together', async () => {
    const { core } = await start(); await core.act({ do: 'form', changes: [me] }, at(TODAY, 480));
    await Promise.all([1, 2, 3, 4, 5].map((mood) => core.act({ do: 'quick', day: TODAY, tap: { mood } }, at(TODAY, 1300)))); expect(rows(core.app.state, 'mood').map((m) => m.value)).toEqual([5]);
  });
});
