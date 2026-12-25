// What Job concludes from the many possible versions of me (versions.ts): the best subject now, what to work on, the grades to expect.
import { daysBetween, type Day } from '../../core/day.ts';
import type { RowOf, Subject } from '../../core/model/kinds.ts';
import type { World } from '../world.ts';
import { minutesOf } from '../world.ts';
import { clamp, mean, median, quantile, robustMean } from '../stats.ts';
import { Luck } from '../../core/luck.ts';
import { curve, MEMORY } from './memory.ts';
import { DOUBT, toGrade, versionsOf, type Many, type Topic } from './versions.ts';

type Exam = RowOf<'exam'>;
/** How my real grades correct the predictions. Tuned on training lives only. */
export const GRADES = { noise: 3.5, offset: 1.3, common: 2.1, /** The doubts overlap: added up as if they were separate, they give a range too wide. Measured on training lives. */ range: 0.78 };

export interface Forecast { grade: number; low: number; high: number; /** Chance to reach my target. */ chance: number; /** Hours of work left before I master the programme of this exam. */ left: number }
/** A concept, in the middle of all versions of me. */
export interface Level { id: string; title: string; subject: Subject; importance: number; /** Hours to learn it well. */ need: number; since: number; needs: string[]; known: number; stability: number; last: number }
export interface Study {
  /** What one hour brings me in this subject, compared with what I would expect. Learned from my real grades and cards. */
  yield: Record<string, number>;
  topics: Map<string, Level>;
  /** What this exam is about. */
  program(exam: Exam): Level[];
  /** Points on my coming exams that these extra minutes would bring, if done today. */
  gain(subject: Subject, minutes: number): number;
  /** Which concepts to work on now, the most useful first, never before what they need. */
  focus(subject: Subject, count: number): Level[];
  /** How much of a concept I still master today, 0-1. */
  now(id: string): number;
  forecast(exam: Exam, seed: string, minutesPerDay?: number): Forecast;
  /** Minutes a day I usually give to this subject. */
  usual: Record<string, number>;
  /** For each past exam: the grade expected before I knew it, before any correction. */
  past: { exam: Exam; raw: number }[];
  offset: Record<string, { value: number; sd: number }>; noise: number;
}
const HORIZON = 60, STEP = 15, NOW = 0.75;

