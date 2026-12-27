// What the independent review of step 9 found, kept for ever: my real sleep, my own wishes, true numbers.
import { describe, expect, it } from 'vitest';
import { conditionsFor } from '../../src/agents/zeus/conditions.ts';
import { gradeDay } from '../../src/agents/zeus/grade.ts';
import { noticesOf, prepare } from '../../src/agents/zeus/notices.ts';
import { dayView } from '../../src/app/views/day.ts';
import { lifeView, trendOf } from '../../src/app/views/agents.ts';
import { Olympus } from '../../src/app/olympus.ts';
import { addDays, momentOf } from '../../src/core/day.ts';
import { careFor } from '../../src/parser/care.ts';
import { change } from '../../src/core/model/read.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { fuse } from '../../src/parser/fuse.ts';
import { understand } from '../../src/parser/understand.ts';

const TZ = 'Europe/Paris', at = (day: string, h: number, m = 0) => ({ now: momentOf(day, h * 60 + m, TZ), tz: TZ });
let n = 0;
const person = (day: string, more: unknown[] = []): Olympus => { const app = new Olympus(undefined, () => `r${++n}`, 'review'); app.form([change('profile', 'me', { wake: 450, bed: 1380, birthDate: '2006-05-05' }), change('mySport', 'gym', { sport: 'gym', active: true }), ...more] as never, at(day, 8)); return app; };
const planned = (app: Olympus, day: string, t: { now: number; tz: string }) => app.world(t).plans.get(day)!;

