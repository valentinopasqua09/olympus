// Zeus against his rivals, on the same lives with the same luck. Run: node scripts/sim-zeus.ts [group] [seeds] [days] [key=value ...]
// SEEDS=2,3 takes only these seed numbers. `units` as last word prints the usual difference between two people without any app.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { gradeDay } from '../src/agents/zeus/grade.ts';
import { momentOf } from '../src/core/day.ts';
import type { Subject } from '../src/core/model/kinds.ts';
import { studyOf } from '../src/agents/job/study.ts';
import { MEMORY } from '../src/agents/job/memory.ts';
import { HERCULES } from '../src/agents/hercules/hercules.ts';
import { JOB } from '../src/agents/job/job.ts';
import { LIFE } from '../src/agents/life/life.ts';
import { MONEY } from '../src/agents/money/money.ts';
import { PACE } from '../src/agents/zeus/habits.ts';
import { RULES } from '../src/agents/zeus/solve.ts';
import { trueGains, gainOver, moneyScale, outcome, trueQuality, UNIT, type Outcome } from '../simlab/judge.ts';
import { Olympus } from '../simlab/olympus.ts';
import { PEOPLE } from '../simlab/people.ts';
import type { Fault } from '../simlab/absurd.ts';
import { RULES as SENSE } from '../simlab/absurd.ts';
import { Watched } from '../simlab/watched.ts';
import { EqualTime, NearestDeadline } from '../simlab/rivals.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { nobody, simulate, type AppUnderTest } from '../simlab/window.ts';

export const RIVALS = ['none', 'equal', 'deadline', 'zeus'] as const;
type Name = (typeof RIVALS)[number];
export interface LifeResult { person: string; seed: string; who: Name; out: Outcome; /** Grade given, true quality. */ grades: [number, number][]; right: [same: number, days: number, near: number, share: number]; did: Record<string, number>; asked: Record<string, number>; plan: { ms: number; most: number }; predicted: [error: number, inside: number][]; trust: number; faults: Fault[]; checks: number; broken: string[]; orders: number }
interface Job { critic?: boolean; person: string; seed: string; who: Name; days: number; sets: string[] }

