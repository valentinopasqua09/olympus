// The plan must be close to the best one possible. On small days, every possibility is tried.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Agent } from '../../src/core/model/kinds.ts';
import { Luck } from '../../src/core/luck.ts';
import { solve, worth, type Problem, type Task } from '../../src/agents/zeus/solve.ts';

const AGENTS: Agent[] = ['job', 'hercules', 'money', 'life'];
function small(seed: string, slots = 8, count = 3): Problem {
  const r = new Luck(seed), step = 30, start = 540, hole = r.int(2, slots - 2), long = r.int(1, 4) * step, times = Array.from({ length: slots }, (_, i) => start + i * step + (i >= hole ? long : 0));
  const tasks = Array.from({ length: count }, (_, k): Task => {
    const top = 5 + 40 * r.next(), bend = 0.5 + 0.4 * r.next(), agent = AGENTS[r.int(0, 3)]!, energy = r.pick(['low', 'medium', 'high'] as const);
    return { id: `t${k}`, agent, group: agent === 'hercules' || agent === 'life' ? agent : null, work: agent !== 'life', energy, min: 30, max: r.pick([60, 90, 120]), value: [[30, top * bend], [60, top * (bend + (1 - bend) * 0.75)], [90, top], [120, top * 1.05]], fit: times.map(() => (r.next() < 0.07 ? 0 : 0.3 + 0.7 * r.next())) };
  });
  return { step, slots: times, tasks, capacity: r.pick([60, 120, 180, 240]), most: r.next() < 0.3 ? { money: 30 } : {}, least: r.next() < 0.3 ? { life: 60 } : {} };
}
function brute(p: Problem): number {
  const day = new Int8Array(p.slots.length); let best = -Infinity;
  const go = (i: number): void => { if (i === day.length) { best = Math.max(best, worth(p, day)); return; } for (let k = -1; k < p.tasks.length; k++) { day[i] = k; go(i + 1); } };
  go(0); return best;
}
describe('the best day', () => {
  it('reaches at least 97% of the best possible day on 120 small days', () => {
    const low: string[] = []; let sum = 0;
    for (let i = 0; i < 120; i++) { const p = small(`small/${i}`), best = brute(p), empty = worth(p, new Int8Array(p.slots.length).fill(-1)), mine = solve(p).worth, share = best - empty > 1e-9 ? (mine - empty) / (best - empty) : 1; sum += share; if (share < 0.97) low.push(`${i}: ${share.toFixed(3)}`); }
    expect(low).toEqual([]); expect(sum / 120).toBeGreaterThan(0.995);
  });
  it('gives the same day for the same question, and never an impossible one', () => fc.assert(fc.property(fc.integer(), (n) => {
    const p = small(`any/${n}`, 14, 6), a = solve(p), b = solve(p);
    expect([...a.day]).toEqual([...b.day]); expect(Number.isFinite(a.worth)).toBe(true); expect(worth(p, a.day)).toBeCloseTo(a.worth, 6);
  }), { numRuns: 60 }));
  it('stays close to a much wider search on full days, and answers in less than 300 ms', () => {
    const shares: number[] = []; let slowest = 0;
    for (let i = 0; i < 12; i++) {
      const base = small(`full/${i}`, 44, 10), slots = base.slots.map((_, k) => 510 + k * 15 + (k > 16 ? 60 : 0));
      const p: Problem = { ...base, step: 15, slots, capacity: 240, tasks: base.tasks.map((t, k) => ({ ...t, fit: slots.map((m) => 0.55 + 0.4 * Math.sin(m / 90 + k)) })) };
      const from = performance.now(), mine = solve(p).worth; slowest = Math.max(slowest, performance.now() - from); shares.push(mine / solve(p, 20).worth);
    }
    expect(Math.min(...shares)).toBeGreaterThan(0.95); expect(shares.reduce((s, x) => s + x, 0) / 12).toBeGreaterThan(0.98); expect(slowest).toBeLessThan(300);
  });
  it('three things at most, and an order still beats every proposal', () => {
    const slots = Array.from({ length: 24 }, (_, i) => 540 + i * 15), task = (id: string, agent: Agent, top: number): Task => ({ id, agent, group: agent === 'life' ? 'life' : null, work: agent !== 'life', energy: 'medium', min: 30, max: 60, value: [[30, top * 0.7], [60, top]], fit: slots.map(() => 1) });
    const p: Problem = { step: 15, slots, capacity: 600, most: {}, least: { life: 30 }, things: 3, tasks: [task('a', 'job', 90), task('b', 'job', 85), task('c', 'job', 80), task('d', 'job', 75), task('fun', 'life', 1)] }, { day } = solve(p), used = new Set([...day].filter((k) => k >= 0));
    expect([...day].filter((k) => k === 4).length * 15).toBeGreaterThanOrEqual(30); expect(used.size).toBe(3);
    expect([...solve({ ...p, least: {} }).day].includes(4)).toBe(false);
  });
  it('uses more time when there is more to win', () => { const p = small('more', 12, 4); expect(solve({ ...p, capacity: 300 }).worth).toBeGreaterThanOrEqual(solve({ ...p, capacity: 30 }).worth - 1e-9); });
});