describe('the hours of sleep I tell', () => {
  it.each(['slept 3h last night. maths 9 to 12', 'dormi 3h cette nuit. maths 9h-12h', 'slept badly, 5h max. maths 9 to 12'])('"%s": the next evening is protected', (text) => {
    const app = person('2026-11-12'); app.tell('2026-11-12', text, at('2026-11-12', 22, 50)); const w = app.world(at('2026-11-12', 22, 52));
    expect(w.sleep('2026-11-12')).toBeLessThan(6); expect(conditionsFor(w, '2026-11-13').map((c) => c.code)).toContain('short-night/evening');
  });
  it('a full night orders nothing, and a text I erase takes its hours away', () => {
    const app = person('2026-11-12'); app.tell('2026-11-12', 'slept 8h last night. maths 9 to 12', at('2026-11-12', 22, 50)); expect(conditionsFor(app.world(at('2026-11-12', 22, 52)), '2026-11-13').map((c) => c.code)).not.toContain('short-night/evening');
    const b = person('2026-11-12'); b.tell('2026-11-12', 'slept 3h last night. maths 9 to 12', at('2026-11-12', 22, 50)); const key = b.world(at('2026-11-12', 22, 51)).all('dayText')[0]!.key; b.rewrite('2026-11-12', key, 'maths 9 to 12', at('2026-11-12', 22, 53)); expect(b.world(at('2026-11-12', 22, 54)).sleep('2026-11-12')).toBeNull();
  });
});
describe('Zeus never rings while I sleep', () => {
  it('a party until 3, told at 3:15: nothing before 11', () => {
    const app = person('2026-11-12'), t = at('2026-11-14', 3, 15); app.tell('2026-11-13', 'maths 9 to 11, party with friends from 10pm to 3am', t); const w = app.world(at('2026-11-14', 3, 20)), list = prepare(w, 'olympus').filter((x) => x.day === '2026-11-14');
    expect(list.length).toBeGreaterThan(1); expect(Math.min(...list.map((x) => x.minute))).toBeGreaterThanOrEqual(660); expect(noticesOf(w, '2026-11-14', planned(app, '2026-11-14', at('2026-11-14', 3, 20)))[0]!.code).toBe('morning');
  });
});
it('an ill morning says how little is planned, and the eve of an exam gives no order to have fun', () => {
  const app = person('2026-11-10', [change('exam', 'e', { subject: 'cs', day: '2026-11-13', start: 600, grade: null, title: 'CS' })]); app.tell('2026-11-11', 'fever all day', at('2026-11-11', 22)); const w = app.world(at('2026-11-11', 22, 5));
  for (const x of prepare(w, 'olympus').filter((n) => n.code === 'calm')) expect(x.body).toMatch(/\d ?(min|h)\b|All day/); expect(conditionsFor(w, '2026-11-12').filter((c) => c.kind === 'minMinutes' && c.agent === 'life')).toEqual([]);
});
describe('what I say I want to do tomorrow', () => {
  const eve = (text: string, exam: string) => { const app = person('2026-11-12', [change('exam', 'e', { subject: 'cs', day: exam, start: 600, grade: null, title: 'CS' })]); app.tell('2026-11-13', 'cs class 9 to 11, cs 1h30', at('2026-11-13', 23)); app.tell('2026-11-14', text, at('2026-11-14', 23)); return app; };
  const minutes = (app: Olympus, subject: string) => planned(app, '2026-11-15', at('2026-11-14', 23, 5)).blocks.filter((b) => b.subject === subject).reduce((s, b) => s + b.end - b.start, 0);
  it('three hours of CS, then three hours of CS are planned', () => { expect(minutes(eve('cs 11 to 1, guitar 45 min. tomorrow i want to do 3h of cs', '2026-12-10'), 'cs')).toBeGreaterThanOrEqual(150); expect(minutes(eve('cs 11 to 1, guitar 45 min. demain je veux faire 3h de maths', '2026-12-10'), 'maths')).toBeGreaterThanOrEqual(150); });
  it('illness still decides first', () => { expect(minutes(eve('fever all day, cs 1h. tomorrow i want to do 3h of cs', '2026-12-10'), 'cs')).toBeLessThanOrEqual(30); });
  it('on the eve of an exam, free time is offered and never owed', () => {
    const app = eve('cs 11 to 1, nap 1h', '2026-11-16'), p = planned(app, '2026-11-15', at('2026-11-14', 23, 5)); for (const b of p.blocks) if (b.agent === 'life') expect(b.rest).toBe(true);
    const work = p.blocks.filter((b) => !b.rest); app.tell('2026-11-15', work.map((b) => `${b.subject ?? b.title} ${b.end - b.start} min`).join(', ').replace(/_/g, ' '), at('2026-11-15', 22, 30)); expect(gradeDay(app.world(at('2026-11-15', 22, 31)), '2026-11-15').grade!.steps.filter((s) => /love|friend/i.test(s.label))).toEqual([]);
  });
});
it('the fun I am shown is the fun I had', () => {
  const app = person('2026-11-11'); for (const d of ['2026-11-11', '2026-11-12', '2026-11-13']) app.tell(d, 'guitar 1h, maths 1h', at(d, 22)); expect(lifeView(app, at('2026-11-13', 22, 5)).fun.real).toBe(180);
});

