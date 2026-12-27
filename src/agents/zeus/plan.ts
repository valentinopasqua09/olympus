// The plan of a day: the best use of my real free time, with the proposals of the four agents.
import { addDays, type Day } from '../../core/day.ts';
import type { Agent } from '../../core/model/kinds.ts';
import type { FieldsOf } from '../../core/model/kinds.ts';
import { minutesOf, type Plan, type World } from '../world.ts';
import { clamp } from '../stats.ts';
import { inForce, valueAt, type AgentMind, type Condition, type Proposal } from '../types.ts';
import { hercules } from '../hercules/hercules.ts';
import { job } from '../job/job.ts';
import { life } from '../life/life.ts';
import { money, stopSignal } from '../money/money.ts';
import { conditionsFor, lightDay } from './conditions.ts';
import { bedtime, capacity, thingsFor, focusAt, usualWake, USEFUL } from './habits.ts';
import { clock, SUBJECT_NAME } from '../words.ts';
import { solve, piecesOf, type Problem, type Task } from './solve.ts';

export const MINDS: Record<Agent, AgentMind> = { money, job, hercules, life };
/** What it is worth to keep my word, for the first thing announced. */
const PROMISE = 60;
/** What it is worth to do all of what I said I want to do. */
const WISH = 240;
export const STEP = 15, TRAVEL = 25, MEAL = 45;
export interface Busy { start: number; end: number; title: string; kind: 'class' | 'exam' | 'event' | 'meal' | 'travel' }
export type PlannedBlock = FieldsOf<'plan'>['blocks'][number];
export interface DayPlan { fields: FieldsOf<'plan'>; busy: Busy[]; proposals: Proposal[]; conditions: Condition[]; /** What the day brings, for tests. */ worth: number; capacity: number }

/** The one thing that counts most in a day: the exam of this week, then the heaviest line. A pastime only if there is nothing else. */
export function mainOf<B extends Pick<FieldsOf<'plan'>['blocks'][number], 'rest' | 'agent' | 'weight' | 'subject'>>(world: World, day: Day, blocks: readonly B[]): B | undefined {
  const soon = new Set(world.exams.filter((e) => e.day > day && e.day <= addDays(day, 7)).map((e) => e.subject)), lines = blocks.filter((b) => !b.rest), real = lines.filter((b) => b.agent !== 'life'), exam = real.filter((b) => b.subject && soon.has(b.subject));
  return (exam.length ? exam : real.length ? real : lines).reduce<B | undefined>((a, b) => (a && a.weight >= b.weight ? a : b), undefined);
}
/** What is already decided in a day: classes, exams, events, meals. */
export function busyOf(world: World, day: Day, done: readonly { start: number; end: number }[] = []): Busy[] {
  const out: Busy[] = [], free = (a: number, b: number) => out.every((x) => b <= x.start || a >= x.end) && done.every((x) => b <= x.start || a >= x.end);
  for (const e of world.sittings(day)) out.push({ start: e.start, end: e.start + 120, title: e.title, kind: 'exam' });
  for (const c of world.classesOn(day)) out.push({ start: c.start, end: c.end, title: c.title, kind: 'class' });
  const school = [...out];
  for (const e of world.all('fixedEvent')) if (e.day === day) out.push({ start: e.start, end: Math.max(e.end, e.start + 15), title: e.title, kind: 'event' });
  if (school.length) { const first = Math.min(...school.map((x) => x.start)), last = Math.max(...school.map((x) => x.end)); out.push({ start: first - TRAVEL, end: first, title: 'On the way', kind: 'travel' }, { start: last, end: last + TRAVEL, title: 'On the way', kind: 'travel' }); }
  for (const [title, at, until] of [['Lunch', world.me.lunch, world.me.lunch + 120], ['Dinner', world.me.dinner, world.me.dinner + 120]] as const) for (let t = at; t <= until; t += 5) if (free(t, t + MEAL)) { out.push({ start: t, end: t + MEAL, title, kind: 'meal' }); break; }
  return out.sort((a, b) => a.start - b.start);
}
const atSchool = (busy: readonly Busy[], m: number): boolean => { const s = busy.filter((b) => b.kind === 'class' || b.kind === 'exam'); return s.length > 0 && m > Math.min(...s.map((b) => b.start)) && m < Math.max(...s.map((b) => b.end)); };

