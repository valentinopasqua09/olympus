// Zeus against his rivals, on the same lives with the same luck, one life per thread. Used by scripts/sim-zeus.ts and tests/sim/zeus.test.ts.
import { deserialize, serialize } from 'node:v8';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { gradeDay } from '../src/agents/zeus/grade.ts';
import { momentOf } from '../src/core/day.ts';
import type { Subject } from '../src/core/model/kinds.ts';
import { GRADES, studyOf } from '../src/agents/job/study.ts';
import { CURVE, DOUBT } from '../src/agents/job/versions.ts';
import { bodyOf } from '../src/agents/hercules/body.ts';
import { taskMinutes } from '../src/agents/job/work.ts';
import { MEMORY } from '../src/agents/job/memory.ts';
import { HERCULES } from '../src/agents/hercules/hercules.ts';
import { JOB } from '../src/agents/job/job.ts';
import { LIFE } from '../src/agents/life/life.ts';
import { MONEY } from '../src/agents/money/money.ts';
import { PACE } from '../src/agents/zeus/habits.ts';
import { RULES } from '../src/agents/zeus/solve.ts';
import { trueGains, gainOver, moneyScale, outcome, trueQuality, type Outcome } from './judge.ts';
import { Olympus } from './olympus.ts';
import { PEOPLE } from './people.ts';
import type { Fault } from './absurd.ts';
import { Watched } from './watched.ts';
import { EqualTime, NearestDeadline, RandomTraining } from './rivals.ts';
import { nobody, simulate, type AppUnderTest } from './window.ts';

export const RIVALS = ['none', 'equal', 'deadline', 'zeus'] as const;
/** `dice`: Zeus with a random training plan, to prove Hercules. Not one of the three rivals. */
export type Name = (typeof RIVALS)[number] | 'dice';
export interface LifeResult { person: string; seed: string; who: Name; out: Outcome; /** Grade given, true quality. */ grades: [number, number][]; /** The day of each grade. */ graded: string[]; right: [same: number, days: number, near: number, share: number, /** Exam points lost, all choices together. */ lost: number]; did: Record<string, number>; asked: Record<string, number>; plan: { ms: number; most: number }; predicted: [error: number, inside: number, share: number, before: number][]; trust: number; /** Work time: how many times I told study in that subject, minutes expected, true minutes, inside the range. */ tasks: [logs: number, expected: number, truth: number, inside: number][]; /** Fitness believed, hidden strength and heart. */ fitness: [number, number][]; faults: Fault[]; checks: number; broken: string[]; orders: number }
/** Milliseconds this thread has really calculated. A clock on the wall also counts the sleep of the computer (17 minutes inside one plan, on 24 December) and the other threads. The real app has its own test, with a real clock. */
const working = (): number => { const c = process.threadCpuUsage(); return (c.user + c.system) / 1000; };
interface Job { critic?: boolean; person: string; seed: string; who: Name; days: number; sets: string[] }