function run({ person, seed, who, days, sets, critic }: Job): LifeResult {
  for (const s of sets) { const [k, v] = s.split('=') as [string, string], [box, key] = k.split('.') as [string, string], o = { MEMORY, HERCULES, JOB, LIFE, MONEY, PACE, RULES }[box] as Record<string, number>; if (!o || !(key in o)) throw new Error(s); o[key] = Number(v); }
  const p = PEOPLE.find((x) => x.id === person)!, app: AppUnderTest = who === 'none' ? nobody : who === 'equal' ? new EqualTime() : who === 'deadline' ? new NearestDeadline() : critic ? new Watched(p) : new Olympus();
  const asked: Record<string, number> = {}, did: Record<string, number> = {}, right: [number, number, number, number] = [0, 0, 0, 0]; let ms = 0, most = 0, n = 0;
  const guide = app.guide.bind(app);
  app.guide = (now, tz, day) => { const a = performance.now(), g = guide(now, tz, day), t = performance.now() - a; ms += t; most = Math.max(most, t); n++; for (const i of g.items) asked[i.activity] = (asked[i.activity] ?? 0) + i.minutes; return g; };
  const r = simulate(p, seed, '2026-09-07', days, app, who !== 'zeus' ? undefined : (life) => {
    if (app instanceof Watched) app.life = life;
    // Every fourth morning: is the subject Job would choose the one that truly gains the most?
    if (life.history.length < 40 || life.history.length % 4) return;
    const truth = Object.entries(trueGains(life)).sort((a, b) => b[1] - a[1]) as [Subject, number][]; if (truth.length < 2 || truth[0]![1] <= 0.05) return;
    const day = life.today, study = studyOf((app as Olympus).world(momentOf(day, 300, 'Europe/Paris'), 'Europe/Paris', day)), mine = truth.map(([x]) => x).sort((a, b) => study.gain(b, 60) - study.gain(a, 60))[0]!, lost = truth[0]![1] - truth.find(([x]) => x === mine)![1];
    right[0] += Number(lost <= 1e-9); right[1]++; right[2] += Number(lost < 0.25); right[3] += 1 - lost / truth[0]![1];
  });
  for (const d of r.days) for (const b of d.truth.blocks) did[b.activity] = (did[b.activity] ?? 0) + b.end - b.start;
  const grades: [number, number][] = [], predicted: [number, number][] = [];
  if (app instanceof Olympus && who === 'zeus') {
    const last = r.days.at(-1)!, world = app.world(Date.parse(`${last.truth.day}T21:00:00Z`), 'Europe/Paris', last.truth.day);
    for (const d of r.days) { const g = gradeDay(world, d.truth.day).grade, q = trueQuality(d.truth, d.guidance.items, p); if (g && q !== null) grades.push([g.value, q]); }
    for (const e of world.exams) if (e.grade !== null && e.predicted !== null) predicted.push([Math.abs(e.grade - e.predicted), Number(e.grade >= e.predictedLow! && e.grade <= e.predictedHigh!)]);
  }
  const per = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v / days)]));
  return { person, seed, who, out: outcome(r.life), grades, right, did: per(did), asked: per(asked), plan: { ms: ms / n, most }, predicted, faults: app instanceof Watched ? app.critic.faults : [], checks: app instanceof Watched ? app.critic.checks : 0, broken: app instanceof Watched ? app.broken : [], orders: app instanceof Watched ? app.orders : 0, trust: r.days.reduce((s, d) => s + d.truth.trust, 0) / days };
}
export async function everyone(jobs: Job[], file = import.meta.url): Promise<LifeResult[]> {
  const out: LifeResult[] = new Array(jobs.length), order = jobs.map((_, i) => i).sort((a, b) => Number(jobs[a]!.who === 'none') - Number(jobs[b]!.who === 'none')); let next = 0;
  await Promise.all(Array.from({ length: Math.min(order.length, Math.max(1, Number(process.env.WORKERS) || availableParallelism() - 2)) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(file), { workerData: { zeus: true } }); let at = -1;
    const give = () => { if (next >= order.length) { void w.terminate(); done(); return; } at = order[next++]!; w.postMessage(jobs[at]); };
    w.on('message', (r: LifeResult) => { out[at] = r; give(); }); w.on('error', fail); give();
  })));
  return out;
}
const avg = (l: readonly number[]) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length), sd = (l: readonly number[]) => { const m = avg(l); return Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, l.length - 1)); };
export function ranks(l: readonly number[]): number[] { const order = l.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]), out = new Array<number>(l.length); for (let i = 0; i < order.length; ) { let j = i; while (j < order.length && order[j]![0] === order[i]![0]) j++; for (let k = i; k < j; k++) out[order[k]![1]] = (i + j - 1) / 2; i = j; } return out; }
export function rankCorrelation(pairs: readonly (readonly [number, number])[]): number { const a = ranks(pairs.map((p) => p[0])), b = ranks(pairs.map((p) => p[1])), ma = avg(a), mb = avg(b); let ab = 0, aa = 0, bb = 0; a.forEach((x, i) => { ab += (x - ma) * (b[i]! - mb); aa += (x - ma) ** 2; bb += (b[i]! - mb) ** 2; }); return ab / Math.sqrt(aa * bb); }

