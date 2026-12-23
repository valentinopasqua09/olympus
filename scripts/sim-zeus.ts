// Zeus against his rivals, on the same lives with the same luck. Run: node scripts/sim-zeus.ts [group] [seeds] [days] [BOX.key=value ...] [units]
// Settings by environment: SEEDS=2,3 only these seed numbers; WHO=athlete,silent; RIVALS=none; WORKERS=4; CRITIC=1 checks every rule; SHORT=1 hides the table; SAVE=1 keeps the result for the report.
// DICE=1 adds Zeus with a random training plan, to prove Hercules.
// `units` as last word prints the usual difference between two people without any app.
import { RULES } from '../simlab/absurd.ts';
import { avg, everyone, jobsFor, keep, RIVALS, score, sd } from '../simlab/compare.ts';
import { moneyScale, type Outcome } from '../simlab/judge.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';

const [group = 'training', count = '1', days = '180', ...rest] = process.argv.slice(2), units = rest.at(-1) === 'units', sets = rest.filter((x) => x !== 'units'), env = process.env, numbers = env.SEEDS?.split(',').map(Number);
const list = seeds(group as Group, numbers ? Math.max(...numbers) : Number(count)).filter((_, i) => !numbers || numbers.includes(i + 1)), people = PEOPLE.map((p) => p.id).filter((id) => !env.WHO || env.WHO.split(',').includes(id));
const who = units ? (['none'] as const) : [...RIVALS.filter((r) => r === 'zeus' || !env.RIVALS || env.RIVALS.split(',').includes(r)), ...(env.DICE ? ['dice' as const] : [])], t0 = Date.now(), all = await everyone(jobsFor(people, list, who, Number(days), Boolean(env.CRITIC), sets));
if (units) { const o = all.map((x) => x.out); console.log({ grades: sd(o.map((x) => x.grades)), body: sd(o.map((x) => x.body)), euros: sd(o.map((x) => moneyScale(x.euros))), mood: sd(o.map((x) => x.mood)) }); process.exit(0); }
if (!env.SHORT) {
  const table: Record<string, Record<string, string>> = {};
  for (const p of people) table[p] = Object.fromEntries(who.map((w) => { const l = all.filter((x) => x.person === p && x.who === w).map((x) => x.out), m = (f: (o: Outcome) => number) => avg(l.map(f)); return [w, `${m((o) => o.grades).toFixed(1)} body ${m((o) => o.body).toFixed(0)} €${m((o) => o.euros).toFixed(0)} mood ${m((o) => o.mood).toFixed(2)} sleep ${m((o) => o.sleep).toFixed(2)}`]; }));
  console.table(table);
  for (const w of who) { const l = all.filter((x) => x.who === w), sum = (k: 'did' | 'asked') => [...new Set(l.flatMap((x) => Object.keys(x[k])))].map((a) => `${a} ${Math.round(avg(l.map((x) => x[k][a] ?? 0)))}`).filter((x) => !/^(other|meal|class|transport|rest|exam|chores|nap|family) /.test(x)).join(', '); console.log(w.padEnd(9), 'did:', sum('did'), w === 'none' ? '' : `| asked: ${sum('asked')} | trust ${avg(l.map((x) => x.trust)).toFixed(2)}`); }
}
const s = score(all); if (env.SAVE) keep(group, list.length, Number(days), s);
const pc = (x: number) => `${Math.round(100 * x)}%`;
for (const [w, v] of Object.entries(s.versus)) console.log(`${sets.join(' ')} Zeus - ${w}: ${v.mean.toFixed(3)} (95%: ${v.low.toFixed(3)} to ${v.high.toFixed(3)}) | grades ${v.grades.toFixed(2)} body ${v.body.toFixed(2)} (at least ${v.bodyLow.toFixed(2)}) money ${v.money.toFixed(2)} mood ${v.mood.toFixed(2)} sleep ${v.sleep.toFixed(2)} hurt ${v.hurt.toFixed(1)}`);
console.log(`grade fair: ${s.fair.toFixed(3)} over ${s.days} days (per life ${s.fairPerLife.toFixed(3)}) | exams: error ${s.exams.error.toFixed(2)} inside ${pc(s.exams.inside)} of ${s.exams.count}, 80% are within ${s.exams.within.toFixed(2)} of the range | right subject ${(100 * s.right.same).toFixed(1)}% (± ${(100 * s.right.wide).toFixed(1)}) of ${s.right.count}, points lost per wrong choice ${s.right.lost.toFixed(2)}, near ${pc(s.right.near)}, share ${s.right.share.toFixed(3)} | plan ${s.plan.ms.toFixed(0)} ms, most ${s.plan.most.toFixed(0)} | work time wrong by ${(s.work.error * 100).toFixed(0)}% after 20 logs (${s.work.count}, inside ${(s.work.inside * 100).toFixed(0)}%), ${(s.work.early * 100).toFixed(0)}% before | fitness ~ hidden body ${s.fitness.toFixed(2)} | average grade ${s.average.toFixed(1)} | ${Math.round((Date.now() - t0) / 1000)} s`);
if (s.harmed.length) console.log(`less sleep or mood than without the app: ${s.harmed.map((h) => `${h.person} mood ${h.mood.toFixed(2)} sleep ${h.sleep.toFixed(2)}`).join(', ')}`);
if (env.CRITIC) {
  console.log(`absurd: ${s.faults.length} in ${s.checks} checks | orders not followed: ${s.broken.length} of ${s.orders}`);
  for (const r of RULES) { const l = s.faults.filter((f) => f.rule === r.id); if (l.length) console.log(`  ${l.length}x rule ${r.id}, ${r.text}: ${l.slice(0, 2).map((f) => `${f.person} ${f.day} ${f.detail}`).join(' // ')}`); }
  for (const b of s.broken.slice(0, 6)) console.log('  not followed:', b);
}
