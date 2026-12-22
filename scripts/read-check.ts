// Shows the sentences Zeus misreads. Run: node scripts/read-check.ts [file] [how many to show]
import { readFileSync } from 'node:fs';
import { got, parseCases } from '../tests/parser/brief.ts';
const [file = 'sentences', max = '60'] = process.argv.slice(2);
const cases = parseCases(readFileSync(`tests/parser/${file}.txt`, 'utf8'));
let bad = 0, hit = 0, gotAll = 0, wantAll = 0;
for (const c of cases) { const g = got(c); gotAll += g.length; wantAll += c.want.length; const left = [...g]; for (const x of c.want) { const i = left.indexOf(x); if (i >= 0) { hit++; left.splice(i, 1); } } if (g.join('; ') !== c.want.join('; ')) { bad++; if (bad <= Number(max)) console.log(`${c.text}\n   want ${c.want.join('; ')}\n   got  ${g.join('; ')}`); } }
console.log(`${cases.length - bad}/${cases.length} texts all right · line by line F1 ${((2 * hit) / Math.max(1, gotAll + wantAll)).toFixed(3)}`);
