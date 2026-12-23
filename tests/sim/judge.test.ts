// The judge says which subject was truly the best one. So the judge is checked first, against a slow and simple calculation.
import { RIGHT_FLOOR, rightEnough } from '../../simlab/compare.ts';
import { describe, expect, it } from 'vitest';
import { daysBetween } from '../../src/core/day.ts';
import { trueGains } from '../../simlab/judge.ts';
import type { Life } from '../../simlab/life.ts';
import { P } from '../../simlab/params.ts';
import { PEOPLE } from '../../simlab/people.ts';
import { simulate } from '../../simlab/window.ts';

const gradeFor = (known: number) => 20 * (P.examFloor + (1 - P.examFloor) * known ** P.examHardness);
/** Every way to give three pieces of 20 minutes to the topics, tried one by one on a full copy of the mind. */
function slowly(life: Life): Record<string, number> {
  const i = life.history.length, out: Record<string, number> = {}, concepts = new Map(life.year.concepts.map((c) => [c.id, c]));
  for (const subject of ['maths', 'physics', 'chemistry', 'cs']) {
    const exams = life.year.exams.filter((e) => e.subject === subject && e.day > life.today && e.knownFrom <= life.today && daysBetween(life.today, e.day) <= 60); if (!exams.length) continue;
    const ids = [...new Set(exams.flatMap((e) => e.concepts))].filter((id) => concepts.get(id)!.taughtOn <= life.today);
    const points = (work: string[]): number => {
      const mind = life.mind.copy(); for (const id of new Set(work)) mind.learn(concepts.get(id)!, 20 * work.filter((x) => x === id).length, 0.75, i + 0.75);
      return exams.reduce((sum, e) => { const all = e.concepts.map((id) => concepts.get(id)!), weight = all.reduce((a, c) => a + c.importance, 0); return sum + e.coefficient * gradeFor(all.reduce((a, c) => a + c.importance * mind.mastery(c.id, i + daysBetween(life.today, e.day) + e.start / 1440), 0) / weight); }, 0);
    };
    let best = points([]); const nothing = best;
    for (const a of ids) for (const b of ids) for (const c of ids) best = Math.max(best, points([a, b, c]));
    out[subject] = best - nothing;
  }
  return out;
}
describe('the judge', () => {
  it('gives exactly the best use of the hour, for three people on five mornings', () => {
    let seen = 0;
    for (const id of ['disciplined', 'irregular', 'silent']) simulate(PEOPLE.find((p) => p.id === id)!, `judge-${id}`, '2026-09-07', 130, undefined, (life) => {
      if (![45, 60, 85, 100, 125].includes(life.history.length)) return;
      const fast = trueGains(life) as Record<string, number>, slow = slowly(life); expect(Object.keys(fast).sort()).toEqual(Object.keys(slow).sort());
      for (const s of Object.keys(slow)) { expect(fast[s]).toBeCloseTo(slow[s]!, 8); seen++; }
    });
    expect(seen).toBeGreaterThan(30);
  });
});
describe('the floor of the right subject (D79)', () => {
  const at = (same: number) => rightEnough({ same, wide: 0.03, near: 0.88, share: 0.9, count: 1700, lost: 0.34 });
  it('forgives bad luck, never a real fall', () => { expect(RIGHT_FLOOR).toBe(0.66); expect(at(0.66)).toBe(true); expect(at(0.635)).toBe(true); expect(at(0.606)).toBe(false); expect(at(0.5)).toBe(false); });
});
