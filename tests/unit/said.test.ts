import { describe, expect, it } from 'vitest';
import { fact, once } from '../../src/ui/say.ts';
describe('a number with its unit, the way I would say it', () => {
  it('one is singular', () => { expect([1, 1.02, 1.2, 0, 2, -1].map((value) => fact({ value, unit: 'points' }))).toEqual(['1 point', '1 point', '1.2 points', '0 points', '2 points', '-1 point']); expect(fact({ value: 1, unit: 'months' })).toBe('1 month'); });
  it('money, time and shares keep their own way', () => { expect([fact({ value: 1, unit: 'min' }), fact({ value: 1, unit: 'h' }), fact({ value: 1, unit: '%' }), fact({ value: 1, unit: '/5' }), fact({ value: 1, unit: '' })]).toEqual(['1 min', '1 h', '1%', '1/5', '1']); });
});

describe('Zeus gives a reason once', () => {
  it('the second order with the same reason is shorter, and nothing else changes', () => {
    expect(once(['Maths exam tomorrow. Money: 30 min a day at most.', 'Maths exam tomorrow. Light sport only.'])).toEqual(['Maths exam tomorrow. Money: 30 min a day at most.', 'Light sport only.']);
    expect(once(['Late night. Easy morning.', 'Maths exam tomorrow. Light sport only.', 'Rest'])).toEqual(['Late night. Easy morning.', 'Maths exam tomorrow. Light sport only.', 'Rest']); expect(once([])).toEqual([]);
  });
});
