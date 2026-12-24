// The reports: a day, a week, a month. Mostly drawings, readable in 30 seconds.
import type { AgentReport, Trend } from '../../agents/types.ts';
import type { World } from '../../agents/world.ts';
import { gradeDay } from '../../agents/zeus/grade.ts';
import { monthReport, weekReport } from '../../agents/zeus/report.ts';
import { hormoneIndex } from '../../agents/hercules/index.ts';
import { addDays, weekday, type Day } from '../../core/day.ts';
import { AGENTS, type Agent } from '../../core/model/kinds.ts';
import { SEED, type At, type Olympus } from '../olympus.ts';
import { lastDays, longDate, monthName, shortDate, sum, toneOf, weekLetter } from './common.ts';
import { habitName } from '../../agents/words.ts';

export interface GradeBar { day: Day; label: string; grade: number | null; told: boolean; sick: boolean; today: boolean }
export const barOf = (world: World, day: Day): GradeBar => ({ day, label: weekLetter(day), grade: gradeDay(world, day).grade?.shown ?? null, told: world.day(day)?.told ?? false, sick: Boolean(world.day(day)?.sick || world.period(day, 'sick')), today: day === world.today });
/** On a Monday morning the week to read is the one that just ended, not an empty one. */
const lastTold = (world: World): Day | undefined => world.days.findLast((d) => d.told && d.day <= world.today)?.day;
export interface WeekView {
  from: Day; until: Day; title: string; /** Not finished yet: compared with the same days of the week before. */ running: boolean; bars: GradeBar[]; average: number | null; before: number | null; missing: number; minutes: { agent: Agent; now: number; before: number }[]; sleep: { day: Day; label: string; hours: number | null }[]; habits: { name: string; times: number }[]; verdicts: { agent: Agent; report: AgentReport }[]; conditions: { agent: Agent; why: string }[]; hasNext: boolean; hasBefore: boolean; empty: boolean;
}
export function weekView(app: Olympus, at: At, args: { until?: Day } = {}): WeekView {
  const world = app.world(at), sunday = addDays(world.today, 7 - weekday(world.today)), lately = lastTold(world), until = args.until ?? (lately ? addDays(lately, 7 - weekday(lately)) : sunday), from = addDays(until, -6), seen = until > world.today ? world.today : until, r = weekReport(world, seen === world.today ? world.today : until, SEED), days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), past = days.filter((d) => d <= world.today);
  const bars = days.map((d) => (d > world.today ? { day: d, label: weekLetter(d), grade: null, told: false, sick: false, today: false } : barOf(world, d))), grades = bars.flatMap((b) => (b.grade === null ? [] : [b.grade])), old = Array.from({ length: 7 }, (_, i) => gradeDay(world, addDays(from, i - 7)).grade?.shown ?? null).filter((g) => g !== null), mean = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null);
  const time = (list: readonly Day[]) => { const o = { money: 0, job: 0, hercules: 0, life: 0 }; for (const d of list) for (const b of world.day(d)?.blocks ?? []) { const t = toneOf(b.activity); if (t in o) o[t as Agent] += b.end - b.start; } return o; }, now = time(past), before = time(past.map((d) => addDays(d, -7))), habits = new Map<string, number>();
  for (const d of past) for (const [h, n] of Object.entries(world.day(d)?.slips ?? {})) if (!world.habitOff(h)) habits.set(h, (habits.get(h) ?? 0) + n);
  return {
    from, until, title: `${shortDate(from, world.today)} to ${shortDate(until, world.today)}`, running: until > world.today, bars, average: mean(grades), before: mean(old), missing: past.filter((d) => d !== world.today && !world.day(d)?.told && d >= (world.days.find((x) => x.told)?.day ?? world.today)).length, minutes: AGENTS.map((agent) => ({ agent, now: now[agent], before: before[agent] })),
    sleep: days.map((d) => ({ day: d, label: weekLetter(d), hours: d > world.today ? null : world.sleep(d) })), habits: [...habits].map(([k, times]) => ({ name: habitName(world, k), times })).sort((a, b) => b.times - a.times), verdicts: AGENTS.map((agent) => ({ agent, report: r.verdicts[agent] })), conditions: r.conditions, hasNext: until < sunday, hasBefore: world.days.some((d) => d.told && d.day < from), empty: !world.days.some((d) => d.told && d.day >= from && d.day <= until),
  };
}
export interface MonthView {
  from: Day; until: Day; title: string; days: (GradeBar & { n: number; in: boolean })[]; average: number | null; before: number | null; missing: number; decision: string; records: string[]; progress: { agent: Agent; text: string; trend: Trend }[]; trend: Trend; weeks: { label: string; minutes: Record<Agent, number> }[]; weights: Record<Agent, number>; index: { day: Day; value: number }[]; hasNext: boolean; hasBefore: boolean; empty: boolean;
}
export function monthView(app: Olympus, at: At, args: { month?: string } = {}): MonthView {
  const world = app.world(at), month = args.month ?? (lastTold(world) ?? world.today).slice(0, 7), first = `${month}-01`, next = `${new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 7)}`, last = addDays(`${next}-01`, -1), seen = last > world.today ? world.today : last, r = monthReport(world, seen, SEED), start = addDays(first, 1 - weekday(first)), cells: MonthView['days'] = [];
  for (let d = start; d <= addDays(last, 7 - weekday(last)); d = addDays(d, 1)) { const inside = d >= first && d <= last; cells.push({ ...(d > world.today || !inside ? { day: d, label: '', grade: null, told: false, sick: false, today: false } : barOf(world, d)), n: Number(d.slice(8)), in: inside }); }
  const grades = cells.flatMap((c) => (c.in && c.grade !== null ? [c.grade] : [])), mean = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null), beforeFrom = addDays(first, -1).slice(0, 7), old = world.days.filter((d) => d.day.startsWith(beforeFrom)).flatMap((d) => { const g = gradeDay(world, d.day).grade; return g ? [g.shown] : []; }), told = cells.filter((c) => c.in && c.told).length;
  const weeks = [...new Set(cells.filter((c) => c.in).map((c) => addDays(c.day, 1 - weekday(c.day))))].map((monday) => { const minutes = { money: 0, job: 0, hercules: 0, life: 0 }; for (let i = 0; i < 7; i++) { const d = addDays(monday, i); if (d >= first && d <= last) for (const a of AGENTS) minutes[a] += sum((world.day(d)?.blocks ?? []).filter((b) => toneOf(b.activity) === a)); } return { label: shortDate(monday < first ? first : monday), minutes }; });
  return {
    from: first, until: last, title: monthName(first), days: cells, average: mean(grades), before: mean(old), missing: cells.filter((c) => c.in && c.day < world.today && !c.told && c.day >= (world.days.find((d) => d.told)?.day ?? world.today)).length, decision: r.decision.text, records: r.records.map((x) => x.replace(/on (\d{4}-\d\d-\d\d)/, (_, d: string) => `on ${longDate(d)}`)), progress: AGENTS.map((agent) => ({ agent, text: r.progress[agent], trend: r.trend[agent] })), trend: r.trend.grade, weeks, weights: world.weights,
    index: lastDays(seen, 28).filter((_, i) => i % 7 === 6).flatMap((d) => { const x = hormoneIndex(world, addDays(d, -1)); return x ? [{ day: d, value: x.value }] : []; }), hasNext: month < world.today.slice(0, 7), hasBefore: world.days.some((d) => d.told && d.day < first), empty: told === 0,
  };
}
/** The last weeks at a glance: which days exist, and their grades. */
export interface DaysView { days: (GradeBar & { name: string })[]; empty: boolean }
export function daysView(app: Olympus, at: At): DaysView { const world = app.world(at), l = lastDays(world.today, 21).map((d) => ({ ...barOf(world, d), name: `${weekLetter(d)} ${shortDate(d, world.today)}` })); return { days: l, empty: !l.some((d) => d.told) }; }
