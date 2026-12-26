// A week of a pupil told by hand (D274): what my week already says helps to read my day, and a homework I finish is finished.
import { describe, expect, it } from 'vitest';
import { Olympus } from '../../src/app/olympus.ts';
import { momentOf, type Day } from '../../src/core/day.ts';
import { change, row, type Change } from '../../src/core/model/read.ts';
import { life as lifeMind } from '../../src/agents/life/life.ts';
import { dayReport } from '../../src/agents/zeus/report.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { finishedTasks } from '../../src/parser/step.ts';
import { understand } from '../../src/parser/understand.ts';

const DAY = '2027-01-13' as Day /* a Wednesday */, at = (m: number) => ({ now: momentOf(DAY, m, 'Europe/Paris'), tz: 'Europe/Paris' });
const app = (...more: Change[]) => { let n = 0; const a = new Olympus(undefined, () => `x${n++}`, 'mac'); a.save([change('profile', 'me', { wake: 390, bed: 1350 }), change('classBlock', 'c', { weekday: 3, start: 480, end: 720, title: 'Maths', subject: 'maths' }), change('fixedEvent', 'ev', { day: DAY, start: 960, end: 1020, title: 'Orthodontist' }), change('studyTask', 't', { subject: 'chemistry', title: 'Lab report', due: '2027-01-15' }), ...more] as Change[], at(300)); a.open(at(400)); return a; };
const read = (text: string) => { const a = app(); a.tell(DAY, text, at(1320)); return a.world(at(1320)).day(DAY)!.blocks.map((b) => [b.subject ?? b.sport ?? b.title, b.activity, b.start, b.end]); };
describe('my week helps to read my day', () => {
  it('an appointment has its hour, in both languages', () => { for (const t of ['orthodontiste, physique 2h', 'orthodontist then physics 2h', 'dentist, physics 2h']) expect([t, read(t)[0]!.slice(2)]).toEqual([t, [960, 1020]]); });
  it('maths this morning is my class', () => { expect(read('maths le matin, footing 30 min')[0]).toEqual(['maths', 'class', 480, 720]); expect(read('révisé les maths ce matin 1h')[0]![1]).toBe('study'); });
  it('a class outside my four subjects, and one I give the length of', () => {
    const a = app(change('classBlock', 'e', { weekday: 3, start: 840, end: 960, title: 'Anglais', subject: null }) as Change), of = (text: string) => { a.tell(DAY, text, at(1320)); const b = a.world(at(1320)).day(DAY)!.blocks[0]!; a.rewrite(DAY, a.raw(DAY, at(1321)).texts[0]!.key, '', at(1321)); return [b.activity, b.subject, b.start, b.end]; };
    expect(of('anglais, puis chimie 1h')).toEqual(['class', null, 840, 960]); expect(of('anglais 45 min')[0]).toBe('study'); expect(of('maths 4h ce matin')).toEqual(['class', 'maths', 480, 720]); expect(of('maths 1h ce matin')[0]).toBe('study');
  });
  it('what I tell without an hour was not during my classes', () => { for (const [, , a, b] of read('physique 2h, escalade 1h30') as [string, string, number, number][]) expect(Math.min(b, 720) - Math.max(a, 480)).toBeLessThanOrEqual(0); });
  it('unless I give the hour myself, or got up later', () => { expect(read('physique 9h-10h')[0]!.slice(2)).toEqual([540, 600]); expect(read('levé à 10h, physique 1h')[0]![2]).toBeLessThan(720); });
});
describe('a homework I finish', () => {
  const T = [{ key: 'a', subject: 'chemistry', title: 'Lab report' }, { key: 'b', subject: 'maths', title: 'Exercise 3' }, { key: 'c', subject: 'maths', title: 'Exercise 4' }];
  it.each([['fini le compte rendu de chimie 1h30', ['a']], ['finished my chem report, gym 1h', ['a']], ['physics 1h, handed in the lab report', ['a']], ['chem homework done', ['a']], ['finished exercise 3', ['b']], ['fini mon dm de maths', []], ['pas fini le compte rendu de chimie', []], ['almost finished the lab report', []], ['finished chem', []], ['finished half of the lab report', []], ['will finish the lab report tomorrow', []], ['finished work at 6', []], ['finished my physics homework', []], ['started the lab report', []], ['i finished my book', []]])('%s', (text, keys) => { expect(finishedTasks(T, [text])).toEqual(keys); });
  it('is not asked again, and comes back when I change my words', () => {
    const a = app(), task = () => row(a.state, 'studyTask', 't')!; a.tell(DAY, 'fini le compte rendu de chimie 1h30', at(1320)); expect(task()).toMatchObject({ done: true, doneOn: DAY });
    a.rewrite(DAY, a.raw(DAY, at(1321)).texts[0]!.key, 'chimie 1h30, pas fini le compte rendu', at(1321)); expect(task()).toMatchObject({ done: false, doneOn: null });
  });
  it('ticked by hand, it stays done whatever I write', () => { const a = app(); a.form([change('studyTask', 't', { done: true, doneOn: DAY }) as Change], at(900)); a.tell(DAY, 'chimie 1h', at(1320)); expect(row(a.state, 'studyTask', 't')!.done).toBe(true); });
});
it('nobody loses points for a series I did not watch', () => {
  const a = app(), t = (d: string, m: number) => ({ now: momentOf(d as Day, m, 'Europe/Paris'), tz: 'Europe/Paris' });
  for (let k = 0; k < 3; k++) { const d = `2027-01-${13 + k}` as Day; a.open(t(d, 400)); a.tell(d, 'maths 1h, netflix 30 min', t(d, 1300)); a.seal(d, t(d, 1300)); }
  const w = a.world(t('2027-01-16', 480)); expect(w.last(5).flatMap((d) => d.blocks).filter((b) => b.title === 'watching').length).toBe(3);
  expect(lifeMind.propose(w, [], 'x').filter((p) => p.tags.includes('hobby')).map((p) => p.title)).toEqual(['Something you love']);
});
it('an exam I sat never "did not happen"', () => {
  const a = app(change('exam', 'e', { subject: 'physics', title: 'Test', day: DAY, start: 840, coefficient: 1 }) as Change), plan = a.world(at(401)).plans.get(DAY)!; expect(plan.blocks.some((b) => b.subject === 'physics')).toBe(true);
  a.tell(DAY, 'physics exam at 2, went ok, chemistry 3h, calisthenics 1h, saw a friend 2h', at(1320)); const r = dayReport(a.world(at(1321)), DAY, null); expect(r.win.length).toBeGreaterThan(0); expect(r.win).toMatch(/Physics/); expect(r.problem).toMatch(/last look/);
});
it('a homework told by its name is work in its subject', () => { const a = app(change('studyTask', 'p', { subject: 'cs', title: 'Compiler project', due: '2027-01-30' }) as Change); a.tell(DAY, 'compiler project 1h30', at(1320)); expect(a.world(at(1320)).day(DAY)!.blocks[0]).toMatchObject({ activity: 'study', subject: 'cs' }); });
describe('a student tells a week in English', () => {
  const C = { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Tee shop' }], learned: [{ word: 'compiler project', activity: 'study' as const, subject: 'cs' as const, sport: null }] }, u = (text: string) => understand([{ text, writtenAt: 1400 }], C), short = (text: string) => u(text).blocks.map((b) => `${b.activity}/${b.subject ?? b.sport ?? b.business ?? b.title}/${b.end - b.start}`);
  it.each([['maths lecture skipped, cs lecture', 'maths'], ['physics class missed', 'physics'], ['cours de maths séché', 'maths']])('%s: I was not there', (text, s) => { expect(u(text).notDone).toMatchObject([{ activity: 'class', subject: s }]); expect(u(text).blocks.some((b) => b.subject === s)).toBe(false); });
  it.each([
    ['call w mum 30 min', ['family/call/30']], ['call with a client 20 min', ['business/b1/20']], ['set up the etsy shop 1h30', ['business/b1/90']], ['printed 6 tees 1h, sold 2 tees 36€', ['business/b1/60']],
    ['chemistry 3h, saw a friend 2h', ['study/chemistry/180', 'social/friends/120']], ['vu mon meilleur pote 1h', ['social/friends/60']], ['un pote est passé 2h', ['social/friends/120']], ['saw the lads 2h', ['social/friends/120']], ['had a date 2h', ['social/friends/120']],
    ['revised cs 3h parsing + past paper', ['study/cs/180']], ['compiler project 3h with sam at the library', ['study/cs/180']], ['compiler project done, took 2h', ['study/cs/120']], ['gym skipped', []], ['lunch skipped, maths 1h', ['study/maths/60']],
  ])('%s', (text, blocks) => { expect(short(text)).toEqual(blocks); });
});
describe('an entrepreneur and a player tell their week', () => {
  const day = (text: string, ...more: Change[]) => { const a = app(...more); a.tell(DAY, text, at(1430)); return { a, list: a.world(at(1430)).day(DAY)!.blocks.map((b) => [b.activity, b.sport ?? b.subject ?? b.title, b.start, b.end]) }; };
  const ball = change('mySport', 's', { sport: 'basketball', active: true }) as Change, event = (title: string, start: number, end: number) => change('fixedEvent', 'x', { day: DAY, start, end, title }) as Change;
  it('an appointment with its own name keeps its hours, its length and its title', () => {
    expect(day('chimie 1h, pitch night went great, chimie encore 1h', event('Pitch night', 1110, 1200)).list).toContainEqual(['business', 'Pitch night', 1110, 1200]);
    expect(day('call with supplier, physics 1h', event('Call with supplier', 900, 960)).list).toContainEqual(['business', 'Call with supplier', 900, 960]);
    expect(day('call maman 15 min, physics 1h', event('Call with supplier', 900, 960)).list[0]!.slice(0, 2)).toEqual(['family', 'call']);
    expect(day('leçon de conduite, chimie 1h', event('Permis: leçon de conduite', 900, 960)).list[0]!.slice(2)).toEqual([900, 960]);
  });
  it('practice and a match are my sport', () => {
    expect(day('practice 1h30, physics 1h', ball).list[0]!.slice(0, 2)).toEqual(['sport', 'basketball']); expect(day('match vs lyon won 72-65 scored 14, team dinner', ball, event('Match vs Lyon', 840, 960)).list[0]).toEqual(['sport', 'basketball', 840, 960]);
    expect(day('watched the match vs lyon 2h', ball).list.some((b) => b[0] === 'sport')).toBe(false); expect(day('guitar practice 1h', ball).list[0]![0]).toBe('hobby');
  });
  it('a homework with a number, or the only sheet I have', () => {
    const td = change('studyTask', 'td', { subject: 'maths', title: 'TD 4', due: '2027-01-15' }) as Change, x = day('TD 4 fini 1h30', td); expect(x.list[0]).toEqual(['study', 'maths', expect.any(Number), expect.any(Number)]); expect(row(x.a.state, 'studyTask', 'td')!.done).toBe(true); expect(row(x.a.state, 'studyTask', 't')!.done).toBe(false);
    expect(finishedTasks([{ key: 'w', subject: 'maths', title: 'Worksheet trig' }, { key: 'p', subject: 'cs', title: 'Big project' }], ['handed in the worksheet'])).toEqual(['w']);
  });
  const C = { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Studio' }] }, short = (text: string) => understand([{ text, writtenAt: 1400 }], C).blocks.map((b) => `${b.activity}/${b.subject ?? b.sport ?? b.business ?? b.title}/${b.end - b.start}`);
  it.each([
    ['bball practice 2h', ['sport/basketball/120']], ['worked on the client site 7h', ['business/b1/420']], ['bossé 6h sur le site', ['study/study/360']], ['courses 30 min', ['chores/shopping/30']], ['courses 9-12', ['class/class/180']],
    ['call maman 15 min', ['family/call/15']], ['5 restaurants called 1h30', ['business/b1/90']], ['called my coach 10 min', ['chores/paperwork/10']], ['handed in the worksheet, physics revision 1h', ['study/physics/60']], ['phone in bed 1h', ['scrolling/scrolling/60']],
  ])('%s', (text, blocks) => { expect(short(text)).toEqual(blocks); });
});

describe('a climber tells a week', () => {
  const day = (text: string, ...more: Change[]) => { const a = app(...more); a.tell(DAY, text, at(1430)); return { a, d: a.world(at(1430)).day(DAY)!, list: a.world(at(1430)).day(DAY)!.blocks.map((b) => [b.activity, b.sport ?? b.subject ?? b.title, b.start, b.end]) }; };
  const bio = change('classBlock', 'b', { weekday: 3, start: 840, end: 960, title: 'Biology', subject: null }) as Change, vape = change('habit', 'own', { title: 'Vaping', words: ['vape', 'vaped'], severity: 'major', active: true }) as Change;
  it('the names of my classes, first in my story, are my classes', () => {
    expect(day('maths, bio, physics 1h', bio).list).toEqual([['class', 'maths', 480, 720], ['class', expect.stringMatching(/^bio/i), 840, 960], ['study', 'physics', expect.any(Number), expect.any(Number)]]);
    for (const t of ['footing 30 min, maths', 'maths exercises', 'maths 1h']) expect([t, day(t).list.some((b) => b[0] === 'class')]).toEqual([t, false]);
  });
  it('my own habit counts without taking a place in my day', () => { const { d, list } = day('chimie 1h, vaped twice', vape); expect(d.slips.own).toBe(2); expect(list.length).toBe(1); expect(day('chimie 1h, vaped 5 times', vape).d.slips.own).toBe(5); expect(day('vaped 4x, chimie 1h', vape).d.slips.own).toBe(4); });
  it('a homework told by numbers or in one word', () => {
    const ex = change('studyTask', 'e', { subject: 'physics', title: 'Ex 12 to 18', due: '2027-01-15' }) as Change, lab = change('studyTask', 'l', { subject: 'physics', title: 'Lab write-up', due: '2027-01-15' }) as Change;
    const a = day('ex 12 to 18 half done 1h', ex); expect(a.list).toEqual([['study', 'physics', expect.any(Number), expect.any(Number)]]); expect(a.list[0]![3] as number - (a.list[0]![2] as number)).toBe(60); expect(row(a.a.state, 'studyTask', 'e')!.done).toBe(false);
    const b = day('lab writeup done 1h', lab); expect(b.list[0]!.slice(0, 2)).toEqual(['study', 'physics']); expect(row(b.a.state, 'studyTask', 'l')!.done).toBe(true);
  });
  it('a presentation, a market, an exam without its hour', () => {
    const talk = change('studyTask', 'x', { subject: 'physics', title: 'Exposé pile', due: '2027-01-18' }) as Change; expect(day('exposé 1h avec ines, chimie 1h', talk).list.map((b) => b.slice(0, 2))).toEqual([['study', 'physics'], ['study', 'chemistry']]);
    expect(day('marché de créateurs 9h-17h', change('business', 'b', { title: 'Bijoux', type: 'product', status: 'active' }) as Change).list).toEqual([['business', 'Bijoux', 540, 1020]]);
    expect(day('contrôle de maths ce matin, chimie 1h', change('exam', 'q', { subject: 'maths', title: 'Contrôle', day: DAY, start: null }) as Change).list[0]!.slice(0, 3)).toEqual(['exam', 'maths', 480]);
  });
  it('a birthday without its apostrophe, a call with a camera', () => { expect(day('emmas birthday til 11').list[0]![0]).toBe('social'); expect(day('facetime mum 40min').list[0]!.slice(0, 2)).toEqual(['family', 'call']); });
});
describe('two more weeks, other habits of writing', () => {
  const C = { ...EMPTY_CONTEXT, businesses: [{ id: 'b1', title: 'Maths tutoring' }] }, short = (text: string) => understand([{ text, writtenAt: 1400 }], C).blocks.map((b) => `${b.activity}/${b.subject ?? b.sport ?? b.business ?? b.title}/${b.end - b.start}`);
  it.each([
    ['5k run 26:10', ['sport/running/25']], ['ran 5k in 26:10', ['sport/running/25']], ['maths 1h, 10k 52 min', ['study/maths/60', 'sport/running/50']], ['parkrun 24:30', ['sport/running/25']], ['bike 20 km 50 min', ['sport/cycling/50']], ['library 11 to 4 w a break, integrals + past paper q1-3', ['study/study/300']],
    ['midterm at 2 was brutal, slept after', ['exam/exam/120', 'rest/nap/30']], ['code de la route 40 min', ['chores/driving lesson/40']], ['1h de foot avec les cousins', ['sport/football/60']], ['gave 2 lessons 40€', ['business/b1/120']], ['gave 2 lessons 1h each 40€', ['business/b1/120']], ['dinner at nans', ['family/family/110']], ['skipped 9am, gym 1h', ['sport/gym/60']],
  ])('%s', (text, blocks) => { expect(short(text).map((x) => x.replace('nap/nap', 'rest/nap'))).toEqual(blocks); });
  it('what I ate after an afternoon exam was dinner', () => { const b = understand([{ text: 'exam at 2, takeaway', writtenAt: 1400 }], C).blocks.find((x) => x.activity === 'meal')!; expect(b.start).toBeGreaterThanOrEqual(1080); });
});
describe('a last pair of weeks', () => {
  const day = (text: string, ...more: Change[]) => { const a = app(...more); a.tell(DAY, text, at(1430)); return a.world(at(1430)).day(DAY)!.blocks.map((b) => [b.activity, b.sport ?? b.subject ?? b.title, b.start, b.end]); };
  const ball = change('mySport', 's', { sport: 'basketball', active: true }) as Change, pitch = change('fixedEvent', 'x', { day: DAY, start: 1110, end: 1200, title: 'Pitch night' }) as Change;
  it('"2k till 11" is a game, a scrimmage is my sport, "practice" too when a test was named before', () => {
    expect(day('physics 1h, 2k till 11', ball)[1]!.slice(0, 1)).toEqual(['video-games']); expect(day('scrimmage 2h', ball)[0]!.slice(0, 2)).toEqual(['sport', 'basketball']);
    const b = day('13/20 maths test, practice cut short 40 min', ball).find((x) => x[0] === 'sport'); expect(b?.[1]).toBe('basketball');
  });
  it('getting ready for an evening is not the evening', () => { const l = day('slides for pitch night 2h, pitch night', pitch); expect(l.filter((b) => b[1] === 'Pitch night')).toEqual([['business', 'Pitch night', 1110, 1200]]); });
  it('an exam I revised for is not an exam I sat', () => { for (const t of ['partiel maths révisé 2h', 'ds de physique bien révisé 1h']) { const l = day(t); expect(l.map((b) => b[0])).toEqual(['study']); } });
  it('all afternoon is all afternoon, whatever was planned', () => { const l = day('hw all afternoon mostly chem'); expect((l[0]![3] as number) - (l[0]![2] as number)).toBeGreaterThan(200); });
  it('a homework with a short word in its name does not hide that word', () => { expect(day('trig 30 min', change('studyTask', 'w', { subject: 'maths', title: 'Worksheet trig', due: '2027-01-15' }) as Change)[0]!.slice(0, 2)).toEqual(['study', 'maths']); });
  it('coworking is work, not cooking', () => { expect(day('coworking 14h-17h')[0]![0]).toBe('study'); });
});
