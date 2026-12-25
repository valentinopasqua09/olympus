// One part of a big simulation, on one machine: all the people with one seed. The parts are judged together by tests/sim/zeus.test.ts (SIM_PARTS) or scripts/round.ts (PARTS).
// Run: node scripts/lives.ts <group> <which seed, from 1> <days> [date or name] [rivals, or "zeus" alone]
import { everyone, jobsFor, keepLives, RIVALS } from '../simlab/compare.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds, type Group } from '../simlab/seeds.ts';

const [group = 'training', which = '1', days = '365', date = 'manual', who = 'rivals'] = process.argv.slice(2), seed = seeds(group as Group, Number(which), undefined, date).at(-1)!;
const lives = await everyone(jobsFor(PEOPLE.map((p) => p.id), [seed], who === 'zeus' ? ['zeus'] : [...RIVALS, 'dice'], Number(days), true));
keepLives(`.cache/lives-${group}-${which}.bin`, lives); console.log(`${lives.length} lives of ${days} days, part ${which} of ${group}. They are judged together with the other parts.`);
