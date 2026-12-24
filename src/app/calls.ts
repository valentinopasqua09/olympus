// What Zeus will say in the next 7 days, ready to be locked and sent at the right minute even if I never open the app.
import { addDays } from '../core/day.ts';
import { AHEAD, MOST, noticesOf, useful, type Notice } from '../agents/zeus/notices.ts';
import { planDay } from '../agents/zeus/plan.ts';
import { World } from '../agents/world.ts';
import { SEED, type At, type Olympus } from './olympus.ts';

export interface Call { /** Always the same for the same message: it can never ring twice. */ key: string; at: number; title: string; body: string; /** The screen it opens. */ to: string }
const TO: Record<Notice['code'], string> = { morning: '#/plan', task: '#/', bed: '#/tell', calm: '#/tell' };
const breath = (): Promise<void> => new Promise((ok) => setTimeout(ok));
/** One day at a time: a tap never waits for the seven. `null`: something changed in between, ask again. */
export async function callsOf(app: Olympus, at: At): Promise<Call[] | null> {
  const world = app.world(at), size = app.state.size, out: Notice[] = [];
  // What already rang today counts in the four of the day.
  const rang = world.all('notice').filter((n) => n.key.startsWith(world.today) && n.code !== 'welcome' && n.code !== 'week' && n.code !== 'month').length;
  if (!world.all('profile').length) return [];
  for (let i = 0; i < AHEAD; i++) {
    if (i) { await breath(); if (app.state.size !== size) return null; }
    const day = addDays(world.today, i), view = i ? new World(app.state, at.now, at.tz, day) : world, plan = world.plans.get(day) ?? planDay(view, day, SEED).fields, list = noticesOf(view, day, plan).filter((n) => useful(world, n));
    out.push(...(i ? list : keepFew(list, MOST - rang)));
  }
  return out.map((n) => ({ key: `${n.day}/${n.code}/${n.minute}/${n.title}`, at: n.at, title: n.title, body: n.body, to: TO[n.code] }));
}
/** The bedtime is the last to go. */
function keepFew(list: Notice[], n: number): Notice[] { if (n <= 0) return []; if (list.length <= n) return list; const bed = list.filter((x) => x.code === 'bed'); return [...list.filter((x) => x.code !== 'bed').slice(0, Math.max(0, n - bed.length)), ...bed].slice(0, n); }
