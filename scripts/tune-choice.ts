// How often does Job choose the subject where the next hour gains the most, on recorded training lives? Run scripts/record-lives.ts first.
// node scripts/tune-choice.ts [seeds to tune on] [seeds kept apart] [BOX.key,BOX.key to tune, or ""] [seconds] [BOX.key=value ...]
// Always read the second group: a gain on the first group alone is luck.
import { readdirSync, readFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { World } from '../src/agents/world.ts';
import { MEMORY } from '../src/agents/job/memory.ts';
import { GRADES, studyOf } from '../src/agents/job/study.ts';
import { CURVE, DOUBT } from '../src/agents/job/versions.ts';
import { momentOf } from '../src/core/day.ts';
import { LogState } from '../src/core/log/state.ts';
import type { Subject } from '../src/core/model/kinds.ts';
import { FOLDER, type Recorded } from './record-lives.ts';

const TZ = 'Europe/Paris', boxes: Record<string, Record<string, number>> = { MEMORY, GRADES, CURVE, DOUBT };
type Settings = Record<string, number>; type Row = [seed: number, choices: number, share: number, same: number, near: number, lost: number];
const split = (name: string): [Record<string, number>, string] => { const [b, k] = name.split('.') as [string, string], box = boxes[b]; if (!box || !(k in box)) throw new Error(`Unknown setting: ${name}`); return [box, k]; };
const put = (s: Settings) => { for (const [name, v] of Object.entries(s)) { const [box, k] = split(name); box[k] = v; } };
/** The true order of the subjects that morning. Null: nothing to choose. Equal subjects: neutral order. */
export const choice = (truth: Record<string, number>): [Subject, number][] | null => { const l = Object.entries(truth).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) as [Subject, number][]; return l.length < 2 || l[0]![1] <= 0 ? null : l; };
if (!isMainThread) {
  const { files, every } = workerData as { files: string[]; every: number };
  const lives = files.map((f, j) => {
    const life = JSON.parse(readFileSync(f, 'utf8')) as Recorded, mornings: { state: LogState; day: string; truth: [Subject, number][] }[] = []; let k = 0;
    for (const m of life.mornings) { const truth = choice(m.truth); if (!truth || (k++ + j) % every) continue; const state = new LogState(); for (let i = 0; i < m.known; i++) state.apply(life.events[i] as never); mornings.push({ state, day: m.day, truth }); }
    return { seed: Number(/-(\d+)-/.exec(f)![1]), mornings };
  });
  parentPort!.on('message', (s: Settings) => {
    put(s);
    parentPort!.postMessage(lives.map(({ seed, mornings }): Row => {
      const r: Row = [seed, 0, 0, 0, 0, 0];
      for (const { state, day, truth } of mornings) { const study = studyOf(new World(state, momentOf(day, 300, TZ), TZ, day)), mine = truth.map(([x]) => x).sort().sort((a, b) => study.gain(b, 60) - study.gain(a, 60))[0]!, got = truth.find(([x]) => x === mine)![1], top = truth[0]![1]; r[1]++; r[2] += got / top; r[3] += Number(top - got < 1e-9); r[4] += Number(top - got < 0.25); r[5] += top - got; }
      return r;
    }));
  });
  parentPort!.postMessage('ready');
} else if (process.argv[1]?.endsWith('tune-choice.ts')) {
  const [first = '20,21,22,23', second = '24,25,26', names = '', seconds = '60', ...start] = process.argv.slice(2), fit = first.split(',').map(Number), apart = second.split(',').map(Number), tuned = names.split(',').filter(Boolean), T = Number(process.env.WORKERS ?? 9), t0 = Date.now();
  const files = readdirSync(FOLDER).filter((f) => [...fit, ...apart].includes(Number(/-(\d+)-/.exec(f)?.[1]))).map((f) => `${FOLDER}/${f}`); if (!files.length) throw new Error('No recorded lives: run scripts/record-lives.ts first');
  const workers = await Promise.all(Array.from({ length: Math.min(T, files.length) }, (_, i) => new Promise<Worker>((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { files: files.filter((_, j) => j % T === i), every: Number(process.env.EVERY ?? 1) } }); w.once('error', no); w.once('message', () => ok(w)); })));
  const run = async (s: Settings) => { const all = (await Promise.all(workers.map((w) => new Promise<Row[]>((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(s); })))).flat(), of = (seeds: number[]) => { const l = all.filter((r) => seeds.includes(r[0])), n = l.reduce((a, r) => a + r[1], 0), q = (i: 2 | 3 | 4 | 5) => l.reduce((a, r) => a + r[i], 0) / Math.max(1, n); return { n, share: q(2), same: q(3), near: q(4), lost: q(5) / Math.max(1e-9, 1 - q(3)) }; }; return { fit: of(fit), apart: of(apart) }; };
  type Result = Awaited<ReturnType<typeof run>>; const say = (x: Result) => [x.fit, x.apart].map((q) => `best ${(100 * q.same).toFixed(1)}%, near ${(100 * q.near).toFixed(1)}%, lost per wrong choice ${q.lost.toFixed(2)} (${q.n} choices)`).join('  |  kept apart: '), goal = (x: Result) => x.fit.share + 0.3 * x.fit.same;
  const now: Settings = Object.fromEntries(start.map((x) => { const [k, v] = x.split('='); return [k!, Number(v)]; })); for (const n of tuned) now[n] ??= split(n)[0][split(n)[1]]!;
  const step = Object.fromEntries(tuned.map((n) => [n, 0.3])); let best = await run(now); console.log(say(best));
  rounds: for (let r = 1; tuned.length && r <= 6; r++) { for (const n of tuned) { let moved = false; for (const way of [1, -1]) { if (Date.now() - t0 > Number(seconds) * 1000) break rounds; const s = { ...now, [n]: now[n]! * Math.exp(way * step[n]!) }, x = await run(s); if (goal(x) > goal(best) + 1e-4) { best = x; now[n] = s[n]!; moved = true; break; } } step[n]! *= moved ? 1.4 : 0.5; } console.log(`round ${r}`, say(best)); }
  if (tuned.length) console.log(say(best), '\n', Object.entries(now).map(([k, v]) => `${k}=${v.toFixed(4)}`).join(' ')); for (const w of workers) void w.terminate();
}
