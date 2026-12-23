// A virtual student's whole life as a backup file, to try the screens with a full app. Never a real person. Run: node scripts/demo-life.ts [person] [days] [out.json]
// The last evening is left open: the plan of the last day exists, nothing is told yet.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { writeBackup } from '../src/core/log/backup.ts';
import { addDays, momentOf } from '../src/core/day.ts';
import { Olympus } from '../simlab/olympus.ts';
import { PEOPLE } from '../simlab/people.ts';
import { seeds } from '../simlab/seeds.ts';
import { simulate } from '../simlab/window.ts';

export const TZ = 'Europe/Paris';
export function demo(person: string, days: number, start = '2026-09-07'): { app: Olympus; today: string } {
  const app = new Olympus(); simulate(PEOPLE.find((p) => p.id === person)!, seeds('training', 1)[0]!, start, days, app); app.app.take();
  return { app, today: addDays(start, days) };
}
if (process.argv[1]?.endsWith('demo-life.ts')) {
  const [person = 'athlete', days = '60', out = `.cache/demo/${person}-${days}.json`] = process.argv.slice(2), t = Date.now(), { app, today } = demo(person, Number(days)), now = momentOf(today, 480, TZ);
  app.app.open({ now, tz: TZ }); app.app.take(); mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, writeBackup(app.state.events(), now)); console.log(`${out}: ${app.state.size} entries, today is ${today}, ${Date.now() - t} ms`);
}