/** Which proposals are worth looking at: everything that could enter the day. */
function shortlist(proposals: readonly Proposal[], weights: Record<Agent, number>): Proposal[] {
  const score = (p: Proposal) => weights[p.agent] * valueAt(p, p.minutes.ideal), sorted = [...proposals].sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1)), out: Proposal[] = [], count = new Map<string, number>();
  for (const p of sorted) { const kind = `${p.agent}/${p.what.activity}`, n = count.get(kind) ?? 0; if (n >= (p.what.activity === 'study' ? 5 : 2)) continue; count.set(kind, n + 1); out.push(p); if (out.length === 13) break; }
  return out;
}
/** An exam of today. `again`: the same subject has another exam within ten days, so work on it goes on after this one. */
interface Sat { subject: string; start: number; again: boolean }
const satOn = (world: World, day: Day): Sat[] => world.sittings(day).map((e) => ({ subject: e.subject, start: e.start, again: world.exams.some((x) => x.subject === e.subject && x.grade === null && x.day > day && x.day <= addDays(day, 10)) }));
/** From this hour on, an exam leaves time in the morning for one last look at its own notes. */
const LAST_LOOK = 780;
/** The day of an exam: before it, nothing else exists. An afternoon exam leaves one last look at its own notes. After it, that subject rests. */
function onExamDay(sat: readonly Sat[], proposals: Proposal[]): Proposal[] {
  return proposals.flatMap((p) => {
    const mine = sat.filter((e) => p.id === `job/${e.subject}`); if (!mine.length) return [p]; const later = mine.find((e) => e.start >= LAST_LOOK);
    if (!later) return [p]; // `barred` keeps it out
    return [{ ...p, minutes: { min: Math.min(p.minutes.min, 30), ideal: Math.min(p.minutes.ideal, 45), max: Math.min(p.minutes.max, later.again ? p.minutes.max : 60) }, reason: { code: 'job/last-look', data: { subject: SUBJECT_NAME[later.subject as keyof typeof SUBJECT_NAME], time: clock(later.start) } } }];
  });
}
const barred = (sat: readonly Sat[], p: Proposal, t: number): boolean => {
  if (p.what.rest) return false; const mine = sat.filter((e) => p.id === `job/${e.subject}`);
  if (sat.some((e) => t < e.start)) return !mine.some((e) => e.start >= LAST_LOOK && t < e.start);
  return mine.some((e) => !e.again);
};
const groupOf = (p: Proposal): string | null => (p.tags.includes('fun') ? 'fun' : p.what.rest || p.tags.includes('sport') ? 'body' : p.what.activity === 'anki' ? p.id : p.tags.includes('dream') ? p.id : null);

