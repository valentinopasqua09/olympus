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
describe('forty new evenings', () => {
  const one = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]), long = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.end - b.start]);
  it('three hours of work, not finished', () => { for (const t of ['cs assignment 3h, still not done', 'cs assignment 3h but not done yet']) expect([t, long(t)]).toEqual([t, [['cs', 180]]]); for (const t of ['cs assignment, not done', 'cs assignment not done']) expect([t, long(t)]).toEqual([t, []]); expect(read('maths 2h, chem not done').notDone).toMatchObject([{ subject: 'chemistry' }]); });
  it('several times the same subject', () => { expect(one('exam in 2 days so chem all day: 9-12, 2-5, 8-9:30')).toEqual([['chemistry', 540, 720], ['chemistry', 840, 1020], ['chemistry', 1200, 1290]]); expect(read('exam in 2 days so chem all day: 9-12, 2-5, 8-9:30').grades).toEqual([]); expect(read('exam in 2 days so chem 2h').tomorrow).toMatchObject([{ activity: 'exam', subject: 'chemistry', exam: { days: 2 } }]); expect(one('class 8-10, 11-12, 2-5')).toEqual([['class', 480, 600], ['class', 660, 720], ['class', 840, 1020]]); });
  it('in between two classes', () => { expect(one('class 8-10 and 14-17, in between chem 1h').at(-1)).toEqual(['chemistry', 600, 660]); expect(one('cours 8h-10h et 14h-16h, entre les deux 1h de maths').at(-1)).toEqual(['maths', 600, 660]); expect(one('class 9 to 10:30 and 2-4, gym in between').at(-1)).toEqual(['gym', 630, 690]); });
  it('the second class, my own maths, organic chemistry', () => { expect(one('missed my first class, went to the second one 11-12')).toEqual([['class', 660, 720]]); expect(long('helped my brother with his maths 1h, then mine for 1h30').at(-1)).toEqual(['maths', 90]); expect(long('studied orgo 2 hours')).toEqual([['chemistry', 120]]); });
  it('late, in parentheses; the phone when I wake up', () => { expect(read('woke up late (10)').wake).toBe(600); expect(one('réveil 9h30, tel 45 min au lit, café')[0]![1]).toBeLessThan(660); expect(one('tel 45 min au lit')[0]![1]).toBeGreaterThan(1300); });
  it('a whole day out', () => { for (const t of ['journée au ski avec les potes', 'day at the beach with friends']) expect([t, long(t)[0]![1]]).toEqual([t, 540]); });
  it('the same three hours, said twice', () => { expect(long('révisé physique avec tom de 14h à 17h mais on a surtout parlé, vraiment bossé 1h')).toEqual([['physics', 180]]); expect(long("maths 2h mais j'ai décroché la dernière demi heure, foot 1h")).toEqual([['maths', 120], ['football', 60]]); });
  it('code for my site is work for my business', () => { const u = understand([{ text: 'code 2h pour le site', writtenAt: 1400 }], { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Shop', type: 'product' }] } as never); expect(u.blocks.map((b) => [b.activity, b.end - b.start])).toEqual([['business', 120]]); });
});
describe('twenty more evenings', () => {
  const one = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]), shop = (text: string) => understand([{ text, writtenAt: 1400 }], { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Shop', type: 'product' }] } as never);
  it('a list without commas that changes direction after the meal', () => { expect(one('réveil 7h cours 8h-12h resto u 13h-17h tp physique 18h muscu 20h dîner 21h anki 30 min 22h30 lit').filter((x) => x[0] !== 'meal')).toEqual([['class', 480, 720], ['physics', 780, 1020], ['gym', 1080, 1140], ['anki', 1260, 1290]]); for (const t of ['18h muscu, 22h30 lit', '13h-17h tp physique 18h muscu 20h dîner 21h anki 22h30 lit']) expect([t, read(t).bed]).toEqual([t, 1350]); });
  it('lol is a game when it has hours, a laugh otherwise', () => { expect(one('gym 1h, puis lol 2h').at(-1)![0]).toBe('video-games'); expect(one('gym 1h lol')).toHaveLength(1); });
  it('a price is not a sale', () => { for (const t of ['new price 4€ per unit', 'talked to the supplier (30 min call), new price 4€ per unit, updated the store 45 min', 'supplier wants 3€ per piece']) expect([t, shop(t).money]).toEqual([t, []]); expect(shop('sold 10 at 4€ per unit').money).toMatchObject([{ type: 'revenue', cents: 4000 }]); });
  it('reading for class is work', () => { for (const t of ['1h reading for class', 'reading for uni 1h']) expect([t, one(t)[0]![0]]).toEqual([t, 'study']); expect(one('reading 1h')[0]![0]).toBe('hobby'); });
  it('work on my own site', () => { for (const t of ['2h fixing the checkout bug on my site', "coder le site avec hugo 14h-16h", 'updated the store 2h']) expect([t, shop(t).blocks.map((b) => [b.activity, b.end - b.start])]).toEqual([t, [['business', 120]]]); });
  it('between them; paid by the client', () => { expect(one('2 lectures (10-11, 2-3), gym between them').at(-1)).toEqual(['gym', 660, 720]); expect(shop("fini la commande d'un client 3h, livré, payé 90€").money).toMatchObject([{ type: 'revenue', cents: 9000 }]); expect(shop("fini la commande d'un client 3h, livré, payé 90€").blocks).toHaveLength(1); expect(read('payé 90€').money).toMatchObject([{ type: 'cost' }]); });
});
describe('twenty evenings, the fourth time', () => {
  const shop = (text: string) => understand([{ text, writtenAt: 1400 }], { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Maths tutoring', type: 'service' }] } as never);
  it('giving up is not getting up', () => { const u = read('tried to study at 2, gave up at 2:20, gamed until 6'); expect(u.wake).toBeNull(); expect(u.blocks[0]).toMatchObject({ activity: 'study', start: 840, end: 860 }); });
  it('photos, accounts and posts for my shop', () => { for (const t of ['photoshoot for the shop 2h', '2h de compta pour la boutique', 'photos for my store 10-12']) expect([t, shop(t).blocks.map((b) => [b.activity, b.end - b.start])]).toEqual([t, [['business', 120]]]); });
  it('the supplier names his price', () => { expect(shop('finally talked to the supplier (30 min call), new price 4€ per unit, updated the store 45 min').money).toEqual([]); });
  it('the bank is not a doctor, and "courses" alone is the supermarket', () => { expect(read('rdv banque 10h, courses, cuisine').blocks.map((b) => b.title)).toEqual(['paperwork', 'shopping', 'cooking']); });
  it('a 3h movie lasts three hours', () => { const b = read('then watched a 3h movie').blocks[0]!; expect(b.end - b.start).toBe(180); });
  it('a day of exams', () => { for (const t of ['journée exam: maths 9h-13h (bof), anglais 14h30-16h', 'exam day: physics 8-11, chem 2-4']) expect([t, read(t).blocks.map((b) => b.activity)]).toEqual([t, ['exam', 'exam']]); });
  it('no social media, no uni work', () => { expect(read('pas de réseaux de la journée').clean).toEqual(['scrolling']); expect(read('no uni work at all').notDone).toMatchObject([{ activity: 'study' }]); });
});
describe('twenty evenings, the fifth time', () => {
  const one = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]), long = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.end - b.start]);
  it('hours written with a dot', () => { for (const t of ['class 9.30-11.30', 'class 9.30 to 11.30']) expect([t, one(t)]).toEqual([t, [['class', 570, 690]]]); expect(one('cours 8.30-12.30, maths 14.00-15.30')).toEqual([['class', 510, 750], ['maths', 840, 930]]); expect(long('chem 1.5h')).toEqual([['chemistry', 90]]); });
  it('asleep until 5 after lunch is a nap', () => { const u = read('felt sick after lunch so went home and slept until 5'); expect(u.wake).toBeNull(); expect(u.blocks.map((b) => [b.activity, b.end])).toEqual([['nap', 1020]]); expect(read('slept until 5').wake).toBe(300); });
  it('blocks of work, shared between subjects', () => { expect(long('4 blocs de 45 min (2 maths, 2 physique), 1 séance de muscu')).toEqual([['maths', 90], ['physics', 90], ['gym', 60]]); expect(long('3 blocks of 1h maths')).toEqual([['maths', 180]]); expect(long('bloc 2h avec les potes')).toEqual([['climbing', 120]]); });
  it('the real work is inside the same hours', () => { expect(long('maths 9 to noon with breaks, about 2h15 real work')).toEqual([['maths', 180]]); });
  it('the doctor for my knee: my knee hurts', () => { expect(read('9h médecin pour mon genou, il dit repos').pains).toEqual(['knee']); expect(read('doctor for my knee').pains).toEqual(['knee']); });
  it('the class I caught up and its exercises', () => { expect(long("rattrapé le cours de physique d'hier (1h), fait les exos 1 à 6 (1h15)")).toEqual([['physics', 60], ['physics', 75]]); });
  it('up at half past five for the plane', () => { for (const t of ["5h30 réveil pour l'avion, vol 2h", "réveil 5h30 pour l'avion"]) expect([t, read(t).wake]).toEqual([t, 330]); });
  it('an early alarm is an hour, never the length of what comes next', () => { for (const t of ['réveil 5h30, muscu 1h, cours 8h-12h', 'réveil 5h30 muscu 1h cours 8h-12h', 'levé 5h30, muscu, cours 8h-12h']) expect([t, read(t).wake, long(t)]).toEqual([t, 330, [['gym', 60], ['class', 240]]]); });
  it('whatever the last word is, nothing breaks', () => {
    const texts = ['9h médecin pour mon genou, il dit repos', 'new price 4€ per unit, updated the store 45 min', 'exam in 2 days so chem all day: 9-12, 2-5, 8-9:30', '4 blocs de 45 min (2 maths, 2 physique)', 'class 8-10 and 14-17, in between chem 1h', 'tried to study at 2, gave up at 2:20', "réveil 5h30 pour l'avion, night shift 10-6, slept 8am to 2pm", 'packed 6 orders and dropped them at the post office', 'réveil 7h cours 8h-12h resto u 13h-17h tp physique 18h muscu 22h30 lit', 'class 9.30-11.30, exo 4, 2 beers'];
    for (const t of texts) { const w = t.split(/(?=[\s,.(])/); for (let k = 1; k <= w.length; k++) for (const s of [w.slice(0, k).join(''), w.slice(k).join('')]) expect(() => read(s)).not.toThrow(); }
  });
});
describe('twenty evenings, the sixth time', () => {
  const long = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.end - b.start]), shop = (text: string) => understand([{ text, writtenAt: 1400 }], { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Shop', type: 'product' }] } as never);
  it('in the library for a test: I revise for it', () => { const u = read("cours 9h-11h, puis bibliothèque avec léa jusqu'à 13h pour le ds de chimie"); expect(u.blocks.map((b) => [b.activity, b.subject])).toEqual([['class', null], ['study', 'chemistry']]); expect(long('library 2h for my physics test')).toEqual([['physics', 120]]); });
  it('five classes back to back', () => { expect(long('5 classes back to back 8-3. tiktok 2h')).toEqual([['class', 420], ['scrolling', 120]]); });
  it('the console', () => { expect(long('sieste 20 min, switch 2h')).toEqual([['nap', 20], ['video-games', 120]]); expect(long('switch to maths at 3')[0]![0]).toBe('maths'); });
  it('orders packed and posted, and the advert I paid', () => { const u = shop('commandes: 6 emballées, 6 postées (45 min). pub insta lancée 15€'); expect(u.blocks.map((b) => [b.activity, b.end - b.start])).toEqual([['business', 45]]); expect(u.money).toMatchObject([{ type: 'cost', cents: 1500 }]); expect(shop("spent 3 hours on the shop's new collection").blocks.map((b) => [b.activity, b.end - b.start])).toEqual([['business', 180]]); });
  it('a project due tonight is told once', () => { expect(long('cs project due tonight so coded from 1pm to 6pm, submitted at 11:50 lol')).toEqual([['cs', 300]]); });
  it('every doctor is a doctor', () => { for (const t of ['dermato 15h', 'ecg de contrôle chez le cardiologue 15h']) expect([t, read(t).blocks.map((b) => [b.title, b.start])]).toEqual([t, [['doctor', 900]]]); });
  it('90m is ninety minutes, 800m is a race', () => { expect(long('maths 90m')).toEqual([['maths', 90]]); expect(long('ran 100m')).toEqual([['running', 60]]); });
});
describe('twenty evenings, the seventh time', () => {
  const one = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]), long = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.end - b.start]), shop = (text: string) => understand([{ text, writtenAt: 1400 }], { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Shop', type: 'product' }] } as never);
  it('what stands in brackets says which work it was', () => { expect(long('gym yes, study 1h30 (maths), phone way too much maybe 3h, sleep at 11')).toEqual([['gym', 60], ['maths', 90], ['scrolling', 180]]); });
  it('the mark I expect is not an hour', () => { expect(one('partiel de 9h à 12h de maths, je pense avoir 12-13')).toEqual([['maths', 540, 720]]); });
  it('one client after the other', () => { expect(shop('4 clients today: 9-10, 10-11, 2-3, 3-4').blocks.map((b) => [b.activity, b.start])).toEqual([['business', 540], ['business', 600], ['business', 840], ['business', 900]]); });
  it('a class cancelled, the library at the same hour', () => { expect(one('cours 10h-12h annulé, à la place bu 10h-12h chimie')).toEqual([['chemistry', 600, 720]]); });
  it('run 30 is thirty minutes, dinner 7 is an hour', () => { expect(long('woke 7, run 30, shower')).toEqual([['running', 30]]); expect(one('woke 7, dinner 7, tv')[0]!.slice(1)).toEqual([1140, 1180]); });
  it('the same thing three times in the day', () => { expect(long("1h de tel le matin, 2h l'aprem, encore 1h le soir. physique 20 min")).toEqual([['scrolling', 60], ['scrolling', 120], ['scrolling', 60], ['physics', 20]]); expect(long("1h de maths le matin, 2h l'aprem")).toEqual([['maths', 60], ['maths', 120]]); });
  it('crashed for two hours: asleep. Crashed at a friend: not', () => { expect(one('class 8-12, crashed at 2pm for 2 hours').at(-1)).toEqual(['nap', 840, 960]); expect(one("crashed at tom's place").some((x) => x[0] === 'nap')).toBe(false); });
  it('parcels delivered, and the takings of the day', () => { const u = shop('livré 8 colis ce matin (1h), ca: 210€'); expect(u.blocks.map((b) => [b.activity, b.end - b.start])).toEqual([['business', 60]]); expect(u.money).toMatchObject([{ type: 'revenue', cents: 21000 }]); });
});
describe('twenty evenings, the eighth time', () => {
  const one = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]), long = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.end - b.start]);
  it('the children sleep, I do not', () => { const u = read('babysat 6-10pm (40€), kids asleep by 8 so i did 1h30 of maths there'); expect([u.bed, u.lastBed]).toEqual([null, null]); expect(u.blocks.at(-1)).toMatchObject({ subject: 'maths' }); });
  it('views are not kilometres', () => { expect(long('vlog 2h, uploaded, 1.2k views already. then maths hw 1h').map((x) => x[0])).toEqual(['other', 'maths']); });
  it('a long ride is on my bike', () => { expect(long('long ride today 62km 2h20')).toEqual([['cycling', 140]]); });
  it('chem reading, and the wrong ones again', () => { expect(long('easy chem reading 30 min')).toEqual([['chemistry', 30]]); expect(long('past paper physics 1h30, redid the wrong ones 40 min')).toEqual([['physics', 90], ['physics', 40]]); });
  it('"course" and "taf" in a French list', () => { expect(one('6h-7h course, 8h-18h taf, 21h dodo')).toEqual([['running', 360, 420], ['chores', 480, 1080]]); expect(long('online course 2h then gym')[0]).toEqual(['class', 120]); expect(long('après les cours, course à pied 1h').filter(([n]) => n === 'transport')).toEqual([]); });
  it('2x25, beers x2, renfo', () => { expect(long('physique 2x25')).toEqual([['physics', 50]]); expect(read('lunch run 5k, beers x2').drinks).toBe(2); expect(long('renfo 30 min à la maison')).toEqual([['gym', 30]]); });
  it('a fight with my sister is not time with my family', () => { expect(long("had a fight with my sister, couldn't focus, 40 min of chem")).toEqual([['chemistry', 40]]); });
});
describe('twenty evenings, the ninth time', () => {
  const one = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]), long = (t: string) => read(t).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.end - b.start]);
  it('a pain that began yesterday, or while climbing, hurts today', () => { for (const [t, part] of [['my back hurts from yesterday so i only stretched 15 min', 'back'], ['my shoulder still hurts from climbing', 'shoulder'], ['my knee hurts since monday, maths 2h', 'knee'], ['mal au dos depuis hier, physique 2h', 'back']] as const) expect([t, read(t).pains]).toEqual([t, [part]]); expect(read('my shoulder still hurts from climbing').blocks).toEqual([]); });
  it('a total and its parts without hours', () => { expect(long('5h of studying (3 maths 2 chem). phone in another room')).toEqual([['maths', 180], ['chemistry', 120]]); });
  it('a half marathon in 1:52', () => { expect(long('ran a half marathon this morning 1:52!!! rest of day in bed')).toEqual([['running', 110]]); });
  it('a nap that failed is not a nap', () => { expect(long('sieste ratée, chimie 14h-16h')).toEqual([['chemistry', 120]]); });
  it('hours in the car are the road, cards on the train are cards', () => { expect(long('was travelling, 6h in the car')).toEqual([['transport', 360]]); });
  it('in a list of hours, "gym 4" is an hour', () => { expect(one('class 9 to 12, class 1 to 3, gym 4, dinner 7, studied 8 to 10')[2]).toEqual(['gym', 960, 1020]); });
});
