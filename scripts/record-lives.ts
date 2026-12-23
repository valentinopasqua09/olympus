// Virtual lives with Zeus, recorded once in .cache/lives (never in the repository): every event of the app's log, and beside it the true gain of one hour in each subject.
// Run: node scripts/record-lives.ts [seed numbers] [days]   Then: node scripts/tune-choice.ts
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { trueGains } from '../simlab/judge.ts';
import type { Life } from '../simlab/life.ts';
import { Olympus } from '../simlab/olympus.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds } from '../simlab/seeds.ts';
import { simulate } from '../simlab/window.ts';

export interface Recorded { person: string; seed: string; events: unknown[]; mornings: { day: string; /** Events known that morning. */ known: number; truth: Record<string, number> }[] }
interface Job { person: string; seed: string; days: number; file: string }
export const FOLDER = '.cache/choices';
function run({ person, seed, days, file }: Job): void {
  const app = new Olympus(), out: Recorded = { person, seed, events: [], mornings: [] }, apply = app.state.apply.bind(app.state);
  app.state.apply = ((e: never) => { out.events.push(structuredClone(e)); return apply(e); }) as never;
  simulate(PEOPLE.find((p) => p.id === person)!, seed, '2026-09-07', days, app, (life: Life) => { const i = life.history.length; if (i >= 40 && i % 4 === 0) out.mornings.push({ day: life.today, known: out.events.length, truth: trueGains(life) as Record<string, number> }); });
  writeFileSync(file, JSON.stringify(out));
}
if (isMainThread && process.argv[1]?.endsWith('record-lives.ts')) {
  // Training lives only: settings are never tuned on the others.
  const [numbers = '20,21,22,23,24,25,26', days = '300'] = process.argv.slice(2), list = numbers.split(',').map(Number), all = seeds('training', Math.max(...list)); mkdirSync(FOLDER, { recursive: true });
  const jobs = list.flatMap((n) => PEOPLE.map((p): Job => ({ person: p.id, seed: all[n - 1]!, days: Number(days), file: `${FOLDER}/${all[n - 1]!}-${p.id}.json` }))).filter((j) => process.env.AGAIN || !existsSync(j.file)); let next = 0; const t = Date.now();
  await Promise.all(Array.from({ length: Math.min(jobs.length, Number(process.env.WORKERS ?? 8)) }, () => new Promise<void>((done, fail) => { const w = new Worker(new URL(import.meta.url)), give = () => { if (next >= jobs.length) { void w.terminate(); done(); } else w.postMessage(jobs[next++]); }; w.on('message', give); w.on('error', fail); give(); })));
  console.log(`${jobs.length} lives recorded in ${Math.round((Date.now() - t) / 1000)} s`);
} else if (!isMainThread && process.argv[1]?.endsWith('record-lives.ts')) parentPort?.on('message', (j: Job) => { run(j); parentPort!.postMessage('ok'); });
