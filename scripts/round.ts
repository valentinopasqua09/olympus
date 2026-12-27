// One improvement round: lives of a year on seeds never used before, then the five worst days in full, to judge by eye.
// Run: node scripts/round.ts <name of the round> [seeds] [days]   Then: LOOK=1 to read the worst days again from the saved result.
// Every seed group "night-<name>" is new as long as the name is new. A used name is never used twice to prove anything.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gradeDay } from '../src/agents/zeus/grade.ts';
import { momentOf } from '../src/core/day.ts';
import { RULES } from '../simlab/absurd.ts';
import { everyone, joinLives, jobsFor, score, type Score, type WorstDay } from '../simlab/compare.ts';
import { trueQuality } from '../simlab/judge.ts';
import { Olympus } from '../simlab/olympus.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { simulate } from '../simlab/window.ts';

const [name = 'try', count = '5', days = '365'] = process.argv.slice(2), file = `.cache/round-${name}.json`, START = '2026-09-07', TZ = 'Europe/Paris', hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const LONG = Number(days); let s: Score;
if (process.env.LOOK && existsSync(file)) s = JSON.parse(readFileSync(file, 'utf8')) as Score;
else { const jobs = jobsFor(PEOPLE.map((p) => p.id).filter((id) => !process.env.WHO || process.env.WHO.split(',').includes(id)), seeds((process.env.GROUP ?? 'night') as Group, Number(count), false, name), ['zeus'], Number(days), true), parts = process.env.PARTS; s = score(parts ? joinLives(readdirSync(parts).filter((f) => /^lives-.*\.bin$/.test(f)).map((f) => `${parts}/${f}`), jobs) : await everyone(jobs)); mkdirSync('.cache', { recursive: true }); writeFileSync(file, JSON.stringify(s)); }
const pc = (x: number) => `${(100 * x).toFixed(1)}%`;
console.log(`round ${name}: fair ${s.fair.toFixed(3)} (per life ${s.fairPerLife.toFixed(3)}) over ${s.days} days | exams inside ${pc(s.exams.inside)} of ${s.exams.count}, error ${s.exams.error.toFixed(2)} | work time ${pc(s.work.error)} | right subject ${pc(s.right.same)} ± ${pc(s.right.wide)} | absurd ${s.faults.length} of ${s.checks} | orders not followed ${s.broken.length} of ${s.orders} | plan ${s.plan.ms.toFixed(0)} ms, most ${s.plan.most.toFixed(0)}`);
for (const r of RULES) { const l = s.faults.filter((f) => f.rule === r.id); if (l.length) console.log(`  ${l.length}x rule ${r.id}, ${r.text}: ${l.slice(0, 3).map((f) => `${f.person} ${f.day} ${f.detail}`).join(' // ')}`); }
for (const b of s.broken.slice(0, 6)) console.log('  not followed:', b);

function look(w: WorstDay): void {
  const p = PEOPLE.find((x) => x.id === w.person)!, app = new Olympus(), r = simulate(p, w.seed, START, LONG, app) /* The whole year again: a shorter one would be another life. */, at = r.days.findIndex((d) => d.truth.day === w.day), d = r.days[at]!, next = r.days[at + 1], last = r.days.at(-1)!.truth.day;
  const world = app.world(momentOf(last, 1380, TZ), TZ, last), g = gradeDay(world, w.day), facts = world.day(w.day), plan = world.plans.get(w.day);
  if (g.grade && Math.abs(g.grade.value - w.given) > 1e-6) throw new Error(`not the same life: ${g.grade.value} and ${w.given}`);
  console.log(`\n=== ${w.person} ${w.seed} ${w.day}: given ${w.given.toFixed(1)}, deserved about ${w.deserved.toFixed(1)} (true quality ${trueQuality(d.truth, d.guidance.items, p)?.toFixed(2)})`);
  console.log(`truth: up ${hm(d.truth.wake)} (wants ${hm(p.wakeTarget)}), bed ${hm(d.truth.bed)} (wants ${hm(p.bedTarget)}), mood ${d.truth.mood}, drinks ${d.truth.drinks}${d.truth.sick ? ', ILL' : ''}\n  ${d.truth.blocks.map((b) => `${hm(b.start)}-${hm(b.end)} ${b.activity}${b.title ? ` ${b.title}` : ''}`).join(' | ')}`);
  console.log(`told: ${JSON.stringify(d.said && 'text' in d.said ? d.said.text : d.said)?.slice(0, 1200)}`);
  console.log(`read: up ${facts?.wake == null ? '?' : hm(facts.wake)}, bed ${facts?.bed == null ? '?' : hm(facts.bed)}, habits ${JSON.stringify(facts?.slips)}\n  ${facts?.blocks.map((b) => `${hm(b.start)}-${hm(b.end)} ${b.activity}${b.subject ? ` ${b.subject}` : ''}${b.sport ? ` ${b.sport}` : ''}${b.guessed ? ' (guessed)' : ''}`).join(' | ')}`);
  console.log(`questions: ${app.app.questions(w.day, { now: momentOf(last, 1380, TZ), tz: TZ }).map(({ q, answered }) => `${q.ask}${'habit' in q ? ` ${q.habit}` : ''}${'title' in q ? ` ${q.title}` : ''}: ${JSON.stringify(answered) ?? 'no answer'}`).join(', ') || 'none'}`);
  console.log(`plan: ${plan?.blocks.map((b) => `${hm(b.start)}-${hm(b.end)} ${b.title}${b.action ? ` / ${b.action}` : ''} [${b.weight.toFixed(1)}]`).join(' | ')} | bed ${plan?.bed == null ? '-' : hm(plan.bed)}`);
  console.log(`first asked: ${d.guidance.items.map((i) => `${i.start == null ? '' : `${hm(i.start)} `}${i.activity}${i.subject ? ` ${i.subject}` : ''}${i.sport ? ` ${i.sport}` : ''} ${i.minutes}`).join(', ')}`);
  console.log(g.grade ? `grade ${g.grade.shown}: ${g.grade.steps.map((x) => `${x.label} ${x.points.toFixed(1)}${x.done === undefined ? '' : ` (${Math.round(100 * x.done)}% done)`}`).join(', ')}` : `no grade: ${g.why}`);
  if (next) console.log(`next morning: ${next.guidance.items.map((i) => `${i.start == null ? '' : `${hm(i.start)} `}${i.activity}${i.subject ? ` ${i.subject}` : ''}${i.sport ? ` ${i.sport}` : ''} ${i.minutes}`).join(', ')}`);
}
for (const w of s.worst ?? []) look(w);
