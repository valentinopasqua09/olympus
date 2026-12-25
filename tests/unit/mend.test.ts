// A correction changes the line it speaks of, a length stays a length, and nothing is drawn during my exam.
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import type { ReadingContext } from '../../src/parser/types.ts';
import { understand } from '../../src/parser/understand.ts';

const h = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const read = (texts: string[], context: Partial<ReadingContext> = {}) => understand(texts.map((text, i) => ({ text, writtenAt: 760 + i * 500 })), { ...EMPTY_CONTEXT, ...context }).blocks;
const lines = (texts: string[], context?: Partial<ReadingContext>) => read(texts, context).map((b) => `${b.subject ?? b.sport ?? b.activity} ${b.end - b.start}`);
const night = (text: string) => understand([{ text, writtenAt: 1350 }], EMPTY_CONTEXT);

describe('a correction', () => {
  it.each([
    [['maths 10 to 11:30, headache now', 'gym at 6 for an hour. actually maths was only 1h, not 1h30'], ['maths 60', 'gym 60']],
    [['maths 1h30, gym 1h. actually the maths took 2h'], ['maths 120', 'gym 60']],
    [['maths 10-11', 'no, maths was 2h'], ['maths 120']],
    [['maths 10-11', 'en fait maths c’était 2h'], ['maths 120']],
    [['maths 10-11, physics 1h', 'finalement physique 45 min, pas 1h'], ['maths 60', 'physics 45']],
    [['slept 7h. maths 2h. wait no maths 1h'], ['maths 60']],
  ])('%j', (texts, answer) => { expect(lines(texts)).toEqual(answer); });
  it('keeps the hour I gave', () => { const [b] = read(['maths 10 to 11:30', 'actually maths was only 1h']); expect([h(b!.start), h(b!.end)]).toEqual(['10:00', '11:00']); });
  it.each([[['maths 10-11', 'then maths again 2h'], 2], [['maths 10-11', 'actually did some more maths 2h'], 2], [['maths 10-11', 'actually forgot, also maths 2h in the evening'], 2], [['maths 2h not bad, maths 1h tonight'], 2], [['maths 1h, physics 1h, no gym, physics was hard'], 2]])('is not seen in %j', (texts, n) => { expect(read(texts)).toHaveLength(n); });
});
describe('a length said with a part of the day', () => {
  it.each([['gym 1h in the morning', 60, 240, 720], ['maths 2h in the evening', 120, 1080, 1440], ['maths 1h30 in the evening', 90, 1080, 1440], ['maths 3h in the afternoon', 180, 720, 1100], ['maths 2h le matin', 120, 240, 720]])('%s', (text, long, from, to) => { const [b] = night(text).blocks; expect(b!.end - b!.start).toBe(long); expect(b!.start).toBeGreaterThanOrEqual(from); expect(b!.end).toBeLessThanOrEqual(to); });
  it.each([['maths at 4 in the afternoon', '16:00'], ['physics 2 in the afternoon', '14:00'], ['maths 8h in the morning', '8:00'], ['gym at 7h in the morning', '7:00']])('an hour stays an hour: %s', (text, start) => { expect(h(night(text).blocks[0]!.start)).toBe(start); });
  it.each([['bed 1h in the morning', 1500], ['couché 2h le matin', 1560], ['slept at 2h in the morning', 1560]])('a night stays a night: %s', (text, at) => { expect(night(text).lastBed ?? night(text).bed).toBe(at); });
});
describe('my exam', () => {
  const exams = [{ subject: 'maths' as const, start: 540 }];
  it('what I tell without an hour was not during it', () => { const [b] = understand([{ text: 'back home. physics 1h30, unpacked', writtenAt: 1300 }], { ...EMPTY_CONTEXT, exams }).blocks; expect(b!.end <= 540 || b!.start >= 660).toBe(true); });
  it('an hour I gave is respected', () => { const [b] = understand([{ text: 'physics 8:30 to 9:30', writtenAt: 1300 }], { ...EMPTY_CONTEXT, exams }).blocks; expect(h(b!.start)).toBe('8:30'); });
});
it('"train 4h" is a journey, "train 1h" is a training', () => { expect(night('on holiday until thursday, train 4h').blocks[0]!.activity).toBe('transport'); expect(night('train 1h, maths 1h').blocks[0]!.activity).toBe('sport'); });
it('"on holiday until thursday" is not a word I did not understand', () => { expect(night('train to spain 4h, on holiday until thursday!!').unknown).toEqual([]); });
it('"beach all day" leaves the morning and the evening free', () => { const [b] = night('beach all day, read before bed').blocks; expect([h(b!.start), h(b!.end)]).toEqual(['10:00', '19:00']); });
