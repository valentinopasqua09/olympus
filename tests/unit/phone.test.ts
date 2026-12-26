// Four faults seen while playing whole evenings on the frozen version of gate 8: the phone in bed, "til now", the lessons I give, an ill day.
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';

const read = (text: string, writtenAt = 1400) => understand([{ text, writtenAt }], EMPTY_CONTEXT);
describe('the phone in bed', () => {
  it.each(['45 min de téléphone au lit', 'pas de sport, 45 min de téléphone au lit', '1h de tel dans le lit', 'an hour of phone in bed', 'une demi-heure de téléphone au lit', 'tiktok 1h dans mon lit', 'tiktok in my bed 1h', 'phone in the bed 1h', 'tiktok in bed 1h30'])('is scrolling, and counts: %s', (t) => { const u = read(t); expect(u.blocks.map((b) => b.activity)).toEqual(['scrolling']); expect(u.slips.scrolling).toBe(1); expect(u.unknown).toEqual([]); });
  it('an hour in bed is a length, not one o\'clock', () => { const l = (t: string) => read(t).blocks.map((b) => b.end - b.start); expect(l('tiktok in bed 1h')).toEqual([60]); expect(l('tiktok in bed 1h30')).toEqual([90]); expect(read('scrolled then in bed 1h').bed).toBe(1500); });
  it('a call is a call, and "2h de tel" may be one: Zeus asks', () => { expect(read('30 min de téléphone avec maman').slips).toEqual({}); expect(read('2h de tel').slips).toEqual({}); });
});
describe('"til now" ends when I write', () => {
  it.each(['series til now', 'stretching 20 min, series til now sorry', 'tv till now', 'netflix until now', "série jusqu'à maintenant"])('%s', (t) => { const u = read(t, 1375); expect(u.blocks.at(-1)).toMatchObject({ activity: 'hobby', end: 1375 }); expect(u.unknown).toEqual([]); });
  it('with its beginning', () => { for (const t of ['maths from 8 until now', 'maths de 20h à maintenant']) expect(read(t).blocks).toMatchObject([{ subject: 'maths', start: 1200, end: 1400 }]); expect(read('up until now I did maths 2h').blocks.map((b) => b.end - b.start)).toEqual([120]); });
});
describe('a lesson that I give', () => {
  it.each(['gave 2 lessons 40€', 'donné 2 cours de maths, 40€', 'donné 2 cours de soutien 40€', 'earned 40€ giving lessons'])('is neither my class nor my revision: %s', (t) => { const u = read(t); expect(u.blocks.map((b) => [b.activity, b.subject])).toEqual([['chores', null]]); expect(u.money.map((m) => [m.type, m.cents])).toEqual([['revenue', 4000]]); });
  it('the class I sit in stays a class', () => { expect(read('had 2 lessons').blocks[0]!.activity).toBe('class'); });
});
