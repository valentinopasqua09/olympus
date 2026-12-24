// The "right subject" check, alone (D146). It reads the scores kept by the lives already played (.cache/score-<group>.json) and always shows the number.
// Run: node scripts/right-subject.ts night | node scripts/right-subject.ts locked,locked-b
// It ends in red when a group is under the owner's floor, even with its margin of luck, or was not measured.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { RIGHT_FLOOR, rightEnough, type Score } from '../simlab/compare.ts';
const [groups = 'night', folder = '.cache'] = process.argv.slice(2), pc = (x: number) => (100 * x).toFixed(1);
let red = false;
const lines = groups.split(',').map((g) => {
  const file = `${folder}/score-${g}.json`;
  if (!existsSync(file)) { red = true; return `🔴 Right subject, group ${g}: not measured`; }
  const r = (JSON.parse(readFileSync(file, 'utf8')) as { score: Score }).score.right, ok = r.count > 500 && rightEnough(r);
  if (!ok) red = true;
  return `${!ok ? '🔴' : r.same < RIGHT_FLOOR ? '🟠' : '🟢'} Right subject, group ${g}: ${pc(r.same)}%, give or take ${pc(r.wide)} (${r.count} choices). Floor ${pc(RIGHT_FLOOR)}%${ok && r.same < RIGHT_FLOOR ? ', reached only with the margin of luck' : ok ? '' : ', NOT reached'}. First target 80%: ${r.same >= 0.8 ? 'reached' : 'not reached'}`;
});
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.map((l) => `- ${l}`).join('\n')}\n`);
process.exitCode = red ? 1 : 0;