export function problemOf(world: World, day: Day, busy: readonly Busy[], proposals: readonly Proposal[], conditions: readonly Condition[], from: number, bed: number, room: number): Problem {
  const slots: number[] = [], until = bed - 30;
  for (let t = Math.ceil(from / STEP) * STEP; t + STEP <= until; t += STEP) if (busy.every((b) => t + STEP <= b.start || t >= b.end)) slots.push(t);
  const meals = busy.filter((b) => b.kind === 'meal'), focus = slots.map((t) => focusAt(world, t + STEP / 2)), school = slots.map((t) => atSchool(busy, t));
  const sat = satOn(world, day), tasks = proposals.map((p): Task => {
    const windows = inForce(conditions, p.agent, day).filter((c) => c.kind === 'blockedWindow'), sport = p.tags.includes('sport'), fun = p.tags.includes('fun'), quiet = p.what.activity === 'study' || p.what.activity === 'anki', least = Math.min(p.minutes.max, Math.max(STEP, Math.ceil(p.minutes.min / STEP) * STEP));
    const fit = slots.map((t, i) => {
      if (sat.length && barred(sat, p, t)) return 0;
      if (windows.some((w) => t + STEP > w.params.start! && t < w.params.end!)) return 0;
      if (school[i] && !quiet) return 0; // between two classes: only what fits on a table
      if (sport) { if (t + STEP > bed - 90 || t < world.me.wake + 30) return 0; const after = Math.min(999, ...meals.filter((m) => m.end <= t).map((m) => t - m.end)); return after < 60 ? 0 : t >= 990 && t <= 1200 ? 1 : 0.85; }
      if (fun) return t >= 1080 ? 1 : t >= 840 ? 0.8 : 0.5; // work first, then freedom without guilt
      if (p.what.rest) return t >= 1080 ? 1 : 0.8;
      if (p.what.activity === 'business' && (t < 540 || t >= 1260)) return 0.3;
      return Math.max(0.05, focus[i]!);
    });
    const w = world.weights[p.agent];
    return { id: p.id, agent: p.agent, group: groupOf(p), work: USEFUL.includes(p.what.activity), energy: p.what.activity === 'sport' ? 'medium' : p.energy, min: least, max: Math.max(least, Math.floor(p.minutes.max / STEP) * STEP), value: p.value.map(([m, v]) => [m, v * w] as const), fit };
  });
  const most: Problem['most'] = {}, minimum: Problem['least'] = {};
  for (const a of ['money', 'job', 'hercules', 'life'] as const) for (const c of inForce(conditions, a, day)) {
    if (c.kind === 'maxMinutes' && !c.params.tag) most[a] = Math.min(most[a] ?? Infinity, c.params.minutes!);
    if (c.kind === 'minMinutes') minimum[a] = Math.max(minimum[a] ?? 0, c.params.minutes!);
  }
  return { step: STEP, slots, tasks, capacity: room, most, least: minimum };
}

