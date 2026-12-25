// What I usually manage to do, and when. Learned from my own days: Zeus plans that, plus a small challenge.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { Activity } from '../../core/model/kinds.ts';
import { minutesOf, type DayRecord, type World } from '../world.ts';
import { clamp, mean, median, quantile } from '../stats.ts';
import { doneOf } from './grade.ts';

/** Tuned on training lives only. */
export const PACE = { school: 130, free: 200, weight: 5, challenge: 1.12, share: 0.6, most: 1.45, /** Minutes at most while I have told fewer than 5 days. */ unknown: 180, /** Minutes at most on the first days after being ill, or when I hardly tell anything any more. */ easy: 120, /** Small steps: whoever leaves the plan aside gets this many minutes, plus this many for each minute of the plan they really did in a day. */ small: 60, ramp: 3, /** In the week before an exam, this much more. */ exam: 60, /** A list nobody follows gets shorter: this many things, and this many more when all is done. */ few: 2, more: 6 };
export const USEFUL: readonly Activity[] = ['study', 'anki', 'sport', 'business'];
export const usefulMinutes = (d: DayRecord): number => doneOf(d.blocks).filter((b) => USEFUL.includes(b.activity)).reduce((s, b) => s + b.minutes, 0);

/** Share of the plan I really did that day (0-1), by minutes. null: no plan, or I did not tell. */
/** Minutes asked by the plan of a told day, and how many of them I did. */
export function kept(world: World, day: Day): { done: number; asked: number } | null {
  const d = world.day(day), plan = world.plans.get(day); if (!d?.told || !plan) return null;
  const asked = plan.blocks.filter((b) => !b.rest), total = asked.reduce((s, b) => s + minutesOf(b), 0); if (!total) return null;
  const pool = new Map<string, number>(), name = (b: { activity: Activity; subject: string | null; sport?: string | null }) => `${b.activity}/${b.subject ?? b.sport ?? ''}`;
  for (const b of doneOf(d.blocks)) pool.set(name(b), (pool.get(name(b)) ?? 0) + b.minutes);
  let done = 0; for (const b of asked) { const m = Math.min(minutesOf(b), pool.get(name(b)) ?? 0); done += m; pool.set(name(b), (pool.get(name(b)) ?? 0) - m); }
  return { done, asked: total };
}
export const completion = (world: World, day: Day): number | null => { const k = kept(world, day); return k && k.done / k.asked; };
/** I was ill: days since the last ill day, while I should still go gently. One easy day per ill day, 3 at most. No news since then: probably still ill, 4 days at most. */
export function easing(world: World, day: Day): { since: number; heard: boolean } | null {
  const ill: Day[] = []; for (let i = 10; i >= 1; i--) { const d = addDays(day, -i), f = world.day(d); if ((f?.told && f.sick) || world.period(d, 'sick')) ill.push(d); }
  const last = ill.at(-1); if (!last) return null;
  const since = daysBetween(last, day), heard = world.days.some((d) => (d.told && d.day > last && d.day < day) || (d.day === day && d.healed.includes('well')));
  return since <= (heard ? Math.min(3, ill.length) : 4) ? { since, heard } : null;
}
/** Useful minutes of my last 28 days, of the calendar: weeks of good health before a bad month prove nothing. After an ill day, no news means nothing done (4 days at most). Too few days told: the last ones I told, wherever they are. */
export function lately(world: World, day: Day): number[] {
  const out: number[] = []; let ill = 0;
  for (let i = 32; i >= 1; i--) { const f = world.day(addDays(day, -i)); ill = f?.told ? (f.sick ? 4 : 0) : ill; if (i <= 28 && f?.told) out.push(usefulMinutes(f)); else if (i <= 28 && ill > 0) out.push(0); if (!f?.told) ill--; }
  return out.length >= 5 ? out : world.last(90).slice(-28).map(usefulMinutes);
}
/** Fewer than 5 days told in the last 28, and I am not new: what Zeus knows of me is old. */
export const quiet = (world: World, day: Day): boolean => { let told = 0; for (let i = 1; i <= 28; i++) if (world.day(addDays(day, -i))?.told) told++; return told < 5 && [...world.plans.keys()].some((d) => d <= addDays(day, -14)); };
/** Minutes of real work I can do on a day like this one. Classes take energy, so school days are counted apart. */
export function capacity(world: World, day: Day): { minutes: number; usual: number; days: number; done: number | null } {
  const school = world.classesOn(day).length > 0, normal = world.last(42).filter((d) => !d.sick && !d.distress && !world.period(d.day, 'trip'));
  const like = normal.filter((d) => world.classesOn(d.day).length > 0 === school).slice(-16), other = normal.filter((d) => world.classesOn(d.day).length > 0 !== school).slice(-16);
  // First guess: most people, corrected by what I do on the other kind of day.
  const [guess, theirs] = school ? [PACE.school, PACE.free] : [PACE.free, PACE.school], pace = other.length ? (quantile(other.map(usefulMinutes), PACE.share) * other.length + theirs * PACE.weight) / (other.length + PACE.weight) / theirs : 1, first = guess * clamp(pace, 0.4, 1.1);
  const real = like.length ? quantile(like.map(usefulMinutes), PACE.share) : first, usual = (real * like.length + first * PACE.weight) / (like.length + PACE.weight);
  const shares = world.last(21).map((d) => completion(world, d.day)).filter((x) => x !== null), done = shares.length >= 4 ? mean(shares) : null;
  // Doing almost everything: a bit more. Doing half: ask for less, but never give up.
  const trust = done === null ? 1 : clamp(0.72 + 0.42 * done, 0.8, 1.12);
  // Whatever the day, never close to twice what I usually manage.
  // Six hours of my own business say nothing about the studies I leave aside every day: the ask starts small, and grows with what I do of it.
  const lines = world.last(14).map((d) => kept(world, d.day)).filter((k) => k !== null), soon = world.exams.some((e) => e.grade === null && e.day > day && e.day <= addDays(day, 7)), small = lines.length >= 6 ? PACE.small + PACE.ramp * mean(lines.map((k) => k.done)) + (soon ? PACE.exam : 0) : Infinity;
  // A day I did not tell is more often an empty day than a full one: one in three counts for nothing done.
  const heard = lately(world, day), since = world.last(28)[0]?.day, silent = since ? Math.max(0, daysBetween(since, day) - heard.length) : 0;
  // On a trip nearly nothing gets done, told or not: each of those days counts. And the fewer days I told, the more careful the ask.
  let away = 0; for (let i = 1; i <= 28; i++) { const d = addDays(day, -i); if (world.period(d, 'trip') && !world.day(d)?.told) away++; }
  const empty = away + Math.floor(Math.max(0, silent - away) / 3), sure = Math.min(1, 0.75 + heard.length / 56);
  const all = heard.length >= 5 ? [...heard, ...new Array<number>(empty).fill(0)] : heard, most = all.length >= 5 ? Math.max(110, PACE.most * sure * quantile(all, PACE.share) - 30) : PACE.unknown, top = Math.min(most, small, easing(world, day) || quiet(world, day) ? PACE.easy : Infinity); // the planner may go 30 minutes over
  return { minutes: clamp(usual * PACE.challenge * trust, 45, top), usual, days: like.length, done };
}
/** How many things in a day, from the share of my lists that I really do. */
export const thingsFor = (done: number | null): number => (done === null ? 7 : clamp(Math.round(PACE.few + PACE.more * done), 3, 7));
/** How long I usually do something, from the days when I said it. */
export const usualLength = (world: World) => (b: { activity: Activity; subject: string | null; sport: string | null }): number | null => {
  const l = world.last(60).flatMap((d) => d.blocks).filter((x) => x.activity === b.activity && x.subject === b.subject && x.sport === b.sport && !x.guessed).map(minutesOf);
  return l.length >= 4 ? median(l) : null;
};
/** When I really get up, compared with my target. */
export function usualWake(world: World): number {
  const l = world.last(21).map((d) => d.wake).filter((w) => w !== null), target = world.me.wake;
  return l.length >= 5 ? clamp(median(l), target - 60, target + 150) : target;
}
/** Hours of the day when I do what is planned: 1 = as usual. Morning, early afternoon, afternoon, evening. */
export function bestHours(world: World): number[] {
  return world.once('zeus/hours', () => {
    const at = (m: number) => (m < 720 ? 0 : m < 900 ? 1 : m < 1140 ? 2 : 3), did = [0, 0, 0, 0], asked = [0, 0, 0, 0];
    for (const d of world.last(60)) {
      const plan = world.plans.get(d.day); if (!plan) continue;
      for (const b of plan.blocks) {
        if (b.rest || !USEFUL.includes(b.activity)) continue;
        // I was in class at that hour: it says nothing about how well I work then.
        if (d.blocks.some((x) => (x.activity === 'class' || x.activity === 'exam') && Math.min(x.end, b.end) - Math.max(x.start, b.start) > 0.5 * (b.end - b.start))) continue;
        const hit = d.blocks.some((x) => x.activity === b.activity && (!b.subject || x.subject === b.subject) && x.start < b.end + 45 && x.end > b.start - 45);
        asked[at(b.start)]!++; did[at(b.start)]! += Number(hit);
      }
    }
    const all = (did.reduce((s, x) => s + x, 0) + 4) / (asked.reduce((s, x) => s + x, 0) + 8);
    return did.map((n, i) => clamp((n + 12 * all) / (asked[i]! + 12) / all, 0.6, 1.4));
  });
}
const CURVE: [number, number][] = [[420, 0.7], [540, 0.92], [630, 1], [720, 0.88], [810, 0.66], [870, 0.66], [960, 0.86], [1050, 0.9], [1140, 0.76], [1260, 0.55], [1350, 0.34], [1440, 0.15], [1680, 0.05]];
/** How good this minute is for hard work, 0-1. Shifted for people who live later. */
export function focusAt(world: World, minute: number): number {
  const shift = (world.me.wake - 480) * 0.6, m = minute - shift; let v = CURVE[0]![1];
  for (let i = 1; i < CURVE.length; i++) { const [a, x] = CURVE[i - 1]!, [b, y] = CURVE[i]!; if (m >= a && m <= b) { v = x + ((y - x) * (m - a)) / (b - a); break; } if (m > b) v = y; }
  return v * bestHours(world)[minute < 720 ? 0 : minute < 900 ? 1 : minute < 1140 ? 2 : 3]!;
}
/** When to go to bed tonight: my target, or earlier for a full night before what waits for me tomorrow. Never later. */
export function bedtime(world: World, day: Day): { bed: number; why: 'target' | 'early' | 'debt' | 'exam' } {
  const next = addDays(day, 1), first = [...world.classesOn(next).map((c) => c.start), ...world.exams.filter((e) => e.day === next && e.start !== null).map((e) => e.start!)].sort((a, b) => a - b)[0];
  const up = Math.min(world.me.wake, first === undefined ? 9999 : first - 65), need = 8 * 60 + 15, full = up + 1440 - need, exam = world.exams.some((e) => e.day === next), nights = shortNights(world, day);
  let bed = Math.min(world.me.bed, full), why: 'target' | 'early' | 'debt' | 'exam' = bed < world.me.bed ? (exam ? 'exam' : 'early') : 'target';
  if (nights >= 2) { bed -= 30; why = 'debt'; }
  return { bed: Math.max(bed, 20 * 60 + 30, up + 1440 - 10 * 60), why };
}
/** The last night I told. In the evening, the coming night is not known yet: the one before counts. */
export const lastNight = (world: World, day: Day): number | null => world.sleep(day) ?? world.sleep(addDays(day, -1));
/** Short nights in a row, ending with the last one I told. */
export const SHORT = 6.5;
export function shortNights(world: World, day: Day): number { let n = 0; for (let i = world.sleep(day) === null ? 1 : 0; i < 8; i++) { const h = world.sleep(addDays(day, -i)); if (h === null || h >= SHORT) break; n++; } return n; }
