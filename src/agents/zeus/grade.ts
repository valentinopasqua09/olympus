// The grade of the day, out of 20: what I did of what was planned, the advice I followed, and my bad habits.
import type { Activity, Agent, Severity, Subject } from '../../core/model/kinds.ts';
import { AGENTS } from '../../core/model/kinds.ts';
import { addDays } from '../../core/day.ts';
import type { Plan, World } from '../world.ts';
import { lates } from './timetable.ts';

/** What a bad habit costs, each time. */
export const COST: Record<Severity, number> = { minor: 0.1, major: 0.35, ruins: 0.65 };
const TINY = 1e-6, OBJECTIVES = 0.7, BONUS = 0.2, FULL_BONUS_MINUTES = 60;

interface Wanted { activity: Activity; subject?: Subject | null; sport?: string | null; minutes: number }
export interface Line extends Wanted { agent: Agent; title: string; weight: number; rest: boolean }
export interface Advised extends Omit<Wanted, 'minutes'> { agent: Agent; title: string; priority: number; minutes: number | null }
export interface DoneThing { activity: Activity; subject: Subject | null; sport: string | null; minutes: number; /** Sport with somebody: also time with a friend. */ company?: boolean }
export interface GradeInput { lines: Line[]; advice: Advised[]; done: DoneThing[]; slips: Record<string, number>; severities: Record<string, Severity>; weights: Record<Agent, number> }
/** One step of the waterfall: from 20 down to the grade. */
export interface Step { kind: 'task' | 'advice' | 'bonus' | 'habit'; label: string; agent: Agent | null; points: number; /** Part of a task that is done, 0-1. */ done?: number }
export interface Grade { value: number; /** With one decimal, as shown. */ shown: number; objectives: number; advice: number | null; result: number; areas: Partial<Record<Agent, number>>; slips: { habit: string; times: number; factor: number }[]; steps: Step[] }

const AREA: Partial<Record<Activity, Agent>> = { study: 'job', anki: 'job', business: 'money', sport: 'hercules', hobby: 'life', social: 'life', family: 'life' };
const FUN = new Set<Activity>(['hobby', 'social', 'family']);
const RESTFUL = new Set<Activity>(['rest', 'nap', 'hobby', 'social', 'family']);
/** What I did, added up: the order of my sentences cannot matter. */
const kindOf = (a: Activity): Activity => (FUN.has(a) ? 'hobby' : a);
const nameOf = (x: { activity: Activity; subject?: Subject | null; sport?: string | null }): string => `${kindOf(x.activity)}/${x.activity === 'study' || x.activity === 'anki' ? x.subject ?? '' : x.activity === 'sport' ? x.sport ?? '' : ''}`;

/** Gives the minutes I did to what was asked. Returns the credit (0-1) of each line, and the useful minutes nobody asked for. */
function match(wanted: readonly (Wanted & { rest?: boolean; weight: number })[], done: readonly DoneThing[]): { credit: number[]; restful: boolean; extra: Partial<Record<Agent, number>> } {
  const pool = new Map<string, number>();
  for (const d of done) pool.set(nameOf(d), (pool.get(nameOf(d)) ?? 0) + Math.max(0, d.minutes));
  const together = new Map<string, number>(); for (const d of done) if (d.company && d.activity === 'sport') together.set(nameOf(d), (together.get(nameOf(d)) ?? 0) + Math.max(0, d.minutes));
  const got = wanted.map(() => 0), asked = new Set<string>();
  const take = (i: number, name: string) => { const w = wanted[i]!, m = Math.min(pool.get(name) ?? 0, w.minutes - got[i]!); if (m > 0) { got[i]! += m; pool.set(name, pool.get(name)! - m); } };
  // The most valuable minute first, so two lines about the same thing never depend on their order.
  const order = wanted.map((_, i) => i).filter((i) => !wanted[i]!.rest).sort((a, b) => wanted[b]!.weight / wanted[b]!.minutes - wanted[a]!.weight / wanted[a]!.minutes || a - b);
  for (const i of order) { asked.add(nameOf(wanted[i]!)); take(i, nameOf(wanted[i]!)); }
  // Something vague ("studied for 2 hours", "trained") counts for what was asked: the benefit of the doubt.
  for (const i of order) { const w = wanted[i]!; if (['study', 'anki', 'sport'].includes(w.activity)) take(i, `${w.activity}/`); }
  // A line that names no subject or no sport accepts all of them.
  for (const i of order) { const w = wanted[i]!; if (nameOf(w).endsWith('/')) for (const n of [...pool.keys()].sort()) if (n.startsWith(`${kindOf(w.activity)}/`)) { asked.add(n); take(i, n); } }
  // "See a friend" was asked, and I walked with one: what no training line took counts there.
  for (const i of order) if (FUN.has(wanted[i]!.activity)) for (const [n, m] of [...together].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const before = pool.get(n) ?? 0, free = Math.min(before, m); if (free <= 0) continue; pool.set(n, free); take(i, n); const used = free - pool.get(n)!; pool.set(n, before - used); together.set(n, m - used); }
  // Climbing was asked and I went to the gym: I did train. Half of it counts, the rest is the free choice.
  for (const i of order) { const w = wanted[i]!; if (w.activity !== 'sport' || !w.sport) continue; let swapped = 0; for (const n of [...pool.keys()].sort()) if (n.startsWith('sport/') && !asked.has(n)) { const m = Math.min(pool.get(n)!, (w.minutes - got[i]!) * 2, w.minutes - swapped); swapped += Math.max(0, m); if (m > 0) { got[i]! += m / 2; pool.set(n, pool.get(n)! - m); } } }
  const restful = done.some((d) => d.minutes > 0 && RESTFUL.has(d.activity));
  const extra: Partial<Record<Agent, number>> = {};
  for (const [name, minutes] of pool) { const area = AREA[name.split('/')[0] as Activity]; if (area && !asked.has(name) && minutes > 0) extra[area] = (extra[area] ?? 0) + minutes; }
  return { credit: got.map((m, i) => (wanted[i]!.minutes > 0 ? Math.min(1, m / wanted[i]!.minutes) : 1)), restful, extra };
}

