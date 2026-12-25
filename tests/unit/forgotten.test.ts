// A business I run is never forgotten by the plans for more than a week.
import { describe, expect, it } from 'vitest';
import { capacity } from '../../src/agents/zeus/habits.ts';
import { forgotten, planDay } from '../../src/agents/zeus/plan.ts';
import { addDays } from '../../src/core/day.ts';
import { ago, Desk, TODAY } from './world.ts';

const plan = (day: string, agent: 'job' | 'money') => ({ day, madeAt: 0, blocks: [{ start: 960, end: 1005, agent, title: 'x', activity: agent === 'job' ? 'study' : 'business', subject: agent === 'job' ? 'maths' : null, sport: null, business: agent === 'job' ? null : 'shop', part: null, action: '', concepts: [], weight: 30, rest: false }], advice: [], conditions: [], bed: 1380, light: false, basis: '', changed: '' });
/** Ten days of plans, the last business one `last` days ago. */
const desk = (last: number | null, more: (d: Desk) => void = () => undefined): Desk => { const d = new Desk().usual(20).put('business', 'shop', { title: 'Tutoring', type: 'service', status: 'active', budget: 5000 }); for (let i = 10; i >= 1; i--) d.put('plan', ago(i), plan(ago(i), i === last ? 'money' : 'job') as never); more(d); return d; };
const left = (last: number | null, more?: (d: Desk) => void) => forgotten(desk(last, more).world(), TODAY);

describe('a business no plan has named for too long', () => {
  it('after a week it comes back, not before', () => { expect(left(null)).toBe('money/shop'); expect(left(8)).toBe('money/shop'); expect(left(7)).toBe('money/shop'); expect(left(6)).toBe(null); expect(left(1)).toBe(null); });
  it('after three days when I work on it nearly every day', () => { const often = (d: Desk) => { for (let i = 1; i <= 8; i++) d.block(ago(i), 'business', 840, { minutes: 120, business: 'shop' }); }; expect(left(3, often)).toBe('money/shop'); expect(left(2, often)).toBe(null); expect(left(3)).toBe(null); });
  it('never in the two days before an exam, never when it is over, never twice in a day', () => {
    const exam = (n: number) => (d: Desk) => void d.put('exam', 'm', { subject: 'maths', title: 'Test', day: addDays(TODAY, n), start: 600 }); expect(left(null, exam(0))).toBe(null); expect(left(null, exam(2))).toBe(null); expect(left(null, exam(3))).toBe('money/shop');
    expect(left(null, (d) => void d.put('business', 'shop', { status: 'stopped' }))).toBe(null); expect(left(null, (d) => void d.me({ weightMoney: 0 }))).toBe(null); expect(forgotten(desk(null).world(), TODAY, [{ activity: 'business' }])).toBe(null);
  });
  it('a brand new app has forgotten nothing', () => { expect(forgotten(new Desk().usual(20).put('business', 'shop', { title: 'Tutoring', type: 'service', status: 'active', budget: 5000 }).world(), TODAY)).toBe(null); });
  it('the plan of the day has it, and it stays short', () => {
    const minutes = (last: number) => planDay(desk(last, (d) => void d.me({ weightJob: 0.6, weightHercules: 0.25, weightMoney: 0.05, weightLife: 0.1 })).world(), TODAY, 's').fields.blocks.filter((b) => b.agent === 'money').reduce((s, b) => s + b.end - b.start, 0);
    expect(minutes(2)).toBe(0); expect(minutes(9)).toBeGreaterThanOrEqual(25); expect(minutes(9)).toBeLessThanOrEqual(60);
  });
});
describe('back from a trip', () => {
  const back = (trip: boolean) => { const d = new Desk().usual(0); for (let i = 22; i >= 15; i--) { d.told(ago(i)); d.block(ago(i), 'study', 900, { minutes: 130, subject: 'maths' }); } if (trip) d.put('period', 't', { type: 'trip', from: ago(14), until: ago(1), title: 'Rome' }); return capacity(d.world(), TODAY).minutes; };
  it('days on a trip count as empty, even when I told nothing: the ask stays under what I can do', () => { expect(back(true)).toBeLessThanOrEqual(120); expect(back(false)).toBeGreaterThan(back(true)); });
});