const EN = { ...EMPTY_CONTEXT, businesses: [] }, read = (text: string) => understand([{ text, writtenAt: 1400 }], EN), spans = (text: string) => read(text).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.start, b.end]), long = (text: string) => read(text).blocks.map((b) => [b.subject ?? b.sport ?? b.activity, b.end - b.start]);
describe('what the reviewer wrote, read right', () => {
  it('a sleep after lunch is a nap, never my night', () => { const u = read('had lunch, slept from 1 to 4, then maths 1h'); expect([u.wake, u.lastBed]).toEqual([null, null]); expect(spans('had lunch, slept from 1 to 4, then maths 1h').slice(1)).toEqual([['nap', 780, 960], ['maths', 960, 1020]]); });
  it.each([['class 8 to 10, went back to sleep until 3pm', 900], ["cours 8h-10h, je me suis recouché jusqu'à midi", 720], ["cours 8h-10h, rentré dormir jusqu'à 15h", 900]] as const)('%s: a nap, and no late waking up', (text, end) => { const u = read(text); expect([u.wake, u.slips]).toEqual([null, {}]); expect(spans(text).at(-1)).toEqual(['nap', 600, end]); });
  it('back to sleep before the day began: that is my waking up', () => { expect(read('woke up at 6:30 but went back to sleep until 8. maths 1h').wake).toBe(480); });
  it('beer pong is a game, and yesterday is not today', () => { expect(read('party, beer pong but i drank coke').slips).toEqual({}); for (const t of ['i drank way too much at the party last night', "j'ai trop bu à la soirée hier soir"]) expect([t, read(t).slips.alcohol]).toEqual([t, undefined]); expect(read('i drank 3 beers tonight').slips).toEqual({ alcohol: 1 }); });
  it('half of it was tiktok: the time is shared', () => {
    expect(spans('maths 2 to 4 but half of it was tiktok')).toEqual([['maths', 840, 900], ['scrolling', 900, 960]]); expect(spans('revised hash tables in cs from 2 to 3:30 but honestly half of it was tiktok')).toEqual([['cs', 840, 885], ['scrolling', 885, 930]]);
    expect(long('maths 2h dont 1h sur tiktok')).toEqual([['maths', 60], ['scrolling', 60]]); expect(spans('physique 14h-16h mais la moitié sur insta')).toEqual([['physics', 840, 900], ['scrolling', 900, 960]]);
  });
  it('two subjects in one stay share its hours, and nothing is invented after it', () => { expect(spans('library 11 to 1 (maths and physics)')).toEqual([['maths', 660, 720], ['physics', 720, 780]]); expect(spans('bibli de 14h à 18h (physique et maths)')).toEqual([['physics', 840, 960], ['maths', 960, 1080]]); expect(spans('bibli 11h-13h (graphes + SQL)')).toEqual([['cs', 660, 780]]); });
  it('he cancelled, so I did something else', () => { expect(long('i was supposed to go to the gym with nico but he cancelled so i stayed home and played guitar for an hour')).toEqual([['hobby', 60]]); expect(read('i was supposed to go to the gym with nico but he cancelled so i stayed home and played guitar for an hour').notDone).toMatchObject([{ sport: 'gym' }]); expect(long('i was supposed to see nico but he cancelled so i read for an hour')).toEqual([['hobby', 60]]); });
  it('the fifa of my roommate is not mine', () => { expect(spans('my roommate played fifa all evening so i went to the library 7 to 9:30, maths')).toEqual([['maths', 1140, 1290]]); });
  it('nothing said is lost', () => {
    expect(long("je dois arrêter de scroller, j'ai fait 4h aujourd'hui")).toEqual([['scrolling', 240]]); expect(long('i need to stop playing fifa, spent 3h today')).toEqual([['video-games', 180]]); expect(long('yesterday i did 3 hours of physics, today only 1')).toEqual([['physics', 60]]);
    expect(read('league until 2am').blocks[0]).toMatchObject({ activity: 'video-games', end: 1560 }); expect(read('called my gran').blocks[0]).toMatchObject({ activity: 'family' }); expect(long('had 4 hours of class and 2 hours of tutorials')).toEqual([['class', 240], ['class', 120]]);
  });
  it('a lecture on youtube is work, told once', () => { expect(long('watched a lecture on youtube, 50 min, chemistry')).toEqual([['chemistry', 50]]); expect(long('vidéos de maths sur youtube 1h')).toEqual([['maths', 60]]); });
  it('before that: placed before', () => { expect(spans('worked 4pm to 9pm at the bakery, before that i did an hour of physics and an hour of chem').map((x) => x[0])).toEqual(['physics', 'chemistry', 'chores']); });
  it('nothing eaten: no meal is drawn', () => { for (const t of ["j'ai rien mangé depuis hier", "haven't eaten all day", 'didn\'t eat much']) expect([t, read(t).blocks]).toEqual([t, []]); });
  it('a night without sleep is zero hours', () => { for (const t of ["pas dormi de la nuit à cause des voisins. cours 8h-10h", "didn't sleep at all, class 9-12"]) expect([t, read(t).sleepMinutes]).toEqual([t, 0]); });
  it('my last exam was today', () => { expect(read('my last exam was today!!! cs, 9 to 11. free now').blocks).toMatchObject([{ activity: 'exam', subject: 'cs', start: 540, end: 660 }]); });
});
it('no message can hold the app: the loops of the reader never turn without end', () => { fuse.blown = 0; for (const t of ['8 h to 12 h: class. 12 h 30: lunch', 'so so so i i i to to to', 'back to back to back to sleep until until', '((((maths and physics))))', 'half of it half of it half of it was tiktok tiktok', 'don t don t dont 1h sur 1h sur', '5h of 5h of (3 maths 2 chem) (3 maths 2 chem)'.repeat(20)]) read(t); expect(fuse.blown).toBe(0); });
describe('the small things the reviewer saw', () => {
  const cs = (days: number) => person('2026-11-12', [change('exam', 'e1', { subject: 'cs', day: addDays('2026-11-13', days), start: 600, grade: null, title: 'CS' }), change('exam', 'e2', { subject: 'maths', day: '2026-11-27', start: 600, grade: null, title: 'Maths' })]), spent = (app: Olympus, subject: string) => { app.tell('2026-11-12', 'maths 9 to 11, saw a friend 5pm to 7pm', at('2026-11-12', 22, 30)); return planned(app, '2026-11-13', at('2026-11-13', 8)).blocks.filter((b) => b.subject === subject).reduce((s, b) => s + b.end - b.start, 0); };
  it.each([2, 3])('an exam in %i days gets more time than one in two weeks', (days) => { expect(spent(cs(days), 'cs')).toBeGreaterThan(spent(cs(days), 'maths')); });
  it('a friend in danger: one kind sentence and the 3114; my own day keeps its grade', () => {
    for (const t of ['my friend told me she wants to kill herself. maths 1h', "un pote m'a dit qu'il voulait mourir, je sais pas quoi faire", 'my best friend is suicidal']) expect([t, careFor([t])]).toEqual([t, 'friend']);
    for (const t of ['watched a movie where a friend wants to die', 'he killed me at fifa', 'my friend is dying to see the concert', 'saw a friend, maths 1h']) expect([t, careFor([t])]).toEqual([t, null]);
  });
  it('what was heard with care is never "not understood"', () => { const app = person('2026-11-12'); app.tell('2026-11-12', "maths 1h. my friend told me she wants to kill herself, i don't know what to do", at('2026-11-12', 22)); const v = dayView(app, at('2026-11-12', 22, 5)); expect(v.care).toBe('friend'); expect(v.unknown.join(' ')).not.toMatch(/kill/); });
  it('a day without food is seen; a late lunch is not', () => { for (const t of ["j'ai rien mangé depuis hier", "haven't eaten all day", 'skipped my meals to lose weight', 'made myself throw up after dinner']) expect([t, careFor([t])]).toEqual([t, 'food']); for (const t of ["pas mangé à la cantine, trop de monde", 'rien mangé ce matin, déjeuner 13h', 'ate healthy, 3 meals']) expect([t, careFor([t])]).toEqual([t, null]); });
  it('fitness and fatigue are words, not bare numbers', () => { const curve = (f: number, g: number) => Array.from({ length: 29 }, (_, i) => ({ fitness: i ? f : 100, fatigue: g })); expect(trendOf(curve(120, 60))).toEqual({ fitness: 'Up', fatigue: 'Low' }); expect(trendOf(curve(80, 120))).toEqual({ fitness: 'Down', fatigue: 'High' }); expect(trendOf([])).toEqual({ fitness: 'Same', fatigue: 'Low' }); });
  it('two and three days after a dark evening, the morning call has no list and no total', () => {
    const app = person('2026-11-10'); app.tell('2026-11-10', 'i want to die', at('2026-11-10', 22)); app.tell('2026-11-11', 'slept, maths 1h', at('2026-11-11', 22)); const w = app.world(at('2026-11-11', 22, 5)), calls = prepare(w, 'olympus').filter((x) => x.day === '2026-11-12' && x.code === 'morning');
    expect(calls).toHaveLength(1); expect(calls[0]!.body).toMatch(/^One thing is enough today/); expect(calls[0]!.body).not.toMatch(/in total/);
  });
});
