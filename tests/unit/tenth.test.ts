// A tenth person played by hand: a climber who writes only in French.
import { describe, expect, it } from 'vitest';
import { job } from '../../src/agents/job/job.ts';
import { say } from '../../src/agents/zeus/voice.ts';
import { dayReport } from '../../src/agents/zeus/report.ts';
import { free, Olympus, type At } from '../../src/app/olympus.ts';
import { addDays, momentOf } from '../../src/core/day.ts';
import { change, row, type Change } from '../../src/core/model/read.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';
import { Desk, TODAY, TZ } from './world.ts';

const read = (text: string) => understand([{ text, writtenAt: 1300 }], EMPTY_CONTEXT), names = (text: string) => read(text).blocks.map((b) => [b.sport ?? b.subject ?? b.activity, b.end - b.start]);
describe('written only in French', () => {
  it.each(['dm de physique fini en 2h, cours toute la matinée', 'maths 1h, class all morning', 'maths 2h, slept all morning', 'worked 2h on physics, then 1h of chemistry, gym all afternoon'])('two things never share an hour: %s', (text) => {
    const l = [...read(text).blocks].sort((a, b) => a.start - b.start); expect(l.length).toBeGreaterThan(1); for (let i = 1; i < l.length; i++) expect(l[i]!.start).toBeGreaterThanOrEqual(l[i - 1]!.end);
  });
  it.each([['mal au genou depuis le vélo', 'knee'], ['knee hurts since the bike ride', 'knee'], ['mal au dos depuis le foot', 'back']])('a pain since another day is no training: %s', (text, where) => { const u = read(text); expect(u.pains).toEqual([where]); expect(u.blocks).toEqual([]); });
  it('"maths since 2pm" is still maths', () => { expect(names('maths since 2pm')[0]![0]).toBe('maths'); });
  it.each([['révisé 30 min les acides', 'chemistry', 30], ['revised 45 min the integrals', 'maths', 45], ['révisé 30 min les suites', 'maths', 30]])('the chapter after the length: %s', (text, subject, minutes) => { expect(names(text)).toEqual([[subject, minutes]]); });
  it('another subject with its own hours stays apart', () => { expect(read('worked 1h, physics 2h').blocks.map((b) => b.subject)).toEqual([null, 'physics']); });
  it('three episodes are not half an hour', () => { expect(names('regardé 3 épisodes')).toEqual([['hobby', 135]]); expect(names('watched two movies')).toEqual([['hobby', 210]]); });
  it('small words are not "unknown"', () => { expect(read('trop cool, bloc 2h, trop crevé. demain faut que je fasse le dm de physique').unknown).toEqual([]); });
  it('"le genou ça va maintenant" ends the pain, "ça va pas" does not', () => { expect(read('le genou ça va maintenant').healed).toEqual(['knee']); expect(read('mon genou ça va pas').healed).toEqual([]); });
});
describe('one tap, one true line', () => {
  const at = (m: number): At => ({ now: momentOf(TODAY, m, TZ), tz: TZ });
  const app = (more: (d: Desk) => void = () => undefined) => { let n = 0; const d = new Desk().usual(20); more(d); const a = new Olympus(d.state, () => `e${n++}`, 'mac'); a.open(at(480)); return a; };
  const line = (title: string, activity: string, start: number, end: number, more = {}) => ({ title, activity, subject: null, sport: null, start, end, agent: 'life', action: '', weight: 0.5, rest: false, ...more });
  const plan = (a: Olympus, blocks: readonly object[]) => { const given = row(a.state, 'plan', TODAY)!; a.save([change('plan', TODAY, { blocks: blocks.map((b) => ({ ...given.blocks[0], ...b })) } as object) as Change], at(485)); };
  it('a "Yes" never lands on something I told', () => {
    const a = app(); plan(a, [line('Cycling', 'sport', 1095, 1170, { sport: 'cycling', agent: 'hercules' })]); a.tell(TODAY, 'climbing from 18h to 20h', at(1300));
    const q = a.questions(TODAY, at(1300)).find((x) => x.q.ask === 'done')!; a.answer(TODAY, q.key, 1, at(1301));
    const l = [...a.world(at(1302)).day(TODAY)!.blocks].sort((x, y) => x.start - y.start); expect(l.map((b) => b.sport)).toEqual(['cycling', 'climbing']); expect(l[0]!.end).toBeLessThanOrEqual(l[1]!.start); expect(l[0]!.end - l[0]!.start).toBe(75);
  });
  it('free: the planned hour when nothing is there, the nearest place when something is, the planned hour when there is no place', () => {
    expect(free({ start: 600, end: 660 }, [])).toEqual({ start: 600, end: 660 }); expect(free({ start: 600, end: 660 }, [{ start: 580, end: 630 }, { start: 700, end: 760 }])).toEqual({ start: 630, end: 690 }); expect(free({ start: 600, end: 660 }, [{ start: 300, end: 1300 }])).toEqual({ start: 600, end: 660 });
  });
  // Round f: "photo, physics", then "running: done", went before the hour I got up.
  it('a "Yes" never lands before I got up: the evening I did not tell is free', () => {
    expect(free({ start: 1110, end: 1155 }, [{ start: 435, end: 1120 }], 435, 1360)).toEqual({ start: 1120, end: 1165 }); expect(free({ start: 1110, end: 1155 }, [{ start: 480, end: 1120 }], 435, 1125)).toEqual({ start: 435, end: 480 }); expect(free({ start: 1110, end: 1155 }, [{ start: 435, end: 1120 }], 435, 1125)).toEqual({ start: 1110, end: 1155 });
    for (const [text, minute] of [["levé à 7h15, lycée 8h-16h, photo 16h-17h, physique 17h-18h40", 1330], ["levé à 7h15, lycée 8h-16h, photo 16h-17h, physique 17h-18h40", 1330 + 600]] as const) {
      const a = app(); plan(a, [line('Running', 'sport', 1110, 1155, { sport: 'running', agent: 'hercules' })]); a.tell(TODAY, text, at(1320)); const q = a.questions(TODAY, at(1320)).find((x) => x.q.ask === 'done')!; a.answer(TODAY, q.key, 1, at(minute));
      const run = a.world(at(1320)).day(TODAY)!.blocks.find((b) => b.sport === 'running')!; expect([run.start, run.end]).toEqual([1120, 1165]);
    }
  });
  it('a full day: a ticked task goes on top of something, never into my sleep', () => { expect(free({ start: 435, end: 525 }, [{ start: 480, end: 1380 }], 480, 1380)).toEqual({ start: 480, end: 570 }); });
  it('ticked first, and only then I say when I got up: the task leaves my sleep (found in round j)', () => {
    const early = [line('Physics: Interference', 'study', 435, 525, { subject: 'physics', agent: 'job' })], of = (a: Olympus, m: number) => a.world(at(m)).day(TODAY)!.blocks.find((x) => x.subject === 'physics')!;
    const yes = (a: Olympus) => { a.tell(TODAY, 'maths 5pm to 6pm', at(1400)); const q = a.questions(TODAY, at(1401)).find((x) => x.q.ask === 'done' && x.q.title.startsWith('Physics'))!; a.answer(TODAY, q.key, 1, at(1402)); };
    // The hour comes from a tap, then from a text.
    const tap = app(); plan(tap, early); yes(tap); expect(of(tap, 1403).start).toBe(435); tap.quick(TODAY, { wake: 480 }, at(1404)); expect([of(tap, 1405).start, of(tap, 1405).end]).toEqual([480, 570]);
    const text = app(); plan(text, early); yes(text); text.tell(TODAY, 'I got up at 8', at(1404)); expect([of(text, 1405).start, of(text, 1405).end]).toEqual([480, 570]);
    // Ticked on the plan itself, at 8:50: it ended then, and began when I got up.
    const now = app(); plan(now, early); now.tick(TODAY, 0, 1, at(530)); now.quick(TODAY, { wake: 480 }, at(540)); expect([of(now, 541).start, of(now, 541).end]).toEqual([480, 525]);
    // The line I moved myself stays where I put it.
    const mine = app(); plan(mine, early); yes(mine); mine.editBlock(of(mine, 1403).key, { start: 420, end: 500 }, at(1404)); mine.quick(TODAY, { wake: 480 }, at(1405)); expect(of(mine, 1406).start).toBe(420);
  });
  it('two things are never drawn at the same time when one of them has no hour of its own', () => {
    const lines = (text: string, usual: [number, number]) => { const a = app(); plan(a, [line('Physics', 'study', usual[0], usual[1], { subject: 'physics', agent: 'job' })]); a.tell(TODAY, text, at(1400)); return [...a.world(at(1401)).day(TODAY)!.blocks].sort((x, y) => x.start - y.start); };
    const clash = (l: readonly { start: number; end: number }[]) => l.some((x, i) => l.slice(i + 1).some((y) => Math.min(x.end, y.end) - Math.max(x.start, y.start) > 0)), long = (l: readonly { subject: string | null; start: number; end: number }[], who: string) => l.filter((b) => b.subject === who).map((b) => b.end - b.start);
    // The usual length of physics (2 h) must not cover the maths at 6: a length I did not say stops there. One I said is kept, and slides.
    const a = lines('up at 8, class 9 to 5, then physics, maths from 6pm to 7pm', [1020, 1140]); expect([clash(a), long(a, 'maths')]).toEqual([false, [60]]); expect(long(a, 'physics')[0]).toBeGreaterThanOrEqual(30);
    const b = lines('up at 8, class 9 to 5, physics 1h30, then maths 1h, gym 8 to 9pm', [1020, 1140]); expect([clash(b), long(b, 'physics'), long(b, 'maths')]).toEqual([false, [90], [60]]);
    // The usual length of physics pushes the maths, which keeps its hour.
    const d = lines('up at 8, class 9 to 5, physics, then maths 1h, gym 8 to 9pm', [1020, 1140]); expect([clash(d), long(d, 'physics')[0]! > 60, long(d, 'maths')]).toEqual([false, true, [60]]);
    // "Lectures for six hours", then an hour of CS inside them: the class stays in the morning (round h put it at 16:30).
    const e = lines('got up at 8am, lectures for six hours, worked on computer science 11:00-11:30, did some math until half past four, physics homework at 22:35', [1020, 1140]).find((x) => x.activity === 'class')!; expect([e.start < 600, e.end - e.start]).toEqual([true, 360]);
    // I correct the maths: 1 h 45. What I told after it makes way for that too.
    const f = app(); f.tell(TODAY, 'up at 8, class 9 to 5, maths at 5pm, then physics 45 min, gym 8 to 9pm', at(1400)); f.editBlock(f.world(at(1401)).day(TODAY)!.blocks.find((x) => x.subject === 'maths')!.key, { start: 1020, end: 1125 }, at(1402));
    const after = [...f.world(at(1403)).day(TODAY)!.blocks]; expect([after.find((x) => x.subject === 'maths')!.end, clash(after), long(after, 'physics')]).toEqual([1125, false, [45]]);
    // Hours I wrote myself are mine, even when they say two things at once.
    const c = lines('maths 5pm to 7pm, physics 6pm to 7pm', [1020, 1140]); expect(c.map((x) => [x.start, x.end])).toEqual([[1020, 1140], [1080, 1140]]);
  });
  it('a dream step is asked with its own minutes, and my friends stay another question', () => {
    const a = app((d) => d.put('dream', 'd', { title: 'Live by the sea', deadlineAge: 30, importance: 5 })); plan(a, [line('Live by the sea: Choose a date', 'hobby', 555, 600), line('Something you love', 'hobby', 1230, 1350)]); a.tell(TODAY, 'maths 1h', at(1300));
    expect(a.questions(TODAY, at(1300)).flatMap((x) => (x.q.ask === 'done' ? [[x.q.title, x.q.minutes]] : []))).toEqual(expect.arrayContaining([['Live by the sea: Choose a date', 45]]));
  });
  it('I sold something and my step was to sell it: Zeus asks', () => {
    const a = app((d) => d.put('planStep', 's', { title: 'Sell my old bike', business: null, order: 1 })); plan(a, [line('Maths', 'study', 540, 660, { subject: 'maths', agent: 'job', weight: 1 }), line('Sell my old bike', 'business', 700, 720, { agent: 'money', weight: 0.05 }), line('Gym', 'sport', 1000, 1090, { sport: 'gym', agent: 'hercules' }), line('Physics', 'study', 800, 920, { subject: 'physics', agent: 'job', weight: 1 }), line('Work call', 'business', 940, 990, { agent: 'money', weight: 1 }), line('See a friend', 'social', 1150, 1270)]);
    a.tell(TODAY, 'vendu mon vieux vélo 120€ !!!', at(1300)); expect(a.questions(TODAY, at(1300)).some((x) => x.q.ask === 'done' && x.q.title === 'Sell my old bike')).toBe(true);
  });
  it('"au moins une heure" is a plain length', () => { expect(read("après j'ai traîné sur insta au moins une heure").questions.filter((q) => q.ask === 'slip')).toEqual([]); expect(read("après j'ai traîné sur insta au moins une heure").slips.scrolling).toBe(1); });
  it('on target: Zeus never speaks of work left or of a gap', () => {
    const now = (value: number) => { const d = new Desk().usual(40).put('exam', 'x', { subject: 'maths', title: 'T', day: addDays(TODAY, 6), start: 600, coefficient: 1 }); for (let i = 1; i < 8; i++) d.put('exam', `o${i}`, { subject: 'maths', title: 'T', day: addDays(TODAY, -4 * i), start: 600, coefficient: 1, grade: value }); for (let i = 1; i < 30; i++) d.block(addDays(TODAY, -i), 'study', 700, { minutes: 60, subject: 'maths' }); return job.propose(d.world(), [], 's').filter((p) => p.what.subject === 'maths').map((p) => p.reason.code); };
    expect(now(19)).toContain('job/exam-on'); expect(now(5)).toContain('job/exam');
    for (let i = 0; i < 9; i++) expect(say('job/exam-on', { subject: 'Maths', left: '15 min', days: '5 days', usual: '1 h', grade: '18', target: '14' }, addDays(TODAY, i))).not.toMatch(/gap|left|to do/);
  });
  it('a mock exam does not say that the real one is over', () => {
const a = app((d) => d.put('exam', 'x', { subject: 'chemistry', title: 'T', day: addDays(TODAY, 9), start: 600, coefficient: 1 })); a.tell(TODAY, 'chemistry exam 3h', at(1300)); expect(dayReport(a.world(at(1301)), TODAY, null).codes.win).toBe('win/mock');
  });
});
