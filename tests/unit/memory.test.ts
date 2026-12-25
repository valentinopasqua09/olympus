// Job's memory and its many versions of me.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { curve, grow } from '../../src/agents/job/memory.ts';
import { studyOf } from '../../src/agents/job/study.ts';
import { versionsOf } from '../../src/agents/job/versions.ts';
import { addDays } from '../../src/core/day.ts';
import { ago, Desk, TODAY } from './world.ts';

const mean = (a: ArrayLike<number>) => Array.from(a).reduce((x, y) => x + y, 0) / a.length;
/** Four maths chapters, all seen in class 40 days ago, and an exam in 10 days. */
const student = (exam: string[] = ['a', 'b', 'c', 'd']): Desk => {
  const d = new Desk().usual(0); for (const k of ['a', 'b', 'c', 'd']) d.put('concept', k, { subject: 'maths', title: k, importance: 3, difficulty: 3, prerequisites: [], since: ago(40) });
  return d.put('exam', 'e', { subject: 'maths', day: addDays(TODAY, 10), title: 'Test', coefficient: 1, concepts: exam });
};
const evenings = (d: Desk, days: readonly number[], concepts: string[], minutes = 60): Desk => { for (const i of days) { d.told(ago(i)); d.block(ago(i), 'study', 1080, { minutes, subject: 'maths', concepts }); } return d; };

