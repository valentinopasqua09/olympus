// The lock of the page online, the trend of the report, and the five worst days: what decides when nobody watches.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { engines, mark, refused } from '../../scripts/lab.ts';
import { worstDays, type Score } from '../../simlab/compare.ts';
import { add, runOf, trend } from '../../simlab/history.ts';

const gain = { mean: 0.3, low: 0.2, high: 0.4, grades: 0, body: 0, money: 0, mood: 0, sleep: 0, hurt: 0, bodyLow: 0 };
const good = (x: Partial<Score> = {}): Score => ({ work: { error: 0.21, inside: 0.7, count: 100, early: 0.2 }, fitness: 0.8, versus: { none: gain, equal: gain, deadline: gain }, fair: 0.81, fairPerLife: 0.7, days: 900, exams: { error: 1, inside: 0.8, count: 90, within: 1 }, right: { same: 0.64, wide: 0.03, near: 0.8, share: 0.9, count: 900, lost: 0.2 }, plan: { ms: 5, most: 20 }, average: 9, faults: [], checks: 1000, broken: [], orders: 500, harmed: [], ...x });

describe('the page online changes only after the whole lab', () => {
  it('every engine is under the lock, no screen is', () => {
    const l = engines('.'); for (const f of ['src/agents/zeus/plan.ts', 'src/agents/zeus/grade.ts', 'src/agents/job/study.ts', 'src/parser/understand.ts', 'src/app/olympus.ts', 'src/core/log/state.ts']) expect(l).toContain(f);
    expect(l.filter((f) => /src\/ui\/|\/sync|\/push|\/views\//.test(f))).toEqual([]); expect(l.length).toBeGreaterThan(40);
  });
  it('one letter changed in an engine closes it, a changed screen does not', () => {
    const read = (f: string) => readFileSync(f, 'utf8'), now = mark('.', read).hash; expect(mark('.', read).hash).toBe(now);
    expect(mark('.', (f) => read(f) + (f === 'src/agents/zeus/solve.ts' ? ' ' : '')).hash).not.toBe(now); expect(mark('.', (f) => read(f) + (f.startsWith('src/ui') ? ' ' : '')).hash).toBe(now);
  });
  it('one red score is enough to refuse', () => {
    expect(refused(good())).toEqual([]);
    const bad: Partial<Score>[] = [{ fair: 0.79 }, { exams: { error: 1, inside: 0.95, count: 90, within: 1 } }, { work: { error: 0.26, inside: 0.7, count: 9, early: 0.2 } }, { versus: { none: gain, equal: { ...gain, low: -0.01 }, deadline: gain } }, { versus: { none: gain } }, { faults: [{} as Score['faults'][number]] }, { broken: ['x'] }, { checks: 0 }, { harmed: [{ person: 'a', mood: 0, sleep: -0.3 }] }];
    for (const b of bad) expect(refused(good(b)), JSON.stringify(b)).not.toEqual([]);
  });
});
describe('the report', () => {
  it('says what is worse, and does not take luck for a change', () => {
    const read = { f1: 0.985, falseSlips: 0 }, one = runOf('gate 1', '2026-12-24', [good(), good({ fair: 0.83 })], read), two = runOf('gate 2', '2026-12-25', [good({ fair: 0.8, versus: { none: { ...gain, mean: 0.4 }, equal: gain, deadline: gain }, broken: ['x'] })], read); expect(one.fair).toBe(0.82);
    const t = trend(add([one], two)); expect(t).toMatch(/Fair grade \| 0\.82 \| 0\.80 \| 🔴 worse/); expect(t).toMatch(/Gain on no app \| 0\.30 \| 0\.40 \| 🟢 better/); expect(t).toMatch(/Orders not followed \| 0 \| 1 \| 🔴 worse/); expect(t).toMatch(/Work time, error \| 21\.0% \| 21\.0% \| same/);
    expect(add([one, two], { ...two, fair: 0.9 }).map((r) => r.fair)).toEqual([0.82, 0.9]); expect(trend([one])).toContain('nothing to compare');
  });
  it('finds the days whose grade is the furthest from what they deserved, one per life', () => {
    const days = Array.from({ length: 20 }, (_, i) => `2026-10-${String(i + 1).padStart(2, '0')}`), right = days.map((_, i): [number, number] => [i, i / 20]), a = right.map((x) => [...x] as [number, number]); a[3]![0] = 19.5; a[4]![0] = 19;
    const l = worstDays([{ person: 'a', seed: 's-1', grades: a, graded: days }, { person: 'b', seed: 's-1', grades: right, graded: days }]); expect(l[0]).toMatchObject({ person: 'a', day: '2026-10-04', given: 19.5 }); expect(l[0]!.deserved).toBeLessThan(6); expect(l).toHaveLength(2);
  });
});
