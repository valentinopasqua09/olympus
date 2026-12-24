// The first day: what is asked, what comes back later, the week painted with a finger, heights and weights as people write them, secret words.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readHeight, readWeight } from '../../src/agents/hercules/units.ts';
import { Olympus, type At } from '../../src/app/olympus.ts';
import { ENDED, lacks, MARK, QUIET, REST, setupOf, sideQuest, STEPS, type StepId } from '../../src/app/setup.ts';
import { homeView } from '../../src/app/views/home.ts';
import { paint, paintedAt, type Brush, type Class } from '../../src/app/week.ts';
import { addDays } from '../../src/core/day.ts';
import { change, row, type Change } from '../../src/core/model/read.ts';
import { judge, SECRET_WORDS, suggest, tidy } from '../../src/core/secret.ts';

const DAY = '2026-11-12', tz = 'Europe/Paris', at = (day: string, hour = 18): At => ({ now: Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00+01:00`), tz });
const mark = (id: StepId, value: 'done' | 'later') => change('setting', MARK(id), { value }) as Change, me = change('profile', 'me', { birthDate: '2006-03-14' }) as Change;
/** What the 18 questions write, answered in full. */
const ALL: Change[] = [me, ...(['maths', 'physics', 'chemistry', 'cs'] as const).map((s) => change('subject', s, { subject: s, target: 14, coefficient: 1 }) as Change),
  change('classBlock', 'c1', { weekday: 1, start: 480, end: 600, title: 'Maths', subject: 'maths' }) as Change, change('exam', 'e1', { subject: 'maths', title: 'Maths exam', day: '2026-11-25', start: 540, coefficient: 1, concepts: [] }) as Change,
  change('concept', 'k1', { subject: 'maths', title: 'Limits', importance: 3, difficulty: 3, hours: null, prerequisites: [], since: DAY }) as Change, change('profile', 'me', { heightCm: 178 }) as Change, change('measure', `weight/${DAY}`, { day: DAY, metric: 'weight', value: 72, unit: 'kg' }) as Change,
  change('mySport', 'running', { sport: 'running', active: true }) as Change, change('business', 'b1', { title: 'Tutoring', type: 'service', budget: 0, status: 'active' }) as Change, change('setting', 'money/criteria', { value: '{"skills":["teaching"]}' }) as Change, change('planStep', 'p1', { business: null, part: null, title: 'Put €100 aside', order: 1 }) as Change,
  change('dream', 'd1', { title: 'Surf', deadlineAge: 30, importance: 4 }) as Change, change('habit', 'scrolling', { title: 'Scrolling', severity: 'major', active: true }) as Change];
const walked = (as: 'done' | 'later') => STEPS.map((s) => mark(s.id, as));

describe('the tour', () => {
  it('starts at the first screen, stops anywhere, and goes on from there', () => {
    const app = new Olympus(); expect(setupOf(app.world(at(DAY)))).toMatchObject({ at: 'hello', begun: false, ended: null }); expect(sideQuest(app.world(at(DAY)))).toBeNull();
    app.form([mark('hello', 'done'), mark('me', 'done'), me], at(DAY)); app.form([mark('hours', 'later')], at(DAY)); const s = setupOf(app.world(at(DAY))); expect(s.at).toBe('classes'); expect(s.steps.find((x) => x.id === 'hours')!.state).toBe('later');
    expect(sideQuest(app.world(at(DAY)))).toMatchObject({ id: 'classes', resume: { done: 3, all: STEPS.length } });
  });
  it('a full tour leaves no agent without what it needs; an empty one says exactly what is missing', () => {
    const full = new Olympus(); full.form([...ALL, ...walked('done')], at(DAY)); expect(lacks(full.world(at(DAY)))).toEqual({ zeus: [], job: [], hercules: [], money: [], life: [] });
    const none = new Olympus(); none.form([change('profile', 'me', {}) as Change, ...walked('later')], at(DAY)); const l = lacks(none.world(at(DAY)));
    expect(l.job).toEqual(['targets', 'exams', 'lessons']); expect(l.hercules).toEqual(['body', 'sports']); expect(l.money).toEqual(['business', 'ideas', 'goals']); expect(l.life).toEqual(['mood', 'dreams']); expect(l.zeus).toEqual(['me', 'hours', 'classes', 'weights', 'habits']);
    // Given on another screen counts too.
    none.form([change('exam', 'x', { subject: 'cs', title: 'CS', day: '2026-12-01', start: null, coefficient: 1, concepts: [] }) as Change], at(DAY)); expect(lacks(none.world(at(DAY))).job).not.toContain('exams');
  });
  it('what I skipped comes back: one a day, a different one, never the first evening, never twice after I did it', () => {
    const app = new Olympus(); app.form([me, ...walked('later')], at(DAY)); app.begin(at(DAY)); expect(sideQuest(app.world(at(DAY)))).toBeNull(); const seen = new Set<string>();
    for (let i = 1; i <= 17; i++) { const q = sideQuest(app.world(at(addDays(DAY, i)))); expect(q!.resume).toBeNull(); expect(q!.title).not.toBe(''); seen.add(q!.id); } expect(seen.size).toBe(17);
    const next = addDays(DAY, 1), q = sideQuest(app.world(at(next)))!; app.form([mark(q.id, 'done')], at(next)); expect(sideQuest(app.world(at(next)))!.id).not.toBe(q.id); for (let i = 1; i < 40; i++) expect(sideQuest(app.world(at(addDays(DAY, i))))!.id).not.toBe(q.id);
    app.form(walked('done'), at(next)); expect(sideQuest(app.world(at(next)))).toBeNull();
  });
  it('"not now" gives three days of peace', () => {
    const app = new Olympus(), d = (n: number) => app.world(at(addDays(DAY, n))); app.form([me, ...walked('later')], at(DAY)); app.begin(at(DAY)); app.form([change('setting', QUIET, { value: addDays(DAY, 1 + REST - 1) }) as Change], at(addDays(DAY, 1)));
    expect([1, 2, 3, 4].map((n) => sideQuest(d(n)) !== null)).toEqual([false, false, false, true]);
  });
  it('the home screen shows it, but not late in the evening', () => {
    const app = new Olympus(); app.form([me, ...walked('later')], at(DAY)); app.begin(at(DAY)); const next = addDays(DAY, 1); app.open(at(next, 9)); expect(homeView(app, at(next, 9)).side?.id).toBe('exams'); expect(homeView(app, at(next, 23)).side).toBeNull();
  });
});
describe('the first plan', () => {
  it('begin: a plan for tomorrow, a first message, and no second time', () => {
    const app = new Olympus(); app.form([...ALL, ...walked('done')], at(DAY)); app.begin(at(DAY)); const w = app.world(at(DAY)), next = addDays(DAY, 1), plan = w.plans.get(next)!; expect(plan.blocks.length).toBeGreaterThan(0); expect(row(app.state, 'setting', ENDED)?.value).toBe(DAY); expect(w.all('notice').filter((n) => n.code === 'welcome')).toHaveLength(1);
    app.begin(at(addDays(DAY, 9))); expect(row(app.state, 'setting', ENDED)?.value).toBe(DAY); expect(app.world(at(DAY)).all('notice').filter((n) => n.code === 'welcome')).toHaveLength(1);
  });
  it('what I add later the same evening changes the plan of tomorrow', () => {
    const app = new Olympus(); app.form([me], at(DAY)); app.begin(at(DAY)); const next = addDays(DAY, 1), before = JSON.stringify(app.world(at(DAY)).plans.get(next)!.blocks);
    app.form([change('exam', 'e', { subject: 'physics', title: 'Physics exam', day: addDays(DAY, 2), start: 540, coefficient: 1, concepts: [] }) as Change], at(DAY, 19)); const after = app.world(at(DAY, 19)).plans.get(next)!; expect(JSON.stringify(after.blocks)).not.toBe(before); expect(after.blocks.some((b) => b.subject === 'physics')).toBe(true);
  });
  it('a class on the first morning is respected by the first plan', () => {
    const app = new Olympus(); app.form([me, change('classBlock', 'c', { weekday: 5, start: 540, end: 780, title: 'Maths', subject: 'maths' }) as Change], at(DAY)); app.begin(at(DAY));
    for (const b of app.world(at(DAY)).plans.get(addDays(DAY, 1))!.blocks) expect(b.end <= 540 || b.start >= 780, b.title).toBe(true);
  });
  it('played again later, the tour never replaces a plan I have', () => {
    const app = new Olympus(); app.form([...ALL, ...walked('done')], at(DAY)); app.begin(at(DAY)); const next = addDays(DAY, 1), plan = JSON.stringify(app.world(at(DAY)).plans.get(next)); app.begin(at(DAY, 20)); expect(JSON.stringify(app.world(at(DAY, 20)).plans.get(next))).toBe(plan);
  });
  it('a piece of the day never closes it, whatever the hour', () => {
    const app = new Olympus(); app.form([me], at(DAY, 22)); app.tell(DAY, 'up at 9, maths from 10 to noon, bed at 23:00', at(DAY, 22), false); expect(app.world(at(DAY, 22)).day(DAY)?.told).toBeFalsy(); expect(app.world(at(DAY, 22)).all('dayText')).toHaveLength(1);
  });
});
describe('my week, painted', () => {
  let n = 0; const key = () => `n${++n}`, apply = (l: Class[], r: { put: Class[]; gone: string[] }): Class[] => [...l.filter((c) => !r.gone.includes(c.key) && !r.put.some((x) => x.key === c.key)), ...r.put], M: Brush = { subject: 'maths', title: 'Maths' }, P: Brush = { subject: 'physics', title: 'Physics' };
  it('two hours that touch are one class; a third in the middle joins both; the same tap erases', () => {
    let l: Class[] = []; const tap = (b: Brush, from: number) => { l = apply(l, paint(l, b, 1, from, from + 60, key)); };
    tap(M, 480); tap(M, 600); expect(l).toHaveLength(2); tap(M, 540); expect(l).toHaveLength(1); expect(l[0]).toMatchObject({ start: 480, end: 660 });
    tap(M, 540); expect(l.map((c) => [c.start, c.end]).sort()).toEqual([[480, 540], [600, 660]]); tap(P, 480); expect(l.find((c) => c.start === 480)!.subject).toBe('physics'); expect(l).toHaveLength(2);
  });
  it('any taps, in any order: no two classes at once, and the last tap is what I see', () => {
    return fc.assert(fc.property(fc.array(fc.record({ b: fc.constantFrom(M, P), day: fc.integer({ min: 1, max: 2 }), from: fc.integer({ min: 16, max: 40 }).map((x) => x * 30) }), { maxLength: 40 }), (taps) => {
      let l: Class[] = [];
      for (const t of taps) { const was = paintedAt(l, t.day, t.from, t.from + 60), off = was !== null && was.subject === t.b.subject; l = apply(l, paint(l, t.b, t.day, t.from, t.from + 60, key)); const now = l.filter((c) => c.weekday === t.day && c.start < t.from + 60 && c.end > t.from); if (off) expect(now).toHaveLength(0); else { expect(now).toHaveLength(1); expect(now[0]!.subject).toBe(t.b.subject); expect(now[0]!.start <= t.from && now[0]!.end >= t.from + 60).toBe(true); } }
      expect(new Set(l.map((c) => c.key)).size).toBe(l.length); for (const c of l) { expect(c.end - c.start).toBeGreaterThanOrEqual(15); for (const o of l) if (o !== c && o.weekday === c.weekday) expect(o.end <= c.start || o.start >= c.end).toBe(true); }
    }), { seed: 6, numRuns: 400 });
  });
});
describe('my height and my weight, as I write them', () => {
  const h = (s: string) => { const r = readHeight(s); return r && 'value' in r ? r.value : r && 'ask' in r ? 'ask' : null; }, w = (s: string) => { const r = readWeight(s); return r && 'value' in r ? r.value : r && 'ask' in r ? 'ask' : null; };
  it('reads the usual ways', () => {
    expect(['178', '178 cm', '1.78', '1,78', '1m78', '1 m 78', '1.78m', "5'10", '5 ft 10', '5’10”', '1m8', '1m08'].map(h)).toEqual([178, 178, 178, 178, 178, 178, 178, 177.8, 177.8, 177.8, 180, 108]);
    expect(['72', '72.5', '72,5 kg', '160 lb', '160lbs', '72 kilos', '11 st'].map(w)).toEqual([72, 72.5, 72.5, 72.6, 72.6, 72, 69.9]);
  });
  it('asks when it is not sure, and never invents', () => { expect(['17', '1780', 'tall', '2.9', '78'].map(h)).toEqual(['ask', 'ask', 'ask', 'ask', 'ask']); expect(['7', '720', '160', 'heavy', '72 g', '-72'].map(w)).toEqual(['ask', 'ask', 'ask', 'ask', 'ask', 'ask']); expect(h('')).toBeNull(); expect(w(' ')).toBeNull(); });
  it('whatever is typed: a possible number, a question or nothing', () => fc.assert(fc.property(fc.string({ maxLength: 12 }), (s) => { const a = readHeight(s), b = readWeight(s); if (a && 'value' in a) expect(a.value >= 100 && a.value <= 230).toBe(true); if (b && 'value' in b) expect(b.value >= 30 && b.value <= 250).toBe(true); }), { seed: 6, numRuns: 2000 }));
});
describe('secret words', () => {
  it('256 different simple words, six at a time', () => { expect(SECRET_WORDS).toHaveLength(256); expect(new Set(SECRET_WORDS).size).toBe(256); const s = suggest(new Uint8Array([0, 1, 2, 3, 4, 255])); expect(s.split(' ')).toHaveLength(6); expect(judge(s)).toBe('ok'); });
  it('judges kindly', () => { expect(['', 'short', 'aaaaaaaaaaaaaaa', 'password1234', 'motdepasse2026', 'my cat loves blue cheese', 'Zx9!kPq2$Lm4'].map(judge)).toEqual(['empty', 'short', 'easy', 'easy', 'easy', 'ok', 'ok']); });
  it('a capital letter or a double space from the keyboard changes nothing', () => { expect(tidy('  My  Cat loves\u00a0cheese ')).toBe('my cat loves cheese'); });
});
