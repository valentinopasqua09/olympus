// The reports of Zeus: the day, the week, the month. A missing day is always said, never counted as zero.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import { AGENTS, type Activity, type Agent, type Subject } from '../../core/model/kinds.ts';
import { minutesOf, World, type Block, type Plan } from '../world.ts';
import { mean, slope } from '../stats.ts';
import type { AgentReport, Trend } from '../types.ts';
import { ACTIVITY_NAME, AGENT_NAME, clock, duration, euros, habitName, plural, SUBJECT_NAME } from '../words.ts';
import { performances, progress } from '../hercules/body.ts';
import { health } from '../hercules/hercules.ts';
import { sayVerdict, verdict } from '../job/job.ts';
import { dreams, fun } from '../life/life.ts';
import { overview } from '../money/books.ts';
import { stopSignal } from '../money/money.ts';
import { doneOf, gradeDay, together, type DayGrade } from './grade.ts';
import { mainOf, MINDS } from './plan.ts';
import { CALM, say } from './voice.ts';

const AREA: Partial<Record<Activity, Agent>> = { study: 'job', anki: 'job', sport: 'hercules', business: 'money', hobby: 'life', social: 'life', family: 'life' };
const nameOf = (b: { activity: Activity; subject: Subject | null; sport: string | null }): string => (b.subject ? `${SUBJECT_NAME[b.subject]}${b.activity === 'anki' ? ' cards' : ''}` : b.sport ? b.sport[0]!.toUpperCase() + b.sport.slice(1) : ACTIVITY_NAME[b.activity]);

export interface DayReport { day: Day; result: DayGrade; blocks: Block[]; win: string; problem: string; order: string; /** For a hard moment: only these lines. */ calm: readonly string[] | null; codes: { win: string; problem: string; order: string } }
export function dayReport(world: World, day: Day, tomorrow: Plan | null): DayReport {
  const result = gradeDay(world, day), d = world.day(day), blocks = d?.blocks ?? [], codes = { win: 'win/told', problem: 'problem/none', order: 'order/rest' };
  const speak = (part: 'win' | 'problem' | 'order', code: string, data: Record<string, string | number> = {}) => { codes[part] = code; return say(code, data, day); };
  // One order: the thing that counts most, not the one that happens to come first.
  const first = mainOf(world, addDays(day, 1), tomorrow?.blocks ?? []), opening = tomorrow?.blocks.find((b) => !b.rest && b.agent !== 'life') ?? first, g = result.grade;
  const sat = world.exams.find((e) => e.day === addDays(day, 1) && e.grade === null), exam = result.why !== 'sick' && sat ? { subject: SUBJECT_NAME[sat.subject], when: sat.start === null ? 'tomorrow' : `tomorrow at ${clock(sat.start)}` } : null;
  const order = exam ? speak('order', 'order/exam', exam) : d?.bed === null && first === undefined && tomorrow?.bed ? speak('order', 'order/sleep', { time: clock(tomorrow.bed) }) : first ? speak('order', first === opening ? 'order/first' : 'order/main', { time: clock(first.start), what: first.title, minutes: duration(minutesOf(first)) }) : speak('order', 'order/rest');
  if (result.why === 'distress') return { day, result, blocks, win: '', problem: '', order: '', calm: CALM, codes: { win: 'calm', problem: 'calm', order: 'calm' } };
  if (!g) return { day, result, blocks, win: speak('win', result.why === 'no-log' ? 'win/no-log' : result.why === 'sick' ? 'win/sick' : result.why === 'after-distress' ? 'win/after' : 'win/told'), problem: '', order, calm: null, codes };

  // --- one win ---
  const best = [...performances(world)].flatMap(([what, list]) => { const today = list.find((p) => p.day === day), before = list.filter((p) => p.day < day); return today && before.length >= 4 && today.value > Math.max(...before.map((p) => p.value)) * 1.005 ? [{ what, value: what.endsWith('speed') ? `${today.value.toFixed(1)} km/h` : `${Math.round(today.value)} kg` }] : []; })[0];
  const plan = world.plans.get(day)!, done = doneOf(blocks), finished = plan.blocks.filter((b) => !b.rest).map((b) => ({ b, m: done.filter((x) => x.activity === b.activity && x.subject === b.subject && (!b.sport || x.sport === b.sport)).reduce((s, x) => s + x.minutes, 0) })).filter((x) => x.m >= 0.8 * minutesOf(x.b) && /* "9 h of free time. That counts." would sound like a joke */ !(AREA[x.b.activity] === 'life' && x.m > 240)).sort((a, b) => world.weights[b.b.agent ?? 'life'] * b.b.weight - world.weights[a.b.agent ?? 'life'] * a.b.weight)[0];
  const useful = [...done].filter((b) => AREA[b.activity] && AREA[b.activity] !== 'life').sort((a, b) => b.minutes - a.minutes)[0], bad = g.value < 6;
  // On a low day, what I did all the same counts double for a coach.
  const low = world.all('mood').some((m) => m.day === day && m.value <= 2), task = low ? 'win/brave' : 'win/task';
  const taken = blocks.find((b) => b.activity === 'exam' && b.subject);
  /* a mock exam: the real one is still ahead */ const ahead = taken && !world.exams.some((e) => e.subject === taken.subject && e.day === day) && world.exams.some((e) => e.subject === taken.subject && e.day > day), win = taken ? speak('win', ahead ? 'win/mock' : 'win/exam', { what: SUBJECT_NAME[taken.subject!] }) : best ? speak('win', 'win/record', best) : !bad && g.objectives >= 0.98 && plan.blocks.length && !g.steps.some((s) => s.kind !== 'habit' && s.points < -0.4) ? speak('win', 'win/all') : finished ? speak('win', task, { what: nameOf({ activity: finished.b.activity, subject: finished.b.subject, sport: finished.b.sport ?? null }), minutes: duration(finished.m) }) : useful && useful.minutes >= 20 ? speak('win', task, { what: nameOf(useful), minutes: duration(useful.minutes) }) : !g.slips.length && !bad ? speak('win', 'win/clean') : speak('win', 'win/told');
  // --- one problem ---
  const worst = together(g.steps).filter((s) => s.points < -0.4).sort((a, b) => a.points - b.points)[0];
  const lost = worst ? { what: worst.kind === 'habit' ? habitName(world, worst.label) : worst.label, points: (Math.round(-worst.points * 10) / 10).toFixed(1) } : null;
  const problem = lost ? speak('problem', worst!.kind === 'habit' ? 'problem/habit' : /* "CS exam: done", then "CS did not happen": he would contradict himself */ taken && worst!.label === SUBJECT_NAME[taken.subject!] && !(worst!.done ?? 0) ? 'problem/look' : (worst!.done ?? 0) >= 0.2 || /* half an hour of guitar: "something you love did not happen" would be false */ (plan.blocks.some((b) => b.title === worst!.label && AREA[b.activity] === 'life') && done.some((x) => AREA[x.activity] === 'life')) ? 'problem/part' : 'problem/task', lost) : speak('problem', 'problem/none');
  return { day, result, blocks, win, problem: bad ? `${problem} ${say('bad-day', {}, day)}` : problem, order, calm: null, codes };
}

