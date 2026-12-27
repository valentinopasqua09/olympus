// The notifications: only Zeus speaks, at most 4 a day, never while I sleep. Each says what, how long, and why.
// The next 7 days are prepared in advance, so they arrive even if I do not open the app. They are prepared again each time something changes.
import { addDays, daysBetween, momentOf, type Day } from '../../core/day.ts';
import type { FieldsOf } from '../../core/model/kinds.ts';
import { minutesOf, World, type Block } from '../world.ts';
import { plural, clock, duration, SUBJECT_NAME } from '../words.ts';
import { busyOf, mainOf, planDay, rested, type Busy } from './plan.ts';
import { say } from './voice.ts';

export const MOST = 4, AHEAD = 7;
const APART = 40;
export interface Notice { at: number; day: Day; /** Minutes of my day. */ minute: number; code: 'morning' | 'task' | 'bed' | 'calm'; title: string; body: string; /** What it is about: once done, it is cancelled. */ about: { activity: string; subject: string | null; sport: string | null; minutes: number } | null }

/** The few moments of one day. `plan` is the plan of that day. */
export function noticesOf(world: World, day: Day, plan: FieldsOf<'plan'>, busy: readonly Busy[] = busyOf(world, day), /** When I have slept enough after a late night. */ up: number = rested(world, day)): Notice[] {
  const out: Notice[] = [], bed = plan.bed ?? world.me.bed, wake = Math.max(world.me.wake, up), in_ = (m: number) => busy.some((b) => (b.kind === 'class' || b.kind === 'exam' || b.kind === 'event') && m > b.start - 5 && m < b.end), early = busy.find((b) => b.kind !== 'meal')?.start ?? 9999;
  const add = (minute: number, code: Notice['code'], title: string, body: string, about: Notice['about'] = null) => { if (minute >= Math.min(wake, early - 40) + 5 && minute <= bed - 10 && !in_(minute) && out.length < MOST && out.every((n) => Math.abs(n.minute - minute) >= APART)) out.push({ at: momentOf(day, minute, world.tz), day, minute, code, title, body, about }); };
  const total = plan.blocks.reduce((s, b) => s + (b.rest ? 0 : minutesOf(b)), 0);
  if (plan.light) { add(Math.min(wake + 60, early - 20), 'calm', 'Rest today', total ? `You were not well. Only ${duration(total)} is planned, and it can wait.` : 'All day. Nothing else is asked. You were not well.'); return out; }
  // Bedtime first: it is the one that must always fit.
  const exam = world.exams.find((e) => e.day === addDays(day, 1)), first = plan.blocks.find((b) => !b.rest);
  add(bed - 30, 'bed', `Bed at ${clock(bed)}`, `${duration(30)} to slow down. ${exam ? say('bed/exam', { subject: SUBJECT_NAME[exam.subject], time: clock(bed) }, day) : 'A full night makes tomorrow easier.'}`);
  const main = plan.blocks.filter((b) => !b.rest && minutesOf(b) >= 15).map((b) => ({ b, advice: plan.advice.find((a) => a.title === b.title) })).filter((x) => x.advice).sort((a, b) => b.advice!.priority - a.advice!.priority || a.b.start - b.b.start);
  const top = mainOf(world, day, plan.blocks);
  const today = world.sittings(day)[0];
  if (today) add(Math.min(wake + 15, early - 20), 'morning', `${SUBJECT_NAME[today.subject]} exam today`, `${today.sure ? say('morning/exam', { subject: SUBJECT_NAME[today.subject], time: clock(today.start) }, day) : 'Eat well, take your time.'} ${total ? `The plan of the day: ${duration(total)}.` : 'Leave 10 min early.'}`);
  else if (first && top && [2, 3].some((i) => world.day(addDays(day, -i))?.distress)) add(Math.min(wake + 60, early - 20), 'morning', 'Good morning', `One thing is enough today: ${top.title.split(':')[0]!}, ${duration(minutesOf(top))}. The rest can wait.`); // the days after a dark evening: no list, no total
  else if (first && top) add(Math.max(Math.min(wake, early - 40) + 5, Math.min(wake + 15, early - 20, first.start - APART)), 'morning', 'Your day is ready', `${say('morning', { n: plural(plan.blocks.filter((b) => !b.rest).length, 'thing'), what: top.title.split(':')[0]!, time: clock(top.start) }, day)} ${duration(plan.blocks.reduce((s, b) => s + (b.rest ? 0 : minutesOf(b)), 0))} in total.`);
  for (const { b, advice } of main) add(b.start - 5, 'task', `${b.title}, ${duration(minutesOf(b))}`, say(advice!.code, advice!.data, day), { activity: b.activity, subject: b.subject, sport: b.sport ?? null, minutes: minutesOf(b) });
  return out.sort((a, b) => a.minute - b.minute);
}
/** Is it still worth sending? Not if it is past, already done, or about a day that changed. */
export function useful(world: World, n: Notice): boolean {
  if (n.at <= world.now) return false;
  const d = world.day(n.day); if (n.code === 'calm') return true;
  if (d?.distress || (d?.sick && n.code !== 'bed')) return false;
  if (n.code === 'bed') return d?.bed === null || d?.bed === undefined;
  if (n.code === 'morning') return !d?.told;
  const done = (d?.blocks ?? []).filter((b: Block) => b.activity === n.about!.activity && (!n.about!.subject || b.subject === n.about!.subject) && (!n.about!.sport || b.sport === n.about!.sport)).reduce((s, b) => s + minutesOf(b), 0);
  return done < 0.8 * n.about!.minutes;
}
/** Everything to send in the next 7 days, today included. The plans of the coming days are drafts: they will be made again. */
export function prepare(world: World, seed: string, from: Day = world.today): Notice[] {
  const out: Notice[] = [];
  for (let i = 0; i < AHEAD; i++) {
    const day = addDays(from, i), known = world.plans.get(day), view = day === world.today ? world : new World(world.state, world.now, world.tz, day), plan = known ?? planDay(view, day, seed).fields;
    out.push(...noticesOf(view, day, plan, busyOf(view, day), Math.max(rested(view, day), rested(world, day))));
  }
  return out.filter((n) => useful(world, n) && daysBetween(from, n.day) < AHEAD);
}
