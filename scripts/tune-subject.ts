// Does Job choose the subject where the next hour really gains the most? Run: node scripts/tune-subject.ts [group] [seed number] [days] [key=value ...]
import { MEMORY } from '../src/agents/job/memory.ts';
import { PACE } from '../src/agents/job/work.ts';
import { GRADES, studyOf } from '../src/agents/job/study.ts';
import { mean } from '../src/agents/stats.ts';
import type { Subject } from '../src/core/model/kinds.ts';
import { trueGains } from '../simlab/judge.ts';
import { Life } from '../simlab/life.ts';
import { Olympus } from '../simlab/olympus.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { simulate } from '../simlab/window.ts';
const [group = 'training', number = '1', days = '300', ...sets] = process.argv.slice(2);
for (const s of sets) { const [k, v] = s.split('='); const o = (k! in MEMORY ? MEMORY : k! in PACE ? PACE : GRADES) as Record<string, number>; if (!(k! in o)) throw new Error(k); o[k!] = Number(v); }
const total = { same: [] as number[], near: [] as number[], share: [] as number[], close: [] as number[] }, table: Record<string, Record<string, string>> = {};
for (const p of PEOPLE) {
  const seed = seeds(group as Group, Number(number)).at(-1)!, app = new Olympus(), one = { same: [] as number[], near: [] as number[], share: [] as number[], close: [] as number[] };
  let life: Life | null = null, n = 0;
  const today = Object.getOwnPropertyDescriptor(Life.prototype, 'today')!;
  Object.defineProperty(Life.prototype, 'today', { configurable: true, get(this: Life) { life = this; return today.get!.call(this) as string; } });
  app.guide = (now, tz, day) => {
    if (++n % 4 || !life || life.history.length < 40) return { items: [] };
    const truth = Object.entries(trueGains(life)).sort((a, b) => b[1] - a[1]);
    if (truth.length < 2 || truth[0]![1] <= 0) return { items: [] };
    const s = studyOf(app.world(now, tz, day)), mine = truth.map(([x]) => x as Subject).sort((a, b) => s.gain(b, 60) - s.gain(a, 60))[0]!;
    const got = truth.find(([x]) => x === mine)![1] / truth[0]![1];
    one.same.push(Number(mine === truth[0]![0])); one.near.push(Number(truth[0]![1] - truth.find(([x]) => x === mine)![1] < 0.25)); one.share.push(got); one.close.push(truth[1]![1] / truth[0]![1]);
    return { items: [] };
  };
  simulate(p, seed, '2026-09-07', Number(days), app);
  Object.defineProperty(Life.prototype, 'today', today);
  table[p.id] = { days: String(one.same.length), same: `${Math.round(100 * mean(one.same))}%`, near: `${Math.round(100 * mean(one.near))}%`, share: mean(one.share).toFixed(2), second: mean(one.close).toFixed(2) };
  for (const k of ['same', 'near', 'share', 'close'] as const) total[k].push(...one[k]);
}
table.ALL = { days: String(total.same.length), same: `${Math.round(100 * mean(total.same))}%`, near: `${Math.round(100 * mean(total.near))}%`, share: mean(total.share).toFixed(3), second: mean(total.close).toFixed(2) };
if (process.env.SHORT) console.log(sets.join(' ') || 'now', JSON.stringify(table.ALL)); else console.table(table);
