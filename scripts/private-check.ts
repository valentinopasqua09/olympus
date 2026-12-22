// On the owner's Mac only: no tracked file may repeat 9 words in a row from the private specification. Says where, never what.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
const SOURCE = 'Life_tracker_build_prompt_v2.md', N = 9;
if (!existsSync(SOURCE)) process.exit(0);
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ');
const grams = (w: string[]) => w.slice(0, Math.max(0, w.length - N + 1)).map((_, i) => w.slice(i, i + N).join(' '));
const secret = new Set(grams(words(readFileSync(SOURCE, 'utf8'))));
const files = execFileSync('git', ['ls-files', '-c'], { encoding: 'utf8' }).split('\n').filter((f) => f && !/package-lock|\.(png|ico|woff2?)$/.test(f));
let bad = 0;
for (const f of files) {
  if (!existsSync(f)) continue;
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => { const n = grams(words(line)).filter((g) => secret.has(g)).length; if (n) { bad++; console.log(`🔴 private words in ${f}:${i + 1} (${n + N - 1} in a row or more)`); } });
}
console.log(bad ? `${bad} lines repeat the private specification` : 'No private words in the public files.');
process.exitCode = bad ? 1 : 0;
