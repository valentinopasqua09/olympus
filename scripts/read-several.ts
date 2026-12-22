// Several texts in one day. Run: node scripts/read-several.ts
import { readFileSync } from 'node:fs';
import { got, parseCases } from '../tests/parser/brief.ts';
let bad = 0; const cases = parseCases(readFileSync('tests/parser/several.txt', 'utf8'));
for (const c of cases) { const g = got(c); if (g.join('; ') !== c.want.join('; ')) { bad++; console.log(`${c.text}\n   want ${c.want.join('; ')}\n   got  ${g.join('; ')}`); } }
console.log(`${cases.length - bad}/${cases.length} right`);