/** Plans a day. `from`: replan only what is left of it, knowing what is already done. */
/** What the plan rests on. If it changes during the night, the plan is made again; if not, the evening's word is kept. */
export function basisOf(world: World, day: Day): string {
  const soon = addDays(day, 6);
  return [conditionsFor(world, day).map((c) => `${c.agent}/${c.kind}/${c.code}`).sort(), busyOf(world, day).map((b) => [b.start, b.end]), world.exams.filter((e) => e.day > day && e.day <= soon).map((e) => e.key), world.all('studyTask').filter((t) => (!t.done || (t.doneOn !== null && t.doneOn >= day)) && t.due && t.due > day && t.due <= soon).map((t) => t.key).sort(), world.businesses.filter((b) => b.status === 'active').map((b) => b.key).sort()].map((x) => hash(JSON.stringify(x))).join('.');
}
/** Why the plan is not the one of the evening before: said to me, so a broken promise is never a mystery. Same order as `basisOf`. */
const CHANGES = ['your body comes first', 'a new appointment', 'a new exam', 'new homework', 'a business changed'] as const;
/** Orders that change a day already started: my health, my sleep, an exam. A quest I tick must never move the others. */
const BODY = /^(sick|distress|pain|short-night)/, URGENT = /^(sick|distress|pain|short-night|exam)/;
/** What is different since this plan was made. My health first, then the new thing itself, and only then what follows from it. */
function reason(world: World, day: Day, given: Plan, urgent: boolean): string | null {
  const now = basisOf(world, day).split('.'), old = given.basis.split('.'), all = conditionsFor(world, day).filter((c) => day >= c.from && day <= c.until);
  const differs = (which: RegExp) => { const names = (l: readonly { agent: string; kind: string; code: string }[]) => l.filter((c) => which.test(c.code)).map((c) => `${c.agent}/${c.kind}/${c.code}`).sort().join(); return names(all) !== names(given.conditions); };
  return differs(BODY) ? CHANGES[0] : CHANGES.find((_, i) => i > 0 && now[i] !== old[i]) ?? ((urgent ? differs(URGENT) : now[0] !== old[0]) ? CHANGES[0] : null);
}
/** Is the plan I have still right for the hours left? If not, why. */
export const whyChange = (world: World, given: Plan): string | null => reason(world, given.day, given, true);
/** The plan of a day that starts: the one I received the evening before, if it still holds. */
export function morningPlan(world: World, day: Day, seed: string): DayPlan | null {
  const given = world.plans.get(day);
  return given && given.basis === basisOf(world, day) ? null : planDay(world, day, seed, given ? { promised: given } : {});
}
const hash = (s: string): string => { let a = 7, b = 11; for (let i = 0; i < s.length; i++) { a = (Math.imul(a, 31) + s.charCodeAt(i)) >>> 0; b = (Math.imul(b, 37) + s.charCodeAt(i)) >>> 0; } return `${a.toString(36)}${b.toString(36)}`; };
/** The very first plan, made late in the day: a new person starts with a win, not with a wall. */
const FIRST = { things: 2, minutes: 60 };
const firstEvening = (world: World, day: Day, from: number | undefined): boolean => from !== undefined && from >= 900 && !world.days.some((d) => d.told && d.day < day);
/** I went to bed late: nothing is planned before I have slept as long as my own target gives me (8 hours at most), and never later than noon. */
export function rested(world: World, day: Day): number {
  // No hour of bed told: still, I was not in bed while I was out, nor while I was writing at 1:30.
  const night = world.day(addDays(day, -1)), up = Math.max(night?.bed ?? 0, ...(night?.bed == null ? (night?.blocks ?? []).map((b) => b.end) : []), night?.bed == null && world.today === addDays(day, -1) ? world.minute : 0); if (!up) return 0;
  const bed = up;
  return Math.min(720, bed - 1440 + Math.min(480, world.me.wake + 1440 - world.me.bed));
}
/** The business that no plan has named for too long. Not in the two days before an exam, and never one that Money tells me to stop. */
export function forgotten(world: World, day: Day, before: readonly { activity: string }[] = []): string | null {
  if (!world.weights.money || before.some((b) => b.activity === 'business') || world.exams.some((e) => e.grade === null && e.day >= day && e.day <= addDays(day, 2))) return null;
  const active = world.businesses.filter((b) => b.status === 'active' && !stopSignal(world, b)); if (!active.length) return null;
  const told = world.days.filter((d) => d.told && d.day < day && d.day >= addDays(day, -14)), mine = told.reduce((s, d) => s + d.blocks.filter((b) => b.activity === 'business').reduce((k, b) => k + minutesOf(b), 0), 0) / Math.max(1, told.length);
  const gap = told.length >= 5 && mine >= 60 ? 3 : 7, plans = [...world.plans.values()].filter((p) => p.day < day), first = plans.map((p) => p.day).sort()[0]; if (!first || first > addDays(day, -gap)) return null;
  if (plans.some((p) => p.day > addDays(day, -gap) && p.blocks.some((b) => b.agent === 'money'))) return null;
  const worked = (id: string) => told.reduce((s, d) => s + d.blocks.filter((b) => b.business === id).reduce((k, b) => k + minutesOf(b), 0), 0);
  return `money/${[...active].sort((a, b) => worked(b.key) - worked(a.key) || (a.key < b.key ? -1 : 1))[0]!.key}`;
}
export function planDay(world: World, day: Day, seed: string, options: { from?: number; now?: number; /** What I was told the evening before. */ promised?: Plan } = {}): DayPlan {
  const conditions = conditionsFor(world, day), light = lightDay(world, day), bed = bedtime(world, day).bed, before = options.from === undefined ? [] : (world.day(day)?.blocks ?? []);
  const busy = busyOf(world, day, before), start = options.from ?? Math.max(world.me.wake, usualWake(world), rested(world, day)) + 30, room = capacity(world, day);
  const did = before.filter((b) => USEFUL.includes(b.activity)).reduce((s, b) => s + minutesOf(b), 0), trip = world.period(day, 'trip');
  const promise = new Map<string, number>(), basis = basisOf(world, day);
  let proposals = (['job', 'hercules', 'money', 'life'] as const).flatMap((a) => MINDS[a].propose(world, conditions, seed));
  if (before.some((b) => b.activity === 'sport')) proposals = proposals.filter((p) => !p.tags.includes('sport')); // one training a day is enough
  const very1st = firstEvening(world, day, options.from); if (very1st && proposals.some((p) => USEFUL.includes(p.what.activity))) proposals = proposals.filter((p) => p.agent !== 'life'); // no friend can be asked an hour before
  // On a trip, only the subject of an exam that is close, and homework. Nobody studies waves on a beach, 18 days before the exam.
  if (trip) proposals = proposals.filter((p) => p.agent !== 'job' || p.id.startsWith('job/task') || world.exams.some((e) => e.grade === null && e.subject === p.what.subject && e.day >= day && e.day <= addDays(day, 10)));
  if (trip) proposals = proposals.filter((p) => p.agent !== 'money' && !(p.agent === 'hercules' && ['gym', 'swimming', 'climbing'].includes(p.what.sport ?? '')));
  // What was announced keeps its name, and the first thing announced stays if it still makes sense.
  if (options.promised) { const dreams = world.all('dream'), ofDream = (title: string): boolean => dreams.some((d) => title.startsWith(`${d.title}: `)), said = options.promised.blocks, first = said.find((b) => !b.rest && b.agent !== 'life') ?? said.find((b) => !b.rest); proposals = proposals.map((p) => { const b = said.find((x) => x.agent === p.agent && x.activity === p.what.activity && x.subject === p.what.subject && x.business === p.what.business && (x.sport ?? null) === p.what.sport && x.action === p.what.action && /* the step of a dream is not my free evening */ p.id.startsWith('life/dream') === ofDream(x.title) && p.id.startsWith('job/task') === (x.concepts.length === 0 && x.activity === 'study' && x.title === p.title)); return !b ? p : { ...p, title: b.title, what: { ...p.what, concepts: b.concepts }, }; }); if (first) for (const p of proposals) if (p.title === first.title && p.agent === first.agent) promise.set(p.id, PROMISE); }
  // The eve of an exam: that subject first, before anything announced.
  const eve = world.exams.filter((e) => e.day === addDays(day, 1) && e.grade === null).map((e) => `job/${e.subject}`);
  // Free time on such an evening is really free: offered, never owed, and missing it can never cost a point. A dream can wait one day.
  if (eve.length || light) proposals = proposals.filter((p) => !p.tags.includes('dream')).map((p) => (p.tags.includes('fun') ? { ...p, what: { ...p.what, rest: true } } : p));
  if (eve.length && !light) { promise.clear(); for (const id of eve) promise.set(id, 2 * PROMISE); }
  // Three days or less before an exam: a session on it, unless I did one already today. The subject that brings a little more elsewhere can wait.
  else if (!light && !world.exams.some((e) => e.day === day)) for (const e of world.exams) if (e.grade === null && e.day > day && e.day <= addDays(day, 3) && !before.some((b) => b.activity === 'study' && b.subject === e.subject && minutesOf(b) >= 25)) { promise.set(`job/${e.subject}`, 1.5 * PROMISE); break; } // more than what was announced yesterday: a moved exam wins
  // A business I run is never forgotten for more than a week, or three days when I work on it nearly every day.
  if (!light && !trip && !eve.length) { const left = forgotten(world, day, before); if (left) promise.set(left, PROMISE); }
  // The day of an exam. After "What was announced", so an old promise never comes back before it.
  const sat = satOn(world, day); if (sat.length) { proposals = onExamDay(sat, proposals); for (const e of sat) if (e.start >= LAST_LOOK) promise.set(`job/${e.subject}`, PROMISE); }
  // "Tomorrow I want to do 3h of CS": my own word, up to 4 hours. Health and exams still decide first.
  const wished = new Map<string, number>(); if (!light && !trip) for (const x of world.day(addDays(day, -1))?.wishes ?? []) for (const p of proposals) if (!p.what.rest && p.what.activity === x.activity && p.what.subject === x.subject && (x.sport === null || p.what.sport === x.sport) && (x.subject !== null || x.sport !== null || x.activity === 'business') && (!eve.length || eve.includes(p.id) || p.agent !== 'job') && !wished.has(p.id)) { wished.set(p.id, Math.min(/* A limit on this business stays a limit. */ ...conditions.flatMap((c) => (c.kind === 'maxMinutes' && c.agent === p.agent && c.params.tag && c.params.tag === p.what.business ? [c.params.minutes!] : [])), p.what.activity === 'sport' ? p.minutes.max : 240, x.minutes ?? p.minutes.ideal)); break; }
  proposals = proposals.map((p) => { const goal = wished.get(p.id); if (!goal) return p; const max = Math.max(p.minutes.max, goal), points = [...new Set([...p.value.map(([m]) => m), goal, max])].sort((a, b) => a - b); return { ...p, minutes: { ...p.minutes, max }, value: points.map((m): [number, number] => [m, valueAt(p, m) + WISH * Math.min(1, m / goal)]) }; });
  // A travel day or an exam day asks for less.
  const today = (very1st ? Math.min(room.minutes, FIRST.minutes) : room.minutes) * (trip ? 0.35 : light ? 0.2 : busy.some((b) => b.kind === 'exam') ? 0.7 : 1), valued = proposals.map((p) => (promise.has(p.id) ? { ...p, value: p.value.map(([m, v]) => [m, v + promise.get(p.id)!] as [number, number]) } : p)), problem: Problem = { things: very1st ? FIRST.things : thingsFor(room.done), ...problemOf(world, day, busy, shortlist(valued, world.weights), conditions, start, bed, clamp(Math.max(today, ...wished.values()) - did, 0, 900)) }, best = solve(problem);
  const byId = new Map(proposals.map((p) => [p.id, p])), totals = new Map<string, number>(), pieces = piecesOf(problem, best.day);
  for (const x of pieces) totals.set(problem.tasks[x.task]!.id, (totals.get(problem.tasks[x.task]!.id) ?? 0) + (x.to - x.from) * STEP);
  const blocks = pieces.map((x): PlannedBlock => {
    const p = byId.get(problem.tasks[x.task]!.id)!, minutes = (x.to - x.from) * STEP, all = totals.get(p.id)!, from = problem.slots[x.from]!;
    return { start: from, end: from + minutes, agent: p.agent, title: p.title, activity: p.what.activity, subject: p.what.subject, sport: p.what.sport, business: p.what.business, part: p.what.part, action: p.what.action, concepts: p.what.concepts, weight: Math.round(((valueAt(p, all) * minutes) / all) * 100) / 100, rest: p.what.rest };
  });
  // Advice: the few things that count the most today, one line each.
  const ranked = [...totals].map(([id, minutes]) => ({ p: byId.get(id)!, minutes, v: valueAt(byId.get(id)!, minutes) * world.weights[byId.get(id)!.agent] })).filter((x) => !x.p.what.rest || x.p.agent === 'hercules').sort((a, b) => b.v - a.v || (a.p.id < b.p.id ? -1 : 1)).slice(0, 4);
  const advice = ranked.map(({ p, minutes, v }): FieldsOf<'plan'>['advice'][number] => ({ agent: p.agent, title: p.title, priority: clamp(Math.round((5 * v) / ranked[0]!.v), 1, 5), activity: p.what.activity, subject: p.what.subject, sport: p.what.sport, minutes, code: p.reason.code, data: p.reason.data }));
  return {
    busy, proposals, conditions, worth: best.worth, capacity: problem.capacity,
    fields: { day, madeAt: options.now ?? world.now, blocks, advice, conditions: conditions.filter((c) => day >= c.from && day <= c.until).map((c) => ({ agent: c.agent, kind: c.kind, from: c.from, until: c.until, code: c.code, data: { ...c.data, why: c.why, ...Object.fromEntries(Object.entries(c.params).filter(([, v]) => v !== undefined)) } as Record<string, string | number> })), bed, light: light !== null, basis, changed: options.promised ? reason(world, day, options.promised, false) ?? '' : '' },
  };
}
/** I am late or the day changed: a new plan for the hours that are left. What is done stays done. */
export const replan = (world: World, seed: string): DayPlan => planDay(world, world.today, seed, { from: Math.max(world.minute + 5, world.me.wake) });
