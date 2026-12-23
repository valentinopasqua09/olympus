// The judge knows the hidden truth. The app never sees this file (tests/sim/wall.test.ts).
import { daysBetween } from '../src/core/day.ts';
import { SUBJECTS, type Activity, type Subject } from '../src/core/model/kinds.ts';
import type { GuidanceItem, Life, TrueDay } from './life.ts';
import type { Person } from './people.ts';
import { P } from './params.ts';

/** Expected grade of an exam for what is known, without luck. */
const gradeFor = (known: number): number => 20 * (P.examFloor + (1 - P.examFloor) * known ** P.examHardness);
/** For each subject: the true points one more hour tonight would add to the coming exams, used in the best way. Null: no exam in sight.
 *  Every split of the hour between topics is tried, in pieces of 20 minutes. The time given to one topic is one session, as in a real evening (DECISIONS.md D67). */
export function trueGains(life: Life, minutes = 60, horizon = 60): Partial<Record<Subject, number>> {
  const day = life.today, i = life.history.length, time = i + 0.75, out: Partial<Record<Subject, number>> = {}, mind = life.mind, pieces = Math.round(minutes / 20);
  const concepts = new Map(life.year.concepts.map((c) => [c.id, c]));
  for (const subject of SUBJECTS) {
    const exams = life.year.exams.filter((e) => e.subject === subject && e.day > day && e.knownFrom <= day && daysBetween(day, e.day) <= horizon);
    if (!exams.length) continue;
    const ids = [...new Set(exams.flatMap((e) => e.concepts))].filter((id) => concepts.get(id)!.taughtOn <= day), at = exams.map((e) => i + daysBetween(day, e.day) + e.start / 1440);
    const weight = exams.map((e) => e.concepts.reduce((s, id) => s + concepts.get(id)!.importance, 0)), base = exams.map((e, x) => e.concepts.reduce((s, id) => s + concepts.get(id)!.importance * mind.mastery(id, at[x]!), 0) / weight[x]!);
    const points = (known: readonly number[]) => known.reduce((s, k, x) => s + exams[x]!.coefficient * gradeFor(k), 0), before = points(base);
    /** What n pieces on this topic add to each exam. */
    const adds = ids.map((id) => Array.from({ length: pieces + 1 }, (_, n) => { const m = mind.copy(); if (n) m.learn(concepts.get(id)!, n * 20, 0.75, time); return exams.map((e, x) => (n && e.concepts.includes(id) ? (concepts.get(id)!.importance * (m.mastery(id, at[x]!) - mind.mastery(id, at[x]!))) / weight[x]! : 0)); }));
    let best = 0;
    const split = (from: number, left: number, known: readonly number[]): void => { best = Math.max(best, points(known) - before); if (left) for (let a = from; a < ids.length; a++) for (let n = 1; n <= left; n++) split(a + 1, left - n, known.map((k, x) => k + adds[a]![n]![x]!)); };
    split(0, pieces, base);
    out[subject] = best;
  }
  return out;
}

// --- Written before any result was seen (22 December 2026). Changing it means a new entry in DECISIONS.md. ---

/** What counts in a life, and how much: the first objectives of the app. */
export const WEIGHTS = { job: 0.4, hercules: 0.25, money: 0.2, life: 0.15 } as const;
const AREA: Partial<Record<Activity, keyof typeof WEIGHTS>> = { study: 'job', anki: 'job', sport: 'hercules', business: 'money', hobby: 'life', social: 'life', family: 'life' };
/** How good the day really was, 0-1: what was really done of what was asked, minus what really harmed. Uses the true minutes, never what was told. */
export function trueQuality(truth: TrueDay, asked: readonly GuidanceItem[], person: Person): number | null {
  if (!asked.length) return null;
  const minutes = (f: (b: TrueDay['blocks'][number]) => boolean) => truth.blocks.filter(f).reduce((s, b) => s + b.end - b.start, 0), fun = (a: Activity) => (AREA[a] === 'life' ? 'life' : a);
  const areas = new Map<string, { got: number; all: number }>();
  for (const x of asked) { const area = AREA[x.activity]; if (!area) continue; const done = minutes((b) => fun(b.activity) === fun(x.activity) && (!x.subject || b.subject === x.subject) && (!x.sport || b.sport === x.sport)), w = x.minutes * (1 + x.priority), a = areas.get(area) ?? { got: 0, all: 0 }; a.got += w * Math.min(1, done / x.minutes); a.all += w; areas.set(area, a); }
  let got = 0, all = 0; for (const [area, a] of areas) { const w = WEIGHTS[area as keyof typeof WEIGHTS]; got += w * (a.got / a.all); all += w; }
  const major = (amount: number, one: number) => Math.exp(-0.43 * Math.min(2.5, amount / one)), late = (m: number) => Math.exp(-0.105 * Math.max(0, Math.min(1.5, (m - 15) / 30)));
  const harm = major(minutes((b) => b.activity === 'scrolling'), 60) * major(minutes((b) => b.activity === 'video-games'), 75) * major(truth.drinks, 3) * (truth.blocks.some((b) => b.activity === 'masturbation') ? 0.9 : 1) * late(truth.wake - person.wakeTarget) * late(truth.bed - person.bedTarget);
  return (all ? got / all : 1) * harm;
}
/** What a life was worth, in each area, once it is lived. */
export interface Outcome { /** Average exam grade, by coefficient. */ grades: number; /** Strength and heart, end of the year, 0-100. */ body: number; /** Money earned, in euros. */ euros: number; mood: number; sleep: number; exams: number; /** Days with an injury. */ hurt: number }
export function outcome(life: Life): Outcome {
  const h = life.history, end = h.slice(-Math.max(30, Math.round(h.length / 4))), avg = (l: readonly number[]) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length), c = life.results.reduce((s, r) => s + r.exam.coefficient, 0);
  return {
    grades: life.results.reduce((s, r) => s + r.grade * r.exam.coefficient, 0) / Math.max(1e-9, c), exams: life.results.length, body: 100 * avg(end.map((d) => (d.strength + d.cardio) / 2)),
    euros: h.reduce((s, d) => s + d.money.reduce((a, m) => a + (m.type === 'revenue' ? m.cents : -m.cents), 0), 0) / 100, mood: avg(h.map((d) => d.mood)), sleep: avg(h.map((d) => d.sleepHours)), hurt: h.filter((d) => d.injured).length,
  };
}
/** One unit in each area = the usual difference between two people without any app. Measured once on training lives (see scripts/sim-zeus.ts units). */
export const UNIT = { grades: 2.47, body: 10.5, euros: 1.81, mood: 0.336 };
const money = (euros: number) => Math.sign(euros) * Math.log1p(Math.abs(euros) / 50);
/** How much better life `a` was than life `b`, with the same luck. 1 = as much as the usual difference between two people. */
export const gainOver = (a: Outcome, b: Outcome): number => (WEIGHTS.job * (a.grades - b.grades)) / UNIT.grades + (WEIGHTS.hercules * (a.body - b.body)) / UNIT.body + (WEIGHTS.money * (money(a.euros) - money(b.euros))) / UNIT.euros + (WEIGHTS.life * (a.mood - b.mood)) / UNIT.mood;
export { money as moneyScale };
