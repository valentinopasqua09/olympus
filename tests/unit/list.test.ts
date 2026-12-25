// A day written as a list: one word, a sign, a value. "Alcohol: 0" is a good news, never a drink.
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';

const read = (text: string) => understand([{ text, writtenAt: 1390 }], EMPTY_CONTEXT);
const names = (text: string) => read(text).blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.end - b.start]);
describe('nothing, written after the word', () => {
  it.each(['alcohol: 0', 'alcool: 0', 'alcool : aucun', 'Alcohol: none', 'beers: 0', 'alcool : non', 'tiktok: 0', 'scrolling: none', 'video games: 0', 'jeux vidéo: 0', 'alcohol 0, tiktok 0', 'Sport: 0. Alcool: 0', 'alcohol = 0', 'maths 2h\nalcohol: 0\ntiktok: 0', 'tiktok ❌', 'alcool ✗'])('%s: no bad habit', (text) => { const u = read(text); expect(u.slips).toEqual({}); expect(u.blocks.filter((b) => b.activity !== 'study')).toEqual([]); expect(u.questions.filter((q) => q.ask !== 'wake')).toEqual([]); });
  it.each([['alcohol: 2', 'alcohol'], ['tiktok: 1h', 'scrolling'], ['beers: 3', 'alcohol'], ['alcool: oui', 'alcohol']])('%s still counts', (text, key) => { expect(Object.keys(read(text).slips)).toEqual([key]); });
  it('a training not done is not done', () => { for (const x of ['gym: 0', 'gym ❌', 'gym: none', 'maths 1h\ngym ✗']) expect(read(x).notDone.map((n) => n.sport)).toEqual(['gym']); });
  it('a zero that says something else stays', () => { expect(names('we won 3-0, football 1h')).toEqual([['football', 60]]); expect(names('gym 1h, bench 3x10')).toEqual([['gym', 60]]); expect(read('maths test: 0/20').grades).toMatchObject([{ value: 0 }]); });
});
describe('ticks and crosses', () => {
  it('after the word', () => { expect(names('maths ✓ gym ✓ anki ✗').map(([n]) => n)).toEqual(['maths', 'gym']); expect(names('maths 1h ✅\ngym ❌').map(([n]) => n)).toEqual(['maths']); });
  it('before the word', () => { expect(names('✅ maths 2h ✅ gym ❌ reading').map(([n]) => n)).toEqual(['maths', 'gym']); expect(names('[x] maths 2h [ ] gym [x] anki').map(([n]) => n)).toEqual(['maths', 'anki']); expect(names('- [x] maths 2h\n- [ ] gym').map(([n]) => n)).toEqual(['maths']); });
});
describe('night, mood and phone', () => {
  it.each(['Sleep: 7h', 'sommeil: 7h', 'Sommeil 7h', 'dodo 7h', 'sleep = 7h', 'Sleep: 7 hours'])('%s is a length, not an hour', (text) => { const u = read(text); expect(u.sleepMinutes).toBe(420); expect(u.bed).toBeNull(); });
  it('hours stay hours', () => { expect(read('Bed: 23h').bed).toBe(1380); expect(read('Bed: 11pm').bed).toBe(1380); expect(read('sleep at 23h').bed).toBe(1380); expect(read('sleep: 23h').bed).toBe(1380); expect(read('Wake: 7:30').wake).toBe(450); expect(read('Up: 7').wake).toBe(420); expect(read('Lever: 7h, coucher: 23h')).toMatchObject({ wake: 420, bed: 1380 }); });
  it.each([['Mood: good', 4], ['mood: 7/10', 4], ['humeur 7/10', 4], ['mood 3/10', 2], ['Mood: bad', 2], ['mood: great', 5], ['Humeur : nulle', 2], ['mood 10/10', 5], ['mood 1/10', 1], ['Mood: 4/5', 4], ['moral: 5/10', 3]])('%s', (text, mood) => { expect(read(text).mood).toBe(mood); expect(read(text).grades).toEqual([]); expect(read(text).unknown).toEqual([]); });
  it.each(['Phone: 2h', 'écran 2h', 'tel : 2h', 'Écran: 2h', 'screen: 2h'])('%s', (text) => { expect(names(text)).toEqual([['scrolling', 120]]); });
  it('a call is not a screen', () => { expect(names('phone: called mum 20 min').map(([n]) => n)).not.toContain('scrolling'); });
  it('a whole page', () => {
    const u = read('Sleep: 7h\nWake: 7:30\nStudy: maths 2h, physics 1h\nSport: running 30 min\nPhone: 2h\nAlcohol: 0\nMood: 7/10');
    expect(u).toMatchObject({ sleepMinutes: 420, wake: 450, mood: 4, slips: {} }); expect(u.questions.map((q) => q.ask)).toContain('slip'); expect(u.blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.end - b.start])).toEqual([['maths', 120], ['physics', 60], ['running', 30], ['scrolling', 120]]);
  });
});
describe('lengths and totals', () => {
  it.each([['gym 1h15: bench 4x8 60kg, squat 5x5 80', [['gym', 75]]], ['muscu 1h15: dc 4x8 60kg', [['gym', 75]]], ['maths 1h30: chapter 3', [['maths', 90]]], ['chimie 45 + maths 45 + physique 45', [['chemistry', 45], ['maths', 45], ['physics', 45]]], ['chem 45, maths 30', [['chemistry', 45], ['maths', 30]]],
    ['Work: 4h (2h maths, 2h physics)', [['maths', 120], ['physics', 120]]], ['worked 4h: 2h maths, 2h physics', [['maths', 120], ['physics', 120]]], ['worked 1h then 2h maths and 1h physics', [['study', 60], ['maths', 120], ['physics', 60]]]])('%s', (text, all) => { expect(names(text)).toEqual(all); });
  it('two hours stay two hours', () => { expect(read('maths from 1h 15:30').blocks).toHaveLength(1); });
});
describe('the exam of tomorrow, studied today', () => {
  it.each(["j'ai révisé l'exam de chimie de demain, 3h", "j'ai révisé pour l'exam de chimie de demain, 3h", "j'ai révisé 3h l'exam de chimie de demain"])('%s', (text) => { expect(names(text)).toEqual([['chemistry', 180]]); });
  it('to come stays to come', () => { expect(names('demain je révise la chimie 3h')).toEqual([]); expect(names("je vais réviser l'exam de chimie de demain")).toEqual([]); });
});
describe('morning and afternoon', () => {
  it.each(['ce matin maths 2h, cet aprem rien', 'maths 2h this morning, nothing this afternoon', 'this morning maths 2h, this afternoon nothing'])('%s', (text) => { const b = read(text).blocks; expect(b).toHaveLength(1); expect(b[0]!.end).toBeLessThanOrEqual(780); });
});
it('what is left to do is not done', () => { expect(names('commencé un dm de physique, reste 2 exos')).toHaveLength(1); });
it('a night of four hours', () => { expect(read("pas dormi, 4h max").sleepMinutes).toBe(240); expect(read("didn't sleep, 4h max").sleepMinutes).toBe(240); });
it('the grade of an oral', () => { expect(read('colle de maths: 14').grades).toMatchObject([{ subject: 'maths', value: 14 }]); expect(read('colle de maths 17h').grades).toEqual([]); expect(read('maths exam at 14').grades).toEqual([]); });
describe('a second batch, never seen when the rules were written', () => {
  const lines = (text: string) => read(text).blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.start, b.end - b.start]);
  it.each(['Not done: chem flashcards, gym', 'skipped: gym and anki', 'pas fait: anki, sport', "didn't do: anki, sport"])('%s', (text) => { const u = read(text); expect(u.blocks).toEqual([]); expect(u.notDone).toHaveLength(2); });
  it('done and not done', () => { const u = read('fait: dm maths, courses. pas fait: anki, sport'); expect(u.blocks.map((b) => b.activity)).toEqual(['study', 'chores']); expect(u.notDone).toHaveLength(2); });
  it('the sign of the money', () => { for (const x of ['+20€ tutoring, -8€ lunch', 'Money: +20€ tutoring, -8€ lunch', 'tutoring +20€, lunch -8€']) expect(read(x).money.map((m) => [m.type, m.cents])).toEqual([['revenue', 2000], ['cost', 800]]); expect(read('+20€').money).toMatchObject([{ type: 'revenue' }]); });
  it('the hour first, on one line, with or without a smiley', () => { const day = [['meal', 720], ['maths', 840], ['football', 960]]; for (const x of ['10h réveil 😅 12h brunch 14h maths 16h foot', '10h réveil 12h brunch 14h maths 16h foot', '10am woke up 12pm brunch 2pm maths 4pm football']) { const u = read(x); expect(u.wake).toBe(600); expect(u.blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.start])).toEqual(day); } });
  it('five hours in a row', () => { expect(lines('10h réveil 12h brunch 14h maths 16h foot 19h apéro').map((x) => x.slice(0, 2))).toEqual([['meal', 720], ['maths', 840], ['football', 960]]); expect(read('8h cours 12h resto 14h maths 18h muscu 23h dodo').bed).toBe(1380); expect(lines('8h cours 12h resto 14h maths 18h muscu 23h dodo').map(([, s]) => s)).toEqual([480, 720, 840, 1080]); });
  it('an hour, then up or bed', () => { expect(read('7:00 up\n7:30 gym\n9:00-12:00 lectures\n23 bed')).toMatchObject({ wake: 420, bed: 1380 }); expect(read('8h sleep')).toMatchObject({ sleepMinutes: 480, bed: null }); expect(read('23h dodo').bed).toBe(1380); });
  it('am and pm as titles', () => { expect(lines('am: maths 2h, pm: gym 1h').map(([n, s]) => [n, (s as number) >= 720])).toEqual([['maths', false], ['gym', true]]); expect(lines('AM maths 2h. PM physics 1h').map(([n, s]) => [n, (s as number) >= 720])).toEqual([['maths', false], ['physics', true]]); expect(names('am tired today, gym 1h')).toEqual([['gym', 60]]); });
  it('the subject, then its chapter: one time', () => { expect(names('Maths: integrals, 90 min')).toEqual([['maths', 90]]); expect(names('Maths: limits 1h, integrals 30 min')).toEqual([['maths', 60], ['maths', 30]]); });
  it('a mood out of ten without saying so', () => { expect(read('humeur: 8').mood).toBe(4); expect(read('Mood: ok').mood).toBe(3); expect(read('mood: 3').mood).toBeNull(); });
  it('right after getting up is the morning', () => { expect(lines('up at 7, gym at 7:30')[0]![1]).toBe(450); expect(lines('up at 7, class 9 to 12, gym at 7:30').at(-1)![1]).toBe(1170); expect(lines('gym at 7:30')[0]![1]).toBe(1170); });
});
describe('a bad habit I say I did not have', () => {
  it.each([['alcohol: 0', ['alcohol']], ['no tiktok today', ['scrolling']], ["didn't scroll", ['scrolling']], ['tiktok ❌, alcool: aucun', ['alcohol', 'scrolling']], ['pas de tiktok', ['scrolling']], ['no video games, maths 2h', ['video-games']], ["didn't drink", ['alcohol']]])('%s', (text, clean) => { expect(read(text).clean).toEqual(clean); });
  it.each(['no tiktok until noon', 'no more beer for me', 'Tom had no beer', 'not too much tiktok', 'no tiktok this morning', 'no tiktok, well 1h of tiktok', 'gym 1h'])('%s says nothing about the whole day', (text) => { expect(read(text).clean).toBeUndefined(); });
  it('at noon the day is not over', () => { expect(understand([{ text: 'no tiktok', writtenAt: 720 }], EMPTY_CONTEXT).clean).toBeUndefined(); });
});