export function studyOf(world: World): Study {
  return world.once('job/study', () => {
    const v = versionsOf(world), { today } = v, N = DOUBT.versions, at = (day: string) => daysBetween(v.start, day), many = () => new Float64Array(N);
    const middle = (a: Many): number => { let x = 0; for (const y of a) x += y; return x / N; };
    const topics = new Map<string, Level>([...v.topics].map(([id, t]) => [id, { id, title: t.title, subject: t.subject, importance: t.importance, need: middle(t.hours), since: t.since, needs: t.needs, known: middle(t.known), stability: median([...t.strength].map((x, k) => x * (v.memory(t.subject)?.[k] ?? 1))), last: median([...t.last]) }]));
    const byDay = new Map(world.days.filter((d) => at(d.day) < today).map((d) => [at(d.day), d]));
    const usual: Record<string, number> = Object.fromEntries(world.subjects.map((s) => { const l = world.days.filter((d) => d.told && at(d.day) < today).slice(-28).map((d) => d.blocks.filter((b) => b.activity === 'study' && b.subject === s).reduce((a, b) => a + minutesOf(b), 0)); return [s, l.length >= 5 ? robustMean(l) : 0]; }));

    // Just before an exam I usually work more. How much more: my own past exams say it.
    const lastDays = new Map<Subject, number>(), minutesOn = (s: Subject, day: number) => { const d = byDay.get(day); return d?.told ? d.blocks.filter((b) => b.activity === 'study' && b.subject === s).reduce((a, b) => a + minutesOf(b), 0) : null; };
    const eves = v.past.slice(-24).flatMap(({ exam }) => { const l = [1, 2, 3, 4].map((d) => minutesOn(exam.subject, at(exam.day) - d)).filter((x) => x !== null); return l.length >= 2 ? [{ s: exam.subject, more: mean(l) - (usual[exam.subject] ?? 0) }] : []; });
    for (const s of world.subjects) { const mine = eves.filter((e) => e.s === s).map((e) => e.more), all = eves.map((e) => e.more); lastDays.set(s, Math.max(0, (mine.reduce((a, x) => a + x, 0) + 3 * (all.length ? robustMean(all) : 0)) / (mine.length + 3))); }

    // --- my real grades correct the predictions: one part for all subjects, one part for each ---
    const since = world.learnFrom('job'), known = v.past.filter((p) => p.exam.grade !== null && p.exam.day >= since).map((p) => ({ s: p.exam.subject, x: p.exam.grade! - p.raw }));
    const pull = (list: number[], sd: number, noise: number) => { const m = list.length ? median(list) : 0; return list.reduce((a, x) => a + clamp(x, m - 2.5 * noise, m + 2.5 * noise), 0) / (list.length + noise ** 2 / sd ** 2); };
    let common = 0; const own: Record<string, number> = {};
    for (let i = 0; i < 8; i++) { common = pull(known.map((k) => k.x - (own[k.s] ?? 0)), GRADES.common, GRADES.noise); for (const s of world.subjects) own[s] = pull(known.filter((k) => k.s === s).map((k) => k.x - common), GRADES.offset, GRADES.noise); }
    const errors = known.map((k) => k.x - common - (own[k.s] ?? 0));
    const noise = errors.length >= 6 ? clamp(Math.sqrt((errors.length * robustMean(errors.map((e) => e * e)) + 6 * GRADES.noise ** 2) / (errors.length + 6)), 0.8, 3.5) : GRADES.noise;
    const offset = Object.fromEntries(world.subjects.map((s) => { const n = known.filter((k) => k.s === s).length; return [s, { value: common + (own[s] ?? 0), sd: Math.sqrt(1 / (1 / GRADES.offset ** 2 + n / noise ** 2) + 1 / (1 / GRADES.common ** 2 + known.length / noise ** 2)) }]; }));

    const coming = (s: Subject) => world.exams.filter((e) => e.subject === s && at(e.day) > today && at(e.day) - today <= HORIZON && e.grade === null);
    // Coefficients only compare my exams with each other: 3 and 2 must say the same as 6 and 4. Measured against my usual one.
    const counts = (e: Exam) => e.coefficient * world.target(e.subject).coefficient, typical = median(world.exams.map(counts).filter((c) => c > 0)) || 1;
    const unseen = (e: Exam) => v.usualWeight(e.subject) * e.concepts.filter((id) => !v.topics.has(id)).length;
    /** Runs `act` on version k of a topic, then puts everything back. */
    const whatIf = <T>(t: Topic, k: number, act: () => T): T => { const a = t.known[k]!, b = t.strength[k]!, c = t.last[k]!, out = act(); t.known[k] = a; t.strength[k] = b; t.last[k] = c; return out; };
    /** The best way to use some minutes on a subject, quarter by quarter, on average over all versions of me. Returns the points after each quarter. */
    const plan = (s: Subject, minutes: number): { points: number[]; order: string[] } => {
      const exams = coming(s), groups = exams.map((e) => { const list = v.program(e), weight = many().fill(unseen(e)), sum = many(), when = v.time(e); for (const t of list) for (let k = 0; k < N; k++) { weight[k]! += t.weight[k]!; if (t.since <= today) sum[k]! += t.weight[k]! * t.known[k]! * v.recall(t, k, when); } return { e, when, weight, sum, has: new Set(list) }; });
      const list = exams.length ? [...new Set(groups.flatMap((g) => [...g.has]))].filter((t) => t.since <= today) : (v.bySubject.get(s) ?? []).filter((t) => t.since <= today).sort((a, b) => b.since - a.since).slice(0, 5);
      const done = new Map<Topic, number>(), points: number[] = [], order: string[] = [], now = today + NOW, worth = new Map<string, Many[]>();
      /** What this concept is worth in each exam after so many minutes tonight. */
      const value = (t: Topic, m: number): Many[] => { const key = `${t.id}/${m}`; let a = worth.get(key); if (!a) { a = groups.map(() => many()); for (let k = 0; k < N; k++) whatIf(t, k, () => { if (m) v.work(t, k, m, now); groups.forEach((g, x) => { if (g.has.has(t)) a![x]![k] = t.weight[k]! * t.known[k]! * v.recall(t, k, g.when); }); }); worth.set(key, a); } return a; };
      const ready = (t: Topic): boolean => t.needs.every((id) => { const p = topics.get(id), x = p && v.topics.get(id)!; return !p || p.subject !== s || p.known >= 0.35 || (done.get(x!) ?? 0) >= 60; });
      let total = 0;
      for (let m = STEP; m <= minutes; m += STEP) {
        // A chapter waits for the one before it. But if the one before is not in this exam and I never told it, the exam still comes: then nothing waits.
        const open = list.filter(ready); let best: Topic | null = null, most = -1;
        for (const t of open.length ? open : list) {
          const old = done.get(t) ?? 0; let g = 0;
          if (exams.length) { const a = value(t, old), b = value(t, old + STEP); groups.forEach((x, i) => { if (!x.has.has(t)) return; let sum = 0; for (let k = 0; k < N; k++) sum += toGrade((x.sum[k]! + b[i]![k]! - a[i]![k]!) / x.weight[k]!) - toGrade(x.sum[k]! / x.weight[k]!); g += ((counts(x.e) / typical) * sum) / N; }); }
          else { const l = topics.get(t.id)!; g = (0.15 * l.importance * (1 - l.known) * Math.exp(-old / 60 / l.need)) / l.need; }
          if (g > most) { most = g; best = t; }
        }
        if (!best) break;
        const old = done.get(best) ?? 0; if (exams.length) { const a = value(best, old), b = value(best, old + STEP); groups.forEach((x, i) => { for (let k = 0; k < N; k++) x.sum[k]! += b[i]![k]! - a[i]![k]!; }); }
        done.set(best, old + STEP); total += Math.max(0, most); points.push(total); order.push(best.id);
      }
      return { points, order };
    };
    const plans = new Map<Subject, ReturnType<typeof plan>>();
    const planOf = (s: Subject) => { let p = plans.get(s); if (!p) plans.set(s, p = plan(s, 180)); return p; };

    /** The grade of each version of me, if I give it so many minutes a day until the exam. */
    const until = (exam: Exam, pace: number): Many => {
      const list = v.program(exam), when = v.time(exam), days = at(exam.day) - today, n = pace > 0 ? Math.min(8, Math.ceil(days / 2)) : 0, extra = unseen(exam), out = many(), mine = many(), weights = many().fill(extra);
      const each = (pace * days) / Math.max(1, n);
      // The sessions fall on the same days for every version of me: which concepts are open then is found once.
      const sessions = Array.from({ length: n }, (_, i) => { const day = today + NOW + Math.floor((i * days) / n); return { day, open: list.filter((t) => t.since <= day) }; });
      for (const t of list) for (let k = 0; k < N; k++) weights[k]! += t.weight[k]!;
      for (let k = 0; k < N; k++) {
        const saved = list.map((t) => [t.known[k]!, t.strength[k]!, t.last[k]!] as const);
        for (const t of list) if (t.since > today && t.since < at(exam.day)) { t.known[k] = Math.max(t.known[k]!, MEMORY.heard); t.strength[k] = MEMORY.class; t.last[k] = t.since + NOW; }
        // A session every few days, on the two concepts where it helps most.
        for (const { day, open } of sessions) {
          let one: Topic | null = null, two: Topic | null = null, x1 = -Infinity, x2 = -Infinity;
          for (const t of open) { const x = t.weight[k]! * (1 - t.known[k]! * v.recall(t, k, when)); if (x > x1) { two = one; x2 = x1; one = t; x1 = x; } else if (x > x2) { two = t; x2 = x; } }
          if (one) v.work(one, k, two ? each / 2 : each, day); if (two) v.work(two, k, each / 2, day);
        }
        for (const t of list) mine[k]! += t.weight[k]! * t.known[k]! * v.recall(t, k, when);
        out[k] = toGrade(weights[k] ? mine[k]! / weights[k]! : 0);
        list.forEach((t, i) => { t.known[k] = saved[i]![0]; t.strength[k] = saved[i]![1]; t.last[k] = saved[i]![2]; });
      }
      return out;
    };
    const forecast = (exam: Exam, seed: string, mine?: number): Forecast => {
      const days = Math.max(0, at(exam.day) - today), minutesPerDay = mine ?? (usual[exam.subject] ?? 0) + (days ? (lastDays.get(exam.subject) ?? 0) * Math.min(1, 4 / days) : 0), off = offset[exam.subject] ?? { value: 0, sd: GRADES.offset };
      const paces = days > 0 && minutesPerDay > 0 ? [0.5, 1, 1.6].map((f) => middle(until(exam, f * minutesPerDay))) : (() => { const g = middle(until(exam, 0)); return [g, g, g]; })();
      const luck = new Luck(`${seed}/${exam.key}`), draws: number[] = [];
      for (let i = 0; i < 400; i++) {
        const z = luck.normal(), base = z < 0 ? paces[1]! + z * (paces[1]! - paces[0]!) : paces[1]! + z * (paces[2]! - paces[1]!);
        draws.push(clamp(base + luck.normal(off.value, off.sd) + luck.normal(0, noise), 0, 20));
      }
      const center = median(draws); draws.forEach((g, i) => { draws[i] = clamp(center + GRADES.range * (g - center), 0, 20); });
      const target = world.target(exam.subject).target;
      return { grade: center, low: quantile(draws, 0.1), high: quantile(draws, 0.9), chance: draws.filter((g) => g >= target).length / draws.length, left: v.program(exam).reduce((s, t) => { const l = topics.get(t.id)!; return s + l.need * Math.max(0, 1 - l.known / 0.85); }, 0) };
    };
    const gives = Object.fromEntries(world.subjects.map((s) => { const l = v.bySubject.get(s)!; return [s, l.reduce((a, t) => a + t.need / topics.get(t.id)!.need, 0) / Math.max(1, l.length)]; }));
    return {
      yield: gives, topics, past: v.past, offset, noise, usual, forecast, program: (e) => v.program(e).map((t) => topics.get(t.id)!),
      gain: (s, minutes) => { const p = planOf(s).points; if (!p.length || minutes <= 0) return 0; const i = minutes / STEP, a = Math.min(p.length, Math.floor(i)), x = a ? p[a - 1]! : 0; return x + (Math.min(p.length, i) - a) * ((p[a] ?? x) - x); },
      now: (id) => { const t = topics.get(id); return t ? clamp(t.known * curve(today + NOW - t.last, t.stability)) : 0; },
      focus: (s, count) => [...new Set(planOf(s).order)].slice(0, count).map((id) => topics.get(id)!),
    };
  });
}
/** May I speak of a grade in this subject? Only after a week told, or a first real grade. Before that my numbers would describe a stranger, and "expected: 2" on the first evening is a lie. */
export const acquainted = (world: World, s: Subject, day: Day = world.today): boolean => world.exams.some((e) => e.subject === s && e.grade !== null && e.day < day) || world.days.filter((d) => d.told && d.day < day).length >= 7;
/** How wrong the predictions were, once the real grades are known. */
export function accuracy(world: World): { count: number; error: number; inside: number } {
  const list = world.exams.filter((e) => e.grade !== null && e.predicted !== null && acquainted(world, e.subject, e.day));
  return { count: list.length, error: list.length ? median(list.map((e) => Math.abs(e.grade! - e.predicted!))) : NaN, inside: list.length ? list.filter((e) => e.grade! >= e.predictedLow! && e.grade! <= e.predictedHigh!).length / list.length : NaN };
}
