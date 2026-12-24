// The heart of the app: one log, one disk, every screen and every action. Runs in the worker; the tests give it a disk in memory.
import { readBackup, writeBackup } from '../core/log/backup.ts';
import type { LogEvent } from '../core/log/event.ts';
import { LogState } from '../core/log/state.ts';
import { change, type Change } from '../core/model/read.ts';
import { dayOf } from '../core/day.ts';
import type { Action, Done } from './protocol.ts';
import { levelOf, points, rankOf, type Player } from './game.ts';
import { Olympus, type At } from './olympus.ts';
import { VIEWS, type ViewName } from './views/index.ts';

export interface Disk { append(events: readonly LogEvent[]): Promise<void>; load(): Promise<{ events: LogEvent[]; damaged: number }> }
export class Core {
  app: Olympus; damaged = 0; readonly #disk: Disk; readonly #id: () => string; readonly #device: string; #backs = new Map<number, Change[]>(); #n = 0; /** One action at a time: a tap can never overtake another one. */ #line: Promise<unknown> = Promise.resolve();
  /** Told to the other tabs. */ onSaved: (events: readonly LogEvent[]) => void = () => {};
  private constructor(disk: Disk, id: () => string, device: string, app: Olympus) { this.#disk = disk; this.#id = id; this.#device = device; this.app = app; }
  static async open(disk: Disk, id: () => string, device: string): Promise<Core> { const c = new Core(disk, id, device, new Olympus(new LogState(), id, device)); await c.reload(); return c; }
  async reload(): Promise<void> { const { events, damaged } = await this.#disk.load(), state = new LogState(); state.applyAll(events); this.app = new Olympus(state, this.#id, this.#device); this.damaged = damaged; }
  view(name: ViewName, at: At, args?: unknown): unknown { return (VIEWS[name] as (app: Olympus, at: At, args?: unknown) => unknown)(this.app, at, args); }
  /** Something saved by another tab or another device. */
  receive(events: readonly LogEvent[]): void { this.app.state.applyAll(events); }
  #next<T>(work: () => Promise<T>): Promise<T> { const run = this.#line.then(work); this.#line = run.catch(() => {}); return run; }
  act(a: Action, at: At): Promise<Done> { return this.#next(() => this.#act(a, at)); }
  /** Entries of my other device: on the disk first, then on the screen. Gives back those that are new here. `look` sees them just before. */
  take(events: readonly LogEvent[], look: (missing: readonly LogEvent[]) => void = () => {}): Promise<number> { return this.#next(async () => { const seen = new Set<string>(), missing = events.filter((e) => !this.app.state.has(e.id) && !seen.has(e.id) && seen.add(e.id)); if (!missing.length) return 0; await this.#disk.append(missing); look(missing); this.app.state.applyAll(missing); this.onSaved(missing); return missing.length; }); }
  async #act(a: Action, at: At): Promise<Done> {
    let done: Pick<Done, 'won' | 'added' | 'damaged'>; const before = a.do === 'open' || a.do === 'seal' ? points(this.app.world(at)) : null;
    try { done = this.#do(a, at); } catch (e) { this.app.take(); await this.reload(); throw e; } // half of an action is never kept
    const { events, back } = this.app.take(); if (!events.length) return { ...done, levels: [], undo: 0 };
    // "Saved" means written on the disk. If it cannot be written, the screen must not pretend.
    try { await this.#disk.append(events); } catch (e) { await this.reload(); throw e; }
    const after = before && points(this.app.world(at)), levels = after ? (Object.keys(after) as Player[]).flatMap((who) => { const from = levelOf(before[who]).level, to = levelOf(after[who]); return to.level > from ? [{ who, from, to: to.level, rank: rankOf(to.level), points: after[who] }] : []; }) : [];
    this.onSaved(events); const id = ++this.#n; this.#backs.set(id, back); this.#backs.delete(id - 20); return { ...done, levels, undo: a.do === 'undo' || a.do === 'open' || a.do === 'begin' || a.do === 'restore' || a.do === 'mend' ? 0 : id };
  }
  #do(a: Action, at: At): Pick<Done, 'won' | 'added' | 'damaged'> {
    const { app } = this, won = {};
    switch (a.do) {
      case 'open': return app.open(at); case 'begin': return app.begin(at); case 'mend': app.mend(a.days, at); return { won }; case 'repair': app.repair(at); return { won }; case 'tell': app.tell(a.day, a.text, at, a.closes); return { won }; case 'rewrite': app.rewrite(a.day, a.key, a.text, at); return { won }; case 'answer': app.answer(a.day, a.key, a.value, at); return { won };
      case 'edit': app.editBlock(a.key, a, at); return { won }; case 'remove': app.removeBlock(a.key, at); return { won }; case 'not-me': app.notMe(a.day, a.habit, at); return { won }; case 'add': app.add(a.day, a.block, at, a.more); return { won };
      case 'tick': app.tick(a.day, a.index, a.share, at); return { won }; case 'quick': app.quick(a.day, a.tap, at); return { won }; case 'form': app.form(a.changes, at); return { won }; case 'replan': app.replan(at); return { won };
      case 'close': app.close(a.day, at); return { won }; case 'seal': return app.seal(a.day, at); case 'undo': { const b = this.#backs.get(a.id); this.#backs.delete(a.id); if (b) app.undo(b, at); return { won }; }
      case 'read-notices': app.save(app.world(at).all('notice').filter((n) => !n.read).map((n) => change('notice', n.key, { read: true }) as Change), at); return { won };
      case 'restore': { const { events, damaged } = readBackup(a.text), missing = events.filter((e) => !app.state.has(e.id)); app.adopt(missing); return { won, added: missing.length, damaged }; }
    }
  }
  /** The whole life in one file. */
  backup(at: At, quiet = false): Promise<string> { return this.#next(async () => { if (quiet) return writeBackup(this.app.state.events(), at.now); this.app.save([change('setting', 'backup', { value: dayOf(at.now, at.tz) }) as Change], at); const { events } = this.app.take(); await this.#disk.append(events); this.onSaved(events); return writeBackup(this.app.state.events(), at.now); }); }
}