if (!isMainThread && (workerData as { zeus?: boolean } | null)?.zeus) parentPort!.on('message', (j: Job) => parentPort!.postMessage(run(j)));
else if (isMainThread && process.argv[1]?.endsWith('sim-zeus.ts')) {
  const [group = 'training', count = '1', days = '180', ...rest] = process.argv.slice(2), units = rest.at(-1) === 'units', sets = rest.filter((x) => x !== 'units'), numbers = process.env.SEEDS?.split(',').map(Number), list = seeds(group as Group, numbers ? Math.max(...numbers) : Number(count)).filter((_, i) => !numbers || numbers.includes(i + 1)), people = process.env.WHO ? PEOPLE.filter((p) => process.env.WHO!.split(',').includes(p.id)) : PEOPLE;
  const who = units ? (['none'] as const) : process.env.RIVALS ? RIVALS.filter((r) => r === 'zeus' || process.env.RIVALS!.split(',').includes(r)) : RIVALS, t0 = Date.now();
  const all = await everyone(people.flatMap((p) => list.flatMap((seed) => who.map((w) => ({ person: p.id, seed, who: w, days: Number(days), sets, critic: Boolean(process.env.CRITIC) })))));
  if (units) { const o = all.map((x) => x.out); console.log({ grades: sd(o.map((x) => x.grades)), body: sd(o.map((x) => x.body)), euros: sd(o.map((x) => moneyScale(x.euros))), mood: sd(o.map((x) => x.mood)) }); process.exit(0); }
  const of = (person: string, seed: string, w: Name) => all.find((x) => x.person === person && x.seed === seed && x.who === w)!.out;
  const show = (o: Outcome) => `${o.grades.toFixed(1)} body ${o.body.toFixed(0)} €${o.euros.toFixed(0)} mood ${o.mood.toFixed(2)} sleep ${o.sleep.toFixed(2)}`;
  if (!process.env.SHORT) {
    const table: Record<string, Record<string, string>> = {};
    for (const p of people) { const mine = (w: Name) => list.map((s) => of(p.id, s, w)), m = (w: Name): Outcome => { const l = mine(w); return { grades: avg(l.map((x) => x.grades)), body: avg(l.map((x) => x.body)), euros: avg(l.map((x) => x.euros)), mood: avg(l.map((x) => x.mood)), sleep: avg(l.map((x) => x.sleep)), exams: 0 }; }; table[p.id] = Object.fromEntries(who.map((w) => [w, show(m(w))])); }
    console.table(table);
    for (const w of who) { const l = all.filter((x) => x.who === w); const sum = (k: 'did' | 'asked') => { const keys = [...new Set(l.flatMap((x) => Object.keys(x[k])))]; return keys.map((a) => `${a} ${Math.round(avg(l.map((x) => x[k][a] ?? 0)))}`).filter((x) => !/^(other|meal|class|transport|rest|exam|chores|nap|family) /.test(x)).join(', '); }; console.log(w.padEnd(9), 'did:', sum('did'), w === 'none' ? '' : `| asked: ${sum('asked')} | trust ${avg(l.map((x) => x.trust)).toFixed(2)}`); }
  }
  for (const w of who) if (w !== 'zeus') { const g = people.flatMap((p) => list.map((s) => gainOver(of(p.id, s, 'zeus'), of(p.id, s, w)))), e = (1.96 * sd(g)) / Math.sqrt(g.length), part = (f: (a: Outcome, b: Outcome) => number) => avg(people.flatMap((p) => list.map((s) => f(of(p.id, s, 'zeus'), of(p.id, s, w))))).toFixed(2); console.log(`${sets.join(' ')} Zeus - ${w}: ${avg(g).toFixed(3)} (95%: ${(avg(g) - e).toFixed(3)} to ${(avg(g) + e).toFixed(3)}) | grades ${part((a, b) => a.grades - b.grades)} body ${part((a, b) => a.body - b.body)} money ${part((a, b) => moneyScale(a.euros) - moneyScale(b.euros))} mood ${part((a, b) => a.mood - b.mood)} sleep ${part((a, b) => a.sleep - b.sleep)}`); }
  const z = all.filter((x) => x.who === 'zeus'), pairs = z.flatMap((x) => x.grades), pred = z.flatMap((x) => x.predicted).filter(([e]) => Number.isFinite(e)).sort((a, b) => a[0] - b[0]);
  const tot = (i: number) => z.reduce((s, x) => s + x.right[i]!, 0);
  const per = z.map((x) => (x.grades.length >= 20 ? rankCorrelation(x.grades) : NaN)).filter(Number.isFinite);
  console.log(`grade fair: ${rankCorrelation(pairs).toFixed(3)} over ${pairs.length} days (per life ${avg(per).toFixed(3)}) | exams: error ${pred[pred.length >> 1]?.[0].toFixed(2)} inside ${Math.round(100 * avg(pred.map((p) => p[1])))}% of ${pred.length} | right subject ${Math.round((100 * tot(0)) / tot(1))}%, near ${Math.round((100 * tot(2)) / tot(1))}%, share ${(tot(3) / tot(1)).toFixed(3)} | plan ${avg(z.map((x) => x.plan.ms)).toFixed(0)} ms, most ${Math.max(...z.map((x) => x.plan.most)).toFixed(0)} | average grade ${avg(pairs.map((p) => p[0])).toFixed(1)} | ${Math.round((Date.now() - t0) / 1000)} s`);
  void UNIT;
  if (process.env.CRITIC) {
    const faults = z.flatMap((x) => x.faults.map((f) => ({ ...f, person: x.person }))), by = new Map<number, typeof faults>(); for (const f of faults) by.set(f.rule, [...(by.get(f.rule) ?? []), f]);
    console.log(`absurd: ${faults.length} in ${z.reduce((s, x) => s + x.checks, 0)} checks | orders not followed: ${z.reduce((s, x) => s + x.broken.length, 0)} of ${z.reduce((s, x) => s + x.orders, 0)}`);
    for (const [rule, l] of [...by].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${l.length}x rule ${rule}, ${SENSE.find((r) => r.id === rule)!.text}: ${l.slice(0, 2).map((f) => `${f.person} ${f.day} ${f.detail}`).join(' // ')}`);
    for (const b of z.flatMap((x) => x.broken).slice(0, 6)) console.log('  not followed:', b);
  }
}