function run({ person, seed, who, days, sets, critic }: Job): LifeResult {
  for (const s of sets) { const [k, v] = s.split('=') as [string, string], [box, key] = k.split('.') as [string, string], o = { MEMORY, CURVE, DOUBT, HERCULES, JOB, LIFE, MONEY, PACE, RULES, GRADES }[box] as Record<string, number>; if (!o || !(key in o)) throw new Error(s); o[key] = Number(v); }
  const p = PEOPLE.find((x) => x.id === person)!, app: AppUnderTest = who === 'none' ? nobody : who === 'equal' ? new EqualTime() : who === 'deadline' ? new NearestDeadline() : who === 'dice' ? new RandomTraining() : critic ? new Watched(p) : new Olympus();
  const asked: Record<string, number> = {}, did: Record<string, number> = {}, right: [number, number, number, number, number] = [0, 0, 0, 0, 0]; let ms = 0, most = 0, n = 0;
  const guide = app.guide.bind(app);
  app.guide = (now, tz, day) => { const a = working(), g = guide(now, tz, day), t = working() - a; ms += t; most = Math.max(most, t); n++; for (const i of g.items) asked[i.activity] = (asked[i.activity] ?? 0) + i.minutes; return g; };
  const fitness: [number, number][] = [], tasks: LifeResult['tasks'] = [], timed = new Set<string>();
  const r = simulate(p, seed, '2026-09-07', days, app, who !== 'zeus' ? undefined : (life) => {
    if (app instanceof Watched) app.life = life;
    // Homework never seen before: how long does Job say it takes, and how long does it really take?
    const fresh = life.year.homework.filter((h) => h.givenOn < life.today && h.due > life.today && !timed.has(h.id));
    if (fresh.length) {
      const world = (app as Olympus).world(momentOf(life.today, 300, 'Europe/Paris'), 'Europe/Paris', life.today), known = world.all('studyTask');
      for (const h of fresh) { const t = known.find((x) => x.key === h.id); if (!t || t.done) continue; timed.add(h.id); const e = taskMinutes(world, t); tasks.push([world.days.reduce((n, d) => n + d.blocks.filter((b) => b.activity === 'study' && b.subject === h.subject).length, 0), e.minutes, h.minutes, Number(h.minutes >= e.low && h.minutes <= e.high)]); }
    }
    // Every four weeks: does the fitness Hercules believes in follow the hidden body?
    if (life.history.length >= 28 && life.history.length % 28 === 0) { const t = life.history.at(-1)!; fitness.push([bodyOf((app as Olympus).world(momentOf(life.today, 300, 'Europe/Paris'), 'Europe/Paris', life.today)).fitness, t.strength + t.cardio]); }
    // Every fourth morning: is the subject Job would choose the one that truly gains the most?
    if (life.history.length < 40 || life.history.length % 4) return;
    const truth = Object.entries(trueGains(life)).sort((a, b) => b[1] - a[1]) as [Subject, number][]; if (truth.length < 2 || truth[0]![1] <= 0.05) return;
    const day = life.today, study = studyOf((app as Olympus).world(momentOf(day, 300, 'Europe/Paris'), 'Europe/Paris', day)), mine = truth.map(([x]) => x).sort().sort((a, b) => study.gain(b, 60) - study.gain(a, 60))[0]!, lost = truth[0]![1] - truth.find(([x]) => x === mine)![1];
    right[0] += Number(lost <= 1e-9); right[1]++; right[2] += Number(lost < 0.25); right[3] += 1 - lost / truth[0]![1]; right[4] += lost;
  });
  for (const d of r.days) for (const b of d.truth.blocks) did[b.activity] = (did[b.activity] ?? 0) + b.end - b.start;
  const grades: [number, number][] = [], graded: string[] = [], predicted: LifeResult['predicted'] = [];
  if (app instanceof Olympus && who === 'zeus') {
    const last = r.days.at(-1)!, world = app.world(Date.parse(`${last.truth.day}T21:00:00Z`), 'Europe/Paris', last.truth.day);
    for (const d of r.days) { const g = gradeDay(world, d.truth.day).grade, q = trueQuality(d.truth, d.guidance.items, p); if (g && q !== null) { grades.push([g.value, q]); graded.push(d.truth.day); } }
    for (const e of world.exams) if (e.grade !== null && e.predicted !== null) predicted.push([Math.abs(e.grade - e.predicted), Number(e.grade >= e.predictedLow! && e.grade <= e.predictedHigh!), Math.abs(e.grade - e.predicted) / Math.max(0.1, e.grade > e.predicted ? e.predictedHigh! - e.predicted : e.predicted - e.predictedLow!), world.exams.filter((x) => x.grade !== null && x.day < e.day).length]);
  }
  const per = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v / days)]));
  return { person, seed, who, out: outcome(r.life), grades, graded, right, did: per(did), asked: per(asked), plan: { ms: ms / n, most }, predicted, fitness, tasks, faults: app instanceof Watched ? app.critic.faults : [], checks: app instanceof Watched ? app.critic.checks : 0, broken: app instanceof Watched ? app.broken : [], orders: app instanceof Watched ? app.orders : 0, trust: r.days.reduce((s, d) => s + d.truth.trust, 0) / days };
}
export async function everyone(jobs: Job[], file = import.meta.url): Promise<LifeResult[]> {
  const out: LifeResult[] = new Array(jobs.length), order = jobs.map((_, i) => i).sort((a, b) => Number(jobs[a]!.who === 'none') - Number(jobs[b]!.who === 'none')); let next = 0;
  await Promise.all(Array.from({ length: Math.min(order.length, Math.max(1, Number(process.env.WORKERS) || availableParallelism() - 2)) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(file), { workerData: { zeus: true } }); let at = -1;
    const give = () => { if (next >= order.length) { void w.terminate(); done(); return; } at = order[next++]!; w.postMessage(jobs[at]); };
    w.on('message', (r: LifeResult) => { out[at] = r; if (process.env.PROGRESS) appendFileSync(process.env.PROGRESS, `${out.filter(Boolean).length} of ${jobs.length} lives\n`); give(); }); w.on('error', fail); give();
  })));
  return out;
}
export const avg = (l: readonly number[]) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length);
export const sd = (l: readonly number[]) => { const m = avg(l); return Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, l.length - 1)); };
export function ranks(l: readonly number[]): number[] { const order = l.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]), out = new Array<number>(l.length); for (let i = 0; i < order.length; ) { let j = i; while (j < order.length && order[j]![0] === order[i]![0]) j++; for (let k = i; k < j; k++) out[order[k]![1]] = (i + j - 1) / 2; i = j; } return out; }
export function rankCorrelation(pairs: readonly (readonly [number, number])[]): number { const a = ranks(pairs.map((p) => p[0])), b = ranks(pairs.map((p) => p[1])), ma = avg(a), mb = avg(b); let ab = 0, aa = 0, bb = 0; a.forEach((x, i) => { ab += (x - ma) * (b[i]! - mb); aa += (x - ma) ** 2; bb += (b[i]! - mb) ** 2; }); return ab / Math.sqrt(aa * bb); }

