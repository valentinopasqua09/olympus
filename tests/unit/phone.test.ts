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
describe('twenty other sentences of a tired evening', () => {
  const lines = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.activity, b.end - b.start]);
  it.each(['matinée perdue sur insta', 'après-midi perdu sur tiktok', 'aprem gâchée sur tiktok', 'spent my morning on tiktok', 'spent my evening on my phone'])('a lost morning is a slip: %s', (t) => { expect(read(t).slips.scrolling).toBe(1); });
  it('"out at 6" is the end of the class, not its beginning, nor an evening out', () => { for (const t of ['chem lab went long, out at 6', 'cours de chimie, sorti à 18h']) expect(read(t).blocks).toMatchObject([{ activity: 'class', subject: 'chemistry', start: 960, end: 1080 }]); expect(read('school, got out at 5').blocks).toMatchObject([{ activity: 'class', end: 1020 }]); expect(read('cours, sorti à 20h avec léa').blocks.at(-1)).toMatchObject({ activity: 'social', start: 1200 }); });
  it('the page of a site is not the page of a book', () => { expect(read('coded the login page 2 to 6').blocks).toMatchObject([{ start: 840, end: 1080 }]); expect(lines('maths page 2 to 6 1h')).toEqual([['maths', 60]]); });
  it('what I did instead of the class', () => { for (const t of ['skipped class to finish the cs project, 5h straight', "séché le cours de maths pour finir le projet d'info, 5h"]) { expect(lines(t)).toEqual([['cs', 300]]); expect(read(t).notDone).toHaveLength(1); } expect(lines('skipped class to sleep')).toEqual([]); });
  it('late for physics: a class, not revision', () => { expect(read('late for physics lol. then lab til 1').blocks.every((b) => b.activity === 'class')).toBe(true); });
  it('a bill is money that goes', () => { expect(read('invoiced the client 200€, paid').money).toMatchObject([{ type: 'revenue', cents: 20000 }]); for (const t of ['facture edf 60€', 'facture électricité 60€']) expect(read(t).money).toMatchObject([{ type: 'cost', cents: 6000 }]); });
  it('the café is only the place, and useful hours are the same hours', () => { expect(lines('3h de maths mais franchement que 1h30 utile')).toEqual([['maths', 180]]); expect(lines('worked at the cafe on my pitch deck 2h')).toEqual([['business', 120]]); expect(lines('travaillé au café 9h-12h')).toEqual([['chores', 180]]); });
});
describe('twenty more', () => {
  const lines = (t: string, at = 1400) => read(t, at).blocks.map((b) => [b.subject ?? b.activity, b.start, b.end]);
  it('scrolling until 1 is at night when I was in bed, or when I tell it the next morning', () => { for (const t of ['went to bed at 11 but doomscrolled till 1', "couché à 23h mais tiktok jusqu'à 1h"]) for (const at of [1400, 1950]) expect(lines(t, at)[0]!.slice(1), t).toEqual([1425, 1500]); expect(lines('scrolled till 1', 1950)[0]![2]).toBe(1500); expect(lines('scrolled till 1')[0]![2]).toBe(780); expect(lines('netflix till 1 then maths 2h', 1950)[1]!.slice(1)).toEqual([780, 900]); expect(lines('netflix till 5', 1950)[0]![2]).toBe(1020); });
  it('a subject I did not do is not lent to the next hour', () => { expect(lines('missed physics, library 11-1 (chem)')).toEqual([['chemistry', 660, 780]]); for (const t of ["didn't do maths, homework 1h", 'skipped maths, studied 1h']) { const u = read(t); expect(u.blocks.map((b) => [b.activity, b.subject])).toEqual([['study', null]]); expect(u.questions.some((q) => q.ask === 'subject')).toBe(true); } expect(lines('missed physics, watched the recording 1h')[0]![0]).toBe('physics'); });
  it('hours in the library are hours of work', () => { for (const t of ['library 2h', 'at the library 2h', 'à la bibli 2h', 'maths 1h then library 2h']) expect(lines(t).reduce((s, l) => s + (l[2] as number) - (l[1] as number), 0), t).toBe(t.startsWith('maths') ? 180 : 120); expect(lines('library 3h (1h maths, 2h chem)').map((l) => l[0])).toEqual(['maths', 'chemistry']); });
});
describe('nothing is nothing', () => {
  it.each(['revised nothing', 'studied nothing today', 'rien révisé', 'révisé rien du tout', 'revised almost nothing', 'trained nothing', 'ate nothing', 'revised nothing for maths', 'rien révisé en maths'])('%s', (t) => { expect(read(t).blocks).toEqual([]); });
  it('but "nothing but maths 2h" is two hours', () => { for (const t of ['nothing but maths 2h', 'worked nothing but maths 2h']) expect(read(t).blocks.map((b) => [b.subject, b.end - b.start])).toEqual([['maths', 120]]); });
  it('the BU is a library here, and a glass there', () => { expect(read('8h-12h cours 14h-16h td 16h30-18h bu physique').blocks.at(-1)).toMatchObject({ subject: 'physics', start: 990, end: 1080 }); expect(read('soirée 20h-23h bu 2 bières').drinks).toBe(2); });
  it('started at 8, finished at 6', () => { for (const t of ['started at 8, finished at 6, only lunch break. maths and physics all day', 'I started at 8 and finished at 6, maths and physics']) { const b = read(t).blocks; expect([b[0]!.start, b.at(-1)!.end, b.length], t).toEqual([480, 1080, 2]); } });
});
describe('one outing is one line', () => {
  const lines = (t: string) => read(t).blocks.map((b) => [b.sport ?? b.activity, b.end - b.start]);
  it.each([['5km run', 'running', 60], ['a 5k run', 'running', 60], ['10km run 50 min', 'running', 50], ['5km de course', 'running', 60], ['20km bike ride', 'cycling', 60], ['2km swim', 'swimming', 60], ['5k run 26:10', 'running', 25]] as const)('%s', (t, sport, minutes) => { expect(lines(t)).toEqual([[sport, minutes]]); });
  it('an hour with somebody', () => { for (const t of ['1h with tom', '1h avec tom']) expect(lines(t)).toEqual([['social', 60]]); expect(lines('maths 1h with tom')).toEqual([['study', 60]]); });
  it('a shift is work, and cash is what I got', () => { const u = read('went to work 10-14, 48€ cash, then studied chem 1h'); expect(u.blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['chores', 600, 840], ['study', 840, 900]]); expect(u.money).toMatchObject([{ type: 'revenue', cents: 4800 }]); });
  it('the hours of a bad night are not hours of maths', () => { for (const t of ['mal dormi 5h, maths 1h', 'mal dormi (5h), maths 1h', 'bad night (5h), maths 1h', 'nuit pourrie, 5h, maths 1h']) { const u = read(t); expect([t, u.sleepMinutes, u.blocks.map((b) => b.end - b.start)]).toEqual([t, 300, [60]]); } expect(lines('bad night, 4h of maths')).toEqual([['study', 240]]); });
});
describe('each thing keeps what is said of it, whatever stands beside it', () => {
  const one = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]);
  it('shifts at night and in the morning', () => {
    for (const t of ['night shift 10-6', 'gym 1h then night shift 10-6', 'shift de nuit 10h-6h', 'did my night shift 10-6']) expect([t, one(t).at(-1)]).toEqual([t, ['chores', 1320, 1800]]);
    expect(one('morning shift 6-10')).toEqual([['chores', 360, 600]]); expect(one('early shift 7-12')).toEqual([['chores', 420, 720]]); expect(one('gym 1h then shift 10-14').at(-1)).toEqual(['chores', 600, 840]);
  });
  it('sleep by day after a night of work', () => { expect(read('night shift 11 to 7, slept 8 to 2').sleepMinutes).toBe(360); expect(read('slept 8am to 2pm').sleepMinutes).toBe(360); expect(one('exam 8-10, slept 10h-16h').map((x) => x[0])).toEqual(['exam', 'nap']); });
  it('a short night next to its wake-up', () => { const u = read('nuit de 5h, réveil à 6h40'); expect([u.sleepMinutes, u.wake]).toEqual([300, 400]); });
  it('a night told after the class', () => { const u = read('class 14h-16h, dormi de 23h à 7h'); expect(one('class 14h-16h, dormi de 23h à 7h')).toEqual([['class', 840, 960]]); expect([u.wake, u.lastBed]).toEqual([420, 1380]); });
  it('lost time, a pain, a wait: lengths of their own', () => { for (const t of ['headache for 3h, maths 1h', 'no phone for 3h, maths 1h', 'waited 40 min, maths 1h', 'late 20 min, maths 1h', 'maths 1h, headache for 3h']) expect([t, one(t).map((x) => [x[0], Number(x[2]) - Number(x[1])])]).toEqual([t, [['maths', 60]]]); expect(one('gym 1h then phone 2h').map((x) => x[0])).toEqual(['gym', 'scrolling']); });
  it('a headache gives no length to the thing without one', () => { for (const t of ['headache for 3h, valorant 3 games', '5km run, headache for 3h']) expect([t, one(t).map((x) => Number(x[2]) - Number(x[1]))]).toEqual([t, [60]]); });
  it('the exercise has a number, the beers too', () => { for (const t of ['exo 4, 2 beers', 'exos 4, 5 et 6, 2 bières']) expect([t, read(t).drinks]).toEqual([t, 2]); });
  it('energy 5/10 is not a mark', () => { expect(read('ds de physique 14/20, energy 5/10').grades).toMatchObject([{ subject: 'physics', value: 14 }]); });
  it('what I sold, then what I bought', () => { for (const [t, sold, spent] of [['sold 2 stickers 6€, pizza 12€', 600, 1200], ['sold 2 stickers 6€, courses 35€', 600, 3500]] as const) expect([t, read(t).money.map((m) => [m.type, m.cents])]).toEqual([t, [['revenue', sold], ['cost', spent]]]); expect(read('3 commandes expédiées, courses 35€').money).toMatchObject([{ type: 'cost', cents: 3500 }]); expect(read('sold 3 pizzas 30€').money).toMatchObject([{ type: 'revenue', cents: 3000 }]); });
});