export function gradeOf({ lines, advice, done, slips, severities, weights }: GradeInput): Grade {
  const steps: Step[] = [], areas: Partial<Record<Agent, number>> = {};
  const { credit, restful, extra } = match(lines, done);
  // Rest counts as done when I took it. Rest I do not talk about is neither a success nor a failure.
  const counted = lines.map((l, i) => ({ l, c: l.rest ? 1 : credit[i]! })).filter(({ l }) => l.weight > TINY && (!l.rest || restful));
  const some = AGENTS.filter((a) => counted.some(({ l }) => l.agent === a));
  let shares = Object.fromEntries(some.map((a) => [a, weights[a]])) as Partial<Record<Agent, number>>;
  if (!some.some((a) => shares[a]! > TINY)) shares = Object.fromEntries(some.map((a) => [a, 1]));
  const total = some.reduce((s, a) => s + shares[a]!, 0);
  const asks = advice.filter((x) => x.priority > 0 && x.activity !== 'rest'), priorities = asks.reduce((s, x) => s + x.priority, 0);
  const o = asks.length ? OBJECTIVES : 1;

  let objectives = some.length ? 0 : 1; // only rest was planned: nothing was missed
  for (const a of some) {
    const mine = counted.filter(({ l }) => l.agent === a), value = mine.reduce((s, { l }) => s + l.weight, 0), share = shares[a]! / total;
    const base = mine.reduce((s, { l, c }) => s + l.weight * c, 0) / value;
    const bonus = Math.min(1 - base, BONUS * Math.min(1, (extra[a] ?? 0) / FULL_BONUS_MINUTES));
    areas[a] = base + bonus; objectives += share * (base + bonus);
    for (const { l, c } of mine) if (c < 1) steps.push({ kind: 'task', label: l.title, agent: a, points: -20 * o * share * (l.weight / value) * (1 - c), done: c });
    if (bonus > 0) steps.push({ kind: 'bonus', label: 'More useful work', agent: a, points: 20 * o * share * bonus });
  }
  let followed: number | null = null;
  if (asks.length) {
    const f = match(asks.map((x) => ({ ...x, minutes: x.minutes || 1, weight: x.priority })), done).credit;
    followed = asks.reduce((s, x, i) => s + x.priority * f[i]!, 0) / priorities;
    asks.forEach((x, i) => { if (f[i]! < 1) steps.push({ kind: 'advice', label: x.title, agent: x.agent, points: (-20 * (1 - o) * x.priority * (1 - f[i]!)) / priorities }); });
  }
  const result = followed === null ? objectives : o * objectives + (1 - o) * followed;
  let value = 20 * result;
  const costs = Object.entries(slips).filter(([, n]) => n > 0).map(([habit, times]) => ({ habit, times, factor: (1 - COST[severities[habit] ?? 'minor']) ** times })).sort((a, b) => b.factor - a.factor || (a.habit < b.habit ? -1 : 1));
  for (const { habit, factor } of costs) { steps.push({ kind: 'habit', label: habit, agent: null, points: -value * (1 - factor) }); value *= factor; }
  return { value, shown: Math.round(value * 10 + 1e-6) / 10, objectives, advice: followed, result, areas, slips: costs, steps };
}

