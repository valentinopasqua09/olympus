// The game side: experience, levels, streaks. Points are written once and never taken away.
import { addDays, type Day } from '../core/day.ts';
import type { Activity, Agent } from '../core/model/kinds.ts';
import { AGENTS } from '../core/model/kinds.ts';
import { doneOf, gradeDay } from '../agents/zeus/grade.ts';
import type { World } from '../agents/world.ts';

export type Player = Agent | 'zeus';
const AREA: Partial<Record<Activity, Agent>> = { study: 'job', anki: 'job', sport: 'hercules', business: 'money', hobby: 'life', social: 'life', family: 'life' };
/** Points per minute. Free time counts too, but nobody becomes a legend by only resting. */
export const RATE: Record<Agent, number> = { job: 1, money: 1.2, hercules: 1.6, life: 0.5 };
/** The first hour and a half of a day counts fully, the rest for a third, up to five hours: a balanced week brings me further than one long night. */
const FULL = 90, MOST = 300, counted = (minutes: number): number => Math.min(FULL, minutes) + Math.max(0, Math.min(MOST, minutes) - FULL) / 3;

/** What a told day is worth. The time given to each part of my life, and for Zeus the grade itself. */
export function earned(world: World, day: Day): Partial<Record<Player, number>> {
  const d = world.day(day), out: Partial<Record<Player, number>> = {}; if (!d?.told) return out;
  const minutes: Partial<Record<Agent, number>> = {};
  for (const x of doneOf(d.blocks)) { const a = AREA[x.activity]; if (a) minutes[a] = (minutes[a] ?? 0) + x.minutes; }
  for (const a of AGENTS) { const p = Math.round(counted(minutes[a] ?? 0) * RATE[a]); if (p > 0) out[a] = p; }
  const g = gradeDay(world, day).grade;
  // Telling the day is already worth something: a bad day told honestly is a good habit.
  out.zeus = 20 + (g ? Math.round(g.shown * 6) : 0);
  return out;
}
/** All my points. For one day and one agent, the highest amount ever written counts. */
export function points(world: World): Record<Player, number> {
  return world.once('game/points', () => {
    const best = new Map<string, number>(), out: Record<Player, number> = { zeus: 0, money: 0, job: 0, hercules: 0, life: 0 };
    for (const x of world.all('xp')) { const k = `${x.day}/${x.agent}`; best.set(k, Math.max(best.get(k) ?? 0, x.points)); }
    for (const [k, p] of best) out[k.slice(11) as Player] += p;
    return out;
  });
}
/** Points needed to reach a level: 1 costs nothing, 2 costs one good day, and each one a little more. The last rank takes about two years. */
export const threshold = (level: number): number => Math.round(120 * (level - 1) ** 1.7);
export interface Level { level: number; points: number; /** Inside the level: from 0 to 1. */ progress: number; next: number }
export function levelOf(p: number): Level {
  let level = 1; while (threshold(level + 1) <= p) level++;
  const from = threshold(level), to = threshold(level + 1);
  return { level, points: p, progress: (p - from) / (to - from), next: to - p };
}
export const RANKS: readonly [level: number, name: string][] = [[1, 'Mortal'], [3, 'Traveller'], [6, 'Warrior'], [10, 'Hero'], [15, 'Champion'], [22, 'Demigod'], [32, 'Titan'], [45, 'Olympian']];
export const rankOf = (level: number): string => RANKS.filter(([l]) => l <= level).at(-1)![1];

/** Days told in a row. Today does not break it: the evening is not over. A day in bed with a fever does not break it either. */
export function streak(world: World): { days: number; today: boolean; best: number } {
  return world.once('game/streak', () => {
    const told = new Set(world.days.filter((d) => d.told).map((d) => d.day)), excused = (d: Day) => world.period(d, 'sick') !== undefined;
    const today = told.has(world.today); let days = Number(today), best = 0, run = 0;
    for (let d = addDays(world.today, -1); told.has(d) || excused(d); d = addDays(d, -1)) { if (told.has(d)) days++; if (d < '2000') break; }
    const first = world.days.find((d) => d.told)?.day;
    if (first) for (let d = first; d <= world.today; d = addDays(d, 1)) { if (told.has(d)) best = Math.max(best, ++run); else if (!excused(d) && d !== world.today) run = 0; }
    return { days, today, best: Math.max(best, days) };
  });
}
