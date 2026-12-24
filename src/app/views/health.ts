// The self-check: is my data whole, is any value impossible, how old is my copy, and how right were the agents about me.
import { AGENTS, KINDS, type Agent, type Kind } from '../../core/model/kinds.ts';
import { problems, row } from '../../core/model/read.ts';
import { addDays, type Day } from '../../core/day.ts';
import { minutesOf } from '../../agents/world.ts';
import { median } from '../../agents/stats.ts';
import type { At, Olympus } from '../olympus.ts';

export interface Accuracy { agent: Agent; /** Sessions compared. */ count: number; /** Usual distance, in minutes, between what was planned and what I did. */ error: number; /** Planned and done, on average. */ planned: number; done: number }
export interface HealthView { today: Day; size: number; told: number; /** Entries that hold something impossible: they are hidden, never erased. */ strange: { kind: Kind; field: string; what: string }[]; lastBackup: Day | null; bed: number; known: boolean; kinds: [Kind, number][]; accuracy: Accuracy[] }
let kept: { of: Olympus['state']; size: number; strange: HealthView['strange'] } | null = null;
export function healthView(app: Olympus, at: At): HealthView {
  const world = app.world(at), { state } = app;
  // Reading three years entry by entry takes a moment: once per change is enough.
  if (kept?.of !== state || kept.size !== state.size) kept = { of: state, size: state.size, strange: problems(state).map(({ kind, field, what }) => ({ kind, field, what })) };
  return { today: world.today, size: state.size, told: world.days.filter((d) => d.told).length, strange: kept.strange, lastBackup: row(state, 'setting', 'backup')?.value || null, bed: world.me.bed, known: world.all('profile').length > 0,
    kinds: (Object.keys(KINDS) as Kind[]).map((k): [Kind, number] => [k, state.all(k).length]).filter(([, n]) => n > 0), accuracy: accuracyOf(world) };
}
/** "I planned 45 minutes, you did 50": the last eight weeks, one line for each agent that has at least three to compare. */
function accuracyOf(world: ReturnType<Olympus['world']>): Accuracy[] {
  const by = new Map<Agent, [planned: number, done: number][]>();
  for (const d of world.days) {
    if (!d.told || d.day < addDays(world.today, -56)) continue; const plan = world.plans.get(d.day); if (!plan) continue; const taken = new Set<number>();
    for (const b of plan.blocks) {
      if (b.rest || !b.agent) continue;
      // The same thing, the closest in time. What I did not do at all says nothing about lengths.
      const near = d.blocks.map((x, i) => ({ x, i, far: Math.abs(x.start - b.start) })).filter(({ x, i }) => !taken.has(i) && x.activity === b.activity && (!b.subject || x.subject === b.subject) && (!b.sport || x.sport === b.sport)).sort((p, q) => p.far - q.far)[0];
      if (!near) continue; taken.add(near.i); by.set(b.agent, [...(by.get(b.agent) ?? []), [minutesOf(b), minutesOf(near.x)]]);
    }
  }
  const mean = (l: number[]) => Math.round(l.reduce((s, x) => s + x, 0) / l.length);
  return AGENTS.flatMap((agent) => { const l = by.get(agent) ?? []; return l.length < 3 ? [] : [{ agent, count: l.length, error: Math.round(median(l.map(([p, d]) => Math.abs(p - d)))), planned: mean(l.map(([p]) => p)), done: mean(l.map(([, d]) => d)) }]; });
}