/** The same task can cost twice, as a task and as advice: for me it is one thing, with one number. */
export function together(steps: readonly Step[]): Step[] {
  const map = new Map<string, Step>();
  for (const s of steps) { const label = s.kind === 'habit' ? s.label : s.label.split(':')[0]!, k = `${s.kind === 'habit'}/${label}`, old = map.get(k); if (old) old.points += s.points; else map.set(k, { ...s, label, kind: s.kind === 'advice' ? 'task' : s.kind }); }
  return [...map.values()];
}
/** The same thing told twice at the same hour counts once. */
export function doneOf(blocks: readonly { activity: Activity; subject: Subject | null; sport: string | null; start: number; end: number; details?: Record<string, string> }[]): DoneThing[] {
  const out: DoneThing[] = [], until = new Map<string, number>();
  for (const b of [...blocks].sort((x, y) => x.start - y.start || x.end - y.end)) {
    const name = nameOf(b), minutes = b.end - Math.max(b.start, until.get(name) ?? 0);
    if (minutes > 0) out.push({ activity: b.activity, subject: b.subject, sport: b.sport, minutes, ...(b.details?.with ? { company: true } : {}) });
    until.set(name, Math.max(until.get(name) ?? 0, b.end));
  }
  return out;
}

/** How much of each line of the plan is done, from 0 to 1. The same rule as the grade, so a tick on the screen never lies. */
export const progressOf = (plan: Pick<Plan, 'blocks'>, blocks: Parameters<typeof doneOf>[0]): number[] => match(plan.blocks.map((b) => ({ activity: b.activity, subject: b.subject, sport: b.sport ?? null, minutes: b.end - b.start, weight: b.weight, rest: b.rest })), doneOf(blocks)).credit;

export type DayGrade = { grade: Grade; why: null } | { grade: null; why: 'no-log' | 'no-plan' | 'sick' | 'distress' | 'after-distress' | 'nothing-understood' };
export function gradeDay(world: World, day: string): DayGrade {
  const d = world.day(day), plan = world.plans.get(day);
  if (!d?.told) return { grade: null, why: 'no-log' };
  if (d.distress) return { grade: null, why: 'distress' };
  if (d.sick || world.period(day, 'sick')) return { grade: null, why: 'sick' };
  // The day after: being here is enough. A 6 out of 20 that day would be cruel, and false.
  if (world.day(addDays(day, -1))?.distress) return { grade: null, why: 'after-distress' };
  if (!plan || (!plan.blocks.length && !plan.advice.length)) return { grade: null, why: 'no-plan' };
  const grade = gradeWith(world, plan, d);
  if (!d.blocks.length && !grade.slips.length && d.wake === null && d.bed === null) return { grade: null, why: 'nothing-understood' };
  return { why: null, grade };
}
type Facts = { slips: Record<string, number>; wake: number | null; bed: number | null; blocks: Parameters<typeof doneOf>[0] };
/** The grade these facts would give against this plan. */
export function gradeWith(world: World, plan: Plan, d: Facts): Grade {
  const slips = Object.fromEntries(Object.entries({ ...d.slips, ...lates(d, world.me) }).filter(([h]) => !world.habitOff(h)));
  // What my doctor forbade is no longer asked, even if the plan was made that morning, before the visit.
  const stops = world.stops(plan.day), allowed = (b: { activity: string; sport?: string | null }) => b.activity !== 'sport' || !stops.some((p) => !p.title || p.title === b.sport);
  return gradeOf({
    lines: plan.blocks.filter(allowed).map((b) => ({ agent: b.agent ?? 'life', title: b.title, activity: b.activity, subject: b.subject, sport: b.sport ?? null, minutes: b.end - b.start, weight: b.weight, rest: b.rest })),
    advice: plan.advice.filter(allowed).map((a) => ({ agent: a.agent, title: a.title, priority: a.priority, activity: a.activity, subject: a.subject, sport: a.sport ?? null, minutes: a.minutes })),
    done: doneOf(d.blocks), slips, severities: world.severities, weights: world.weights,
  });
}