export interface WeekReport { from: Day; until: Day; grades: (number | null)[]; average: number | null; missing: number; minutes: Record<Agent, number>; before: Record<Agent, number>; verdicts: Record<Agent, AgentReport>; changed: string[]; conditions: { agent: Agent; why: string }[]; lines: string[] }
const told = (world: World, from: Day, until: Day) => world.days.filter((d) => d.told && d.day >= from && d.day <= until);
function areaMinutes(world: World, from: Day, until: Day): Record<Agent, number> {
  const out = { money: 0, job: 0, hercules: 0, life: 0 }; for (const d of told(world, from, until)) for (const b of d.blocks) { const a = AREA[b.activity]; if (a) out[a] += minutesOf(b); } return out;
}
/** `from`: the Monday of a week that is still running. Without it, the seven days that end with `until`. */
export function weekReport(world: World, until: Day, seed: string, from: Day = addDays(until, -6)): WeekReport {
  const days = Array.from({ length: daysBetween(from, until) + 1 }, (_, i) => addDays(from, i)), at = until === world.today ? world : new World(world.state, world.now, world.tz, addDays(until, 1));
  const grades = days.map((d) => gradeDay(world, d).grade?.shown ?? null), real = grades.filter((g) => g !== null), begun = world.days.find((d) => d.told)?.day ?? from, silent = days.filter((d) => !world.day(d)?.told), /* The days before I started are not days I forgot. */ missing = silent.filter((d) => d >= begun).length, minutes = areaMinutes(world, from, until), before = areaMinutes(world, addDays(from, -7), addDays(from, -1));
  const verdicts = Object.fromEntries(AGENTS.map((a) => [a, MINDS[a].assess(at, { from, until }, seed)])) as Record<Agent, AgentReport>, average = real.length ? mean(real) : null;
  const earlier = Array.from({ length: 7 }, (_, i) => gradeDay(world, addDays(from, -7 + i)).grade?.shown ?? null).filter((g) => g !== null), changed: string[] = [], daysBefore = told(world, addDays(from, -7), addDays(from, -1)).length, daysNow = days.length - silent.length;
  if (average !== null && earlier.length >= 3 && Math.abs(average - mean(earlier)) >= 0.5) changed.push(`Grade: ${mean(earlier).toFixed(1)} to ${average.toFixed(1)}.`);
  // Compared per told day, so a missing day never looks like laziness.
  if (daysBefore >= 3 && daysNow >= 3) for (const a of AGENTS) { const x = before[a] / daysBefore, y = minutes[a] / daysNow; if (Math.abs(y - x) >= 12 && Math.abs(y - x) >= 0.25 * Math.max(x, y)) changed.push(`${AGENT_NAME[a]}: ${duration(x)} to ${duration(y)} a day.`); }
  const seen = new Set<string>(), old = new Set(Array.from({ length: 7 }, (_, i) => world.plans.get(addDays(from, -7 + i))).flatMap((p) => p?.conditions ?? []).map((c) => `${c.agent}/${c.code}`)), /* the last word on each one: a pain told again moves its end */ conditions = days.flatMap((d) => world.plans.get(d)?.conditions ?? []).reverse().filter((c) => { const k = `${c.agent}/${c.code}`; if (seen.has(k) || old.has(k)) return false; seen.add(k); return true; }).filter((c) => /* "Exam tomorrow", said on Tuesday, is over on Sunday. */ c.until >= until).reverse().map((c) => ({ agent: c.agent, why: String(c.data.why ?? '') })).filter((c, i, l) => l.findIndex((x) => x.why === c.why) === i);
  return { from, until, grades, average, missing, minutes, before, verdicts, changed, conditions, lines: [average === null ? 'No grade this week.' : `Average: ${average.toFixed(1)}.`, ...(missing ? [`${plural(missing, 'day')} not told.`] : []), ...changed] };
}

