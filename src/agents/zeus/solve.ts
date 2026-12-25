// Finds the best day: which tasks, how long, at what time. No dates, no logs: only slots and numbers.
// A day is a row of slots. Each slot holds one task or nothing. `worth` is the only judge.
import type { Agent } from '../../core/model/kinds.ts';

export interface Task {
  id: string; agent: Agent; /** Only one task of a group per day: one sport, one evening out. */ group: string | null;
  /** Counts in what I can do in a day. */ work: boolean; energy: 'low' | 'medium' | 'high'; min: number; max: number;
  /** Worth for a number of minutes, already weighted by my objectives. Concave. */ value: readonly (readonly [number, number])[];
  /** Slots where it is allowed, and how good each one is (0-1.4). 0 = forbidden. */ fit: readonly number[];
}
export interface Problem {
  /** Minutes of a slot. */ step: number; /** Start of each free slot. A hole between two slots is a class, a meal, an event. */ slots: readonly number[]; tasks: readonly Task[];
  /** Minutes of work I can really do. */ capacity: number; /** How many things at most: a short list is followed better. */ things?: number; most: Partial<Record<Agent, number>>; least: Partial<Record<Agent, number>>;
}
export type Day = Int8Array;
/** Tuned on training lives only. */
export const RULES = { over: 0.9, /** Beyond this many minutes too much, it is out of the question. */ slack: 30, wild: 6, things: 7, /** An order "at least so many minutes" is worth more than any proposal. */ least: 40, split: 3, run: 90, pause: 120, tired: 0.12, high: 0.5, medium: 0.3, low: 0.12, longest: 90 };

export function valueOf(value: Task['value'], minutes: number): number {
  let m0 = 0, v0 = 0;
  for (const [m, v] of value) { if (minutes <= m) return m === m0 ? v : v0 + ((v - v0) * (minutes - m0)) / (m - m0); m0 = m; v0 = v; }
  return v0;
}
/** What a day brings. -Infinity: impossible. */
export function worth(p: Problem, day: Day): number {
  const { step, slots, tasks } = p, n = tasks.length, minutes = new Float64Array(n), fit = new Float64Array(n), pieces = new Uint8Array(n);
  let total = 0, run = 0, work = 0;
  for (let i = 0; i < day.length; ) {
    const k = day[i]!; if (k < 0) { run = 0; i++; continue; }
    const t = tasks[k]!; let j = i;
    if (i > 0 && slots[i]! - slots[i - 1]! > step) run = 0;
    for (; j < day.length && day[j] === k && (j === i || slots[j]! - slots[j - 1]! === step); j++) { const f = t.fit[j]!; if (f <= 0) return -Infinity; fit[k]! += f; }
    const length = (j - i) * step; if (length < t.min || length > Math.max(t.min, RULES.longest)) { if (length < t.min || t.group === null) return -Infinity; }
    minutes[k]! += length; pieces[k]!++;
    // Work without a break gets harder and harder. Easy things are a break.
    if (!t.work) run = 0; else { run += length; if (run > Math.max(RULES.pause, length)) return -Infinity; if (run > RULES.run) total -= RULES.tired * (run - RULES.run); }
    i = j;
  }
  const byAgent: Partial<Record<Agent, number>> = {}, groups = new Set<string>();
  for (let k = 0; k < n; k++) {
    const m = minutes[k]!; if (!m) continue;
    const t = tasks[k]!; if (m > t.max) return -Infinity;
    if (t.group !== null) { if (groups.has(t.group) || pieces[k]! > 1) return -Infinity; groups.add(t.group); }
    const f = fit[k]! / (m / step), care = RULES[t.energy];
    total += valueOf(t.value, m) * (1 - care + care * f) - RULES.split * (pieces[k]! - 1);
    byAgent[t.agent] = (byAgent[t.agent] ?? 0) + m; if (t.work) work += m;
  }
  for (const a in p.most) if ((byAgent[a as Agent] ?? 0) > p.most[a as Agent]!) return -Infinity;
  for (const a in p.least) total -= RULES.least * Math.max(0, p.least[a as Agent]! - (byAgent[a as Agent] ?? 0)) / 10;
  let things = 0; for (const x of pieces) things += x; if (things > (p.things ?? RULES.things)) return -Infinity;
  return total - tooMuch(work - p.capacity);
}
const tooMuch = (minutes: number): number => RULES.over * Math.max(0, minutes) + RULES.wild * Math.max(0, minutes - RULES.slack);

