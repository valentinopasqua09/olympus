// How much of the advice each person follows. Run: node scripts/sim-obey.ts
import { avg } from '../simlab/look.ts';
import { PEOPLE } from '../simlab/people.ts';
import { simulate } from '../simlab/window.ts';
const table: Record<string, Record<string, string>> = {};
for (const p of PEOPLE) {
  const row: Record<string, string> = {};
  for (const minutes of [0, 30, 60, 120, 300]) {
    const subjects = ['maths', 'physics', 'cs'] as const;
    const run = simulate(p, 'training-1', '2026-09-07', 150, { receive() {}, guide: () => ({ items: minutes ? subjects.map((subject) => ({ activity: 'study' as const, subject, minutes, priority: 3 })) : [] }) });
    const done = avg(run.life.history.map((d) => avg(subjects.map((s) => Math.min(minutes || 1e9, d.blocks.filter((b) => b.activity === 'study' && b.subject === s).reduce((q, b) => q + b.end - b.start, 0))))));
    row[`3x${minutes}`] = minutes ? `${Math.round((100 * done) / minutes)}% trust ${avg(run.life.history.slice(-30).map((d) => d.trust)).toFixed(2)} grade ${avg(run.life.results.map((x) => x.grade)).toFixed(1)}` : `${Math.round(done * 3)} min/day grade ${avg(run.life.results.map((x) => x.grade)).toFixed(1)}`;
  }
  table[p.id] = row;
}
console.table(table);