describe('how long I remember', () => {
  it('90% is left after as many days as the stability', () => { expect(curve(0, 5)).toBe(1); for (const s of [1, 7, 60]) expect(curve(s, s)).toBeCloseTo(0.9, 10); });
  it('always less with time, always more with a stronger memory', () => fc.assert(fc.property(fc.double({ min: 0.1, max: 300, noNaN: true }), fc.double({ min: 0.1, max: 300, noNaN: true }), fc.double({ min: 0.1, max: 100, noNaN: true }), (t, s, more) => { expect(curve(t + more, s)).toBeLessThan(curve(t, s)); expect(curve(t, s + more)).toBeGreaterThan(curve(t, s)); })));
  it('a session never makes me remember less, and a longer one helps at least as much', () => fc.assert(fc.property(fc.double({ min: 0, max: 200, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0.2, max: 4, noNaN: true }), (s, left, amount) => { const a = grow(s, left, amount); expect(a).toBeGreaterThanOrEqual(s); expect(grow(s, left, amount * 1.5)).toBeGreaterThanOrEqual(a); })));
  it('two evenings apart are remembered longer than twice the same evening', () => { const first = grow(0, 0, 1), same = grow(first, curve(0, first), 1), apart = grow(first, curve(5, first), 1); expect(apart).toBeGreaterThan(same * 1.2); });
});
describe('many possible versions of me', () => {
  it('the same past always gives the same versions', () => { const one = () => [...versionsOf(evenings(student(), [9, 6, 2], ['a']).world()).topics.values()].map((t) => [...t.known, ...t.strength]); expect(one()).toEqual(one()); });
  it('what I worked on is known better, the rest is not', () => { const t = studyOf(evenings(student(), [9, 6, 2], ['a'], 90).world()).topics; expect(t.get('a')!.known).toBeGreaterThan(t.get('b')!.known + 0.2); });
  it('then the other chapters come first', () => { const f = studyOf(evenings(student(), [9, 7, 5, 3, 2], ['a'], 120).world()).focus('maths', 2).map((t) => t.id); expect(f).not.toContain('a'); expect(f.length).toBe(2); });
  it('good grades: I know more than my hours say. Bad grades: less', () => {
    const level = (grade: number) => { const d = evenings(student(), [30, 27, 24, 20, 16], [], 60); d.put('exam', 'old', { subject: 'maths', day: ago(12), title: 'Quiz', coefficient: 1, concepts: ['a', 'b', 'c', 'd'], grade }); return mean([...studyOf(d.world()).topics.values()].map((t) => t.known)); };
    expect(level(18)).toBeGreaterThan(level(5) + 0.03);
  });
  it('a bad card score: I forget faster than expected', () => {
    const left = (correct: number) => { const d = evenings(student(), [30, 27, 24, 20], [], 60); for (const i of [15, 10, 5]) { d.told(ago(i)); d.put('anki', `${i}`, { subject: 'maths', day: ago(i), reviewed: 60, fresh: 0, minutes: 12, correct }); } const v = versionsOf(d.world()); return mean(v.bySubject.get('maths')!.flatMap((t) => Array.from(t.known, (_, k) => v.recall(t, k, v.today + 20)))); };
    expect(left(0.95)).toBeGreaterThan(left(0.4) + 0.02);
  });
  it('an exam still counts when the chapter before it was never told', () => {
    const chain = (exam: string[]) => { const d = student(exam); for (const k of ['b', 'c', 'd']) d.put('concept', k, { subject: 'maths', title: k, importance: 3, difficulty: 3, prerequisites: ['a'], since: ago(40) }); return studyOf(d.world()); };
    expect(chain(['b', 'c', 'd']).gain('maths', 60)).toBeGreaterThan(0); expect(chain(['b', 'c', 'd']).focus('maths', 2).map((t) => t.id)).not.toContain('a');
    expect(chain(['a', 'b', 'c', 'd']).focus('maths', 1)[0]!.id).toBe('a'); // in the same exam, the first chapter still comes first
  });
  it('chapters of the exam not seen in class yet count: the same hour brings less', () => {
    const gain = (exam: string[]) => studyOf(evenings(student(exam), [9, 6], []).world()).gain('maths', 60);
    expect(gain(['a', 'b', 'c', 'd', 'later-1', 'later-2', 'later-3', 'later-4'])).toBeLessThan(gain(['a', 'b', 'c', 'd']) * 0.8);
  });
  it('days I did not tell are days with some work, not empty days', () => {
    const known = (told: boolean) => { const d = student(); for (let i = 38; i >= 1; i--) { const silent = i <= 10; if (silent && !told) continue; d.told(ago(i)); if (!silent) d.block(ago(i), 'study', 1080, { minutes: 60, subject: 'maths' }); } return mean([...studyOf(d.world()).topics.values()].map((t) => t.known)); };
    expect(known(false)).toBeGreaterThan(known(true));
  });
  it('a new fact told the same day is seen at once, and nothing old is kept', () => {
    const d = evenings(student(), [9, 6], ['a']), before = studyOf(d.world()).topics.get('b')!.known, again = studyOf(d.world()).topics.get('b')!.known; expect(again).toBe(before);
    d.told(ago(3)); d.block(ago(3), 'study', 1080, { minutes: 120, subject: 'maths', concepts: ['b'] }); const after = studyOf(d.world()).topics.get('b')!.known; expect(after).toBeGreaterThan(before + 0.1);
    const fresh = evenings(student(), [9, 6], ['a']); fresh.told(ago(3)); fresh.block(ago(3), 'study', 1080, { minutes: 120, subject: 'maths', concepts: ['b'] }); expect(after).toBe(studyOf(fresh.world()).topics.get('b')!.known);
  });
  it('trying "what if" leaves my versions as they were', () => { const w = evenings(student(), [9, 6], []).world(), v = versionsOf(w), copy = () => [...v.topics.values()].map((t) => [...t.known, ...t.strength, ...t.last]), before = copy(), s = studyOf(w); s.gain('maths', 120); s.forecast(w.exams[0]!, 'x', 45); expect(copy()).toEqual(before); });
  it('more minutes never bring less', () => { const s = studyOf(evenings(student(), [9, 6], []).world()); let last = 0; for (const m of [15, 30, 60, 90, 120, 180]) { const g = s.gain('maths', m); expect(g).toBeGreaterThanOrEqual(last); last = g; } });
});
