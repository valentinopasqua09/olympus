// How well Job knows virtual students: exam grades, time of a task, best subject. Run: node scripts/tune-job.ts [group] [seeds] [days] [key=value ...]
import { studyOf, GRADES } from '../src/agents/job/study.ts';
import { MEMORY } from '../src/agents/job/memory.ts';
import { PACE } from '../src/agents/job/work.ts';
import { taskMinutes } from '../src/agents/job/work.ts';
import { correlation, mean, median } from '../src/agents/stats.ts';
import { Olympus } from '../simlab/olympus.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { simulate } from '../simlab/window.ts';
const [group = 'training', count = '1', days = '365', ...sets] = process.argv.slice(2);
for (const s of sets) { const [k, v] = s.split('='); const o = (k! in MEMORY ? MEMORY : k! in PACE ? PACE : GRADES) as Record<string, number>; if (!(k! in o)) throw new Error(k); o[k!] = Number(v); }
const all = { real: [] as number[], raw: [] as number[], guess: [] as number[], inside: [] as number[], width: [] as number[], late: [] as number[], task: [] as number[], taskFirst: [] as number[] }, table: Record<string, Record<string, string>> = {};
const start = performance.now();
for (const p of PEOPLE) {
  const real: number[] = [], raw: number[] = [], guess: number[] = [], inside: number[] = [], task: number[] = [], first: number[] = [], width: number[] = [], late: number[] = [];
  for (const seed of seeds(group as Group, Number(count))) {
    const app = new Olympus(), eve = new Map<string, { low: number; high: number; grade: number; raw: number }>(), tasks = new Map<string, { minutes: number; logs: number }>();
    app.guide = (now, tz, day) => {
      const w = app.world(now, tz, day);
      const today = w.exams.filter((e) => e.day === day);
      if (today.length) { const s = studyOf(w); for (const e of today) { const f = s.forecast(e, seed, 0); eve.set(e.key, { ...f, raw: f.grade - (s.offset[e.subject]?.value ?? 0) }); } }
      for (const t of w.all('studyTask')) if (!t.done && !tasks.has(t.key)) tasks.set(t.key, { minutes: taskMinutes(w, t).minutes, logs: w.days.reduce((n, d) => n + d.blocks.filter((b) => b.subject === t.subject && b.activity === 'study').length, 0) });
      return { items: [] };
    };
    const run = simulate(p, seed, '2026-09-07', Number(days), app);
    for (const r of run.life.results) { const g = eve.get(r.exam.id); if (!g) continue; real.push(r.grade); raw.push(g.raw); guess.push(g.grade); inside.push(Number(r.grade >= g.low && r.grade <= g.high)); width.push(g.high - g.low); if (r.exam.title === 'Final exam') late.push(r.grade - g.grade); }
    for (const h of run.life.year.homework) { const t = tasks.get(h.id); if (!t) continue; (t.logs >= 20 ? task : first).push(Math.abs(t.minutes / h.minutes - 1)); }
  }
  const error = median(real.map((x, i) => Math.abs(x - guess[i]!)));
  table[p.id] = { exams: String(real.length), real: mean(real).toFixed(1), raw: mean(raw).toFixed(1), guess: mean(guess).toFixed(1), error: error.toFixed(2), link: correlation(real, guess).toFixed(2), linkRaw: correlation(real, raw).toFixed(2), inside: `${Math.round(100 * mean(inside))}%`, width: mean(width).toFixed(1), task: `${Math.round(100 * median(task))}%`, first: `${Math.round(100 * median(first))}%` };
  all.real.push(...real); all.raw.push(...raw); all.guess.push(...guess); all.inside.push(...inside); all.width.push(...width); all.task.push(...task); all.taskFirst.push(...first); all.late.push(...late);
}
table.ALL = { exams: String(all.real.length), real: mean(all.real).toFixed(1), raw: mean(all.raw).toFixed(1), guess: mean(all.guess).toFixed(1), error: median(all.real.map((x, i) => Math.abs(x - all.guess[i]!))).toFixed(2), link: correlation(all.real, all.guess).toFixed(2), linkRaw: correlation(all.real, all.raw).toFixed(2), inside: `${Math.round(100 * mean(all.inside))}%`, width: mean(all.width).toFixed(1), task: `${Math.round(100 * median(all.task))}%`, first: `${Math.round(100 * median(all.taskFirst))}%` };
if (process.env.SHORT) console.log(sets.join(' '), JSON.stringify(table.ALL), 'finals', mean(all.late).toFixed(2)); else { console.table(table); console.log('finals: real - guess', mean(all.late).toFixed(2), `${((performance.now() - start) / 1000).toFixed(0)} s`); }
