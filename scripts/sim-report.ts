// Writes SIM_REPORT.md, one page. Run: node scripts/sim-report.ts [training|validation|locked|night] [seeds per person] [date]
import { writeFileSync } from 'node:fs';
import { describeLife } from '../simlab/look.ts';
import { PARAMS } from '../simlab/params.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { Reader } from '../simlab/reader.ts';
import { emptyScore, scoreText, summary } from '../simlab/score.ts';
import { simulate } from '../simlab/window.ts';
const [group = 'training', count = '3', date = ''] = process.argv.slice(2);
const start = performance.now();
const list = seeds(group as Group, Number(count), undefined, date);
let days = 0;
const reading = emptyScore();
const rows = PEOPLE.map((p) => {
  // The parser only reads and never advises, so these lives are the same as without any app.
  const runs = list.map((s) => { const reader = new Reader(), run = simulate(p, s, '2026-09-07', 365, reader); for (const d of run.days) { const got = d.said && reader.read.get(d.said.day); if (d.said && got) scoreText(reading, d.said, got); } return run; });
  days += runs.reduce((s, r) => s + r.days.length, 0);
  const l = describeLife(runs), clock = `${Math.floor(l.bed / 60) % 24}:${String(Math.floor(l.bed % 60)).padStart(2, '0')}`;
  return `| ${p.label} | ${l.sleep.toFixed(1)} h | ${clock} | ${l.studyWeek.toFixed(0)} h | ${l.grade.toFixed(1)} | ${l.sportWeek.toFixed(1)} | ${l.businessWeek.toFixed(0)} h | ${l.screensDay.toFixed(1)} h | ${l.mood.toFixed(1)} | ${Math.round(l.logs * 100)}% |`;
});
const sourced = Object.values(PARAMS).filter((p) => p.why !== 'assumption').length;
const s = summary(reading), mark = (ok: boolean) => (ok ? '🟢' : '🔴');
const DONE = [
  `${mark(s.f1 >= 0.9)} Understands my text: ${(s.f1 * 100).toFixed(1)}% (target 90%), times wrong by ${s.startError} min (median, target 15)`,
  `${mark(s.falseSlipsOnTraps === 0)} False bad habits on ${s.trapTexts.toLocaleString('en')} trap texts: ${s.falseSlipsOnTraps} (target 0). On all ${s.texts.toLocaleString('en')} texts: ${s.falseSlips}`,
  `${mark(s.slipRecall >= 0.9)} Real bad habits seen: ${(s.slipRecall * 100).toFixed(0)}% · ${s.questionsPerText.toFixed(1)} quick questions per text`,
];
const LATER = ['Fair grade', 'Predicts exam grades', 'Estimates work time', 'Chooses the right subject', 'Zeus is useful', 'Nobody harmed', 'No absurd advice', 'Conditions obeyed', 'Notifications'];
writeFileSync('SIM_REPORT.md', `# SimLab report

Seeds: **${group}** · ${PEOPLE.length} people × ${list.length} · ${days.toLocaleString('en')} virtual days

Good scores only say that the app behaves sensibly for **invented** people. They say nothing about a real life.

## Does the app reach its targets?
⚪ = not built yet, so not measured.

${DONE.map((x) => `- ${x}`).join('\n')}
${LATER.map((x) => `- ⚪ ${x}`).join('\n')}

## Do the virtual people look real?
They live here **without any app**.

| Person | Sleep | Bed | Study/week | Grade /20 | Sport/week | Business/week | Screens/day | Mood /5 | Writes |
|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}

## Honesty
- Reading is easier here than in real life: these texts come from a generator. Hand-written exams, scored once after freezing the parser: ordinary days 94% line by line (81 of 90 completely right); deliberately tricky words, 6 false bad habits in 105 sentences. So the app must always show a bad habit before it counts.
- ${sourced} main numbers have a published source, ${Object.keys(PARAMS).length - sourced} are labelled "assumption".
- The small weights inside \`simlab/life.ts\` are assumptions too.
`);
console.log(`${days} days in ${((performance.now() - start) / 1000).toFixed(1)} s -> SIM_REPORT.md`);
