// What Zeus imposes on the four agents: from when, until when, and why, in plain words.
// When two of them disagree, the lower rank stays (1 health, 2 sleep, 3 exams, 4 everything else).
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { Agent } from '../../core/model/kinds.ts';
import type { World } from '../world.ts';
import type { Condition, ConditionKind, Data } from '../types.ts';
import { dayName, duration, plural, SUBJECT_NAME } from '../words.ts';
import { bodyOf } from '../hercules/body.ts';
import { SPORTS } from '../hercules/sports.ts';
import { painful, soreOf } from '../hercules/hercules.ts';
import { fun, mood } from '../life/life.ts';
import { stopSignal } from '../money/money.ts';
import { minutesOf } from '../world.ts';
import { easing, lastNight, shortNights } from './habits.ts';

const make = (agent: Agent, kind: ConditionKind, params: Condition['params'], from: Day, until: Day, rank: Condition['rank'], code: string, data: Data, why: string): Condition => ({ agent, kind, params, from, until, rank, code, data, why });
/** Yesterday I was ill or in distress, or I said I am ill: a light day. "Better now": the gentle restart begins. */
export const lightDay = (world: World, day: Day): 'sick' | 'distress' | null => { const before = world.day(addDays(day, -1)), now = world.day(day); return now?.distress || before?.distress ? 'distress' : now?.sick || (before?.sick && !before.healed.includes('well') && !now?.healed.includes('well')) || world.period(day, 'sick') ? 'sick' : null; };

