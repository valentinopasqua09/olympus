// Writes SIM_REPORT.md, one page. Run: node scripts/sim-report.ts [group, or several: locked,locked-b] [seeds per person] [date]
// RUN="gate 7" gives this run a name: it is then kept in SIM_HISTORY.json, and compared with the run before.
// It reads the result of the last whole comparison of each group from .cache/score-<group>.json (written by the gate, or by scripts/sim-zeus.ts with SAVE=1). Without it, those lines stay ⚪.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { RIGHT_FLOOR, rightEnough, type Score } from '../simlab/compare.ts';
import { describeLife } from '../simlab/look.ts';
import { PARAMS } from '../simlab/params.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';
import { add, runOf, trend, type Run } from '../simlab/history.ts';
import { Reader } from '../simlab/reader.ts';
import { emptyScore, scoreText, summary } from '../simlab/score.ts';
import { simulate } from '../simlab/window.ts';
const [group = 'training', count = '3', date = ''] = process.argv.slice(2);
const start = performance.now();
const groups = group.split(','), list = groups.flatMap((g) => seeds(g as Group, Number(count), undefined, date));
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
interface Saved { group: string; seeds: number; days: number; score: Score }
const pc = (x: number) => `${Math.round(x * 100)}%`, kept: Score[] = [];
const zeusOf = (g: string): { title: string; lines: string[] } => {
const file = `.cache/score-${g}.json`, saved = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Saved) : null, z = saved?.score ?? null;
const vs = (w: 'none' | 'equal' | 'deadline' | 'dice') => { const v = z!.versus[w]!; return `${v.mean >= 0 ? '+' : ''}${v.mean.toFixed(2)} (95%: ${v.low.toFixed(2)} to ${v.high.toFixed(2)})`; };
if (z) kept.push(z); const worst = z ? { sleep: Math.min(0, ...z.harmed.map((h) => h.sleep)), mood: Math.min(0, ...z.harmed.map((h) => h.mood)) } : { sleep: 0, mood: 0 };
const lines = !z ? ['Fair grade', 'Predicts exam grades', 'Estimates work time', 'Chooses the right subject', 'Zeus is useful', 'Nobody harmed', 'No absurd advice', 'Notifications', 'Orders obeyed'].map((x) => `⚪ ${x}`) : [
  `${mark(z.fair >= 0.8)} Fair grade: ${z.fair.toFixed(2)} rank correlation with the true day (target 0.80), ${z.days.toLocaleString('en')} days`,
  `${mark(z.exams.inside >= 0.7 && z.exams.inside <= 0.9)} Exam range holds the real grade ${pc(z.exams.inside)} of the time (target 70–90%), wrong by ${z.exams.error.toFixed(1)} points (median)`,
  `${mark(z.work.error <= 0.25)} Work time wrong by ${pc(z.work.error)} after 20 logs in a subject (target 25%), by ${pc(z.work.early)} before`,
  `${rightEnough(z.right) && z.right.same < RIGHT_FLOOR ? '🟠' : mark(rightEnough(z.right))} Same subject as the truly best one: ${(100 * z.right.same).toFixed(1)}%, give or take ${(100 * z.right.wide).toFixed(1)} points of luck${rightEnough(z.right) && z.right.same < RIGHT_FLOOR ? '. It passes only with that margin' : ''} (floor ${pc(RIGHT_FLOOR)}, accepted by the owner. The first targets, 80% then 90%, are NOT reached: DECISIONS.md, D77 to D79). Less than a quarter point lost: ${pc(z.right.near)}`,
  `${mark(z.versus.none!.low > 0)} Zeus against no app: ${vs('none')}`,
  `${mark(z.versus.equal!.low > 0)} Zeus against equal time for everything: ${vs('equal')}`,
  `${mark(z.versus.deadline!.low > 0)} Zeus against nearest deadline first: ${vs('deadline')}`,
  ...(z.versus.dice ? [`${mark(z.versus.dice.bodyLow > 0)} Hercules against a random training plan of the same length: body ${z.versus.dice.body >= 0 ? '+' : ''}${z.versus.dice.body.toFixed(1)} out of 100, ${z.versus.dice.hurt.toFixed(1)} injured days more a year`] : []),
  `${mark(worst.sleep >= -0.1 && worst.mood >= -0.1)} Nobody harmed: worst person ${worst.sleep.toFixed(2)} h of sleep, ${worst.mood.toFixed(2)} of mood`,
  `${mark(z.faults.length === 0)} Absurd advice: ${z.faults.length} in ${z.checks.toLocaleString('en')} checks`,
  `${mark(!z.faults.some((f) => f.rule >= 39 && f.rule <= 44))} Notifications: at most 4 a day, none while asleep or in class, none about something already done`,
  `${mark(z.broken.length === 0)} Orders of Zeus not followed: ${z.broken.length} of ${z.orders.toLocaleString('en')}`,
];
return { title: z ? `### Zeus on group ${g}: ${saved!.days} days, ${saved!.seeds} sets of luck per person` : `### Zeus on group ${g}: ⚪ not measured yet`, lines };
};
const zeus = groups.map(zeusOf), HISTORY = 'SIM_HISTORY.json', old = existsSync(HISTORY) ? (JSON.parse(readFileSync(HISTORY, 'utf8')) as Run[]) : [];
const runs = process.env.RUN && kept.length === groups.length ? add(old, runOf(process.env.RUN, new Date().toISOString().slice(0, 10), kept, { f1: s.f1, falseSlips: s.falseSlips })) : old; if (runs !== old) writeFileSync(HISTORY, `[\n${runs.map((r) => ` ${JSON.stringify(r)}`).join(',\n')}\n]\n`);
// The furthest from what they deserved, over all groups.
const worstOf = kept.flatMap((z) => z.worst ?? []).sort((a, b) => Math.abs(b.given - b.deserved) - Math.abs(a.given - a.deserved)).slice(0, 5), named = (id: string) => PEOPLE.find((p) => p.id === id)?.label ?? id;
writeFileSync('SIM_REPORT.md', `# SimLab report

Seeds: **${group}** · ${PEOPLE.length} people × ${list.length} · ${days.toLocaleString('en')} virtual days

Good scores only say that the app behaves sensibly for **invented** people. They say nothing about a real life.

## Does the app reach its targets?
A gain of 1 = the usual gap between two people who live without any app (exams 40%, body 25%, money 20%, mood 15%).

${DONE.map((x) => `- ${x}`).join('\n')}

${zeus.map((z) => `${z.title}\n\n${z.lines.map((x) => `- ${x}`).join('\n')}`).join('\n\n')}

## Better or worse than the run before?

${trend(runs) || 'No run has been kept yet.'}

## The five worst days
The days whose grade is the furthest from the one they deserved, if the truth were known.

${worstOf.length ? `| Person | Luck | Day | Grade given | Deserved about |\n|---|---|---|---|---|\n${worstOf.map((w) => `| ${named(w.person)} | ${w.seed} | ${w.day} | ${w.given.toFixed(1)} | ${w.deserved.toFixed(1)} |`).join('\n')}` : '⚪ Not measured in this run.'}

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