interface Piece { task: number; from: number; to: number }
function piecesOf(p: Problem, day: Day): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < day.length; ) { const k = day[i]!; if (k < 0) { i++; continue; } let j = i + 1; while (j < day.length && day[j] === k && p.slots[j]! - p.slots[j - 1]! === p.step) j++; out.push({ task: k, from: i, to: j }); i = j; }
  return out;
}
interface State { score: number; minutes: number[]; fit: number[]; group: number; run: number; work: number; total: number; before: State | null; at: number; task: number; size: number; key: number; things: number }
/** Sweeps the day from the morning to the evening. At each slot it keeps the best days so far, a few for each amount of time already used. */
function sweep(p: Problem, width: number): Day {
  const { step, slots, tasks } = p, n = slots.length, names = [...new Set(tasks.map((t) => t.group).filter((g) => g !== null))], groupOf = tasks.map((t) => (t.group === null ? 0 : 1 << names.indexOf(t.group)));
  const agents = [...new Set(tasks.map((t) => t.agent))], agentOf = tasks.map((t) => agents.indexOf(t.agent)), most = agents.map((a) => p.most[a] ?? Infinity), least = agents.map((a) => p.least[a] ?? 0);
  const layers: Map<number, State>[] = Array.from({ length: n + 1 }, () => new Map());
  const next = (i: number) => i < n - 1 && slots[i + 1]! - slots[i]! === step;
  // Two days with the same tasks for the same time: only the better one is worth keeping.
  const mark = tasks.map((_, k) => (Math.imul(k + 1, 2654435761) >>> 0) + 0.5 * k), name = (key: number, run: number) => (run > 45 ? -key - 1 : key);
  // The value of each task for each number of steps, worked out once.
  const tables = tasks.map((t) => Float64Array.from({ length: n + 1 }, (_, i) => (i ? valueOf(t.value, i * step) : 0))), cares = tasks.map((t) => RULES[t.energy]);
  const part = (k: number, m: number, fit: number) => { const care = cares[k]!, i = m / step; return m ? tables[k]![i]! * (1 - care + care * (fit / i)) : 0; };
  layers[0]!.set(0, { score: 0, minutes: tasks.map(() => 0), fit: tasks.map(() => 0), group: 0, run: 0, work: 0, total: 0, before: null, at: -1, task: -1, size: 0, key: 0, things: 0 });
  for (let i = 0; i < n; i++) {
    const by = new Map<number, State[]>(); for (const s of layers[i]!.values()) { const l = by.get(s.total); if (l) l.push(s); else by.set(s.total, [s]); }
    for (const list of by.values()) for (const s of list.sort((a, b) => b.score - a.score).slice(0, width)) {
      const same = layers[i + 1]!.get(s.key); if (!same || s.score > same.score) layers[i + 1]!.set(s.key, { score: s.score, minutes: s.minutes, fit: s.fit, group: s.group, run: 0, work: s.work, total: s.total, before: s, at: -1, task: -1, size: 0, key: s.key, things: s.things });
      if (s.things >= (p.things ?? RULES.things)) continue;
      // Tasks start on the hour or the half hour, or right after something.
      if (s.task < 0 && i > 0 && slots[i]! % 30 && slots[i]! - slots[i - 1]! === step) continue;
      for (let k = 0; k < tasks.length; k++) {
        const t = tasks[k]!, m = s.minutes[k]!; if (groupOf[k]! & s.group || (s.task === k && s.at >= 0 && s.at + s.size === i && slots[i]! - slots[i - 1]! === step)) continue;
        let used = 0; for (let q = 0; q < tasks.length; q++) if (agentOf[q] === agentOf[k]) used += s.minutes[q]!;
        const old = part(k, m, s.fit[k]!), short = least[agentOf[k]!]!; let fit = s.fit[k]!;
        for (let size = 1; i + size <= n; size++) {
          const j = i + size - 1, f = t.fit[j]!, length = size * step; if (f <= 0 || (size > 1 && !next(j - 1)) || m + length > t.max || used + length > most[agentOf[k]!]! || (t.group === null && length > Math.max(t.min, RULES.longest))) break;
          fit += f; if (length < t.min) continue;
          const run = !t.work ? 0 : (s.run && slots[i]! - slots[i - 1]! === step ? s.run : 0) + length, work = s.work + (t.work ? length : 0); if (run > Math.max(RULES.pause, length)) break;
          const score = s.score + part(k, m + length, fit) - old - (m ? RULES.split : 0) - (run ? RULES.tired * (Math.max(0, run - RULES.run)) : 0) - (tooMuch(work - p.capacity) - tooMuch(s.work - p.capacity)) + (RULES.least / 10) * (Math.max(0, short - used) - Math.max(0, short - used - length));
          const key = s.key + size * mark[k]!, place = name(key, run), there = layers[i + size]!.get(place); if (there && there.score >= score) continue;
          const minutes = s.minutes.slice(), fits = s.fit.slice(); minutes[k] = m + length; fits[k] = fit;
          layers[i + size]!.set(place, { score, minutes, fit: fits, group: s.group | groupOf[k]!, run, work, total: s.total + length, before: s, at: i, task: k, size, key, things: s.things + 1 });
        }
      }
    }
    layers[i]!.clear();
  }
  let best: State | null = null; for (const s of layers[n]!.values()) if (!best || s.score > best.score) best = s;
  const day: Day = new Int8Array(n).fill(-1); for (let s = best; s; s = s.before) if (s.task >= 0) day.fill(s.task, s.at, s.at + s.size);
  return day;
}
/** Small changes, as long as one makes the day better: add, move, lengthen, shorten, exchange, replace, take out and refill. */
function polish(p: Problem, day: Day, start: number): number {
  const n = day.length, trial = new Int8Array(n), { step, slots, tasks } = p; let now = start;
  const open = (d: Day, from: number, to: number) => { for (let i = from; i < to; i++) if (d[i]! >= 0 || (i > from && slots[i]! - slots[i - 1]! !== step)) return false; return true; };
  const keep = (): boolean => { const v = worth(p, trial); if (v <= now + 1e-9) return false; day.set(trial); now = v; return true; };
  /** Adds what brings the most to `d` until nothing helps. */
  const fill = (d: Day, value: number, perMinute: boolean): number => {
    for (let guard = 0; guard < 12; guard++) {
      let best = 1e-6, task = -1, from = 0, to = 0, result = value; let groups = ''; for (const k of d) if (k >= 0 && tasks[k]!.group) groups += `|${tasks[k]!.group}|`;
      for (let k = 0; k < tasks.length; k++) {
        const t = tasks[k]!, least = Math.max(1, Math.ceil(t.min / step)), most = Math.max(least, Math.floor(Math.min(t.max, t.group === null ? RULES.longest : t.max) / step)); if (t.group && groups.includes(`|${t.group}|`)) continue;
        for (let a = 0; a + least <= n; a++) { if (slots[a]! % 30 && a > 0 && d[a - 1]! < 0 && slots[a]! - slots[a - 1]! === step) continue; for (let size = least; size <= most && a + size <= n; size++) { if (!open(d, a, a + size)) break; d.fill(k, a, a + size); const v = worth(p, d), gain = (v - value) / (perMinute ? size : 1); d.fill(-1, a, a + size); if (gain > best) { best = gain; task = k; from = a; to = a + size; result = v; } } }
      }
      if (task < 0) break;
      d.fill(task, from, to); value = result;
    }
    return value;
  };
  for (let guard = 0; guard < 40; guard++) {
    now = fill(day, now, true);
    const list = piecesOf(p, day); let better = false;
    for (const x of list) {
      const size = x.to - x.from;
      for (const s of [size, size + 1, size - 1]) for (let to = 0; to + s <= n && s > 0; to++) { trial.set(day); trial.fill(-1, x.from, x.to); if (!open(trial, to, to + s)) continue; trial.fill(x.task, to, to + s); if (keep()) { better = true; break; } }
      if (better) break;
      for (let k = 0; k < tasks.length && !better; k++) if (k !== x.task) for (const s of [size, size - 1, size + 1]) { trial.set(day); trial.fill(-1, x.from, x.to); if (s < 1 || x.from + s > n || !open(trial, x.from, x.from + s)) continue; trial.fill(k, x.from, x.from + s); if (keep()) { better = true; break; } }
      if (better) break;
      for (const y of list) {
        if (y.from <= x.from || y.task === x.task) continue; const sizeY = y.to - y.from, near = y.from === x.to;
        trial.set(day); trial.fill(-1, x.from, x.to); trial.fill(-1, y.from, y.to); // exchange their places
        const b = near ? x.from + sizeY : y.from; if (b + size <= n && open(trial, x.from, x.from + sizeY)) { trial.fill(y.task, x.from, x.from + sizeY); if (open(trial, b, b + size)) { trial.fill(x.task, b, b + size); if (keep()) { better = true; break; } } }
        if (near) { trial.set(day); trial[x.to - 1] = y.task; if (keep()) { better = true; break; } trial.set(day); trial[y.from] = x.task; if (keep()) { better = true; break; } }
      }
      if (better) break;
    }
    if (better) continue;
    for (const x of list) { for (const perMinute of [true, false]) { const d = day.slice(); d.fill(-1, x.from, x.to); const v = fill(d, worth(p, d), perMinute); if (v > now + 1e-9) { day.set(d); now = v; better = true; break; } } if (better) break; }
    if (!better) break;
  }
  return now;
}
/** One sweep, then small changes. */
export function solve(p: Problem, width = Math.min(12, Math.max(3, Math.round(1500 / Math.max(1, p.slots.length * p.tasks.length))))): { day: Day; worth: number } {
  const day = sweep(p, width), now = worth(p, day), empty = new Int8Array(p.slots.length).fill(-1) as Day, zero = worth(p, empty);
  if (!(now > zero)) return { day: empty, worth: zero };
  return { worth: polish(p, day, now), day };
}
export { piecesOf };
