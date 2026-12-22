// How the agents and Zeus talk to each other.
import type { Day } from '../core/day.ts';
import type { Activity, Agent, Part, Subject } from '../core/model/kinds.ts';
import type { World } from './world.ts';

export type Data = Record<string, number | string>;
/** Agent to Zeus: something worth doing. */
export interface Proposal {
  agent: Agent; id: string; tags: string[]; title: string;
  /** The least that makes sense, the best, the most. */
  minutes: { min: number; ideal: number; max: number };
  /** What it brings (0-100) for a number of minutes. Never decreasing, and each minute brings less than the one before. */
  value: [minutes: number, value: number][];
  deadline?: Day; earliest?: Day; energy: 'low' | 'medium' | 'high'; confidence: number;
  reason: { code: string; data: Data };
  /** What it becomes in the timetable. */
  what: { activity: Activity; subject: Subject | null; sport: string | null; business: string | null; part: Part | null; action: string; concepts: string[]; rest: boolean };
}
export type ConditionKind = 'requireRest' | 'blockedWindow' | 'forbidTag' | 'maxMinutes' | 'minMinutes';
/** Zeus to agent: an order. Breaking one is a bug. `rank`: health 1, sleep 2, exams 3, the rest 4. */
export interface Condition { agent: Agent; kind: ConditionKind; params: { minutes?: number; start?: number; end?: number; tag?: string }; from: Day; until: Day; why: string; code: string; data: Data; rank: 1 | 2 | 3 | 4 }
export type Trend = 'up' | 'flat' | 'down' | 'unknown';
/** 1 = first guess, 2 = wide range, 3 = precise. */
export type Knowledge = 1 | 2 | 3;
export interface Evidence { label: string; value: number; unit: string }
export interface AgentReport { advice: string; evidence: Evidence[]; score: number; trend: Trend; confidence: number; knowledge: Knowledge }
export interface Learned { label: string; value: number; unit: string; knowledge: Knowledge }
export interface Period { from: Day; until: Day }
export interface AgentMind {
  propose(world: World, conditions: readonly Condition[], seed: string): Proposal[];
  assess(world: World, period: Period, seed: string): AgentReport;
  /** Everything it knows comes from the log: same log, same knowledge, on every device. */
  learn(world: World): Learned[];
}
export const nothing = { subject: null, sport: null, business: null, part: null, action: '', concepts: [] as string[], rest: false };

/** What one proposal is worth for a number of minutes, between its points. */
export function valueAt(p: Pick<Proposal, 'value'>, minutes: number): number {
  let m0 = 0, v0 = 0;
  for (const [m, v] of p.value) { if (minutes <= m) return m === m0 ? v : v0 + ((v - v0) * (minutes - m0)) / (m - m0); m0 = m; v0 = v; }
  return v0;
}
/** Conditions of one agent that hold on a given day. */
export const inForce = (conditions: readonly Condition[], agent: Agent, day: Day): Condition[] => conditions.filter((c) => c.agent === agent && day >= c.from && day <= c.until);

/** Every agent passes its proposals through this: conditions are obeyed by construction, and `broken` checks it again from outside. */
export function obey(proposals: Proposal[], conditions: readonly Condition[], agent: Agent, day: Day): Proposal[] {
  const mine = inForce(conditions, agent, day);
  const max = Math.min(Infinity, ...mine.filter((c) => c.kind === 'maxMinutes' && !c.params.tag).map((c) => c.params.minutes!));
  const rest = mine.some((c) => c.kind === 'requireRest');
  return proposals.flatMap((p) => {
    if (rest && !p.what.rest) return [];
    if (mine.some((c) => c.kind === 'forbidTag' && p.tags.includes(c.params.tag!))) return [];
    const limit = Math.min(max, ...mine.filter((c) => c.kind === 'maxMinutes' && c.params.tag && p.tags.includes(c.params.tag)).map((c) => c.params.minutes!));
    if (p.what.rest || limit >= p.minutes.max) return [p];
    if (limit < 10) return [];
    const minutes = { min: Math.min(p.minutes.min, limit), ideal: Math.min(p.minutes.ideal, limit), max: limit };
    const value = [...p.value.filter(([m]) => m < limit), [limit, valueAt(p, limit)] as [number, number]];
    return [{ ...p, minutes, value }];
  });
}
