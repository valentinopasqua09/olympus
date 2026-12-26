// Forty ordinary English messages written before looking at the rules: these ones were misread.
import { PAIN } from '../../src/agents/hercules/sports.ts';
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { lexiconFor } from '../../src/parser/read.ts';
import type { ReadingContext } from '../../src/parser/types.ts';
import { understand } from '../../src/parser/understand.ts';

const read = (text: string) => understand([{ text, writtenAt: 1390 }], EMPTY_CONTEXT);
const lines = (text: string) => read(text).blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.start, b.end]), names = (text: string) => read(text).blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.end - b.start]);
describe('nights and naps', () => {
  it.each(['slept 3h last night', 'only 3h of sleep last night', 'dormi 3h cette nuit'])('%s', (text) => { expect(read(text)).toMatchObject({ sleepMinutes: 180, blocks: [] }); });
  it('slept after work is a nap, and I did not get up at 5', () => { for (const t of ['worked at the bakery 6am-2pm then slept till 5', 'class 8 to 1, then slept until 4']) { const u = read(t); expect(u.wake).toBeNull(); expect(u.blocks.at(-1)).toMatchObject({ activity: 'nap' }); } expect(read('slept till 11').wake).toBe(660); expect(read('party, then slept till 11').wake).toBe(660); });
});
describe('work', () => {
  it.each([['watched a 1h30 lecture on derivatives on youtube', [['maths', 90]]], ['watched a video about redox 20 min', [['chemistry', 20]]], ['regardé une vidéo sur les dérivées 20 min', [['maths', 20]]]])('%s', (text, all) => { expect(names(text)).toEqual(all); expect(read(text).slips).toEqual({}); });
  it('youtube stays youtube', () => { expect(names('watched youtube 1h')).toEqual([['scrolling', 60]]); expect(names('watched a movie 2h')).toEqual([['hobby', 120]]); });
  it.each(["I did half of my physics sheet, will finish tomorrow", 'did half the physics homework, finishing it tomorrow'])('%s', (text) => { expect(names(text).map(([n]) => n)).toEqual(['physics']); });
  it('not understood is not "not done"', () => { const u = read("physics: didn't understand anything about induction, 1h lost"); expect(names("physics: didn't understand anything about induction, 1h lost")).toEqual([['physics', 60]]); expect(u.notDone).toEqual([]); });
  it('from after lunch to 6', () => { const [x] = lines('studied from after lunch to 6'); expect(x![2]).toBe(1080); expect((x![1] as number)).toBeGreaterThanOrEqual(780); expect((x![1] as number)).toBeLessThanOrEqual(870); });
});
it('an exam in three days is not today', () => { for (const t of ["exam in 3 days and i can't focus, 45 min in total today", 'exam in 2 weeks, maths 1h', 'examen dans 3 jours, maths 1h']) expect(read(t).blocks.some((b) => b.activity === 'exam')).toBe(false); expect(read('exam in 3 hours').blocks.some((b) => b.activity === 'exam')).toBe(true); });
it('a run before class is in the morning', () => { const l = lines('up 6:30, 1h run before class, class till 5, then dead'); expect(l[0]![0]).toBe('running'); expect(l[0]![1] as number).toBeLessThan(540); expect(l[1]![0]).toBe('class'); expect(l[1]![2]).toBe(1020); expect(l[1]![1] as number).toBeLessThanOrEqual(600); });
it('a length said like an adjective', () => { expect(names('a 1h30 run')).toEqual([['running', 90]]); expect(names('did a 1h15 maths session')).toEqual([['maths', 75]]); });
it('money without its sign, after money with one', () => { expect(read('paid my rent 450€ and groceries 38,20').money.map((m) => [m.type, m.cents])).toEqual([['cost', 45000], ['cost', 3820]]); });
it('in the zone is not a rest', () => { expect(names('maths 3h, really in the zone')).toEqual([['maths', 180]]); });
it('tired words are not unknown words', () => { for (const t of ['dead tired', 'woke up super late like 11']) expect(read(t).unknown).toEqual([]); });
describe('forty French messages, the ones that were misread', () => {
  it.each([['bossé non stop de 14h à 19h, maths puis chimie', [['maths', 150], ['chemistry', 150]]], ['worked 9 to 12, maths and physics', [['maths', 90], ['physics', 90]]], ['revised 3h: maths, chem, physics', [['maths', 60], ['chemistry', 60], ['physics', 60]]], ['worked from 9 to 12 and 2 to 5, mostly chem', [['chemistry', 180], ['chemistry', 180]]], ['worked from 9 to 12 and 2 to 5, maths and physics', [['maths', 180], ['physics', 180]]], ['worked 9 to 12. maths 1h', [['study', 180], ['maths', 60]]], ['worked 9 to 12, then gym', [['study', 180], ['gym', 60]]]])('the subjects share the hours: %s', (text, all) => { expect(names(text)).toEqual(all); });
  it('the numbers of a book are not a grade', () => { for (const t of ['fait les exos 12 à 15 page 80 en maths', 'exos 12 à 15 en maths', 'exercises 12 to 15 in maths']) { expect(read(t).grades).toEqual([]); expect(names(t).map(([n]) => n)).toEqual(['maths']); } expect(read('maths exam: 15').grades).toHaveLength(1); expect(lines('exos de maths de 14h à 15h')).toEqual([['maths', 840, 900]]); });
  it('homework of CS is not a message to a client', () => { expect(names("foot à 15h, dm d'info jusqu'à 20h").map(([n]) => n)).toEqual(['football', 'cs']); expect(read("dm'd 3 clients").blocks[0]!.activity).toBe('business'); });
  it('ill, said in slang', () => { for (const t of ["j'ai la crève, resté au lit", "j'ai attrapé froid"]) expect(read(t).sick).toBe(true); expect(read('je suis crevé').sick).toBe(false); });
  it('lengths after breaks are work', () => { expect(names('bossé 45 min, pause, 45 min, pause, 45 min').filter(([n]) => n === 'study').reduce((s, [, m]) => s + (m as number), 0)).toBe(135); expect(names('maths 45 min, pause, 10 min').filter(([n]) => n === 'maths')).toEqual([['maths', 45]]); });
  it('a new user is not a novel', () => { expect(names('1h30 de code sur mon appli, un nouvel utilisateur')).toEqual([['cs', 90]]); });
});
describe('a fifth batch', () => {
  const money = (text: string) => read(text).money.map((m) => [m.type, m.cents]);
  it.each([['client paid 120€', 'revenue', 12000], ['client a payé 120€', 'revenue', 12000], ['the client paid me 120€', 'revenue', 12000], ['I paid the client 20€ back', 'cost', 2000], ['refund 15€ from amazon', 'revenue', 1500], ['got refunded 15€', 'revenue', 1500], ['refunded a client 15€', 'cost', 1500], ['tutored 2h, 20€/h', 'revenue', 4000], ['tutored 2 kids 1h each 20€/h', 'revenue', 4000]])('%s', (text, type, cents) => { expect(money(text)).toEqual([[type, cents]]); });
  it.each([['screen time 6h12', 370], ["temps d'écran: 5h40", 340]])('%s is a length', (text, m) => { expect(names(text)).toEqual([['scrolling', m]]); });
  it('one time with two names', () => { expect(names('2h on insta and tiktok combined')).toEqual([['scrolling', 120]]); });
  it('what is to come is not done', () => { expect(read('I have a wedding saturday').blocks).toEqual([]); expect(read('had a wedding, danced 3h').blocks.length).toBeGreaterThan(0); });
  it('hurt after 6k is one run', () => { const u = read('ran 8k, knee hurt a bit after 6k'); expect(names('ran 8k, knee hurt a bit after 6k').map(([n]) => n)).toEqual(['running']); expect(u.pains).toEqual(['knee']); });
  it('friends without an hour are not at dawn', () => { for (const t of ["went out, didn't drink", 'cinema']) expect(lines(t)[0]![1] as number).toBeGreaterThanOrEqual(840); expect(lines('coffee with Léa at 9')[0]![1]).toBe(540); });
});
describe('a day told in several pieces', () => {
  const day = (...said: [number, string][]) => understand(said.map(([writtenAt, text]) => ({ text, writtenAt })), EMPTY_CONTEXT);
  const done = (u: ReturnType<typeof day>) => u.blocks.map((b) => [b.subject ?? b.sport ?? b.title, b.end - b.start]);
  it.each(['that maths was actually 1h30', 'maths was 1h30 actually', 'actually maths was only 1h30', 'en fait les maths c était 1h30'])('a corrected length replaces the first one: %s', (t) => { expect(done(day([760, 'maths 2h this morning'], [1380, t]))).toEqual([['maths', 90]]); });
  it.each([['and 30 more min of maths', 30], ['another hour of maths', 60], ['another 30 min of maths', 30], ['encore une heure de maths', 60], ['30 min de maths en plus', 30]])('more comes on top: %s', (t, m) => { expect(done(day([1300, 'maths 2h'], [1390, t]))).toEqual([['maths', 120], ['maths', m]]); });
  it('a total is not added', () => { expect(day([1200, '2 beers'], [1390, '3 beers in total']).drinks).toBe(3); expect(day([1200, '2 bières'], [1390, '3 bières en tout']).drinks).toBe(3); expect(day([1200, '2 beers'], [1390, '2 more beers']).drinks).toBe(4); });
  it('a corrected price replaces the first one, another purchase does not', () => {
    const cents = (...said: [number, string][]) => day(...said).money.map((m) => m.cents);
    expect(cents([1100, 'spent 12€ on lunch'], [1390, 'lunch was 14€ actually'])).toEqual([1400]); expect(cents([1100, 'acheté des baskets 80€'], [1390, "en fait les baskets c'était 90€"])).toEqual([9000]);
    expect(cents([1100, 'spent 12€ on lunch'], [1390, 'spent 14€ on dinner'])).toEqual([1200, 1400]); expect(cents([1100, 'spent 12€ on lunch'], [1390, 'actually I also spent 14€ on dinner'])).toEqual([1200, 1400]);
  });
  it('"gym at 6 tonight", said at one, is to come; told in the evening, it was at that hour', () => {
    expect(day([780, 'gym at 6 tonight']).blocks).toEqual([]); const u = day([780, 'gym at 6 tonight'], [1380, 'gym was great']); expect(u.blocks.map((b) => [b.sport, b.start])).toEqual([['gym', 1080]]);
    expect(day([780, 'gym at 6 tonight'], [1380, "didn't go to the gym"]).blocks).toEqual([]); expect(day([1380, 'gym at 6 tonight was great']).blocks.map((b) => b.start)).toEqual([1080]);
  });
  it('started at 4, finished at 6: one session', () => { expect(day([1000, 'started chem at 4'], [1390, 'finished chem at 6']).blocks.map((b) => [b.subject, b.start, b.end])).toEqual([['chemistry', 960, 1080]]); });
  it('went after all: done, and no longer refused', () => { const u = day([1300, 'no gym today'], [1390, 'ok I went to the gym after all, 40 min']); expect(done(u)).toEqual([['gym', 40]]); expect(u.notDone).toEqual([]); expect(day([1300, 'gym 1h'], [1390, 'I lied, no gym']).notDone).toHaveLength(1); });
  it('a corrected grade', () => { expect(day([1000, 'got 15 in chem'], [1390, 'sorry it was 14 in chem']).grades.map((x) => x.value)).toEqual([14]); });
  it.each([['weight 72', 72], ['poids: 71,5', 71.5], ['weight 71.5 actually', 71.5]])('%s', (t, kg) => { expect(read(t).weightKg).toBe(kg); });
  it.each([['physics was until 12 actually', 540, 720], ['physics started at 10 actually', 600, 660]])('only one end is corrected: %s', (t, a, b) => { expect(day([900, 'physics 9-11'], [1390, t]).blocks.map((x) => [x.start, x.end])).toEqual([[a, b]]); });
  it('1h30 "pas 2h" is not thirty steps', () => { expect(done(day([900, '2h de chimie'], [1390, "la chimie c'était 1h30 pas 2h"]))).toEqual([['chemistry', 90]]); });
  it.each([['studied 2h', 'the 2h were physics'], ["j'ai bossé 2h", "les 2h c'était de la physique"]])('%s, %s', (a, b) => { expect(done(day([900, a], [1390, b]))).toEqual([['physics', 120]]); });
  it('the same message sent twice counts once', () => { expect(done(day([1390, 'maths 2h, gym 1h'], [1395, 'Maths 2h, gym 1h ']))).toEqual([['maths', 120], ['gym', 60]]); expect(day([1390, 'one more beer'], [1395, 'one more beer']).drinks).toBe(2); expect(done(day([900, 'maths 1h'], [1390, 'maths 1h']))).toHaveLength(2); });
  it('a correction far away in a message without points changes no price', () => { expect(read('earned 16.45€ phone cases spent 4.93€ phone cases and earned 16.45 euros phone cases then paid 4.93€ phone cases some photography for about an hour and a half sorry i mean 1 hour').money).toHaveLength(4); });
  it('three points are a stop, and an hour to come is not the hour I meant', () => { expect(day([760, 'up at 7:30, maths 10 to 12, chem 8 to 10'], [1085, 'physics 9-11... wait no 2 to 4']).blocks.filter((b) => b.subject === 'physics').map((b) => [b.start, b.end])).toEqual([[840, 960]]); });
});
describe('twelve whole evening messages', () => {
  it.each([['classes 8-4', 'class', 480, 960], ['slept badly, zombie all day. classes 8-4', 'class', 480, 960], ['worked on the store from 9 to 11 (product photos)', 'business', 540, 660], ['tried to do maths at 5 but gave up after 20 min', 'maths', 1020, 1040]])('%s', (t, name, a, b) => { expect(lines(t)).toEqual([[name, a, b]]); });
  it('a score is not a range of hours', () => { expect(read('lost 8-4').blocks.filter((b) => b.start === 480)).toEqual([]); expect(read('stopped after 2 beers').drinks).toBe(2); });
  it('overslept until 10', () => { expect(read('overslept until 10, missed my first class').wake).toBe(600); });
  it('the library, with its parts', () => { expect(lines('went to the library from 2 till 6: 2h maths, 1h chem, 1h break with friends lol')).toEqual([['maths', 840, 960], ['chemistry', 960, 1020]]); });
  it('a contract signed is money for me', () => { expect(read('signed the contract 300€').money).toEqual([{ type: 'revenue', cents: 30000, business: null }]); });
  it('cards on the train are cards', () => { expect(names('did my anki (120 cards, 25 min) on the train')).toEqual([['anki', 25]]); });
  it('a beer in the evening, then a film: in the evening too', () => { for (const t of ['Le soir une bière avec Paul et on a regardé le match.', 'in the evening a beer and then a movie']) expect(lines(t)[0]![1] as number).toBeGreaterThanOrEqual(1080); });
});
describe('twelve more whole messages', () => {
  it('a snack between classes and judo stays in the afternoon', () => { expect(lines('cours 8h-16h, goûter, 1h de maths, judo 19h-20h30').map(([, a]) => a)).toEqual([480, 960, 1000, 1140]); });
  it('the exam is about what I revised before it', () => { expect(read('Levé à 6h pour réviser la chimie 1h30 avant le partiel de 9h.').blocks.map((b) => [b.activity, b.subject])).toEqual([['study', 'chemistry'], ['exam', 'chemistry']]); });
  it('money to come is not mine yet', () => { for (const t of ['sent the invoice to Marc, 150€ should come next week', '80€ coming next month']) expect(read(t).money).toEqual([]); expect(read('client paid 150€').money).toHaveLength(1); });
  it('pomodoros, said once', () => { expect(names('3 pomodoros of maths this morning and 4 of chem in the afternoon')).toEqual([['maths', 75], ['chemistry', 100]]); });
  it('the skatepark is a sport', () => { expect(read('Skatepark for 2 hours').blocks[0]).toMatchObject({ activity: 'sport', sport: 'skateboarding' }); });
});
describe('twenty tired and vague messages', () => {
  it('pretending is not working', () => { expect(names("j'ai fait semblant de bosser 3h, en vrai 1h max de physique")).toEqual([['physics', 60]]); expect(read('pretended to study for 2h').blocks).toEqual([]); });
  it.each(['gym?? lol no. ate my feelings', 'gym? haha nope', 'gym? no'])('%s: no gym', (t) => { const u = read(t); expect(u.blocks.filter((b) => b.activity === 'sport')).toEqual([]); expect(u.notDone).toMatchObject([{ sport: 'gym' }]); });
  it('a list of results is not work', () => { const u = read('exam results: maths 12, physics 8.5 :( chem still waiting'); expect(u.blocks).toEqual([]); expect(u.grades.map((g) => [g.subject, g.value])).toEqual([['maths', 12], ['physics', 8.5]]); expect(names('reorganised my notes: maths 2h, physics 1h')).toEqual([['maths', 120], ['physics', 60]]); });
  it('a total and its parts, even with a subject the app does not follow', () => { expect(read('3h de révisions (1h30 maths, 1h physique, 30 min anglais), course 5 km en 28 min').blocks.reduce((s, b) => s + b.end - b.start, 0)).toBe(210); });
  it("couldn't focus, so I did something else: that is done", () => { expect(names("couldn't focus so I cleaned my whole room for 2 hours")).toEqual([['chores', 120]]); expect(read("didn't sleep well so i skipped gym").blocks).toEqual([]); });
  it('studying in a group is studying', () => { for (const t of ['group study with 4 friends 2-6', 'studied with friends 2-6']) expect(lines(t)).toEqual([['study', 840, 1080]]); });
  it('woken up by something', () => { expect(read('réveillé par les travaux à 7h, bossé 2h').wake).toBe(420); expect(read('woken up by the neighbours at 6, maths 1h').wake).toBe(360); });
});
describe('a last batch of mixed styles', () => {
  it('what, then the hour, all along', () => { const u = read('up 6 gym 7 class 9 lunch 12 lab 2 home 5 dinner 7 maths 8 bed 11'); expect([u.wake, u.bed]).toEqual([360, 1380]); expect(u.blocks.map((b) => b.start)).toEqual([420, 540, 720, 840, 1140, 1200]); });
  it('a paid job is not a run of eight hours', () => { expect(lines("J'ai couru 10 km ce matin (52 min) puis boulot 9h-17h.")).toEqual([['running', 510, 560], ['chores', 540, 1020]]); expect(lines('taf de 9h à 17h')).toEqual([['chores', 540, 1020]]); });
  it('dst, pub insta, salle', () => { expect(lines('maths dst this morning 8-10')).toEqual([['maths', 480, 600]]); expect(read('maths dst this morning 8-10').blocks[0]!.activity).toBe('exam'); expect(read('pub insta 30 min').blocks[0]).toMatchObject({ activity: 'business', part: 'clients' }); expect(lines('13h-14h30 chimie orga. 15h-16h30 salle. 17h-19h maths')).toEqual([['chemistry', 780, 870], ['gym', 900, 990], ['maths', 1020, 1140]]); });
});
describe('ten whole evenings in French', () => {
  it('less than I had planned: what I did counts', () => { expect(names("J'avais prévu 3h de maths, j'en ai fait 1.")).toEqual([['maths', 60]]); expect(names('planned 3h of maths, only did 1')).toEqual([['maths', 60]]); expect(names("j'avais prévu 2 h de chimie, j'en ai fait la moitié")).toEqual([['chemistry', 60]]); expect(names('wanted to do 2h of physics but only did 40 min')).toEqual([['physics', 40]]); expect(names('planned 3 h of maths, did 1 exercise')).toEqual([]); });
  it('a break has its own length', () => { for (const t of ["j'ai révisé de 10h à 18h avec 1h de pause à midi", 'worked 10 to 6 with a 1h break at noon']) expect(read(t).blocks.filter((b) => b.activity === 'rest').map((b) => [b.start, b.end])).toEqual([[720, 780]]); });
  it('two lessons, one hour each', () => { for (const t of ['vendu deux cours particuliers, 40 euros en tout, 1h chacun', 'vendu deux cours, 1h chacun, 40 euros', 'sold 2 lessons, 40€, 1h each']) expect(read(t).blocks.map((b) => b.end - b.start)).toEqual([120]); });
  it('no games', () => { expect(read("Pas d'alcool, pas de jeux.").clean).toEqual(['alcohol', 'video-games']); expect(read('board games with friends 8-10').slips).toEqual({}); });
});
describe('athletes, and people who write in shorthand', () => {
  it('intervals are running, their total length is theirs', () => { for (const t of ['intervals this morning, 6x800m, felt strong. 45 min total', 'intervals 6x800m 45 min']) expect(names(t)).toEqual([['running', 45]]); expect(names('confidence intervals 1h').some(([n]) => n === 'running')).toBe(false); });
  it('a foam roller is not a skate', () => { expect(names('foam rolled 20 min')).toEqual([['stretching', 20]]); });
  it('early night 9:30', () => { const u = read('just an easy 20 min jog. early night 9:30'); expect(u.bed).toBe(1290); expect(u.blocks).toHaveLength(1); });
  it('six, dinner', () => { expect(lines('9-12 lib (math), 1-3 lab, 3:30-5 gym, 6 dinner, 7-9 phys').map(([, a]) => a)).toEqual([540, 780, 930, 1080, 1140]); });
  it('one letter for each subject', () => { const u = read('m: 2h p: 1h30 c: 45m gym n'); expect(u.blocks.map((b) => [b.subject, b.end - b.start])).toEqual([['maths', 120], ['physics', 90], ['chemistry', 45]]); expect(u.notDone).toMatchObject([{ sport: 'gym' }]); });
});
describe('words that mean two things', () => {
  it('a chapter of maths is not television', () => { expect(names("maths (series) 50', phys (optics) 1h10")).toEqual([['maths', 50], ['physics', 70]]); expect(names('watched a series 1h')).toEqual([['hobby', 60]]); });
  it('tri is a muscle after the chest', () => { expect(names('gym w/ marco 6-7.30pm. chest+tri. pr on bench 82.5x3')).toEqual([['gym', 90]]); });
  it('from lunch until five', () => { expect(lines('worked on physics from lunch until 5')).toEqual([['physics', 780, 1020]]); });
  it('before dinner and after', () => { expect(names('maths 1h before dinner and 1h after')).toEqual([['maths', 60], ['maths', 60]]); });
  it('BU is a library, not a drink', () => { expect(read("cours de 8h à 12h, l'aprem bu jusqu'à 17h30 pour bosser l'info, puis basket").blocks.at(-1)!.start).toBeGreaterThanOrEqual(1050); expect(read('bu 3 bières ce soir').drinks).toBe(3); });
});
describe('fourteen messages about money', () => {
  const euros = (t: string) => read(t).money.map((m) => [m.type, m.cents / 100]);
  it.each([
    ['sold 2 hoodies on vinted 35€ and 12€, shipping cost me 4.50', [['revenue', 35], ['revenue', 12], ['cost', 4.5]]], ['facebook ads 10€, no sales', [['cost', 10]]], ['salary came in 450€, spent 60 on groceries', [['revenue', 450], ['cost', 60]]],
    ['client call 30 min, sent invoice 200€, not paid yet', []], ['lunch 12€ and coffee 3€', [['cost', 12], ['cost', 3]]], ['refunded a customer 20€', [['cost', 20]]], ['sold stickers 40€', [['revenue', 40]]],
  ] as const)('%s', (t, want) => { expect(euros(t)).toEqual(want); });
  it('messages to clients are not homework', () => { expect(names('2h de prospection insta, 15 dm envoyés')).toEqual([['business', 120]]); expect(names('dm de maths 2h')).toEqual([['maths', 120]]); });
});
describe('the evening before an exam, an evening with her', () => {
  it('what I prepared today counts today', () => { expect(names('maths exam tomorrow at 10, prepared 1h30')).toEqual([['maths', 90]]); expect(names('ds de physique demain, préparé 2h')).toEqual([['physics', 120]]); });
  it('an evening with her is an evening with somebody', () => { const l = lines('drove 3h to see my gf, stayed the evening with her'); expect(l).toHaveLength(2); expect(l[0]![1]).toBeLessThan(900); expect(names("j'ai passé la soirée avec elle")).toHaveLength(1); });
});
describe('words that every programmer types', () => {
  it.each(['constructor', 'wrote a constructor in java 1h', 'cs 2h: toString valueOf hasOwnProperty __proto__ prototype', 'constructor constructor 2h maths', 'gym constructor', 'at constructor', 'no constructor today', 'constructor euros'])('%s', (t) => { expect(() => read(t)).not.toThrow(); });
  it('they never change the rest', () => { expect(names('cs 2h: constructor and toString')).toEqual([['cs', 120]]); });
});
describe('a paid job', () => {
  const euros = (t: string) => read(t).money.map((m) => [m.type, m.cents / 100]);
  it.each(['worked my shift 5pm to 11pm at the restaurant, 60€', 'shift 5pm-11pm, 60€', 'worked 5pm to 11pm at the restaurant, made 60€'])('%s', (t) => { expect(lines(t)).toHaveLength(1); expect(lines(t)[0]!.slice(1)).toEqual([1020, 1380]); expect(read(t).blocks[0]!.activity).toBe('chores'); expect(euros(t)).toEqual([['revenue', 60]]); });
  it('a fast food is a place of work when I work there', () => { expect(read('bossé au mcdo de 11h à 15h').blocks.map((b) => b.activity)).toEqual(['chores']); expect(euros('service au resto 18h-23h, 55€ de pourboires')).toEqual([['revenue', 55]]); });
  it('studying at the café stays studying, a dinner stays a dinner', () => { expect(names('worked on maths at the cafe 2h')).toEqual([['maths', 120]]); expect(read('worked out 1h then dinner at the restaurant').blocks.map((b) => b.activity)).toEqual(['sport', 'social']); expect(read('worked 3h').blocks[0]!.activity).toBe('study'); });
  it('I am the tutor', () => { expect(euros('tuteur de maths à un collégien 1h30, 30€')).toEqual([['revenue', 30]]); expect(read('tuteur de maths à un collégien 1h30, 30€').blocks[0]!.activity).not.toBe('study'); });
});
describe('hours after a bare word, a total and its parts', () => {
  it('wake 8, gym 17, sleep 23', () => { const u = read('wake 8, study 9-12 phys, 14-16 math, gym 17, sleep 23'); expect([u.wake, u.bed]).toEqual([480, 1380]); expect(u.blocks.map((b) => b.start)).toEqual([540, 840, 1020]); expect(read('woke 8 sleep 23')).toMatchObject({ wake: 480, bed: 1380 }); });
  it('a number of cards or a grade is not an hour', () => { expect(read('anki 20').blocks[0]!.start).toBeLessThan(1200); expect(read('maths 15').blocks[0]?.start).not.toBe(900); });
  it('the parts of a total', () => { expect(names("bossé comme un fou, 6h: 3 de maths 2 de physique 1 d'anglais").slice(0, 2)).toEqual([['maths', 180], ['physics', 120]]); expect(names('6h of work: 3 of maths, 2 of physics, 1 of chem')).toEqual([['maths', 180], ['physics', 120], ['chemistry', 60]]); });
  it('hard to understand is still work', () => { expect(read('physique 50 min, pas tout compris').notDone).toEqual([]); });
});
describe('seven small ones', () => {
  it('lengths that add up', () => { expect(names('had 3 classes today (2h, 1h, 1h30), then gym')[0]![1]).toBe(270); expect(names('2 séances (45 min et 1h) de maths').reduce((s, [, m]) => s + Number(m), 0)).toBe(105); expect(names('cours de maths 2h, 1h de physique').map(([, m]) => m)).toEqual([120, 60]); });
  it('both ends of the night', () => { expect(read('sleep: 23:45-7:15')).toMatchObject({ wake: 435, lastBed: 1425 }); });
  it('tried but could not', () => { for (const [t, a] of [["tried to nap but couldn't", 'nap'], ["tried to study but couldn't, scrolled 1h", 'study']] as const) { const u = read(t); expect(u.blocks.some((b) => b.activity === a)).toBe(false); expect(u.notDone.map((x) => x.activity)).toEqual([a]); } });
  it('minutes and seconds', () => { expect(names('ran 10k in 52:30!!')).toEqual([['running', 50]]); });
  it('an interview with a customer is my business', () => { expect(read('2 user interviews 40 min each').blocks.map((b) => [b.activity, b.end - b.start])).toEqual([['business', 80]]); });
});
describe('a day told as a story', () => {
  it('told myself I would, but', () => { const u = read("told myself I'd do maths but ended up on tiktok till like 4"); expect(u.blocks.some((b) => b.subject === 'maths')).toBe(false); expect(u.notDone).toMatchObject([{ subject: 'maths', why: 'intended' }]); });
  it('from my arrival until I left', () => { expect(lines('Got to school for 10, stayed until 1')[0]!.slice(1)).toEqual([600, 780]); expect(lines('did two hours of chem, stopping at 4')).toEqual([['chemistry', 840, 960]]); });
  it('a range shared by two subjects', () => { expect(lines('library from 2 to 6: first 2 hours physics then maths')).toEqual([['physics', 840, 960], ['maths', 960, 1080]]); expect(lines('14h-18h: 1h30 de maths puis physique')).toEqual([['maths', 840, 930], ['physics', 930, 1080]]); });
  it('the evening and its hours go together', () => { expect(lines('evening: football with the boys 7-8:30 and pizza after').map(([, a]) => a)).toEqual([1140, 1230]); });
  it.each(['aprem 2 cours donnés à des élèves (1h chacun, 25€ chacun)', 'gave 2 lessons to students, 1h each, 25€ each'])('%s', (t) => { const u = read(t); expect(u.money).toMatchObject([{ type: 'revenue', cents: 5000 }]); expect(u.blocks.map((b) => [b.activity, b.end - b.start]), 'work for others, not my own class').toEqual([['chores', 120]]); });
  it('another hour of the same', () => { expect(names('révisé la chimie 1h puis pause 30 min puis encore 1h').filter(([n]) => n === 'chemistry').map(([, m]) => m)).toEqual([60, 60]); });
  it('my internship is not my studies', () => { expect(read('worked from 9 to 5 at my internship').blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['other', 540, 1020]]); expect(names('worked on maths at the office 2h')).toEqual([['maths', 120]]); });
  it('the grade in brackets', () => { expect(read("une colle de physique (j'ai eu 11), retour maison").grades).toEqual([{ subject: 'physics', value: 11 }]); });
});
describe('nothing before I got up', () => {
  it('an hour of physics before breakfast', () => { const u = read('Got up at 8, did an hour of physics before breakfast, then classes until 4'); expect(u.blocks[0]).toMatchObject({ subject: 'physics' }); expect(u.blocks[0]!.start).toBeGreaterThanOrEqual(480); expect(u.blocks[0]!.end - u.blocks[0]!.start).toBe(60); expect(u.blocks[1]!.start).toBeGreaterThanOrEqual(u.blocks[0]!.end); });
});
describe('thirty more ordinary messages', () => {
  it.each(['did 5 hours of chem and 1 of physics', '5h de chimie et 1 de physique'])('%s', (t) => { expect(names(t)).toEqual([['chemistry', 300], ['physics', 60]]); });
  it('one of my friends is not an hour', () => { expect(names('2h of maths and 1 of my friends came')).toEqual([['maths', 120]]); });
  it('on my phone before getting up', () => { const u = read('scrolled in bed for an hour before getting up at 10'); expect(u.wake).toBe(600); expect(u.blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['scrolling', 540, 600]]); expect(lines('scrolled half an hour before getting up at 10')).toEqual([['scrolling', 570, 600]]); expect(lines('tiktok 1h30 avant de me lever à 11h')).toEqual([['scrolling', 570, 660]]); expect(lines('tiktok une demi heure avant de me lever à 9h')).toEqual([['scrolling', 510, 540]]); });
  it('a train and its arrival', () => { expect(lines('took the train at 6pm, home at 8:30')).toEqual([['transport', 1080, 1230]]); expect(lines('pris le train à 18h, arrivé à 20h30')).toEqual([['transport', 1080, 1230]]); expect(names('bus at 8, home at 5')[0]![1]).toBeLessThan(120); });
  it('an internship is a job, looking for one is paperwork', () => { expect(read('stage de 9h à 18h').blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['other', 540, 1080]]); expect(names('recherche de stage 1h')).toEqual([['chores', 60]]); });
});
describe('after the second exam', () => {
  it.each(['I wanted a beer but had water instead', 'really wanted a beer after work but went running', 'craved a beer all night, had tea', 'wanted a cold beer, had a coke', "j'avais envie d'une bière mais j'ai pris de l'eau"])('%s: a wish is not a drink', (t) => { expect(read(t).slips).toEqual({}); expect(read(t).sick).toBe(false); });
  it.each(['wanted a beer so I had one', 'wanted a beer, had two', 'had a cold beer'])('%s: this one is', (t) => { expect(read(t).slips.alcohol).toBe(1); expect(read(t).sick).toBe(false); });
  it('two at 4€ each, three for 12€', () => { expect(read('vendu deux stickers à 4€').money).toMatchObject([{ cents: 800 }]); expect(read('sold two old books at 5€').money).toMatchObject([{ cents: 1000 }]); expect(read('sold 3 stickers for 12€').money).toMatchObject([{ cents: 1200 }]); });
  it('back to bed until 10:30', () => { const u = read('woke at 9, went back to bed until 10:30'); expect([u.wake, u.bed]).toEqual([630, null]); });
});
describe('ordinary words are left alone', () => {
  it.each([['streamed a movie 2h', 'hobby'], ['raked leaves for 30 min', 'chores'], ["j'ai pendu le linge 20 min", 'chores']])('%s', (t, a) => { expect(read(t).blocks.map((b) => b.activity)).toEqual([a]); });
  it('"monter" is not a watch, "stared" is not a start', () => { const v = lexiconFor(EMPTY_CONTEXT).vocabulary; for (const w of ['monter', 'voter', 'stared', 'streamed', 'shaved', 'fumer', 'pendre', 'rein', 'craved', 'liked']) expect([w, v.repair(w) === null || v.repair(w) === 'fumee']).toEqual([w, true]); expect([v.repair('phisics'), v.repair('chimei'), v.repair('phsyics')]).toEqual(['physics', 'chimie', 'physics']); });
});
describe('zero time', () => {
  it.each(['scrolling 0h', 'tiktok 0 minutes, gym 1h'])('%s: nothing bad', (t) => { expect(read(t).slips).toEqual({}); expect(read(t).clean).toEqual(['scrolling']); });
  it('no maths, no sport', () => { expect(read('maths 0h').blocks).toEqual([]); expect(read('maths 0h').notDone).toMatchObject([{ subject: 'maths' }]); expect(read('0 min of sport').blocks).toEqual([]); });
  it('0h30 is half an hour, and midnight stays midnight', () => { expect(names('maths 0h30')).toEqual([['maths', 30]]); expect(lines('bossé de 21h à 0h la physique')).toEqual([['physics', 1260, 1440]]); });
});
describe('eight whole evenings, the second time', () => {
  it('an apéro with a coke is an evening with a friend, not a drink', () => { const u = read("ce soir apéro chez Tom, j'ai pris un coca"); expect(u.slips).toEqual({}); expect(u.blocks.map((b) => b.activity)).toEqual(['social']); expect(read('apéro chez Tom').slips.alcohol).toBe(1); expect(read('apéro, 2 bières et un coca').drinks).toBe(2); });
  it('"in bed 11:45" is my bedtime, not the hour of youtube', () => { const u = read('ended up on youtube for an hour and a half. in bed 11:45'); expect(u.bed).toBe(1425); expect(names('ended up on youtube for an hour and a half. in bed 11:45').map(([, m]) => m)).toEqual([90]); expect(u.blocks[0]!.said.start).toBeNull(); });
  it('tips are added', () => { expect(read('made 55 plus 12 in tips').money).toMatchObject([{ type: 'revenue', cents: 6700 }]); expect(read('worked 6 to 11, made 55€ plus 12€ in tips').money).toMatchObject([{ cents: 6700 }]); expect(read('she gave me tips on maths').slips).toEqual({}); });
  it('a snack before the maths stays before the maths', () => { const b = read('TP de chimie de 13h à 15h. Goûter, puis 1h30 de maths. Muscu à 20h, 1h').blocks; expect(b.map((x) => x.activity)).toEqual(['class', 'meal', 'study', 'sport']); expect(b[1]!.start).toBe(900); expect(b[2]!.end).toBeLessThanOrEqual(1200); });
  it('math olympiad training is maths', () => { expect(names('math olympiad training 2h')).toEqual([['maths', 120]]); });
});
describe('eight whole evenings, the third time', () => {
  it('my shop, and the shops', () => { expect(read('4-6 shop: made new designs, replied to emails, 1 sale 24€').blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['business', 960, 1080]]); expect(read('went to the shop for milk').blocks.map((b) => b.activity)).toEqual(['chores']); });
  it('three blocks of 50 minutes', () => { expect(names('I did 3 blocks of 50 min: maths, chem, maths. Judo at 6')).toEqual([['maths', 50], ['chemistry', 50], ['maths', 50], ['judo', 60]]); expect(names('2 sessions of 1h30: physics and maths')).toEqual([['physics', 90], ['maths', 90]]); expect(names('3 rounds of 10 min: squats, abs, pushups').length).toBe(1); });
  it('a lunch break inside a day of class', () => { const b = read('cours 8h-17h avec une pause midi, conduite 17h30-18h30').blocks; expect(b.some((x) => x.activity === 'rest')).toBe(false); expect([b[0]!.start, b[0]!.end]).toEqual([480, 1020]); expect(b.some((x) => x.start === 1050 && x.end === 1110 && x.activity === 'chores')).toBe(true); });
  it('lunch at the uni restaurant is no class', () => { expect(read('lunch at the uni restaurant with Paul and Lina').blocks.some((x) => x.activity === 'class')).toBe(false); });
  it('a film with my family is one evening', () => { expect(read('Le soir film en famille, couché 23h15').blocks.map((b) => b.activity)).toEqual(['hobby']); });
});
describe('eight whole evenings, the fourth time', () => {
  it('waking up from a nap in the evening is not getting up late', () => { const u = read('Alarm at 6:30, school 8 to 6. Tried to revise physics but fell asleep on my desk. Woke up at 10, showered, back to bed.'); expect(u.wake).toBe(390); expect(u.slips).toEqual({}); expect(read('woke at 9, back to sleep until 10:30').wake).toBe(630); expect(read('woke up at 8, maths at 9 to 10, no sorry woke up at 7').wake).toBe(420); });
  it('a long sleep after the exam is seen', () => { expect(read("exam de physique à 8h (2h). ensuite j'ai dormi de 11h à 15h").blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['exam', 480, 600], ['nap', 660, 900]]); });
  it("what I prepare for tomorrow's exam is done today", () => { for (const t of ["prepared tomorrow's exam (chem) from 8 to 9:45", "revised for tomorrow's chem test from 8 to 9:45"]) expect(names(t)).toEqual([['chemistry', 105]]); });
  it('a class on a screen, a length in its own sentence, reading in English', () => { expect(lines('cours en visio de 9h à 11h')).toEqual([['class', 540, 660]]); expect(names('Did my first ever 10k today! 58 minutes. Slow morning')).toEqual([['running', 60]]); expect(read('1h english reading').blocks.length).toBe(1); });
});
describe('eight whole evenings, the fifth time', () => {
  it('a day at my startup', () => { expect(read('Worked on my startup basically all day, from 10 to 6 with an hour for lunch.').blocks.map((b) => [b.activity, b.start, b.end])).toEqual([['business', 600, 1080], ['meal', 750, 790]]); expect(lines('maths toute la journée, de 10h à 18h')).toEqual([['maths', 600, 1080]]); });
  it('"tel" is my phone, a call with my mother is not', () => { const u = read("levé 11h, tel jusqu'à 13h, pas de sport"); expect(u.slips.scrolling).toBe(1); expect(u.blocks[0]!.end).toBe(780); for (const t of ['2h de tel', "j'ai fait 2h de tel", 'puis 2h de tel']) { expect(names(t)).toEqual([['scrolling', 120]]); expect(read(t).slips, 'a call? Zeus asks').toEqual({}); } expect(read('2h de tel avec ma mère').slips).toEqual({}); });
  it('sushi with my sister costs money', () => { expect(read('went out for sushi with my sister (22€)').money).toMatchObject([{ type: 'cost', cents: 2200 }]); expect(read('dinner with my mum, she gave me 20€').money).toMatchObject([{ type: 'revenue' }]); });
});
describe('eight whole evenings, the sixth time', () => {
  it('pancakes and maths before the lunch at my grandma\'s', () => { const b = read("Slept in till 10. Made pancakes, tidied my room for half an hour. Then 2h of maths on integrals. Went to my grandma's for lunch at 1, came back at 4. 1h physics.").blocks, maths = b.find((x) => x.subject === 'maths')!, physics = b.find((x) => x.subject === 'physics')!; expect(maths.start).toBeLessThan(720); expect(maths.end - maths.start).toBe(120); expect(physics.start).toBeGreaterThanOrEqual(780); });
  it('learning with a youtube course is learning', () => { const u = read('learned about matrices for 2 hours with a YouTube course, then did exercises for 1 hour'); expect(names('appris les matrices 2h avec une vidéo youtube')).toEqual([['maths', 120]]); expect(u.slips).toEqual({}); expect(u.blocks.map((b) => [b.activity, b.end - b.start])).toEqual([['study', 120], ['study', 60]]); });
});
describe('after the third exam', () => {
  it('a chapter of a book, a chapter of physics', () => { expect(read('lu un chapitre de mon livre avant de dormir').blocks.map((b) => b.activity)).toEqual(['hobby']); expect(names('read a chapter of physics 30 min')).toEqual([['physics', 30]]); });
  it('four hours of work, told by subject', () => { expect(read('4h of work: 2 maths, 1 physics, 1 english').blocks.map((b) => b.end - b.start)).toEqual([120, 60, 60]); expect(names('3h de travail: 2 maths et 1 physique')).toEqual([['maths', 120], ['physics', 60]]); });
  it('worked on them', () => { expect(read('three clients asked for logos, I worked on them 2h').blocks.map((b) => [b.activity, b.end - b.start])).toEqual([['business', 120]]); expect(names('got maths exercises, worked on them 1h')).toEqual([['maths', 60]]); });
});
describe('the hour I come home', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.start]);
  it('what I tell next comes after it', () => { expect(at('back at 4. physics 1h')).toEqual([['study', 960]]); expect(at('rentré à 17h30, goûter, puis 1h30 de maths')).toEqual([['meal', 1050], ['study', 1090]]); expect(at('class 8-12, home by 1, maths 1h, gym at 6')).toEqual([['class', 480], ['study', 780], ['sport', 1080]]); });
  it('but not what was before, nor a back that hurts', () => { expect(at('got home at 6, before that maths 1h')[0]![1]).toBeLessThan(1080); expect(read('my back hurts at 4').blocks).toEqual([]); expect(at('home at 5, maths at 2')).toEqual([['study', 840]]); });
});
describe('what the improvement rounds found', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.start, b.end]);
  it('round a: a project for school, just after my business', () => {
    expect(at('website building from 1pm to 1:30pm, mon projet coding homework tried to understand cs like 4pm for 1 hour').at(-1)).toEqual(['study', 'cs', 960, 1020]);
    expect(at('website from 1 to 2, my store at 4pm for 1 hour cs homework 30 min')).toEqual([['business', null, 780, 840], ['business', null, 960, 1020], ['study', 'cs', 1020, 1050]]);
  });
  it('round a: the teacher was funny, and the lectures are mine', () => {
    expect(at('my teacher was funny and lectures for 6h')).toEqual([['class', null, 510, 870]]); expect(at('le prof était drôle guitare 1h').map((x) => x[0])).toEqual(['hobby']);
    expect(at('mum made pasta and a run 1:30pm-2:30pm')).toEqual([['sport', null, 810, 870]]); expect(at('le prof était drôle et il a fait du vélo 1h')).toEqual([]); expect(at('mum made pasta and dad did maths 1h')).toEqual([]);
  });
  it('round a: the homework had its hour, then I did my cards', () => {
    expect(at('cs homework about 6 for 1 hour did my anki like 8:30').map((x) => x.slice(0, 3))).toEqual([['study', 'cs', 1080], ['anki', null, 1230]]); expect(at('studied chem for 45 min did my anki 118 cards').map((x) => x[0])).toEqual(['study', 'anki']);
  });
  it('homework that was only given', () => { for (const x of ['the teacher gave us homework', 'my teacher gave us maths homework for monday', 'le prof nous a donné un dm de maths', 'we got homework in maths', 'on a eu des devoirs en physique']) expect([x, at(x)]).toEqual([x, []]); expect(at('I had maths homework, 1h').length).toBe(1); });
  it('a corrected length, then something new', () => {
    for (const x of ['maths 1h no wait 45 min then chemistry 1h', 'maths 1h, no wait 45 min, chemistry 1h', 'maths 1h non en fait 45 min puis chimie 1h']) expect([x, at(x).map((b) => [b[1], Number(b[3]) - Number(b[2])])]).toEqual([x, [['maths', 45], ['chemistry', 60]]]);
    expect(at('maths 1h no wait physics').map((b) => b[1])).toEqual(['physics']); expect(at('studied for 2 hours actually no 3 hours in chemistry')).toEqual([['study', 'chemistry', 510, 690]]);
  });
  it('the time closes what was before', () => {
    expect(at('did my anki at 12:35pm for 15 mins 60 cards did some physics at 1:15pm for an hour')).toEqual([['anki', null, 755, 770], ['study', 'physics', 795, 855]]);
    expect(at('lectures 8:00-noon a run session about half past one').map((b) => [b[0], b[2]])).toEqual([['class', 480], ['sport', 810]]); expect(at("ds de maths jusqu'à 10h en cours 10h05-15h").map((b) => [b[0], b[3]])).toEqual([['exam', 600], ['class', 900]]);
  });
  it('cards twice, an hour each', () => { expect(at('did my anki like 11pm 30 cards did my anki between 11:05 and 23:25 97 cards').length).toBe(2); expect(at('anki 20 min 60 cards').length).toBe(1); expect(at('did 60 cards on anki for 20 min').length).toBe(1); });
  it('typing mistakes in common words', () => { expect(read('woke up ta 7').wake).toBe(420); expect(read('wokeup at 7').wake).toBe(420); expect(at('had calss 8am-11:55')).toEqual([['class', null, 480, 715]]); expect(at('gmy 1h').map((b) => b[0])).toEqual(['sport']); });
});
describe('eight more whole evenings', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.end - b.start]);
  it('a length corrected after the place or the friend', () => {
    expect(at('2h of physics in the library with Ana, no wait 1h30. then gym')[0]).toEqual(['study', 'physics', 90]); expect(at('maths 1h, gym with Ana, no wait 1h30')).toEqual([['study', 'maths', 60], ['sport', null, 90]]); expect(at('maths 2h then gym, no wait 1h of maths')[0]).toEqual(['study', 'maths', 120]);
  });
  it('the last word of the day is the bed of this evening', () => {
    for (const x of ['up at 7. maths 1h. bed at midnight', 'up at 7. maths 1h. dodo minuit', 'levé 7h. maths 1h. couché à minuit']) expect([x, read(x).bed, read(x).lastBed]).toEqual([x, 1440, null]);
    for (const x of ['bed at midnight, up at 7, maths 1h', 'went to bed at midnight', 'up at 7, maths 1h, went to bed at midnight']) expect([x, read(x).bed, read(x).lastBed]).toEqual([x, null, 1440]);
    expect(read('maths 1h, asleep 22:45').bed).toBe(1365);
  });
  it('the library is a place', () => { expect(at('biblio, 1h30 de physique')).toEqual([['study', 'physics', 90]]); expect(at('biblio 14h-16h')).toEqual([['study', null, 120]]); expect(read('woke 9ish')).toMatchObject({ wake: 540, unknown: [] }); });
});
describe('round b: an exam is never lost', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null]);
  it('beside my cards, beside another subject, misspelled', () => {
    expect(at('sat the chemistry exam flashcards 11:50-12:20pm 163 cards')).toEqual([['exam', 'chemistry'], ['anki', null]]); expect(at('exos de maths ds de physique après sur mon tel').slice(0, 2)).toEqual([['study', 'maths'], ['exam', 'physics']]);
    expect(at("l'xeamen de info 8 heures-midi")).toEqual([['exam', 'cs']]); expect(at('flashcards for 5 minutes 54 cards had my maths test for 3h45')).toEqual([['anki', null], ['exam', 'maths']]); expect(at('revised for the maths exam with flashcards 20 min')).toEqual([['anki', 'maths']]);
  });
  it('after what my mother cooked', () => { expect(at('mum made pasta the cs exam was 10:00-11:50')).toEqual([['exam', 'cs']]); expect(at('mum made pasta was at school 3h30')).toEqual([['class', null]]); expect(at('mum made pasta was good')).toEqual([]); });
  it('this week is still to come', () => { for (const x of ['maths exam this week', "j'ai un ds de maths cette semaine"]) { const u = read(x); expect([x, u.blocks, u.tomorrow[0]?.activity]).toEqual([x, [], 'exam']); } });
});
describe('short everyday lines', () => {
  const at = (x: string) => read(x).blocks.map((b) => b.activity);
  it('a repair is not a ride', () => { for (const x of ["j'ai dû faire réparer mon vélo", 'had to do a broken bike', "j'ai réparé mon vélo 1h", 'fixed my bike 30 min']) expect([x, at(x)]).toEqual([x, ['chores']]); expect(at('vélo 1h')).toEqual(['sport']); expect(at('ma jambe est cassée, vélo impossible')).toEqual([]); });
  it('"et après" is "then"', () => { expect(at('et après lecture 30 min')).toEqual(['hobby']); expect(at('maths 1h et après physique 1h')).toEqual(['study', 'study']); expect(at('et après déjeuner. sieste')).toEqual(['meal', 'nap']); expect(read('après déjeuner, maths 1h').blocks.map((b) => [b.activity, b.start])).toEqual([['study', 795]]); });
});
describe('a second verb is a second thing', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.start, b.end]);
  it('its hours are its own', () => {
    expect(at('tried to understand physics had class between 9am and 3pm').at(-1)).toEqual(['class', 540, 900]); expect(at('did my anki was on my phone at 8:40pm for 35 mins').at(-1)).toEqual(['scrolling', 1240, 1275]);
    expect(at("j'ai fait mes exos de maths j'ai traîné sur mon téléphone 17:00-18h").at(-1)).toEqual(['scrolling', 1020, 1080]); expect(at("j'étais au lycée jusqu'à midi un peu de photo").map((b) => [b[0], b[2]])[0]).toEqual(['class', 720]); expect(at("un peu de maths jusqu'à 22h").at(-1)?.[2]).toBe(1320);
  });
  it('the no was for the beer', () => {
    expect(at("on m'a proposé une bière j'ai dit non euh jeux vidéo à 20h30 pendant 1h05")).toEqual([['video-games', 1230, 1295]]); expect(at('they offered me a beer and i said no um video games at 8pm for 1h')).toEqual([['video-games', 1200, 1260]]);
    expect(at('mum said no video games tonight')).toEqual([]); expect(at('they offered me a beer and i said no')).toEqual([]);
  });
});
describe('two things side by side, each its own hours', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.start, b.end]);
  it('a lesson, a project, a session of sport', () => {
    expect(at('sat down with my chem stuff for half an hour was at school 9am-4 pm then studied physics 40 minutes').map((b) => b.slice(0, 2))).toEqual([['study', 'chemistry'], ['class', null], ['study', 'physics']]);
    expect(at('school did some math at half past three for 2h').at(-1)).toEqual(['study', 'maths', 930, 1050]); expect(at('row 5x5 40 kg hung out with friends at 3pm for 2h 45min').at(-1)).toEqual(['social', null, 900, 1065]);
    expect(at('at 9 had class until 12')).toEqual([['class', null, 540, 720]]);
  });
  it('a call to make is still to make, what follows is done', () => {
    expect(at('i should call grandma shopping at 6:15pm for half an hour')).toEqual([['chores', null, 1095, 1125]]); expect(at('faut que je rappelle mamie séance de la salle à 15h45 pendant 1h15')).toEqual([['sport', null, 945, 1020]]);
    for (const x of ['i should call grandma and do maths', 'faut que je rappelle mamie et que je fasse les courses', 'demain je dois rappeler mamie et maths à 8h', 'i should call grandma tomorrow']) expect([x, at(x)]).toEqual([x, []]);
  });
});
describe('three days of new messages, written like a tired student', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.start, b.end]), what = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.end - b.start]);
  it('the gym has sets, not series; an exam has a length', () => {
    expect(what('fait 1h30 de muscu, dos et biceps, 8 séries. PR au tirage 60kg')).toEqual([['sport', null, 90]]); expect(what('regardé une série 2h')).toEqual([['hobby', null, 120]]);
    expect(at("exam de maths à 8h, 4h d'épreuve")).toEqual([['exam', 'maths', 480, 720]]); expect(what('exam de maths 2h, 14/20')).toEqual([['exam', 'maths', 120]]); expect(what('got my maths exam back 14/20')).toEqual([]);
  });
  it('a test to come is not today, the work for it is', () => {
    expect(what('exam tomorrow in physics so I went over all my cards 1h').map((b) => b[0])).toEqual(['anki']); expect(read('exam tomorrow in physics').tomorrow[0]).toMatchObject({ activity: 'exam', subject: 'physics' });
    expect(what('revised for my maths test on Thursday for 1h')).toEqual([['study', 'maths', 60]]); expect(at('partiel de stats demain 14h, donc grosse journée: 9h-12h stats, 13h-16h stats')).toEqual([['study', 'maths', 540, 720], ['study', 'maths', 780, 960]]);
  });
  it('studying with somebody is studying', () => { for (const x of ['révisé les maths avec ma soeur 40 min', 'revised vectors with my sister 40 min', 'maths avec mon père 40 min']) expect([x, what(x)]).toEqual([x, [['study', 'maths', 40]]]); expect(what('dîner avec ma soeur 40 min').map((b) => b[0])).toEqual(['family']); });
  it('halves, pomodoros, totals, from the start to the end', () => {
    expect(what('homework after for 2h, half maths half physics')).toEqual([['study', 'maths', 60], ['study', 'physics', 60]]); expect(what("2 poms de maths, 3 poms de physique")).toEqual([['study', 'maths', 50], ['study', 'physics', 75]]);
    expect(what('3h de taf efficace: 2h maths 1h physique')).toEqual([['study', 'maths', 120], ['study', 'physics', 60]]); expect(at('commencé à bosser à 20h, fini à 22h45, maths et physique').map((b) => [b[1], b[2], b[3]])).toEqual([['maths', 1200, 1285], ['physics', 1285, 1365]]);
    expect(what('did a mock exam for physics 2h, then corrected it for 45 min')).toEqual([['exam', 'physics', 120], ['study', 'physics', 45]]);
  });
  it('a doctor, a job, a stolen bike, a mark in percent', () => {
    expect(at('psychologue à 17h').map((b) => b[0])).toEqual(['chores']); expect(at('boulot au café 15h-19h')).toEqual([['chores', null, 900, 1140]]); expect(at('Boulot chez McDo de 18h à 23h')).toEqual([['chores', null, 1080, 1380]]);
    expect(at("on m'a volé mon vélo")).toEqual([]); const q = read('got a 92% on my chem quiz!'); expect([q.blocks, q.grades]).toEqual([[], [{ subject: 'chemistry', value: 18.4 }]]);
    expect(what('checked my shop stats 20 min').some((b) => b[1] === 'maths')).toBe(false); expect(what('j\'ai marché 30 min')).toEqual([['sport', null, 30]]);
  });
  it('"before that" came first', () => { expect(what('boulot de 18h à 23h, avant ça 1h de chimie').map((b) => b[0])).toEqual(['study', 'chores']); });
});
describe('empty hours, my phone in two words, a book in French', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.start, b.end]);
  it('nothing is nothing, and it moves the clock', () => {
    expect(at('1-3 maths, 3-5 nothing, 8-9 gym').map((b) => [b[0], b[2], b[3]])).toEqual([['study', 780, 900], ['rest', 900, 1020], ['sport', 1200, 1260]]);
    for (const x of ['babysat 2-6pm, no work until 9, then 1h maths', "rien d'utile avant 21h, puis 1h de maths"]) expect([x, at(x).at(-1)]).toEqual([x, ['study', 'maths', 1260, 1320]]);
  });
  it('one hour of phone', () => { for (const x of ['douche, 1h tel, dodo 23h30', '1h on phone']) expect([x, read(x).slips.scrolling, at(x).map((b) => (b[3] as number) - (b[2] as number))]).toEqual([x, 1, [60]]); });
  it('the word "lecture"', () => { expect(at('debout 6h, cours 8h-12h, piscine 18h, lecture, dodo 22h30').at(-1)?.[0]).toBe('hobby'); expect(at('gym, lecture, lunch')[1]?.[0]).toBe('class'); });
  it('how long I worked today is not an hour of the clock', () => {
    expect(at("j'ai bossé 6h aujourd'hui, record! 3 maths 2 physique 1 chimie").map((b) => [b[1], (b[3] as number) - (b[2] as number)])).toEqual([['maths', 180], ['physics', 120], ['chemistry', 60]]);
    expect(at('bossé 14h-16h aujourd\'hui').map((b) => [b[2], b[3]])).toEqual([[840, 960]]); expect(at("j'ai bossé 6h aujourd'hui").map((b) => (b[3] as number) - (b[2] as number))).toEqual([360]);
  });
});
describe('whole evenings told at once', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.start, b.end]);
  it('what I only meant to do gives nothing', () => { for (const x of ["J'avais dit que je ferais 3h de maths mais au final j'ai fait 1h15", 'I was supposed to do 3h of maths but I only did 1h 15']) expect([x, at(x).map((b) => [b[1], (b[3] as number) - (b[2] as number)])]).toEqual([x, [['maths', 75]]]); });
  it('school again after lunch', () => { expect(at("cours de 8h30 à 12h, ensuite j'ai mangé à la cantine, j'ai repris à 13h30 jusqu'à 15h30")).toEqual([['class', null, 510, 720], ['meal', null, 750, 790], ['class', null, 810, 930]]); expect(at("j'ai repris la guitare à 18h").map((b) => b[0])).toEqual(['hobby']); });
  it('a job has its hours', () => { expect(at('10h shift from 8am. got home, 15 min anki')[0]).toEqual(['chores', null, 480, 1080]); expect(at('Then worked my campus job 1 to 5')).toEqual([['chores', null, 780, 1020]]); });
  it('an oral is an exam', () => { expect(at("j'ai eu mon oral de français ce matin à 9h, 30 min de prépa et 20 min de passage")).toMatchObject([['exam', null, 540, 590]]); expect(at('préparé mon oral de français 30 min')[0]?.[0]).toBe('study'); });
  it('three classes, one list', () => { expect(at('three classes today: maths 9-10:30, chem 10:45-12:15, english 2-3:30. then physics 4-5').map((b) => [b[0], b[2]])).toEqual([['class', 540], ['class', 645], ['class', 840], ['study', 960]]); });
});
describe('a restaurant shift told after the rest (played by hand)', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.start, b.end]);
  it('"before that", in a new sentence', () => { for (const x of ["j'ai bossé au resto de 18h à 23h, payé 55€. avant ça 1h30 de maths et 1h de chimie", 'boulot de 18h à 23h. avant ça 1h30 de maths et 1h de chimie', 'work shift 6 to 11pm. before that 1h30 of maths and 1h of chem']) { const l = at(x); expect([x, l.map((b) => b[1])]).toEqual([x, ['maths', 'chemistry', null]]); expect([x, l.every((b) => b[0] === 'chores' || (b[3] as number) <= 1080)]).toEqual([x, true]); } });
  it('what the shift paid is mine, what I bought is not', () => { const money = (x: string) => read(x).money.map((m) => [m.type, m.cents]); expect(money("bossé au resto de 18h à 23h, payé 55€")).toEqual([['revenue', 5500]]); expect(money('shift 10-4, paid 60€, then bought shoes 40€')).toEqual([['revenue', 6000], ['cost', 4000]]); expect(money('boulot 9h-17h, payé 12€ mon repas')).toEqual([['cost', 1200]]); expect(money('payé 55€')).toEqual([['cost', 5500]]); });
  it('no screens is no scrolling', () => { for (const x of ["pas d'écran aujourd'hui, fier", 'no screens today']) expect([x, read(x).clean, read(x).slips]).toEqual([x, ['scrolling'], {}]); });
});
describe('the evening', () => {
  const at = (x: string) => read(x).blocks.map((b) => [b.activity, b.subject ?? null, b.start, b.end]);
  it('one hour in the evening for tomorrow is done today; planned is not done', () => { expect(at("Exam blanc de maths 8h-12h, l'après-midi rien foutu, soirée 1h de révisions chimie pour demain").at(-1)).toEqual(['study', 'chemistry', 1140, 1200]); expect(at('did 1h of chem for tomorrow').map((b) => b[1])).toEqual(['chemistry']); for (const x of ['prévu 1h de révisions chimie pour demain', 'je dois faire 1h de maths pour demain', 'I have to do 1h of maths for tomorrow']) expect([x, at(x), read(x).tomorrow.length]).toEqual([x, [], 1]); });
  it('an evening out starts in the evening', () => { for (const x of ['soirée chez Tom 3h', 'soirée 3h avec des potes', 'soirée film 2h', 'cours 8h-12h, puis soirée chez Tom']) expect([x, at(x).at(-1)?.[2]]).toEqual([x, 1140]); });
  it('"avant : 1h15 de chimie"', () => { expect(at('soirée jeux de société avec la famille, avant : 1h15 de chimie').map((b) => b[1])).toEqual(['chemistry', null]); expect(at('up at 8, gym at 5pm. Dinner. Before that 1h of maths').map((b) => b[0])).toEqual(['sport', 'study', 'meal']); });
});
describe('nothing starts before I got up (found in round f)', () => {
  const place = (x: string, more: Partial<ReadingContext>) => understand([{ text: x, writtenAt: 1400 }], { ...EMPTY_CONTEXT, ...more }).blocks.map((b) => [b.activity, b.start, b.end]);
  it('the hour I tapped counts for what I told without an hour', () => { expect(place('maths 1h', {})[0]![1]).toBeLessThan(600); for (const x of ['reading, then maths 1h', 'friends 1h, then maths 1h', 'maths 1h']) for (const up of [600, 660]) expect([x, place(x, { up }).every((b) => (b[1] as number) >= up)]).toEqual([x, true]); });
  it('a class I came late to starts after I got up', () => { const classes = [{ start: 480, end: 715, subject: null }]; expect(place('levé à 9h30, et après en cours', { classes })).toEqual([['class', 590, 715]]); expect(place('en cours', { classes })).toEqual([['class', 480, 715]]); });
  it('an exam I give no hour for, and lunch, wait until I am up (found in round h)', () => {
    const exams = [{ subject: 'chemistry', start: 480 }] as never;
    expect(place('Levé à 9h15. Ds de chimie pendant deux heures et demie.', { exams })).toEqual([['exam', 575, 725]]); expect(place('ds de chimie pendant deux heures et demie', { exams })).toEqual([['exam', 480, 630]]);
    const lunch = place('reveille a 13h, dejeuner, ensuite un peu de musique', {}); expect(lunch[0]!.slice(0, 2)).toEqual(['meal', 780]); expect(lunch[1]![1] as number).toBeGreaterThanOrEqual(lunch[0]![2] as number);
    expect(place('up at 8, lunch', {})[0]!.slice(0, 2)).toEqual(['meal', 750]);
  });
  it('an hour I wrote myself is never moved', () => { expect(place('cours 7h50', { up: 480 })[0]![1]).toBe(470); });
  it('six hours of class is a length, not six in the morning', () => { for (const x of ['had class 6h', "j'avais cours à peu près six heures", 'cours 6h, repas']) { const b = place(x, {})[0]!; expect([x, (b[2] as number) - (b[1] as number)]).toEqual([x, 360]); } expect(place('cours 6h-8h', {})[0]!.slice(1)).toEqual([360, 480]); });
});
describe('what I really said is never lost (found in round l)', () => {
  const what = (text: string) => read(text).blocks.map((b) => b.sport ?? b.subject ?? b.activity);
  it('friends stay friends, however many they are', () => {
    for (const t of ['saw sum friends', 'saw a few friends', 'saw 2 friends', 'saw lots of friends', 'saw a couple of friends', 'met 3 mates', 'saw my 2 best friends', 'vu quelques potes', 'vu 2 potes', 'vu deux amis', 'vu plein de potes']) expect([t, what(t)]).toEqual([t, ['social']]);
    expect(lines('saw 2 friends at 5')[0]!.slice(0, 2)).toEqual(['social', 1020]); expect(what('saw 2 films')).toEqual(['hobby']); expect(what('saw a few clients')).toEqual([]);
  });
  it('mum cooked, and what comes next is mine', () => {
    expect(lines('mum made pasta later was out with the guys between 9:15pm and 10:10pm')).toEqual([['social', 1275, 1330]]); expect(names('mum made pasta you know was at school about 3h30')).toEqual([['class', 210]]);
    expect(lines('mum made pasta then physics 5:25pm-18:50')).toEqual([['physics', 1045, 1130]]); expect(what('mum made some chicken curry then was at the gym')).toEqual(['gym']); expect(what('maman a fait des pates vu des potes')).toEqual(['social']);
  });
  it('what she did stays hers', () => { for (const t of ['mum cooked then was on her phone', 'mum made pasta then she was out with friends', 'mum was out with the guys', 'mum made pasta then watched netflix with her sister', 'mum cooked then went running with her friends', 'maman a fait des pâtes puis elle a joué à fifa', 'mum made pasta after school']) expect([t, what(t)]).toEqual([t, []]); expect(what('mum made pasta then played fifa with my brother and his friends')).toEqual(['video-games']); });
  it('back and biceps is a workout, a sore back is not', () => {
    for (const t of ['went back and biceps, and the bus was late again', 'did back and biceps', 'did back day']) expect([t, what(t)]).toEqual([t, ['gym']]);
    for (const t of ['back and biceps are sore', 'chest and triceps are sore', 'my back and biceps hurt', 'went back home', 'went back and slept']) expect([t, what(t)]).toEqual([t, []]);
  });
  it('seven hours of school are not seven hours of reading', () => {
    expect(names("j'étais au lycée pendant 7h un peu de lecture")).toEqual([['class', 420], ['hobby', 50]]); expect(lines('en cours de 9h a 12h15 un peu de musique')[0]).toEqual(['class', 540, 735]); expect(what('was at school trained, tennis from 2:30pm to 3:30pm')).toEqual(['class', 'tennis']);
    expect(lines('studied math between 9:45am and 10:00 was at school from 8am to 5pm')).toEqual(expect.arrayContaining([['maths', 585, 600], ['class', 480, 1020]]));
    for (const [t, x] of [['cours de piano 1h', 'hobby'], ['photography class 2h', 'hobby'], ['tennis class 5pm-6pm', 'tennis'], ['cours de 9h à 12h de musique', 'hobby'], ['studied maths at school 2h', 'maths']] as const) expect([t, what(t)]).toEqual([t, [x]]);
  });
});
describe('what I said next is not swallowed (81,462 things told with an hour, read again)', () => {
  const what = (text: string) => read(text).blocks.map((b) => b.sport ?? b.subject ?? b.activity);
  it('from noon to 12:30 is half an hour, not half a day', () => {
    for (const [t, end] of [['chem from noon to 12:30', 750], ['chem from noon until 12:30', 750], ['chem from noon to 1pm', 780], ['chem from noon to 2', 840]] as const) expect([t, lines(t)]).toEqual([t, [['chemistry', 720, end]]]);
    expect(lines('studied from after lunch to 6')[0]![2]).toBe(1080); expect(lines('vu des potes 11 heures-midi')).toEqual([['social', 660, 720]]); expect(lines('friends noon-half past twelve')).toEqual([['social', 720, 750]]);
  });
  it('a call to make, a question to friends, a plan for tomorrow: what I did after them is done', () => {
    expect(lines('saw friends at 2 tomorrow i will do cs honestly was on my phone at 10:05 pm for 20 min').at(-1)).toEqual(['scrolling', 1325, 1345]); expect(read('need to study cs tomorrow sat down with my chem stuff around 9:30pm').blocks[0]).toMatchObject({ subject: 'chemistry', start: 1290 });
    expect(what('i should call grandma some guitar for 2h25')).toEqual(['hobby']); expect(what('faut que je rappelle mamie un footing à 9h15')).toEqual(['running']); expect(what('phone cases, asked friends if they knew someone just rested at 5:50pm for 20 minutes')).toContain('rest');
    for (const t of ['i should call grandma and do the shopping', 'i should call grandma and buy bread', 'tomorrow i will do cs', 'demain je bosse la chimie à 14h']) expect([t, what(t)]).toEqual([t, []]);
  });
  it('the cards of one subject are not those of the next, and half past twelve is not thirty cards', () => {
    expect(names('anki for physics at 2pm 118 cards anki for maths at 3pm for 15 min').map(([n]) => n)).toEqual(['physics', 'maths']); expect(lines('un peu de photo de 12h05 à 12h30 cartes de maths 14h15-14h35')).toEqual([['hobby', 725, 750], ['maths', 855, 875]]);
    expect(what('flashcards 57 cards did some chemistry at 10:30pm for 1h30')).toEqual(['anki', 'chemistry']);
  });
  it('the hours of school are the hours of school', () => {
    expect(lines('a run session school from 8 to 3pm').at(-1)).toEqual(['class', 480, 900]); expect(names('cours sept heures')).toEqual([['class', 420]]); expect(names("j'étais au lycée 7h")).toEqual([['class', 420]]); expect(lines('cours 7h50')[0]!.slice(0, 2)).toEqual(['class', 470]);
    for (const t of ["j'avais cours, et un peu de maths de 13h30 a 14 heures", 'had class and some maths from 1:30 to 2pm', 'cours et un peu de maths de 13h30 à 14h']) expect([t, lines(t).at(-1), what(t)]).toEqual([t, ['maths', 810, 840], ['class', 'maths']]); expect(read('cours de maths 8h-10h').blocks[0]).toMatchObject({ activity: 'class', subject: 'maths' });
    expect(names('cours à peu près 8h pendant 7h')).toEqual([['class', 420]]); expect(names('studied physics had class for 8h').at(-1)).toEqual(['class', 480]); expect(names('guitar school at 9am for 8 hours').at(-1)).toEqual(['class', 480]); expect(names('music school at 9 for 4 hours')).toEqual([['hobby', 240]]);
  });
  it('a nap said the French way, and my night', () => {
    expect(names('je me suis endormi pendant 30 min')).toEqual([['nap', 30]]); expect(names('fell asleep for half an hour')).toEqual([['nap', 30]]); expect(names("les courses jusqu'à 16h45, je me suis endormie une demi-heure").at(-1)).toEqual(['nap', 30]);
    expect(read('je me suis endormi à 23h')).toMatchObject({ blocks: [], bed: 1380 }); expect(read('fell asleep at 11')).toMatchObject({ blocks: [], bed: 1380 });
  });
  it('the phone after another thing, and a book on the phone', () => { expect(what('cleaning anyway was on my phone 20 min')).toEqual(['chores', 'scrolling']); expect(what("j'ai lu un livre sur mon téléphone pendant 1h")).not.toContain('scrolling'); });
  it('a doctor who says no is not a friend who offers a beer', () => { expect(what('they offered me a beer and i said no chilled with people at 4pm')).toEqual(['social']); expect(read('doctor said no sport for 2 weeks').blocks.some((b) => b.activity === 'sport')).toBe(false); });
});
describe('my work for the test of tomorrow is my work of today (found by playing three evenings)', () => {
  const exam = (text: string) => read(text).tomorrow.find((x) => x.activity === 'exam');
  it('the hours are mine, and the exam is kept', () => {
    for (const t of ['maths 18h-19h30 pour le contrôle de demain', "maths 6 to 7:30 for tomorrow's test", 'maths 6pm-7:30pm for the test tomorrow', "ensuite maths 18h-19h30 pour le contrôle de demain, mum made pasta"]) { expect([t, lines(t)]).toEqual([t, [['maths', 1080, 1170]]]); expect([t, exam(t)?.subject, exam(t)?.exam?.days, exam(t)?.exam?.start ?? null]).toEqual([t, 'maths', 1, null]); }
    expect(names('maths 1h30 for the physics exam tomorrow then dinner')[0]).toEqual(['maths', 90]); expect(exam('maths 1h30 for the physics exam tomorrow then dinner')?.subject).toBe('physics');
    expect(names("anki 20 min pour le partiel de chimie demain et tiktok 1h")).toEqual([['anki', 20], ['scrolling', 60]]); expect(lines('maths 18h-19h30 pour demain')).toEqual([['maths', 1080, 1170]]);
  });
  it('an exam of friday, of next monday, of next week', () => {
    for (const [t, day] of [['maths 18h-19h30 pour le contrôle de vendredi', 5], ["maths 2h for friday's test", 5], ['maths 2h pour le partiel de lundi prochain', 1]] as const) expect([t, names(t)[0]![0], exam(t)?.exam?.weekday]).toEqual([t, 'maths', day]);
    expect(names("maths 2h pour l'exam de la semaine prochaine")).toEqual([['maths', 120]]); expect(exam("maths 2h pour l'exam de la semaine prochaine")).toMatchObject({ later: true });
  });
  it('what is still to do is not done', () => { for (const t of ["je dois faire 2h de physique pour l'exam de demain", 'il me reste 1h de maths pour demain', 'il me reste 1h de maths pour le contrôle de demain', 'maths 2h à faire pour le contrôle de demain', '1h of maths left for the test tomorrow', '1h of maths left', "j'ai encore 2h de maths à faire", 'i still have 2h of maths to do', 'demain maths 18h-19h30 pour le contrôle', 'i will do 2h of maths for the test tomorrow', 'maths exam tomorrow at 10']) expect([t, read(t).blocks]).toEqual([t, []]); });
  it('done all the same', () => { expect(names("j'avais 2h de maths à faire, j'ai fini")).toEqual([['maths', 120]]); expect(names("j'ai mis 2h à faire mes maths")).toEqual([['maths', 120]]); expect(names('left school at 5, maths 1h')).toEqual([['maths', 60]]); expect(exam('il me reste 1h de maths pour le contrôle de demain')?.subject).toBe('maths'); });
  it('an exam on friday is not three hours of exam today', () => {
    for (const t of ['no chem today but exam on friday so tomorrow i must do 3h', 'exam on friday', 'contrôle vendredi donc demain je dois faire 3h']) expect([t, read(t).blocks]).toEqual([t, []]);
    expect(names('maths exam on friday so i did 3h then gym')[0]).toEqual(['maths', 180]); expect(names("contrôle de physique jeudi donc j'ai bossé 2h")).toEqual([['physics', 120]]); expect(names('exam on friday so i did 3h')).toEqual([['study', 180]]); expect(names('exam 2h')).toEqual([['exam', 120]]);
  });
  it('after school, until 9 is the evening', () => {
    for (const t of ['gym 1h after school, then physics exercises until 9', "muscu 1h après les cours puis physique jusqu'à 9h", 'this evening gym 1h, physics until 9']) expect([t, lines(t).at(-1)![0], lines(t).at(-1)![2]]).toEqual([t, 'physics', 1260]);
    expect(lines('gym after school, maths at 8 this morning').at(-1)).toEqual(['maths', 480, 540]); expect(lines("ce soir gym 1h, ce matin maths jusqu'à 9h").at(-1)![2]).toBe(540); expect(lines('class 8 to 10, gym after class then maths until 12').at(-1)![2]).toBe(720);
  });
  it('a total is not seven hours more', () => {
    for (const t of ['cours 8h-midi, cours sept heures en tout la journée', 'class 8 to 12, 7 hours of class in total', 'cours 8h-12h, 7h de cours en tout']) expect([t, lines(t)]).toEqual([t, [['class', 480, 720]]]);
    expect(names('cours 7h en tout')).toEqual([['class', 420]]); expect(names('maths 1h, chimie, puis maths deux heures en tout').map(([n]) => n)).toEqual(['maths', 'chemistry']);
  });
});
describe('home at 6:30, then maths 8 to 9:30 (written by hand on 26 December)', () => {
  it('eight is eight in the evening when I am already home', () => {
    for (const t of ['got home at 6:30 then maths 8 to 9:30', 'back at 6:30, ate, revised maths from 8 to 9:30', 'home at 6, maths 8 to 9:30']) expect([t, lines(t).at(-1)]).toEqual([t, ['maths', 1200, 1290]]);
    expect(lines('maths 8 to 9, home at 6 then gym 7 to 8')).toEqual([['maths', 480, 540], ['running', 1140, 1200]].map((x) => (x[0] === 'running' ? [read('gym 1h').blocks[0]!.sport ?? 'sport', ...x.slice(1)] : x)));
    expect(lines('I got up at 6 30 went for a run came back at 7 15 and studied until 9').at(-1)![2]).toBe(540); expect(lines('home at 6am, slept, maths 2 to 4').at(-1)).toEqual(['maths', 840, 960]);
  });
  it('maths at 18:00 are not a class', () => {
    for (const t of ['levé 7h, cours, rentré à 17h, maths 18h-19h30', 'up at 7, class, home at 5, maths 6 to 7:30', 'cours, maths 18h-19h30']) expect([t, read(t).blocks.at(-1)]).toMatchObject([t, { activity: 'study', subject: 'maths', start: 1080 }]);
    expect(read('class, maths 8 to 10, physics 10 to 12').blocks.every((b) => b.activity === 'class')).toBe(true);
  });
  it('done today, and tomorrow is tomorrow', () => {
    expect(names("gym 1h et demain j'ai maths à 8h")).toEqual(names('gym 1h')); expect(read("gym 1h et demain j'ai maths à 8h").tomorrow[0]).toMatchObject({ subject: 'maths' }); expect(read("j'ai eu 14 en maths et demain j'ai physique à 8h")).toMatchObject({ blocks: [], grades: [{ subject: 'maths', value: 14 }] });
  });
  it('small things', () => {
    expect(names('salle fermée donc 30 pompes et 20 min de gainage à la maison').map(([, m]) => m)).toEqual([20]); expect(names('anki 20 min then maths exercises 4 to 9, 1h20').at(-1)).toEqual(['maths', 80]);
    expect(lines('révisé la physique... non la chimie de 20h à 21h30')).toEqual([['chemistry', 1200, 1290]]); expect(read('did maths, no chemistry').blocks).toHaveLength(1);
    for (const [t, n] of [['pris un verre avec des potes à 19h, 2 bières', 2], ['had a drink with friends at 7, 2 beers', 2], ['un verre avec Tom', 1], ['un verre de vin et 2 bières', 3]] as const) expect([t, read(t).drinks]).toEqual([t, n]);
  });
});
describe('whole evenings, as they are typed (26 December)', () => {
  it('what I had planned is not done because something else was', () => {
    const r = read("j'avais prévu de bosser la physique mais j'ai joué à fifa de 18h à 20h avec mon frère. ensuite 45 min de chimie quand même"); expect(r.blocks.map((b) => b.subject ?? b.activity)).toEqual(['video-games', 'chemistry']); expect(r.notDone[0]).toMatchObject({ subject: 'physics' });
    expect(read("je comptais bosser la chimie mais j'ai dormi").blocks).toEqual([]); expect(names("j'avais prévu la physique, je l'ai fait quand même").map(([n]) => n)).toEqual(['physics']);
  });
  it('the phone after dinner has its own hour', () => { for (const t of ['dinner, phone until 10', "dîner puis tel jusqu'à 22h"]) expect([t, lines(t).map((x) => x[0]), lines(t).at(-1)![2]]).toEqual([t, ['meal', 'scrolling'], 1320]); expect(names('phone call until 10').map(([n]) => n)).not.toContain('scrolling'); });
  it('a gap in the school day', () => { for (const t of ["bahut 8h-17h avec un trou de 10 à 11 où j'ai fait mes anki", 'school 8-5 with a gap from 10 to 11 where i did anki']) expect([t, lines(t)]).toEqual([t, [['class', 480, 1020], ['anki', 600, 660]]]); });
  it('what follows two points is inside the hours', () => {
    expect(lines("cours le matin, l'aprem bibliothèque 14h-17h : 1h30 de maths puis 1h de physique").slice(-2)).toEqual([['maths', 840, 930], ['physics', 930, 990]]); expect(lines('bossé de 14h à 17h : 2h de maths')).toEqual([['maths', 840, 960]]); expect(lines('bossé de 14h à 17h, maths 1h')).toHaveLength(2);
    for (const t of ["j'ai passé la soirée avec ma copine de 19h à 23h, resto puis série", 'spent the evening with my girlfriend 7 to 11, restaurant then a series']) expect([t, lines(t)]).toEqual([t, [['social', 1140, 1380]]]); expect(lines('friends 7 to 9 then a movie')).toHaveLength(2);
  });
  it('stuck on an exercise is an hour of work, and an afternoon counts once', () => {
    expect(names("bloqué sur un exo de physique pendant 1h, abandonné, joué à valo 1h30").map(([n, m]) => [n, m])).toEqual([['physics', 60], ['video-games', 90]]); expect(read('bloqué tiktok 2h').blocks.map((b) => b.activity)).not.toContain('study');
    for (const t of ["j'ai bossé tout l'aprem mais genre avec des pauses, maths surtout, 14h-18h", 'worked all afternoon but with breaks, mostly maths, 2 to 6']) expect([t, lines(t)]).toEqual([t, [['maths', 840, 1080]]]); expect(lines('worked all morning, maths 2 to 4')).toHaveLength(2);
  });
  it('the canteen with friends is at lunch time', () => { for (const t of ['cours 8h-midi, cantine avec les potes, maths 17h30-18h15', 'class 8 to 12, canteen with friends']) expect([t, lines(t)[1]![1]]).toEqual([t, 750]); });
  it('an oral has a grade, a parcel is work', () => { expect(read('maths oral at 5 went badly, 6/20')).toMatchObject({ blocks: [{ activity: 'exam', subject: 'maths' }], grades: [{ value: 6 }] }); for (const t of ['etsy shop: 3 orders, 20 min packing', "boutique etsy: 3 commandes, 20 min d'emballage"]) expect([t, names(t)]).toEqual([t, [['business', 20]]]); });
});
describe('120 evenings read by hand after the reader was frozen: every cause found', () => {
  const same = (cases: [string, unknown[]][]) => { for (const [t, want] of cases) expect([t, lines(t)]).toEqual([t, want]); };
  it('hours said in a hurry', () => same([
    ['cours 14h 16h salle 17h 18h maths 20h 21h', [['class', 840, 960], ['gym', 1020, 1080], ['maths', 1200, 1260]]], ['cours 9h midi', [['class', 540, 720]]], ['cours 8-10, trou 10-12 (anki 20 min), cours 12-13', [['class', 480, 600], ['anki', 600, 620], ['class', 720, 780]]],
    ['2h of physics between 2 and 5 with breaks', [['physics', 840, 1020]]], ['doctor at 3:30 then library until it closed at 7', [['chores', 930, 965], ['study', 990, 1140]]], ['studied with Hugo at the library until 6, mostly chemistry', [['chemistry', 930, 1080]]],
  ] as [string, unknown[]][]));
  it('lengths said after, or in two parts', () => {
    for (const [t, want] of [["j'ai fini les 3 chapitres d'info que je devais relire, ça m'a pris 1h45", [['cs', 105]]], ['reread the physics lesson twice, 40 min + 20 min', [['physics', 60]]], ["le matin 2 annales de maths (3h), l'aprem j'ai corrigé (1h)", [['maths', 180], ['maths', 60]]], ["dimanche en famille jusqu'à 16h, puis 2h de taf pour lundi", [['family', 275], ['study', 120]]], ['train was 1h late so i did my chemistry flashcards 20 min', [['chemistry', 20]]]] as const) expect([t, names(t)]).toEqual([t, want]);
    expect(names('fini le chapitre sur les intégrales, 2h15 de taf')).toEqual([['maths', 135]]); expect(names('taf de 18h à 22h').map(([n]) => n)).not.toContain('study');
  });
  it('with people, at work, in bed', () => {
    expect(names('football with my cousins 2 to 5')).toEqual([['football', 180]]); expect(names("1h de vélo pour aller chez un pote, resté là-bas jusqu'à 19h").map(([n]) => n)).toEqual(['cycling', 'social']); expect(names('boulot de 18h à 22h30 au mcdo').map(([, m]) => m)).toEqual([270]);
    expect(read("insomnie jusqu'à 4h, réveillé à 9h, tête dans le cul toute la journée")).toMatchObject({ blocks: [], wake: 540, bed: 1680 }); expect(read('maths de 21h à 22h, extinction 22h45').bed).toBe(1365); expect(read('up late around 10').wake).toBe(600);
  });
  it('my shop, and an algorithm that walks', () => {
    for (const t of ["un client m'a commandé 4 coques, 60€, préparé le colis 30 min", 'a customer ordered 4 cases, 60€, packed them 30 min']) { expect([t, names(t)]).toEqual([t, [['business', 30]]]); expect(read(t).money).toMatchObject([{ cents: 6000 }]); }
    expect(read('rdv client à 17h30 45 min, il a signé pour 200€').money).toMatchObject([{ type: 'revenue', cents: 20000 }]); expect(names("j'ai galéré sur un algo pendant 2h mais ça marche enfin")).toEqual([['cs', 120]]);
  });
});
describe('money finds its business (D271)', () => {
  const shop = { ...EMPTY_CONTEXT, businesses: [{ id: 'lessons', title: 'Maths tutoring', type: 'service' as const }, { id: 'stickers', title: 'Custom stickers', type: 'product' as const }] }, one = { ...EMPTY_CONTEXT, businesses: [shop.businesses[1]!] };
  const books = (text: string, c = shop) => { const u = understand([{ text, writtenAt: 1390 }], c); return { money: u.money.map((m) => [m.type, m.cents / 100, m.business]), blocks: u.blocks.map((b) => [b.business ?? b.subject ?? b.activity, b.end - b.start]) }; };
  it.each([
    ['tutoring 17 to 18, paid 31€', [['revenue', 31, 'lessons']], [['lessons', 60]]], ['worked on custom stickers 1h, sold for 12€', [['revenue', 12, 'stickers']], [['stickers', 60]]], ['un élève m\'a payé 25€', [['revenue', 25, 'lessons']], []],
    ['2 students today 5 to 6 and 6:15 to 7:15 at 20€ each', [['revenue', 40, 'lessons']], [['lessons', 60], ['lessons', 60]]], ['j\'ai bossé sur les stickers 1h30 et j\'ai gagné 18€', [['revenue', 18, 'stickers']], [['stickers', 90]]], ['cours particulier de 17h à 18h, 25€', [['revenue', 25, 'lessons']], [['lessons', 60]]],
    ['maths tutoring 5-6 20€ and stickers 6-7 sold 2 for 8€', [['revenue', 20, 'lessons'], ['revenue', 8, 'stickers']], [['lessons', 60], ['stickers', 60]]], ['worked on stickers 1h, spent 12€ on ink', [['cost', 12, 'stickers']], [['stickers', 60]]], ['taught maths to my neighbour 1h 15€', [['revenue', 15, 'lessons']], [['lessons', 60]]],
    ['lesson with Emma 4 to 5, she paid me 22€', [['revenue', 22, 'lessons']], [['lessons', 60]]], ['2 cours particuliers cet aprem 14h-15h et 15h30-16h30, 45€ en tout', [['revenue', 45, 'lessons']], [['lessons', 60], ['lessons', 60]]], ['printed 20 stickers, 45 min, ink cost me 9€', [['cost', 9, 'stickers']], [['stickers', 45]]],
    ['sold 5 stickers at school, 15€', [['revenue', 15, 'stickers']], []], ['sold two sticker packs 10€ each and one for 4€', [['revenue', 20, 'stickers'], ['revenue', 4, 'stickers']], []], ['cours particulier de physique avec mon prof 17h-18h', [], [['physics', 60]]],
  ])('%s', (text, money, blocks) => { expect(books(text)).toEqual({ money, blocks }); });
  it('what is not the business stays out of it', () => {
    expect(books('worked on stickers 1h, spent 12€ on lunch').money).toEqual([['cost', 12, null]]); expect(books('stickers 1h, mum gave me 50€').money).toEqual([['revenue', 50, null]]); expect(books('tutoring 5-6 then cinema 12€').money).toEqual([['cost', 12, null]]); expect(books('sold my old bike 60€').money).toEqual([['revenue', 60, null]]);
    expect(books('had a tutoring session with my physics teacher 5 to 6').blocks).toEqual([['physics', 60]]); expect(books('un client m\'a payé 30€').money).toEqual([['revenue', 30, null]]); expect(books('un client m\'a payé 30€', one).money).toEqual([['revenue', 30, 'stickers']]);
  });
  it('an invoice that I sent is not paid yet', () => { for (const t of ['invoice sent 120€', 'sent the invoice, 120€', 'envoyé la facture 120€']) expect([t, books(t).money]).toEqual([t, []]); expect(books('client paid the invoice 120€').money).toEqual([['revenue', 120, null]]); });
});
describe('found while reading the notes again (D271)', () => {
  it('minutes without the word, a night, a grade that came back', () => {
    expect(names('maths 1h then physics 45 then cs 30')).toEqual([['maths', 60], ['physics', 45], ['cs', 30]]); expect(names('pomodoro 4x25 maths')).toEqual([['maths', 100]]); expect(names('anki 15 min physics 30 cards, 5 new')).toEqual([['physics', 15]]); expect(read('nuit de 6h30').sleepMinutes).toBe(390); expect(read('13 en physique au contrôle de lundi')).toMatchObject({ grades: [{ subject: 'physics', value: 13 }], tomorrow: [] });
    expect(names('dm de maths à rendre pour mardi, bossé 1h dessus')).toEqual([['maths', 60]]); expect(names('homework for monday: exercises 3 to 7 in maths')).toEqual([['maths', 60]]); expect(read('le ds de chimie est reporté au 12 janvier').tomorrow).toMatchObject([{ exam: { start: null, date: 12, month: 1 } }]);
  });
  it('an exam behind two points, a cancelled one, my weight, a night without sleep', () => {
    expect(read('new exam: cs on january 20 at 10am')).toMatchObject({ blocks: [], tomorrow: [{ activity: 'exam', subject: 'cs', exam: { start: 600, date: 20, month: 1 } }] }); expect(names('exam: maths, went well')).toHaveLength(1); for (const t of ['cancelled: the physics test of monday', 'annulé: ds de physique']) expect([t, read(t).tomorrow, read(t).blocks]).toEqual([t, [], []]);
    expect(read('72 kg, up 0.5').weightKg).toBe(72); expect(read('71,5kg ce matin').weightKg).toBe(71.5); for (const t of ['squat 72 kg', 'gym 1h. 72 kg bench x5', 'deadlift pr!! 120kg. then steak']) expect([t, read(t).weightKg]).toEqual([t, null]);
    for (const [t, m] of [['insomnie, endormi vers 3h', 1620], ["couldn't sleep until 3", 1620], ['endormi à 1h30', 1530]] as const) expect([t, read(t).lastBed, read(t).bed]).toEqual([t, m, null]);
  });
  it('in bed is at night, except in the morning; "no phone all day" moves nothing', () => {
    expect(read('maths 2 to 4, scrolled an hour in bed').blocks.find((b) => b.activity === 'scrolling')!.start).toBeGreaterThan(1300); expect(read('scrolled 30 min in bed this morning').blocks[0]!.start).toBeLessThan(720); expect(lines('class 8 to 3, cs 45 min after dinner, no phone all day')).toEqual([['class', 480, 900], ['cs', 1215, 1260]]);
  });
  it('then class: the classes that come after', () => {
    const c = { ...EMPTY_CONTEXT, classes: [{ start: 480, end: 715, subject: null }, { start: 840, end: 1020, subject: null }] }, at = (text: string) => understand([{ text, writtenAt: 1390 }], c as unknown as typeof EMPTY_CONTEXT).blocks.map((b) => [b.activity, b.start, b.end]);
    expect(at('friends 1pm to 2pm then class')).toEqual([['social', 780, 840], ['class', 840, 1020]]); expect(at('ran at 7, then class')).toEqual([['sport', 420, 480], ['class', 480, 1020]]);
  });
});
describe('what hurts (D271)', () => {
  it.each([
    ['my foot hurts', 'foot'], ['shin splints again', 'calf'], ['mal à l\'aine', 'hip'], ['my heel is sore', 'foot'], ['mal au tendon d\'achille', 'ankle'], ['je me suis tordu le doigt', 'hand'], ['mal aux côtes', 'ribs'], ['claquage à la cuisse', 'thigh'], ['lombaires en feu', 'back'], ['mal en bas du dos', 'back'],
    ['torticolis', 'neck'], ['stiff neck', 'neck'], ['entorse cheville', 'ankle'], ['genou qui tire', 'knee'], ['broke my wrist at football', 'wrist'], ['my arm hurts', 'arms'], ['my hands hurt', 'hand'], ['mal aux trapèzes', 'neck'],
  ])('%s: %s', (text, part) => { expect(read(text).pains).toEqual([part]); });
  it('two at once', () => { for (const [t, p] of [['my wrist hurts and shin splints', 'wrist calf'], ['my wrist and my knee hurt', 'wrist knee'], ['knee and ankle pain', 'knee ankle'], ['mal au genou, au dos et à la cheville', 'knee back ankle'], ['my knee hurts but my back is fine', 'knee']] as const) expect([t, read(t).pains.join(' ')]).toEqual([t, p]); });
  it('and what does not', () => {
    for (const t of ['courbatures aux jambes', 'my arms hurt', 'my friend has shin splints', 'my phone is broken', 'il me casse la tête', 'peur d\'un claquage', 'plus de torticolis', 'played foot 1h', 'j\'ai cassé un verre']) expect([t, read(t).pains]).toEqual([t, []]);
    expect(read('played foot 1h').blocks[0]!.sport).toBe('football'); expect(read('my hands hurt').blocks).toEqual([]); expect(read('courbatures aux jambes').blocks).toEqual([]);
  });
  it('every part that can hurt lets some muscles rest', () => { for (const p of ['arms', 'ribs', 'hand', 'foot', 'neck', 'calf']) expect([p, (PAIN[p] ?? []).length > 0]).toEqual([p, true]); });
});
describe('a first name typed without its capital letter is still a person', () => {
  it.each([['saw tom 1h, gym 1h', [['social', 60], ['gym', 60]]], ['vu léa 1h', [['social', 60]]], ['vu léa et tom 14h-16h', [['social', 120]]], ['called tom 20 min', [['social', 20]]], ['appelé maman 15 min', [['family', 15]]], ['saw mum 1h', [['family', 60]]], ['vu mes grands parents 2h', [['family', 120]]]])('%s', (text, all) => { expect(names(text)).toEqual(all); });
  it('a wish, a no or something of his is not time together', () => { for (const t of ['want to see tom', "didn't see tom", 'pas vu maman', "saw tom's new car", "haven't seen tom for 2 weeks", 'saw that i had an exam']) expect([t, read(t).blocks]).toEqual([t, []]); });
});
describe('a seventh batch', () => {
  it.each([['foot w lucas 1h', [['football', 60]]], ['maths ex 5 to 12, 2 hours', [['maths', 120]]], ['did questions 1 to 10 of the chem sheet 1h', [['chemistry', 60]]], ['read chapter 3 to 5 of my book 1h', [['hobby', 60]]], ["prépa interro d'info 1h", [['cs', 60]]], ['prep for the maths test 1h', [['maths', 60]]], ['studied 2 to 5, mostly maths, bit of physics', [['maths', 90], ['physics', 90]]]])('%s', (text, all) => { expect(names(text)).toEqual(all); });
  it('the numbers of a book are not hours, hours stay hours', () => { expect(lines('maths ex 5 to 7pm')).toEqual([['maths', 1020, 1140]]); expect(lines('class prépa 8 to 12')).toEqual([['class', 480, 720]]); });
  it('sick of maths is not ill', () => { for (const t of ['sick of maths, did 45 min anyway', 'sick and tired of physics, 1h']) expect([t, read(t).sick]).toEqual([t, false]); expect(read('sick today').sick).toBe(true); });
  it('so much an hour is counted with the hours', () => { const paid = (t: string) => read(t).money.map((m) => m.cents); expect(paid('worked my shift 10-6, 11€/h')).toEqual([8800]); expect(paid("baby-sitting 4h à 10€ de l'heure")).toEqual([4000]); expect(paid('11€/h at my new job')).toEqual([]); });
  it('beers until one is one in the night', () => { expect(lines('beers w/ the boys til 1')[0]![2]).toBe(1500); });
});
describe('the study hall', () => {
  it.each([['étude 18h-20h maths et physique', [['maths', 60], ['physics', 60]]], ["2h d'étude, chimie", [['chemistry', 120]]], ['étude surveillée 17h-18h30', [['study', 90]]], ['étude de marché 1h', [['business', 60]]], ['market research 1h', [['business', 60]]]])('%s', (text, all) => { expect(names(text)).toEqual(all); });
});
describe('an eighth batch', () => {
  it('what I order I pay, what is ordered from me is paid to me', () => {
    const money = (t: string) => read(t).money.map((m) => [m.type, m.cents]);
    for (const t of ['commandé des chaussures 90€', 'ordered new shoes 90€', 'commandé 2 t-shirts 90€', 'ordered 2 books 90€', "j'ai commandé un sac 90€"]) expect([t, money(t)]).toEqual([t, [['cost', 9000]]]);
    for (const t of ['un client a commandé 3 stickers 15€', 'a customer ordered 2 mugs 15€', 'une commande 15€']) expect([t, money(t)]).toEqual([t, [['revenue', 1500]]]);
    expect(names('commandé une pizza 14€')).toEqual([['meal', 40]]);
  });
  it('after the break, the same subject again', () => {
    expect(lines('maths 9 to 11, break, then back to it until 1')).toEqual([['maths', 540, 660], ['maths', 660, 780]]); expect(lines("physique 14h-16h, pause, repris jusqu'à 18h")).toEqual([['physics', 840, 960], ['physics', 960, 1080]]);
    expect(names("j'ai repris le sport")).toEqual([['sport', 60]]);
  });
  it('episodes are no gym class', () => { expect(names('netflix 2 eps').map(([n]) => n)).toEqual(['hobby']); expect(names('eps 2h')).toEqual([['sport', 120]]); });
  it('a bit ill is ill', () => { expect(read('a bit ill, still did 1h of maths').sick).toBe(true); });
});
it('the parts of a total are not one hour each', () => { expect(names('studied like crazy, 6h total: 3 maths 2 physics 1 chem')).toEqual([['maths', 180], ['physics', 120], ['chemistry', 60]]); });
