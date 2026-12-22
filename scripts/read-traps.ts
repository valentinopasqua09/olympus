// Trap sentences: none is a bad habit of mine today. Run: node scripts/read-traps.ts [file]
import { readFileSync } from 'node:fs';
import { brief, CONTEXT, parseCases } from '../tests/parser/brief.ts';
import { understand } from '../src/parser/understand.ts';
let bad = 0, asked = 0;
const cases = parseCases(readFileSync(`tests/parser/${process.argv[2] ?? 'traps'}.txt`, 'utf8'));
for (const c of cases) {
  const u = understand([{ text: c.text, writtenAt: c.writtenAt }], CONTEXT), slips = Object.keys(u.slips), ask = u.questions.some((q) => q.ask === 'slip');
  if (slips.length) bad++; if (ask) asked++;
  if (slips.length || ask) console.log(`${slips.length ? 'FALSE SLIP' : 'asks'}: ${c.text} -> ${slips.join()} ${brief(u).join('; ')}`);
}
console.log(`${cases.length} traps, ${bad} false slips, ${asked} questions`);
