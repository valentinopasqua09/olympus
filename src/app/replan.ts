// A new plan in the middle of the day. What was asked before and not done is not forgotten: pressing "replan" can never erase a missed task.
import type { FieldsOf } from '../core/model/kinds.ts';
import { doneOf } from '../agents/zeus/grade.ts';
import type { Block } from '../agents/world.ts';
import { USEFUL } from '../agents/zeus/habits.ts';

type PlanFields = FieldsOf<'plan'>;
type Line = PlanFields['blocks'][number];
const FUN = new Set(['hobby', 'social', 'family']);
/** Two sports are one thing: one training a day is enough, so the gym of this evening replaces the run of this morning. */
const key = (b: { activity: string; subject: string | null; sport?: string | null }): string => (b.activity === 'sport' ? 'sport' : `${FUN.has(b.activity) ? 'fun' : b.activity}/${b.subject ?? ''}`);
const total = (l: readonly { start: number; end: number }[]): number => l.reduce((s, b) => s + b.end - b.start, 0);
/** Less than this is not worth a line. */
const SMALL = 10, /** More things than this in one day is a wall, not a plan. */ THINGS = 8, /** The planner may go this many minutes over what I usually manage. */ OVER = 30;

/** `given`: the plan I had. `fresh`: the plan of the hours left. `minute`: now. `forbidden`: what Zeus no longer wants today. `room`: minutes of work I can still manage today. */
export function merge(given: PlanFields, fresh: PlanFields, minute: number, did: readonly Block[], forbidden: (b: Line) => boolean = () => false, room = Infinity): PlanFields {
  // The line of this very moment is cut here: what is left of it is planned again.
  const cut = (b: Line): Line => (b.end <= minute ? b : { ...b, end: minute, weight: Math.round((b.weight * (minute - b.start) * 100) / (b.end - b.start)) / 100 });
  const past = given.blocks.filter((b) => b.start < minute).map(cut), done = doneOf(did), kept: Line[] = [], moved = new Map<string, number>(), missing = new Map<string, number>();
  for (const k of new Set(past.map(key))) {
    const asked = total(past.filter((b) => key(b) === k)), got = done.filter((x) => key(x) === k).reduce((s, x) => s + x.minutes, 0), later = total(fresh.blocks.filter((b) => key(b) === k)) - total(given.blocks.filter((b) => b.start >= minute && key(b) === k));
    missing.set(k, Math.max(0, asked - got)); moved.set(k, k === 'sport' && later > 0 ? asked : Math.max(0, later));
  }
  // The latest lines move first: they are the ones I had no time for.
  for (const b of [...past].reverse()) {
    if (b.rest) { if (b.end - b.start >= SMALL) kept.push(b); continue; } // five minutes of a rest cut by a new plan are not a line
    const k = key(b), length = b.end - b.start, away = Math.min(length, missing.get(k)!, moved.get(k)!), stays = length - away;
    missing.set(k, missing.get(k)! - away); moved.set(k, moved.get(k)! - away);
    if (forbidden(b) && missing.get(k)! >= stays - SMALL) continue;
    if (stays >= SMALL) kept.push({ ...b, end: b.start + stays, weight: Math.round((b.weight * stays * 100) / length) / 100 });
  }
  // A quest I missed is forgiven first, when all together would go over an order of Zeus, over what I usually manage, or be too many things for one day.
  const limits = fresh.conditions.filter((c) => c.kind === 'maxMinutes').map((c) => ({ most: Number(c.data.minutes), of: (b: Line) => !b.rest && b.agent === c.agent && (!c.data.tag || b.business === c.data.tag) }));
  const work = (b: Line): boolean => !b.rest && USEFUL.includes(b.activity), load = (): number => total(fresh.blocks.filter(work)) + [...new Set(kept.filter(work).map(key))].reduce((t, k) => t + missing.get(k)!, 0);
  const over = (b: Line): boolean => { const all = [...kept, ...fresh.blocks]; return all.length > THINGS || (work(b) && load() > room + OVER) || limits.some((l) => l.of(b) && total(all.filter(l.of)) > l.most); };
  for (const b of kept.filter((x) => !x.rest).sort((x, y) => x.weight - y.weight)) { const k = key(b), length = b.end - b.start; if (over(b) && missing.get(k)! >= length - SMALL) { kept.splice(kept.indexOf(b), 1); missing.set(k, missing.get(k)! - length); } }
  const blocks = [...kept, ...fresh.blocks].sort((a, b) => a.start - b.start), names = new Set(fresh.advice.map(key));
  const old = given.advice.filter((a) => !names.has(key(a)) && kept.some((b) => !b.rest && key(b) === key(a)));
  const advice = [...fresh.advice.map((a) => { const before = given.advice.find((x) => key(x) === key(a)); return before && a.minutes !== null && before.minutes !== null ? { ...a, minutes: Math.max(a.minutes, Math.min(before.minutes, total(blocks.filter((b) => key(b) === key(a))))) } : a; }), ...old];
  return { ...fresh, blocks, advice };
}
