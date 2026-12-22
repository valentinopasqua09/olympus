// A quick look at the virtual lives. Run: node scripts/sim-look.ts [seed] [person] [firstDay] [days]
import { Life } from '../simlab/life.ts';
import { PEOPLE } from '../simlab/people.ts';

const [seed = 'look', who, from = '30', count = '2'] = process.argv.slice(2);
const avg = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : NaN);
const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const start = performance.now();
const lives = PEOPLE.filter((p) => !who || p.id === who).map((p) => { const l = new Life(p, seed, '2026-09-07', 365); for (let i = 0; i < 365; i++) l.nextDay(); return l; });
if (who) {
  for (const d of lives[0]!.history.slice(Number(from), Number(from) + Number(count))) {
    console.log(`\n${d.day} up ${hm(d.wake)} bed ${hm(d.bed)} slept ${d.sleepHours.toFixed(1)} mood ${d.mood} stress ${d.stress.toFixed(2)} debt ${d.sleepDebt.toFixed(1)}${d.sick ? ' SICK' : ''}`);
    for (const b of d.blocks) console.log(`  ${hm(b.start)}-${hm(b.end)} ${b.activity} ${b.title}${b.concepts ? ` [${b.concepts}]` : ''}${b.drinks ? ` ${b.drinks} drinks` : ''}${b.details ? ` ${JSON.stringify(b.details)}` : ''}`);
  }
} else {
  const table: Record<string, Record<string, string | number>> = {};
  for (const l of lives) {
    const h = (a: string, days = l.history) => avg(days.map((d) => d.blocks.filter((b) => b.activity === a).reduce((s, b) => s + b.end - b.start, 0) / 60));
    const share = (f: (d: (typeof l.history)[number]) => boolean) => Math.round(100 * avg(l.history.map((d) => Number(f(d)))));
    const last = l.history.at(-1)!;
    table[l.person.id] = {
      sleep: avg(l.history.map((d) => d.sleepHours)).toFixed(1), bed: hm(Math.round(avg(l.history.map((d) => d.bed)))), 'study/wk': (7 * (h('study') + h('anki'))).toFixed(1), 'holiday/wk': (7 * h('study', l.history.filter((d) => !d.school))).toFixed(1),
      grade: avg(l.results.map((x) => x.grade)).toFixed(1), exams: l.results.length, 'sport/wk': (7 * avg(l.history.map((d) => d.blocks.filter((b) => b.activity === 'sport').length))).toFixed(1), 'biz/wk': (7 * h('business')).toFixed(1),
      eur: Math.round(l.businesses.reduce((s, b) => s + b.revenue - b.spent, 0) / 100), 'scroll/d': h('scrolling').toFixed(1), 'games/d': h('video-games').toFixed(1), 'drink%': share((d) => d.drinks > 0), 'mast%': share((d) => d.blocks.some((b) => b.activity === 'masturbation')),
      'social/wk': (7 * h('social')).toFixed(1), rest: h('rest').toFixed(1), mood: avg(l.history.map((d) => d.mood)).toFixed(2), stress: avg(l.history.map((d) => d.stress)).toFixed(2), sick: share((d) => d.sick), hurt: share((d) => d.injured), str: `${l.person.startStrength}>${last.strength.toFixed(2)}`, cardio: `${l.person.startCardio}>${last.cardio.toFixed(2)}`,
    };
  }
  console.table(table);
}
console.log(`${Math.round(performance.now() - start)} ms`);
