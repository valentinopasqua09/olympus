// The test estimate: an index from 0 to 100 made of habits, compared with my own first 28 days. Sources: EVIDENCE.md.
import { addDays, type Day } from '../../core/day.ts';
import type { World } from '../world.ts';
import { clamp, mean } from '../stats.ts';
import { sessionOf } from './body.ts';

export const WARNING = 'Estimate, not a blood test.';
const WEIGHT = { sleep: 0.45, food: 0.25, training: 0.15, alcohol: 0.15 };
type Part = keyof typeof WEIGHT;
export interface Index { value: number; /** Points above or below my own first 28 days. */ change: number | null; /** Share of what counts that I really told, 0-1. */ confidence: number; parts: Partial<Record<Part, number>>; weakest: Part | null; warning: typeof WARNING }

/** One week ending on a day: each part between 0 and 1, only when I told something about it. */
function week(world: World, until: Day): { parts: Partial<Record<Part, number>>; known: number } {
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(until, -i)), parts: Partial<Record<Part, number>> = {};
  const sleep = days.map((d) => world.sleep(d)).filter((h) => h !== null), told = days.map((d) => world.day(d)).filter((d) => d?.told === true);
  const health = world.once('health/map', () => new Map(world.all('healthDay').map((h) => [h.day, h]))), logs = days.map((d) => health.get(d)).filter((h) => h !== undefined);
  if (sleep.length >= 2) parts.sleep = clamp((mean(sleep.map((h) => Math.min(h, 9))) - 4.5) / 3.5);
  const food = logs.flatMap((h) => (h.food === null ? [] : [clamp((h.food - 1) / 4) * 0.8 + (h.protein === 'high' ? 0.2 : h.protein === 'ok' ? 0.16 : h.protein === 'low' ? 0.05 : 0.12)]));
  if (food.length >= 2) parts.food = mean(food);
  if (told.length >= 3) {
    const sessions = told.flatMap((d) => d!.blocks.map(sessionOf).filter((s) => s !== null && s.effort >= 5)).length * (7 / told.length), hard = told.reduce((a, d) => a + d!.blocks.reduce((b, x) => b + (sessionOf(x)?.load ?? 0), 0), 0) * (7 / told.length);
    parts.training = clamp(sessions / 3) * (hard > 3600 ? clamp(1 - (hard - 3600) / 3600) : 1); // too much without rest counts less
    parts.alcohol = clamp(1 - told.reduce((a, d) => a + (health.get(d!.day)?.drinks ?? (d!.slips.alcohol ? 3 : 0)), 0) / told.length / 2);
  }
  const known = (Object.keys(parts) as Part[]).reduce((s, p) => s + WEIGHT[p], 0);
  return { parts, known: known * Math.min(1, told.length / 5) };
}
const total = (parts: Partial<Record<Part, number>>): number => { let s = 0, w = 0; for (const p of Object.keys(parts) as Part[]) { s += WEIGHT[p] * parts[p]!; w += WEIGHT[p]; } return w ? (100 * s) / w : NaN; };

export function hormoneIndex(world: World, until: Day = addDays(world.today, -1)): Index | null {
  const now = week(world, until), value = total(now.parts);
  // Training alone says little: without my sleep or my food, no number.
  if (!Number.isFinite(value) || (now.parts.sleep === undefined && now.parts.food === undefined)) return null;
  const start = world.days.find((d) => d.told)?.day ?? until, base = [6, 13, 20, 27].map((i) => addDays(start, i)).filter((d) => d < until).map((d) => week(world, d));
  // Only what is known on both sides is compared.
  const both = (Object.keys(now.parts) as Part[]).filter((p) => base.some((b) => b.parts[p] !== undefined)), first = Object.fromEntries(both.map((p) => [p, mean(base.map((b) => b.parts[p]).filter((x) => x !== undefined))]));
  const change = both.length && until >= addDays(start, 28) ? total(Object.fromEntries(both.map((p) => [p, now.parts[p]!]))) - total(first) : null;
  const weakest = (Object.keys(now.parts) as Part[]).sort((a, b) => WEIGHT[b] * (1 - now.parts[b]!) - WEIGHT[a] * (1 - now.parts[a]!))[0] ?? null;
  return { value: Math.round(value), change: change === null ? null : Math.round(change), confidence: Math.round(100 * now.known) / 100, parts: now.parts, weakest: weakest && now.parts[weakest]! < 0.95 ? weakest : null, warning: WARNING };
}
