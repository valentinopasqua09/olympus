// How well Zeus reads the virtual people. Run: node scripts/sim-read.ts [group] [seeds] [days] [mistakes to show] [part of a mistake]
import { PEOPLE } from '../simlab/people.ts';
import { Reader } from '../simlab/reader.ts';
import { emptyScore, scoreText, summary } from '../simlab/score.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { simulate } from '../simlab/window.ts';
const [group = 'training', count = '1', days = '90', show = '0', part = ''] = process.argv.slice(2);
if (group.startsWith('locked')) throw new Error('Locked seeds are only for the gate.');
const all = emptyScore(); let ms = 0;
for (const p of PEOPLE) {
  const one = emptyScore();
  for (const seed of seeds(group as Group, Number(count))) {
    const reader = new Reader(), run = simulate(p, seed, '2026-09-07', Number(days), reader);
    for (const d of run.days) { const got = d.said && reader.read.get(d.said.day); if (d.said && got) { scoreText(one, d.said, got); scoreText(all, d.said, got); } }
    ms += reader.milliseconds;
  }
  const s = summary(one);
  console.log(`${p.id.padEnd(24)} F1 ${s.f1.toFixed(3)} P ${s.precision.toFixed(3)} R ${s.recall.toFixed(3)} time ${s.startError} false slips ${s.falseSlips} asks ${s.questionsPerText.toFixed(1)}`);
}
console.log(JSON.stringify(summary(all)), `${(ms / all.texts).toFixed(1)} ms per text`);
for (const m of all.mistakes.filter((x) => x.includes(part)).slice(0, Number(show))) console.log('-', m);
if (process.argv[7] === 'kinds') {
  const n = new Map<string, number>();
  for (const m of all.mistakes) for (const x of m.split('\n')[0]!.split(' | ')[1]!.split(' ; ')) { const k = x.replace(/\d+(\.\d+)?/g, 'N'); n.set(k, (n.get(k) ?? 0) + 1); }
  for (const [k, c] of [...n].sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log(String(c).padStart(4), k);
}
