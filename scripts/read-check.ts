// Shows the sentences Zeus misreads. Run: node scripts/read-check.ts [file] [how many to show]
import { readFileSync } from 'node:fs';
import { got, parseCases } from '../tests/parser/brief.ts';
const [file = 'sentences', max = '60'] = process.argv.slice(2);
const cases = parseCases(readFileSync(`tests/parser/${file}.txt`, 'utf8'));
let bad = 0;
for (const c of cases) { const g = got(c); if (g.join('; ') !== c.want.join('; ')) { bad++; if (bad <= Number(max)) console.log(`${c.text}\n   want ${c.want.join('; ')}\n   got  ${g.join('; ')}`); } }
console.log(`${cases.length - bad}/${cases.length} right`);
