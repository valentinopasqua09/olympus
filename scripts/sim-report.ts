// Writes SIM_REPORT.md, one page. Run: node scripts/sim-report.ts [training|validation|locked|night] [seeds per person] [date]
import { writeFileSync } from 'node:fs';
import { describeLife } from '../simlab/look.ts';
import { PARAMS } from '../simlab/params.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { simulate } from '../simlab/window.ts';
const [group = 'training', count = '3', date = ''] = process.argv.slice(2);
const start = performance.now();
const list = seeds(group as Group, Number(count), undefined, date);
let days = 0;
const rows = PEOPLE.map((p) => {
  const runs = list.map((s) => simulate(p, s, '2026-09-07', 365));
  days += runs.reduce((s, r) => s + r.days.length, 0);
  const l = describeLife(runs), clock = `${Math.floor(l.bed / 60) % 24}:${String(Math.floor(l.bed % 60)).padStart(2, '0')}`;
  return `| ${p.label} | ${l.sleep.toFixed(1)} h | ${clock} | ${l.studyWeek.toFixed(0)} h | ${l.grade.toFixed(1)} | ${l.sportWeek.toFixed(1)} | ${l.businessWeek.toFixed(0)} h | ${l.screensDay.toFixed(1)} h | ${l.mood.toFixed(1)} | ${Math.round(l.logs * 100)}% |`;
});
const sourced = Object.values(PARAMS).filter((p) => p.why !== 'assumption').length;
const LATER = ['Understands my text', 'No false bad habit', 'Fair grade', 'Predicts exam grades', 'Estimates work time', 'Chooses the right subject', 'Zeus is useful', 'Nobody harmed', 'No absurd advice', 'Conditions obeyed', 'Notifications'];
writeFileSync('SIM_REPORT.md', `# SimLab report

Seeds: **${group}** · ${PEOPLE.length} people × ${list.length} · ${days.toLocaleString('en')} virtual days

Good scores only say that the app behaves sensibly for **invented** people. They say nothing about a real life.

## Does the app reach its targets?
⚪ = not built yet, so not measured.

${LATER.map((x) => `- ⚪ ${x}`).join('\n')}

## Do the virtual people look real?
They live here **without any app**.

| Person | Sleep | Bed | Study/week | Grade /20 | Sport/week | Business/week | Screens/day | Mood /5 | Writes |
|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}

## Honesty
- ${sourced} main numbers have a published source, ${Object.keys(PARAMS).length - sourced} are labelled "assumption".
- The small weights inside \`simlab/life.ts\` are assumptions too.
`);
console.log(`${days} days in ${((performance.now() - start) / 1000).toFixed(1)} s -> SIM_REPORT.md`);