if (!isMainThread && (workerData as { zeus?: boolean } | null)?.zeus) parentPort!.on('message', (j: Job) => parentPort!.postMessage(run(j)));

export interface Versus { mean: number; low: number; high: number; grades: number; body: number; money: number; mood: number; sleep: number; hurt: number; /** The same interval, for the body alone. */ bodyLow: number }
export interface Score {
  /** Work time after 20 logs in the subject: median error (0.25 = 25%), share inside the range. */ work: { error: number; inside: number; count: number; early: number };
  /** Rank correlation between the fitness Hercules believes in and the hidden body. */ fitness: number;
  versus: Partial<Record<Name, Versus>>; fair: number; fairPerLife: number; days: number;
  exams: { error: number; inside: number; count: number; within: number }; right: { same: number; /** The same people make all these choices, so the luck is counted by life, not by choice: same ± wide, 95%. */ wide: number; near: number; share: number; count: number; /** Exam points lost on average by a wrong choice. */ lost: number }; plan: { ms: number; most: number }; average: number;
  faults: (Fault & { person: string })[]; checks: number; broken: string[]; orders: number;
  /** People who sleep less or feel worse than in the same life without the app, on average over the seeds. */ harmed: { person: string; mood: number; sleep: number }[];
  /** The days whose grade is the furthest from the one they deserved, at most one per life. */ worst?: WorstDay[];
}
export interface WorstDay { person: string; seed: string; day: string; given: number; /** The grade at the same rank as the true quality of this day. */ deserved: number }
export function worstDays(lives: readonly Pick<LifeResult, 'person' | 'seed' | 'grades' | 'graded'>[], most = 5): WorstDay[] {
  const all = lives.flatMap((x) => x.grades.map(([given, truth], i) => ({ person: x.person, seed: x.seed, day: x.graded[i]!, given, truth }))), sorted = all.map((x) => x.given).sort((a, b) => a - b), place = ranks(all.map((x) => x.truth)), seen = new Set<string>();
  return all.map(({ truth: _, ...x }, i) => ({ ...x, deserved: sorted[Math.round(place[i]!)]! })).sort((a, b) => Math.abs(b.given - b.deserved) - Math.abs(a.given - a.deserved) || (a.seed + a.day < b.seed + b.day ? -1 : 1)).filter((x) => { const life = `${x.person}/${x.seed}`; return !seen.has(life) && Boolean(seen.add(life)); }).slice(0, most);
}
const middle = (l: number[]) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1]! : NaN);
function workOf(l: LifeResult['tasks']): Score['work'] { const off = (x: LifeResult['tasks'][number]) => Math.abs(x[1] / x[2] - 1), late = l.filter((x) => x[0] >= 20); return { error: middle(late.map(off)), inside: avg(late.map((x) => x[3])), count: late.length, early: middle(l.filter((x) => x[0] < 20).map(off)) }; }
/** All the numbers of a comparison. The same lives, with the same luck, once per rival. */
export function score(all: readonly LifeResult[]): Score {
  const people = [...new Set(all.map((x) => x.person))], list = [...new Set(all.map((x) => x.seed))], who = [...new Set(all.map((x) => x.who))];
  const by = new Map(all.map((x) => [`${x.person}/${x.seed}/${x.who}`, x.out])), of = (person: string, seed: string, w: Name) => by.get(`${person}/${seed}/${w}`)!;
  const versus: Score['versus'] = {};
  for (const w of who) if (w !== 'zeus') {
    const lives = people.flatMap((p) => list.map((s) => [of(p, s, 'zeus'), of(p, s, w)] as const)), g = lives.map(([a, b]) => gainOver(a, b)), e = (1.96 * sd(g)) / Math.sqrt(g.length), part = (f: (o: Outcome) => number) => avg(lives.map(([a, b]) => f(a) - f(b)));
    versus[w] = { mean: avg(g), low: avg(g) - e, high: avg(g) + e, grades: part((o) => o.grades), body: part((o) => o.body), money: part((o) => moneyScale(o.euros)), mood: part((o) => o.mood), sleep: part((o) => o.sleep), hurt: part((o) => o.hurt), bodyLow: part((o) => o.body) - (1.96 * sd(lives.map(([a, b]) => a.body - b.body))) / Math.sqrt(g.length) };
  }
  const z = all.filter((x) => x.who === 'zeus'), pairs = z.flatMap((x) => x.grades), pred = z.flatMap((x) => x.predicted).filter(([e]) => Number.isFinite(e)).sort((a, b) => a[0] - b[0]), tot = (i: number) => z.reduce((s, x) => s + x.right[i]!, 0);
  const harmed = !who.includes('none') ? [] : people.map((person) => ({ person, mood: avg(list.map((s) => of(person, s, 'zeus').mood - of(person, s, 'none').mood)), sleep: avg(list.map((s) => of(person, s, 'zeus').sleep - of(person, s, 'none').sleep)) })).filter((x) => x.mood < 0 || x.sleep < 0);
  return {
    versus, work: workOf(z.flatMap((x) => x.tasks)), fitness: rankCorrelation(z.flatMap((x) => x.fitness)), fair: rankCorrelation(pairs), fairPerLife: avg(z.map((x) => (x.grades.length >= 20 ? rankCorrelation(x.grades) : NaN)).filter(Number.isFinite)), days: pairs.length,
    exams: { error: pred[pred.length >> 1]?.[0] ?? NaN, inside: avg(pred.map((p) => p[1])), count: pred.length, within: [...pred].sort((a, b) => a[2] - b[2])[Math.floor(0.8 * pred.length)]?.[2] ?? NaN },
    right: { same: tot(0) / tot(1), wide: (1.96 * Math.sqrt(z.reduce((s, x) => s + (x.right[0] - (tot(0) / tot(1)) * x.right[1]) ** 2, 0))) / tot(1), near: tot(2) / tot(1), share: tot(3) / tot(1), count: tot(1), lost: tot(4) / Math.max(1, tot(1) - tot(0)) }, plan: { ms: avg(z.map((x) => x.plan.ms)), most: Math.max(...z.map((x) => x.plan.most)) }, average: avg(pairs.map((p) => p[0])),
    faults: z.flatMap((x) => x.faults.map((f) => ({ ...f, person: x.person }))), checks: z.reduce((s, x) => s + x.checks, 0), broken: z.flatMap((x) => x.broken.map((b) => `${x.person} ${b}`)), orders: z.reduce((s, x) => s + x.orders, 0), harmed, worst: worstDays(z),
  };
}
/** The owner's floor for the right subject (D79). The score is one draw of luck: it fails when even its lucky side stays under the floor. */
export const RIGHT_FLOOR = 0.66;
export const rightEnough = (r: Score['right']): boolean => r.same + r.wide >= RIGHT_FLOOR;
/** Kept for the report (scripts/sim-report.ts), one file per group. */
export function keep(group: string, seeds: number, days: number, s: Score): void { mkdirSync('.cache', { recursive: true }); writeFileSync(`.cache/score-${group}.json`, JSON.stringify({ group, seeds, days, score: s })); }
/** A gate is cut into parts, one machine each: 300 lives of a year do not fit in the six hours of one machine (D199). The parts are kept as they are: a number that is not a number stays so. */
export const keepLives = (file: string, lives: readonly LifeResult[]): void => { mkdirSync('.cache', { recursive: true }); writeFileSync(file, serialize(lives)); };
/** Puts the parts together, in the order of the jobs. One life missing, twice or of another length: the whole is refused. */
export function joinLives(files: readonly string[], jobs: readonly Job[]): LifeResult[] {
  const id = (x: { person: string; seed: string; who: Name }) => `${x.person}/${x.seed}/${x.who}`, all = files.flatMap((f) => deserialize(readFileSync(f)) as LifeResult[]), by = new Map(all.map((x) => [id(x), x]));
  if (by.size !== all.length || all.length !== jobs.length) throw new Error(`${all.length} lives in the parts, ${by.size} different, ${jobs.length} expected`);
  return jobs.map((j) => { const x = by.get(id(j)); if (!x) throw new Error(`no life ${id(j)}`); return x; });
}
export const jobsFor = (people: readonly string[], list: readonly string[], who: readonly Name[], days: number, critic: boolean, sets: string[] = []): Job[] => people.flatMap((person) => list.flatMap((seed) => who.map((w) => ({ person, seed, who: w, days, sets, critic }))));