export function conditionsFor(world: World, day: Day = world.today): Condition[] {
  const out: Condition[] = [], light = lightDay(world, day), body = bodyOf(world);
  // --- 1. health ---
  if (light) {
    const why = light === 'sick' ? 'You are ill. Rest comes first.' : 'Hard moment. Today stays light.';
    // After a dark evening nobody owes any work, unless an exam is one or two days away: then 30 minutes make the fear smaller.
    const work = light === 'distress' && !world.exams.some((e) => e.grade === null && e.day > day && e.day <= addDays(day, 2)) ? 0 : 30;
    out.push(make('hercules', 'requireRest', {}, day, day, 1, `${light}/rest`, {}, why), make('money', 'maxMinutes', { minutes: 0 }, day, day, 1, `${light}/money`, {}, why), make('job', 'maxMinutes', { minutes: work }, day, day, 1, `${light}/job`, { minutes: work }, why));
  }
  const ease = light ? null : easing(world, day);
  if (ease) out.push(make('hercules', 'maxMinutes', { minutes: 30 }, day, day, 1, 'sick/easy', { days: ease.since }, ease.heard ? 'You were ill. Start again gently: a short day, 30 min of easy sport at most.' : 'Ill, and no news since. A short day, 30 min of easy sport at most.'));
  for (const p of world.stops(day)) {
    const until = daysBetween(day, p.until) > 6 ? p.until.split('-').reverse().slice(0, 2).join('/') : dayName(p.until), sport = SPORTS[p.title]?.name;
    out.push(sport ? make('hercules', 'forbidTag', { tag: `sport:${p.title}` }, day, p.until, 1, 'doctor/sport', { sport, until }, `Your doctor said no ${sport.toLowerCase()} until ${until}.`) : make('hercules', 'requireRest', {}, day, p.until, 1, 'doctor', { until }, `Your doctor said no sport until ${until}.`));
  }
  const pain = painful(world);
  if (pain.words.length) {
    const last = world.days.filter((d) => soreOf(world, d).length && d.day <= day).at(-1)!.day, until = addDays(last, 7), first = world.days.find((d) => d.day >= addDays(last, -6) && soreOf(world, d).length)!.day;
    if (until >= day) for (const m of pain.muscles) out.push(make('hercules', 'forbidTag', { tag: `muscle:${m}` }, first, until, 1, 'pain', { where: pain.words.join(', '), muscle: m }, `Pain: ${pain.words.join(', ')}. No ${pain.muscles.join(', ')} until ${dayName(until)}. See a doctor if it stays.`));
  }
  if (body.jump > 1.6 && body.weekLoad > 1200) out.push(make('hercules', 'maxMinutes', { minutes: 40 }, day, addDays(day, 1), 1, 'load-jump', { jump: body.jump.toFixed(1) }, `${body.jump.toFixed(1)} times your usual week of training. 40 min at most.`));
  // --- 2. sleep ---
  const nights = shortNights(world, day);
  if (nights >= 2) {
    out.push(make('hercules', 'requireRest', {}, day, day, 2, 'short-nights', { nights }, `${plural(nights, 'short night')} in a row. Recovery only today.`));
    for (const a of ['job', 'money'] as const) out.push(make(a, 'blockedWindow', { start: 21 * 60, end: 28 * 60 }, day, day, 2, 'short-nights/evening', { nights }, `${plural(nights, 'short night')} in a row. No work after 21:00.`));
  }
  const slept = lastNight(world, day);
  if (nights === 1 && slept !== null && slept < 6) for (const a of ['job', 'money', 'hercules'] as const) out.push(make(a, 'blockedWindow', { start: 22 * 60, end: 28 * 60 }, day, day, 2, 'short-night/evening', { hours: slept.toFixed(1) }, `${slept.toFixed(1)} h of sleep. No work and no sport after 22:00.`));
  // --- 3. exams ---
  const next = world.exams.filter((e) => e.day > day && e.grade === null && daysBetween(day, e.day) <= 5)[0];
  if (next) {
    const name = SUBJECT_NAME[next.subject], left = daysBetween(day, next.day);
    out.push(make('money', 'maxMinutes', { minutes: 30 }, addDays(next.day, -5), addDays(next.day, -1), 3, 'exam/money', { subject: name, days: left }, `${name} exam ${left === 1 ? 'tomorrow' : `in ${plural(left, 'day')}`}. Money: 30 min a day at most.`));
    if (left === 1) out.push(make('hercules', 'maxMinutes', { minutes: 45 }, day, day, 3, 'exam/sport', { subject: name }, `${name} exam tomorrow. Light sport only.`));
  }
  // --- 4. the rest ---
  const f = fun(world), last = world.last(7), study = last.length ? last.reduce((s, d) => s + d.blocks.filter((b) => b.activity === 'study').reduce((a, b) => a + minutesOf(b), 0), 0) / last.length : 0;
  /** The eve of an exam, or a light day: free time is offered, so no order asks for it. */ const calm = Boolean(light) || world.exams.some((e) => e.grade === null && e.day === addDays(day, 1));
  if (calm) { /* nothing to order */ }
  else if (f.since >= 10) out.push(make('life', 'minMinutes', { minutes: 60 }, day, addDays(day, 2), 4, 'no-fun', { days: f.since }, `${f.since} days without fun. At least 1 h for you.`));
  else if (f.days >= 4 && f.needed > 0 && f.week < f.needed) out.push(make('life', 'minMinutes', { minutes: Math.min(90, Math.max(30, Math.round((f.needed - f.week) / 2 / 5) * 5)) }, day, addDays(day, 1), 4, 'week-fun', { done: duration(f.real), wanted: duration(f.needed) }, `${duration(f.real)} of fun in ${f.days} days told, you want ${duration(f.needed)} a week.`));
  const m = mood(world);
  if (last.length >= 5 && study > 300 && (m.low >= 2 || (m.last !== null && m.last < 2.6))) out.push(make('job', 'maxMinutes', { minutes: 240 }, day, addDays(day, 2), 1, 'overwork', { hours: Math.round(study / 60) }, `${Math.round(study / 60)} h of study a day and a low mood. 4 h at most.`));
  for (const b of world.businesses) if (b.status === 'active' && stopSignal(world, b)) out.push(make('money', 'maxMinutes', { minutes: 45, tag: b.key }, day, addDays(day, 6), 4, 'stop', { business: b.title }, `${b.title} gives nothing back. 45 min a day at most until it does.`));
  return settle(out);
}
/** Removes the orders that a more important one makes impossible. */
export function settle(all: readonly Condition[]): Condition[] {
  const sorted = [...all].sort((a, b) => a.rank - b.rank), kept: Condition[] = [], meet = (a: Condition, b: Condition) => a.from <= b.until && b.from <= a.until;
  for (const c of sorted) {
    const against = kept.some((k) => k.agent === c.agent && meet(k, c) && ((c.kind === 'minMinutes' && (k.kind === 'requireRest' || (k.kind === 'maxMinutes' && !k.params.tag && k.params.minutes! < c.params.minutes!))) || (k.kind === 'minMinutes' && (c.kind === 'requireRest' || (c.kind === 'maxMinutes' && !c.params.tag && c.params.minutes! < k.params.minutes!)))));
    const same = kept.some((k) => k.agent === c.agent && k.kind === c.kind && k.params.tag === c.params.tag && k.from === c.from && k.until === c.until && (k.params.minutes ?? 0) === (c.params.minutes ?? 0) && k.params.start === c.params.start);
    if (!against && !same) kept.push(c);
  }
  return kept;
}
