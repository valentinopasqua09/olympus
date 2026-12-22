// On the owner's Mac only: no tracked file may repeat 9 words in a row from the private specification, even across lines. Says where, never what.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
const SOURCE = 'Life_tracker_build_prompt_v2.md', N = 9;
if (!existsSync(SOURCE)) process.exit(0);
const words = (s: string) => [...s.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ w: m[0].toLowerCase(), at: m.index }));
const grams = (l: { w: string; at: number }[]) => l.slice(0, Math.max(0, l.length - N + 1)).map((x, i) => ({ at: x.at, text: l.slice(i, i + N).map((y) => y.w).join(' ') }));
const secret = new Set(grams(words(readFileSync(SOURCE, 'utf8'))).map((g) => g.text));
const files = execFileSync('git', ['ls-files', '-c'], { encoding: 'utf8' }).split('\n').filter((f) => f && existsSync(f) && !/package-lock|\.(png|ico|woff2?)$/.test(f));
let bad = 0;
for (const f of files) {
  const text = readFileSync(f, 'utf8'), lines = new Set(grams(words(text)).filter((g) => secret.has(g.text)).map((g) => text.slice(0, g.at).split('\n').length));
  for (const line of lines) { bad++; console.log(`🔴 private words in ${f}, from line ${line}`); }
}
console.log(bad ? `${bad} places repeat the private specification` : 'No private words in the public files.');
process.exitCode = bad ? 1 : 0;