export interface MonthReport { from: Day; until: Day; missing: number; trend: Record<Agent | 'grade', Trend>; records: string[]; progress: Record<Agent, string>; decision: { code: 'start' | 'sleep' | 'stop' | 'habit' | 'subject' | 'move' | 'fun' | 'dream' | 'less' | 'continue' | 'tell'; text: string } }
const trendOf = (points: readonly (readonly [number, number])[], small: number): Trend => { if (points.length < 6) return 'unknown'; const s = slope(points) * 28; return !Number.isFinite(s) ? 'unknown' : s > small ? 'up' : s < -small ? 'down' : 'flat'; };
export function monthReport(world: World, until: Day, seed: string): MonthReport {
  const from = addDays(until, -29), days = Array.from({ length: 30 }, (_, i) => addDays(from, i)), at = until === world.today ? world : new World(world.state, world.now, world.tz, addDays(until, 1)), list = told(world, from, until), missing = 30 - list.length;
  const grades = days.flatMap((d, i) => { const g = gradeDay(world, d).grade; return g ? [[i, g.shown] as const] : []; }), per = (a: Agent) => list.map((d) => [daysBetween(from, d.day), d.blocks.filter((b) => AREA[b.activity] === a).reduce((s, b) => s + minutesOf(b), 0)] as const);
  const trend = { grade: trendOf(grades, 1), job: trendOf(per('job'), 20), hercules: trendOf(per('hercules'), 10), money: trendOf(per('money'), 10), life: trendOf(per('life'), 20) }, records: string[] = [];
  const top = [...grades].sort((a, b) => b[1] - a[1])[0]; if (top) records.push(`Best day: ${top[1].toFixed(1)}, on ${days[top[0]]}.`);
  let run = 0, longest = 0; for (const d of days) { const x = world.day(d); if (!x?.told) continue; if (Object.entries(x.slips).some(([h, n]) => n > 0 && (world.severities[h] ?? 'minor') !== 'minor' && !world.habitOff(h))) run = 0; else longest = Math.max(longest, ++run); } if (longest >= 3) records.push(`${longest} told days in a row without a big slip.`);
  for (const [what, l] of performances(world)) { const mine = l.filter((p) => p.day >= from && p.day <= until), old = l.filter((p) => p.day < from); if (mine.length && old.length >= 3) { const m = Math.max(...mine.map((p) => p.value)); if (m > Math.max(...old.map((p) => p.value))) records.push(`${what[0]!.toUpperCase()}${what.slice(1)}: ${what.endsWith('speed') ? `${m.toFixed(1)} km/h` : `${Math.round(m)} kg`}.`); } }
  const v = verdict(at, seed), h = health(at), o = overview(at), f = fun(at), dream = dreams(at)[0], strength = [...performances(at).values()].map((p) => progress(p, until)).filter((x) => x !== null), /* "this month" is the month on the calendar, not the last 30 days */ gain = world.all('moneyEntry').filter((e) => e.day >= `${until.slice(0, 7)}-01` && e.day <= until).reduce((s, e) => s + (e.type === 'revenue' ? e.cents : -e.cents), 0);
  // The arrow says the same thing as the sentence beside it.
  if (strength.length) { const p = mean(strength); trend.hercules = p >= 1 ? 'up' : p <= -1 ? 'down' : 'flat'; }
  const gained = (a: string, b: string) => world.all('moneyEntry').filter((e) => e.day >= a && e.day <= b).reduce((s, e) => s + (e.type === 'revenue' ? e.cents : -e.cents), 0), now30 = gained(from, until), old30 = gained(addDays(from, -30), addDays(from, -1)); if (world.all('moneyEntry').some((e) => e.day < from)) trend.money = now30 - old30 > 1000 ? 'up' : now30 - old30 < -1000 ? 'down' : 'flat';
  const rated = v.subjects.filter((s) => s.forecast), on = rated.filter((s) => s.forecast!.chance >= 0.5).length;
  const next = world.exams.filter((e) => e.grade === null && e.day > world.today).sort((a, b) => (a.day < b.day ? -1 : 1))[0];
  const progressOf: Record<Agent, string> = {
    job: rated.length ? `${on} of ${plural(rated.length, 'subject')} on target.` : next ? `${SUBJECT_NAME[next.subject]} exam in ${plural(daysBetween(world.today, next.day), 'day')}.` : 'No exam in sight.', hercules: strength.length ? `Performance: ${mean(strength) >= 0 ? '+' : ''}${mean(strength).toFixed(1)}% a month.` : 'Not enough sessions with numbers yet.',
    money: `${euros(gain)} this month, ${euros(o.profit)} in all.`, life: dream ? `Next dream: ${dream.dream.title}.` : `${duration(f.real)} of fun in the last 7 days.`,
  };
  // --- one strategic decision, the most important first ---
  const average = grades.length ? mean(grades.map((g) => g[1])) : null, low = average !== null && (average < 10 || trend.grade === 'down'), counts = new Map<string, number>();
  for (const d of list) for (const [k, n] of Object.entries(d.slips)) if (n > 0 && !world.habitOff(k)) counts.set(k, (counts.get(k) ?? 0) + n);
  const habit = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0], perWeek = habit && list.length ? Math.round((7 * habit[1]) / list.length) : 0;
  const stop = world.businesses.map((b) => ({ b, s: stopSignal(at, b) })).find((x) => x.s), weakest = [...rated].filter((s) => s.forecast!.chance < 0.5).sort((a, b) => b.points - a.points)[0];
  // Somebody new has not forgotten the days before the first one.
  const first = world.days.find((d) => d.told)?.day, faithful = first !== undefined && first > from && list.length >= 0.7 * (daysBetween(first, until === world.today && !world.day(until)?.told ? addDays(until, -1) : until) + 1);
  const decision: MonthReport['decision'] = missing > 20 && faithful ? { code: 'start', text: `Good start: ${plural(list.length, 'day')} told. Keep the same hour every evening. From 10 days on, I decide with numbers.` } : missing > 20 ? { code: 'tell', text: `Only ${plural(30 - missing, 'day')} told. Decide one hour, every evening, to tell your day.` } : h.sleep !== null && h.sleep < 7 ? { code: 'sleep', text: `${h.sleep.toFixed(1)} h of sleep. Move your bedtime for the whole month.` } : stop ? { code: 'stop', text: stop.s! } : low && perWeek >= 3 ? { code: 'habit', text: `${habitName(world, habit![0])}: ${perWeek} times a week. This month, fight only that one.` } : weakest ? { code: 'subject', text: `${sayVerdict(weakest)} Give it the best hour of the day.` }
    : h.first.code === 'training' ? { code: 'move', text: 'Fix two training days, always the same.' } : f.week < f.needed ? { code: 'fun', text: 'One free evening a week, decided in advance.' } : dream ? { code: 'dream', text: `Put a date on ${dream.dream.title}.` } : low ? { code: 'less', text: 'The grades are low. For a month: one important thing a day, but every day.' } : { code: 'continue', text: 'It works. Change nothing.' };
  return { from, until, missing, trend, records, progress: progressOf, decision };
}
