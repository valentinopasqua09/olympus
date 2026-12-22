// Read what the virtual people write. Run: node scripts/sim-listen.ts [seed] [count]
import { PEOPLE } from '../simlab/people.ts';
import { simulate } from '../simlab/window.ts';
const [seed = 'listen', count = '1'] = process.argv.slice(2);
for (const p of PEOPLE) for (const d of simulate(p, seed, '2026-09-07', 60).days.filter((x) => x.said).slice(20 - Number(count) > 0 ? -Number(count) : 0)) console.log(`${p.id} (${d.said!.text.split(' ').length} words): ${d.said!.text}\n`);
