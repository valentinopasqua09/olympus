// The lock of the page online: an update goes out only if the whole lab has passed on exactly these engines. If not, the old version stays.
// node scripts/lab.ts write "gate 7" locked,locked-b   after a green lab. It checks the scores again, then writes LAB.json.
// node scripts/lab.ts check [other LAB.json]           says yes or no (on GitHub: output `passed`). A no is not a failure: the update waits.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Score } from '../simlab/compare.ts';

/** Every file of the app that the virtual lives really run, found from the imports. */
export function engines(root: string, start = 'simlab/olympus.ts', read = (f: string): string => readFileSync(join(root, f), 'utf8')): string[] {
  const seen = new Set<string>(), todo = [start];
  while (todo.length) { const f = todo.pop()!; if (seen.has(f)) continue; seen.add(f); for (const m of read(f).matchAll(/(?:from|import)\s*\(?\s*'(\.{1,2}\/[^']+\.ts)'/g)) todo.push(normalize(join(dirname(f), m[1]!))); }
  return [...seen].filter((f) => f.startsWith('src/')).sort();
}
export function mark(root: string, read = (f: string): string => readFileSync(join(root, f), 'utf8')): { files: number; hash: string } {
  const list = engines(root, undefined, read), h = createHash('sha256'); for (const f of list) h.update(`${f}\n${read(f)}\n`); return { files: list.length, hash: h.digest('hex') };
}
/** Everything a gate asks of the scores. An empty list: passed. The right subject has its own check, always shown and never hidden here (D146). */
export function refused(s: Score): string[] {
  const no: string[] = [], must = (ok: boolean, what: string): void => { if (!ok) no.push(what); };
  must(s.fair >= 0.8, `fair grade ${s.fair.toFixed(3)}`); must(s.exams.inside >= 0.7 && s.exams.inside <= 0.9, `exam range ${s.exams.inside.toFixed(2)}`); must(s.work.error <= 0.25, `work time ${s.work.error.toFixed(2)}`);
  for (const w of ['none', 'equal', 'deadline'] as const) must((s.versus[w]?.low ?? -1) > 0, `gain on ${w}`); must(s.faults.length === 0, `${s.faults.length} absurd`); must(s.broken.length === 0, `${s.broken.length} orders not followed`); must(s.checks > 0 && s.orders > 0, 'nothing was checked');
  must(s.harmed.every((h) => h.sleep >= -0.1 && h.mood >= -0.1), 'somebody is harmed'); return no;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..'), [what, a = '', b = ''] = process.argv.slice(2), now = mark(root);
  if (what === 'write') {
    const scores = b.split(',').map((g) => [g, (JSON.parse(readFileSync(`.cache/score-${g}.json`, 'utf8')) as { score: Score }).score] as const), wrong = scores.flatMap(([g, s]) => refused(s).map((x) => `${g}: ${x}`));
    for (const [g, s] of scores) console.log(`Right subject, ${g}: ${(100 * s.right.same).toFixed(1)}%. Judged by its own check (scripts/right-subject.ts).`);
    if (wrong.length) { console.log(`🔴 The lab did not pass: ${wrong.join(', ')}`); process.exit(1); }
    writeFileSync('LAB.json', `${JSON.stringify({ run: a, date: new Date().toISOString().slice(0, 10), ...now }, null, 1)}\n`); console.log(`🟢 ${a}: ${now.files} engine files, ${now.hash.slice(0, 12)}`);
  } else {
    const passed = ['LAB.json', a].filter((f) => f && existsSync(f)).map((f) => JSON.parse(readFileSync(f, 'utf8')) as { run: string; hash: string }).find((l) => l.hash === now.hash);
    const say = passed ? `🟢 These engines passed the whole lab (${passed.run}).` : '🟠 These engines have not passed the whole lab yet. The version online stays. The night lab decides, or a gate on the Mac.';
    console.log(say); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `passed=${passed ? 'yes' : 'no'}\n`); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${say}\n`);
  }
}
