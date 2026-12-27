// Zeus: his orders are obeyed, his reports hold with missing days, and his words change every day.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hercules } from '../../src/agents/hercules/hercules.ts';
import { job, quiet, verdict } from '../../src/agents/job/job.ts';
import { life } from '../../src/agents/life/life.ts';
import { money } from '../../src/agents/money/money.ts';
import { doubts } from '../../src/agents/money/books.ts';
import { valueAt, type Condition, type ConditionKind } from '../../src/agents/types.ts';
import { minutesOf, type Plan, type World } from '../../src/agents/world.ts';
import { conditionsFor, settle } from '../../src/agents/zeus/conditions.ts';
import { together, type Step } from '../../src/agents/zeus/grade.ts';
import { bedtime, capacity, easing, lately, thingsFor } from '../../src/agents/zeus/habits.ts';
import { MOST, noticesOf, prepare, useful } from '../../src/agents/zeus/notices.ts';
import { morningPlan, planDay, replan } from '../../src/agents/zeus/plan.ts';
import { dayReport, monthReport, weekReport } from '../../src/agents/zeus/report.ts';
import { CALM, LINES, say } from '../../src/agents/zeus/voice.ts';
import { addDays } from '../../src/core/day.ts';
import { questionsFor } from '../../src/agents/zeus/ask.ts';
import { AGENTS } from '../../src/core/model/kinds.ts';
import { change } from '../../src/core/model/read.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';
import { ago, Desk, TODAY } from './world.ts';

const MINDS = { job, hercules, money, life };
const student = (days = 30) => new Desk().usual(days).put('business', 'shop', { title: 'Tutoring', type: 'service', status: 'active', budget: 5000 }).put('exam', 'm', { subject: 'maths', title: 'Test', day: addDays(TODAY, 9), start: 600 }).put('dream', 'sea', { title: 'See the sea', deadlineAge: 25, importance: 4, cost: 3000 });
const planOf = (w: World, day = w.today): Plan => ({ key: day, ...planDay(w, day, 's').fields }) as Plan;
const bad = /\{|\}|NaN|undefined|null|Infinity|\[object/;

describe('contracts', () => {
  const KINDS: ConditionKind[] = ['requireRest', 'blockedWindow', 'forbidTag', 'maxMinutes', 'minMinutes'];
  const some = fc.array(fc.record({ agent: fc.constantFrom(...AGENTS), kind: fc.constantFrom(...KINDS), minutes: fc.integer({ min: 0, max: 200 }), start: fc.integer({ min: 480, max: 1300 }), tag: fc.constantFrom('muscle:thighs', 'muscle:chest', 'sport', 'maths', 'shop'), rank: fc.constantFrom(1 as const, 2 as const, 3 as const, 4 as const), from: fc.integer({ min: -3, max: 3 }), length: fc.integer({ min: 0, max: 6 }) }), { maxLength: 7 });
  const real = (list: { agent: Condition['agent']; kind: ConditionKind; minutes: number; start: number; tag: string; rank: 1 | 2 | 3 | 4; from: number; length: number }[]): Condition[] => list.map((c) => ({ agent: c.agent, kind: c.kind, rank: c.rank, from: addDays(TODAY, c.from), until: addDays(TODAY, c.from + c.length), why: 'test', code: 'test', data: {}, params: c.kind === 'maxMinutes' ? { minutes: c.minutes } : c.kind === 'minMinutes' ? { minutes: c.minutes } : c.kind === 'forbidTag' ? { tag: c.tag } : c.kind === 'blockedWindow' ? { start: c.start, end: c.start + 120 } : {} }));
  it('an agent never breaks an order, whatever the orders', () => {
    const w = student().world();
    return fc.assert(fc.property(some, (list) => {
      const all = real(list), now = (a: string, k: ConditionKind) => all.filter((c) => c.agent === a && c.kind === k && c.from <= TODAY && c.until >= TODAY);
      for (const a of AGENTS) for (const p of MINDS[a].propose(w, all, 's')) {
        if (now(a, 'requireRest').length) expect(p.what.rest).toBe(true);
        for (const c of now(a, 'forbidTag')) expect(p.tags).not.toContain(c.params.tag);
        if (!p.what.rest) for (const c of now(a, 'maxMinutes')) expect(p.minutes.max).toBeLessThanOrEqual(c.params.minutes!);
      }
    }), { numRuns: 120 });
  });
  it('two orders kept together never contradict each other, and health always stays', () => fc.assert(fc.property(some, (list) => {
    const all = real(list), kept = settle(all);
    for (const a of kept) for (const b of kept) if (a.agent === b.agent && a.kind === 'minMinutes' && a.from <= b.until && b.from <= a.until) { expect(b.kind).not.toBe('requireRest'); if (b.kind === 'maxMinutes') expect(b.params.minutes!).toBeGreaterThanOrEqual(a.params.minutes!); }
    const first = Math.min(...all.map((c) => c.rank)); for (const c of all.filter((x) => x.rank === first && x.kind === 'requireRest')) if (!all.some((x) => x.agent === c.agent && x.rank === first && x.kind === 'minMinutes')) expect(kept.some((k) => k.agent === c.agent && k.kind === 'requireRest')).toBe(true);
  }), { numRuns: 200 }));
  it('proposals make sense: concave value, limits in order, a number behind each advice', () => {
    for (const d of [student(), student(3), new Desk().me(), student(60)]) { const w = d.world(); for (const a of AGENTS) for (const p of MINDS[a].propose(w, conditionsFor(w), 's')) {
      expect(p.agent).toBe(a); expect(p.minutes.min).toBeLessThanOrEqual(p.minutes.ideal); expect(p.minutes.ideal).toBeLessThanOrEqual(p.minutes.max); expect(p.confidence).toBeGreaterThan(0); expect(p.confidence).toBeLessThanOrEqual(1);
      let slope = Infinity, m0 = 0, v0 = 0; for (const [m, v] of p.value) { const s = (v - v0) / (m - m0); expect(s, p.id).toBeGreaterThanOrEqual(-1e-9); expect(s, p.id).toBeLessThanOrEqual(slope + 1e-6); slope = s; m0 = m; v0 = v; }
      expect(valueAt(p, p.minutes.max), p.id).toBeLessThanOrEqual(110); expect(Object.keys(LINES), p.reason.code).toContain(p.reason.code); expect(say(p.reason.code, p.reason.data, TODAY), p.reason.code).not.toMatch(bad);
    }
    for (const a of AGENTS) { const r = MINDS[a].assess(w, { from: ago(7), until: ago(1) }, 's'); expect(r.advice.length).toBeGreaterThan(5); expect(r.advice).not.toMatch(bad); expect(r.score).toBeGreaterThanOrEqual(0); expect(r.score).toBeLessThanOrEqual(100); for (const e of r.evidence) expect(Number.isFinite(e.value), `${a} ${e.label}`).toBe(true); for (const l of MINDS[a].learn(w)) expect(Number.isFinite(l.value), l.label).toBe(true); } }
  });
  it('same log, same seed, same plan', () => { const a = planDay(student().world(), TODAY, 's').fields, b = planDay(student().world(), TODAY, 's').fields; expect(a).toEqual(b); });
  it('forget all: an agent starts again from zero', () => {
    const d = student(40); for (let i = 2; i < 30; i += 3) d.block(ago(i), 'business', 900, { business: 'shop', part: 'clients', action: 'flyers' }).put('moneyEntry', `r${i}`, { business: 'shop', type: 'revenue', cents: 3000, day: ago(i) });
    expect(money.learn(d.world()).length).toBeGreaterThan(0); d.put('setting', 'forget/money', { value: TODAY }); expect(money.learn(d.world())).toEqual([]);
  });
});

describe('the plan', () => {
  const fits = (w: World, p: Plan, from = 0) => { const list = [...p.blocks].sort((a, b) => a.start - b.start); list.forEach((b, i) => { expect(b.start).toBeGreaterThanOrEqual(from); expect(b.end).toBeLessThanOrEqual(p.bed!); if (i) expect(b.start).toBeGreaterThanOrEqual(list[i - 1]!.end); for (const c of w.classesOn(p.day)) expect(b.end <= c.start || b.start >= c.end).toBe(true); }); };
  it('stays out of classes, appointments and the night', () => { const d = student().put('classBlock', 'c1', { weekday: 4, start: 500, end: 620 }).put('classBlock', 'c2', { weekday: 4, start: 840, end: 1000 }).put('fixedEvent', 'e', { day: TODAY, start: 1080, end: 1140, title: 'Dentist' }), w = d.world(), p = planOf(w); fits(w, p); expect(p.blocks.length).toBeGreaterThan(1); for (const b of p.blocks) expect(b.end <= 1080 || b.start >= 1140).toBe(true); });
  it('late at 17:00: only what is left, and what is done stays done', () => {
    const d = student().told(TODAY).block(TODAY, 'sport', 600, { sport: 'gym', minutes: 70 }), w = d.world(17 * 60), p = { key: TODAY, ...replan(w, 's').fields } as Plan; fits(w, p, 17 * 60); expect(p.blocks.some((b) => b.activity === 'sport')).toBe(false); expect(p.blocks.length).toBeGreaterThan(0);
  });
  it('one training a day, even when only the heart was worked', () => {
    // A light walk leaves every muscle fresh: only the rule "one training a day" can stop a second one.
    const at = (sport: string | null) => { const d = student().told(ago(1)).told(TODAY); if (sport) d.block(TODAY, 'sport', 600, { sport, minutes: 25 }); return replan(d.world(13 * 60), 's').fields.blocks.some((b) => b.activity === 'sport'); };
    expect(at(null)).toBe(true); expect(at('walking')).toBe(false);
  });
  // Found on 25 December, played by hand: the day after a dark evening was graded 6 out of 20, for 30 minutes of physics.
  it('the day after a dark evening: no work, no grade, kind words; but 30 minutes when the exam is tomorrow', () => {
    const work = (w: World) => planOf(w).blocks.filter((b) => !b.rest && b.agent !== 'life').length;
    expect(work(student().told(ago(1), { distress: true }).world())).toBe(0);
    const near = student().told(ago(1), { distress: true }).put('exam', 'x', { subject: 'maths', title: 'Test', day: addDays(TODAY, 1), start: 600, coefficient: 2 }).world(); expect(planOf(near).blocks.filter((b) => b.activity === 'study').reduce((s, b) => s + minutesOf(b), 0)).toBeLessThanOrEqual(30);
    const r = dayReport(student().told(ago(1), { distress: true }).told(TODAY).world(), TODAY, null); expect(r.result).toEqual({ grade: null, why: 'after-distress' }); expect(r.problem).toBe(''); expect(r.codes.win).toBe('win/after');
    // Nobody counts bad habits with somebody who comes back from a night like that.
    const w = student().told(ago(1), { distress: true }).told(TODAY).world(); expect(questionsFor(w, TODAY, understand([{ text: 'a bit better. walked 1h', writtenAt: 1300 }], EMPTY_CONTEXT))).toEqual([]);
    expect(dayReport(student().told(ago(2), { distress: true }).told(TODAY).world(), TODAY, null).result.why).not.toBe('after-distress');
  });
  it('ill or in distress: almost nothing', () => { for (const f of [{ sick: true }, { distress: true }]) { const w = student().told(ago(1), f).world(), p = planOf(w); expect(p.light).toBe(true); expect(p.blocks.filter((b) => !b.rest && b.agent !== 'life').reduce((s, b) => s + minutesOf(b), 0)).toBeLessThanOrEqual(30); expect(p.blocks.some((b) => b.activity === 'sport' && !b.rest)).toBe(false); } });
  it('after being ill, a gentle restart, then normal days again', () => {
    // Ill for `ill` days, until `gap` days ago. After that, days I told or not.
    const at = (ill: number, gap: number, told: boolean) => { const d = student(); for (let i = 1; i < gap; i++) d.told(ago(i), { told }); for (let i = gap; i < gap + ill; i++) d.told(ago(i), { sick: true }); return d.world(); };
    const work = (w: World) => planOf(w).blocks.filter((b) => !b.rest && b.agent !== 'life').reduce((s, b) => s + minutesOf(b), 0), sport = (w: World) => planOf(w).blocks.filter((b) => !b.rest && b.activity === 'sport').reduce((s, b) => s + minutesOf(b), 0);
    // Somebody who works a lot: a normal day is long, the same day after a fever is short.
    const hard = (ill: number) => { const d = student(); for (let i = 1; i <= 30; i++) { const sick = i >= 2 && i < 2 + ill; d.told(ago(i), { sick }); if (!sick) for (const [k, subject] of (['maths', 'physics', 'cs'] as const).entries()) d.block(ago(i), 'study', 540 + k * 150, { subject, minutes: 110 }); } return work(d.world()); };
    expect(hard(0)).toBeGreaterThan(200); expect(hard(2)).toBeGreaterThan(30); expect(hard(2)).toBeLessThanOrEqual(150);
    for (const w of [at(3, 2, true), at(3, 3, true)]) { expect(planOf(w).light).toBe(false); expect(work(w)).toBeGreaterThan(30); expect(work(w)).toBeLessThanOrEqual(150); expect(sport(w)).toBeLessThanOrEqual(30); }
    // One ill day brings one easy day, the light one. Long ago is over.
    expect(easing(at(1, 2, true), TODAY)).toBeNull(); expect(easing(at(5, 4, true), TODAY)).toBeNull(); expect(easing(student().world(), TODAY)).toBeNull();
    // No news since I said I was ill: probably still ill, for a few days only.
    expect(easing(at(1, 3, false), TODAY)).toEqual({ since: 3, heard: false }); expect(easing(at(1, 5, false), TODAY)).toBeNull();
    expect(conditionsFor(at(1, 3, false), TODAY).find((c) => c.code === 'sick/easy')?.why).toMatch(/no news/);
  });
  it('never takes sleep: bedtime is my target or earlier', () => { for (const wake of [360, 450, 600]) { const d = student().put('profile', 'me', { wake }).put('classBlock', 'c', { weekday: 5, start: 480, end: 600 }), w = d.world(), b = bedtime(w, TODAY).bed; expect(b).toBeLessThanOrEqual(w.me.bed); expect(b).toBeGreaterThanOrEqual(1230); } });
  it('a list I never follow gets shorter, a list I finish does not', () => {
    const plan: Omit<Plan, 'key' | 'day' | 'basis' | 'changed'> = { blocks: [{ start: 1000, end: 1090, agent: 'job', title: 'Maths', activity: 'study', subject: 'maths', sport: null, business: null, part: null, action: '', concepts: [], weight: 10, rest: false }], advice: [], conditions: [], bed: 1380, light: false, madeAt: 0 };
    const things = (minutes: number) => { const d = student(); for (let i = 1; i <= 21; i++) { d.put('plan', ago(i), { ...plan, day: ago(i) }).told(ago(i)); if (minutes) d.block(ago(i), 'study', 800, { subject: 'maths', minutes }); } return planOf(d.world()).blocks.filter((b) => !b.rest).length; };
    expect(thingsFor(null)).toBe(7); expect(thingsFor(1)).toBe(7); expect(thingsFor(0)).toBe(3); expect(things(120)).toBeGreaterThan(3); expect(thingsFor(0.5)).toBe(5);
  });
  it('three things at most, and still the free time that Zeus ordered', () => {
    const d = new Desk().usual(0).put('business', 'shop', { title: 'Tutoring', type: 'service', status: 'active', budget: 5000 }); for (const [k, subject] of (['maths', 'physics', 'chemistry', 'cs'] as const).entries()) d.put('exam', subject, { subject, title: 'Test', day: addDays(TODAY, 4 + k), start: 600 });
    for (let i = 1; i <= 21; i++) d.told(ago(i)).put('plan', ago(i), { day: ago(i), madeAt: 0, blocks: [{ start: 1000, end: 1090, agent: 'job', title: 'Maths', activity: 'study', subject: 'maths', sport: null, business: null, part: null, action: '', concepts: [], weight: 10, rest: false }], advice: [], conditions: [], bed: 1380, light: false });
    const w = d.world(), p = planOf(w), order = conditionsFor(w, TODAY).find((c) => c.agent === 'life' && c.kind === 'minMinutes')!; expect(order).toBeDefined();
    expect(p.blocks.filter((b) => !b.rest).length).toBeLessThanOrEqual(3); expect(p.blocks.filter((b) => b.agent === 'life').reduce((x, b) => x + b.end - b.start, 0)).toBeGreaterThanOrEqual(order.params.minutes! - 5);
  });
  it('short nights: seen the evening before, when the coming night is still unknown', () => {
    // Two nights of 5 hours, told. Tomorrow is planned tonight: rest, no late work, earlier to bed.
    const tired = (hours: number, nights: number) => { const d = student(); for (let i = 0; i <= nights; i++) d.told(ago(i), { wake: 450, bed: i === 0 ? 1380 : 450 + 1440 - hours * 60 }); return d.world(23 * 60); }, eve = addDays(TODAY, 1), codes = (w: World) => conditionsFor(w, eve).map((c) => c.code);
    expect(codes(tired(5, 2))).toEqual(expect.arrayContaining(['short-nights', 'short-nights/evening'])); expect(conditionsFor(tired(5, 1), eve).filter((c) => c.code === 'short-night/evening').map((c) => c.agent).sort()).toEqual(['hercules', 'job', 'money']); expect(codes(tired(8, 2)).filter((c) => c.startsWith('short'))).toEqual([]);
    expect(bedtime(tired(5, 2), eve).bed).toBeLessThan(bedtime(tired(8, 2), eve).bed);
  });
  it('the word of the evening is kept, until something changes', () => {
    const d = student(), eve = addDays(TODAY, 1), night = d.world(300, eve), given = planDay(night, eve, 's'); d.put('plan', eve, given.fields);
    expect(morningPlan(d.world(450, eve), eve, 's')).toBeNull(); d.put('fixedEvent', 'new', { day: eve, start: 600, end: 700, title: 'Doctor' }); expect(morningPlan(d.world(450, eve), eve, 's')).not.toBeNull();
  });
  it('what is written is what is read back', () => { const d = student(), p = planDay(d.world(), TODAY, 's').fields; d.put('plan', TODAY, p); expect(d.world().plans.get(TODAY)).toEqual({ key: TODAY, ...p }); });
});

describe('a new exam', () => {
  /** Four subjects known the same way, so only the exam can make a difference. */
  const four = (): Desk => { const d = new Desk().usual(28); for (const s of ['maths', 'physics', 'chemistry', 'cs'] as const) for (let i = 0; i < 6; i++) d.put('concept', `${s}-${i}`, { subject: s, title: `Topic ${i}`, importance: 3, difficulty: 3, hours: 4, since: ago(20 - i) }); return d; };
  const worth = (d: Desk, s: string): number => { const p = job.propose(d.world(), [], 's').find((x) => x.id === `job/${s}`); return p ? valueAt(p, 60) : 0; };
  it('brings its subject forward, whatever the distance, and never behind a subject without any exam', () => {
    const before = four(), usual = worth(before, 'physics');
    for (const days of [1, 2, 3, 5, 8, 12, 20, 30]) {
      const d = four().put('exam', 'x', { subject: 'physics', day: addDays(TODAY, days), start: 480, title: 'Test', coefficient: 1 }), mine = worth(d, 'physics');
      expect(mine, `in ${days} days: more than before`).toBeGreaterThan(0.9 * usual); for (const other of ['maths', 'chemistry', 'cs']) expect(mine, `in ${days} days: before ${other}`).toBeGreaterThan(worth(d, other));
    }
  });
});
describe('coefficients', () => {
  const value = (maths: number, physics: number, more: Partial<Record<'maths' | 'physics', number>> = {}) => {
    const d = new Desk().usual(10); for (const s of ['maths', 'physics'] as const) { d.put('exam', `new-${s}`, { subject: s, title: 'Test', day: addDays(TODAY, 8), start: 600, coefficient: s === 'maths' ? maths : physics }); if (more[s]) d.put('subject', s, { subject: s, target: 14, coefficient: more[s] }); }
    const w = d.world(), l = job.propose(w, conditionsFor(w, TODAY), 's'), of = (s: string) => l.find((p) => p.id === `job/${s}`)!.value.map(([, v]) => Number(v.toFixed(3))); return { maths: of('maths'), physics: of('physics') };
  };
  it('only compare exams with each other: 3 and 2 say the same as 6 and 4', () => { expect(value(6, 4)).toEqual(value(3, 2)); });
  it('all exams at 3 leave room for a second half hour', () => { const { maths } = value(3, 3), plain = value(1, 1).maths; expect(maths).toEqual(plain); });
  it('a subject that counts more gets more', () => { expect(value(1, 1, { maths: 3 }).maths[0]!).toBeGreaterThan(value(1, 1).maths[0]!); expect(value(3, 1).maths[0]!).toBeGreaterThan(value(1, 1).maths[0]!); });
});
describe('words', () => {
  it('tomorrow is said differently', () => {
    const data = { subject: 'Maths', what: 'Maths', muscles: 'Back', sport: 'Gym', readiness: 80, days: '3 days', left: '4 h', usual: '40 min', business: 'Tutoring', action: 'flyers', chance: '40%', time: '18:00', n: '4 things', points: '2.0', minutes: '1 h', task: 'Sheet', done: '1 h', step: 'Call', idea: 'Lessons', why: 'Cheap', channel: 'flyers', text: 'Stop.', value: '60 kg', title: 'Sea', dream: 'Sea', hours: '3 h', perHour: '€9', forgotten: '30%', grade: '12.0', target: '14.0', wanted: '4 h' };
    for (const [code, lines] of Object.entries(LINES)) { expect(lines.length, code).toBeGreaterThanOrEqual(3); let before = ''; for (let i = 0; i < 12; i++) { const now = say(code, data, addDays(TODAY, i)); expect(now, code).not.toBe(before); expect(now, code).not.toMatch(bad); before = now; } }
  });
  it('never "everything is done" next to something not done', () => {
    const block = (start: number, subject: 'maths' | 'cs', weight: number) => ({ start, end: start + 60, agent: 'job' as const, title: subject, activity: 'study' as const, subject, sport: null, business: null, part: null, action: '', concepts: [], weight, rest: false }), d = student();
    d.put('plan', ago(1), { day: ago(1), madeAt: 0, blocks: [block(840, 'maths', 95), block(960, 'cs', 5)], advice: [], conditions: [], bed: 1380, light: false }).told(ago(1)).block(ago(1), 'study', 840, { subject: 'maths', minutes: 60 }).block(ago(1), 'study', 1000, { subject: 'chemistry', minutes: 200 });
    const r = dayReport(d.world(), ago(1), null); expect(r.problem).toMatch(/cs/i); expect(r.codes.win).not.toBe('win/all');
  });
  it('six days before an exam, the order is the exam, even beside a heavier run; and no business idea that week', () => {
    const line = (start: number, title: string, weight: number, agent: 'job' | 'hercules', subject: string | null) => ({ start, end: start + 30, title, weight, agent, rest: false, activity: 'study', subject, sport: null, business: null, part: null, action: '' }) as never;
    const d = new Desk().usual(20).told(ago(1)), order = (x: Desk) => dayReport(x.world(), ago(1), { blocks: [line(930, 'Maths', 10, 'job', 'maths'), line(1035, 'Running', 30, 'hercules', null)], bed: 1380 } as never).order, ideas = (x: Desk) => { const w = x.world(); return money.propose(w, [], 's').filter((p) => p.id === 'money/idea').length; };
    expect(order(d)).toContain('Running'); expect(ideas(d)).toBe(1);
    d.put('exam', 'soon', { subject: 'maths', title: 'Test', day: addDays(TODAY, 6), start: 600, coefficient: 1 }); expect(order(d)).toContain('Maths');
    const young = new Desk().me().put('exam', 'soon', { subject: 'maths', title: 'Test', day: addDays(TODAY, 6), start: 600, coefficient: 1 }).told(ago(1)); expect(ideas(young)).toBe(0);
  });
  it('the order of tomorrow is what counts most, not what comes first', () => {
    const line = (start: number, title: string, weight: number, agent: 'job' | 'money' | 'life') => ({ start, end: start + 30, title, weight, agent, rest: false, activity: 'study', subject: null, sport: null, business: null, part: null, action: '' }) as never;
    const world = new Desk().usual(10).told(ago(1)).world(), order = (...blocks: never[]) => dayReport(world, ago(1), { blocks, bed: 1380 } as never).order;
    expect(order(line(915, 'New idea', 6, 'money'), line(930, 'Maths: limits', 30, 'job'), line(1200, 'See a friend', 90, 'life'))).toContain('Maths: limits. 15:30');
    expect(order(line(915, 'Maths: limits', 30, 'job'), line(930, 'New idea', 6, 'money'))).toContain('Maths: limits. 15:15'); expect(order(line(1200, 'See a friend', 9, 'life'))).toContain('See a friend');
  });
  it('a first month: nobody is blamed for the days before the first one, but holes are said', () => {
    const says = (...days: number[]) => { const d = new Desk().me(); for (const i of days) d.told(ago(i)); return monthReport(d.world(), TODAY, 's').decision; };
    expect(says(4, 3, 2, 1)).toMatchObject({ code: 'start' }); expect(says(4, 3, 2, 1).text).not.toMatch(/only/i); expect(says(1).text).toContain('1 day told'); expect(says(20, 12, 3)).toMatchObject({ code: 'tell' }); expect(says(29, 28, 27)).toMatchObject({ code: 'tell' });
  });
  it('a low day: what I did all the same is said first, and never "win all"', () => {
    const d = new Desk().usual(10).told(ago(1)); d.put('plan', ago(1), { ...planDay(d.world(480, ago(1)), ago(1), 's').fields }); const b = d.world().plans.get(ago(1))!.blocks.find((x) => x.activity === 'study')!;
    d.put('block', `${ago(1)}/z`, { day: ago(1), start: b.start, end: b.end, activity: 'study', subject: b.subject, title: 'x' }).put('block', `${ago(1)}/y`, { day: ago(1), start: 1200, end: 1260, activity: 'scrolling', title: 'x' });
    expect(dayReport(d.world(), ago(1), null).codes.win).toBe('win/task'); d.put('mood', ago(1), { day: ago(1), value: 2 }); expect(dayReport(d.world(), ago(1), null).codes.win).toBe('win/brave');
  });
  it('the same lost thing has one number, in the sentence and in the drawing', () => {
    const steps: Step[] = [{ kind: 'task', label: 'New idea: Exam groups for students', agent: 'money', points: -3.7 }, { kind: 'advice', label: 'New idea: Exam groups for students', agent: 'money', points: -0.6 }, { kind: 'task', label: 'Physics', agent: 'job', points: -3.2 }, { kind: 'habit', label: 'scrolling', agent: null, points: -3.2 }];
    const l = together(steps); expect(l.map((s) => [s.label, Number(s.points.toFixed(1))])).toEqual([['New idea', -4.3], ['Physics', -3.2], ['scrolling', -3.2]]); expect(steps[0]!.points).toBe(-3.7);
  });
  it('Zeus never speaks of a past I did not tell', () => {
    const words = (d: Desk): string => Object.values(MINDS).flatMap((m) => m.propose(d.world(), [], 's')).map((p) => `${p.reason.code} ${say(p.reason.code, p.reason.data, TODAY)}`).join(' | '), past = /without|silent|waited|nothing|No training/i;
    const first = new Desk().me().put('mySport', 'gym', { sport: 'gym' }).put('exam', 'm', { subject: 'maths', title: 'Test', day: addDays(TODAY, 9), start: 600 }); expect(words(first)).toContain('hercules/start'); expect(words(first)).toContain('job/start'); expect(words(first)).not.toMatch(past);
    // Three days told in the week: still not enough to say "7 days without sport".
    for (const i of [6, 3, 1]) first.told(ago(i)); expect(words(first)).not.toMatch(past);
    for (const i of [5, 4]) first.told(ago(i)); expect(words(first)).toContain('hercules/none'); expect(words(first)).toContain('job/again');
    // Known since four days, one gym session: a muscle that never worked is not "28 days without work".
    const four = new Desk().me().put('mySport', 'gym', { sport: 'gym' }); for (const i of [4, 3, 2, 1]) four.told(ago(i)); four.block(ago(3), 'sport', 1000, { sport: 'gym', details: { session: 'pull' } });
    const said = hercules.propose(four.world(), [], 's').filter((p) => p.reason.code === 'hercules/muscles').map((p) => Number.parseInt(String(p.reason.data.days))); expect(said.length).toBeGreaterThan(0); for (const n of said) expect(n).toBeLessThanOrEqual(4);
  });
  it('Job announces no grade to someone it just met', () => {
    const d = new Desk().me().put('exam', 'm', { subject: 'maths', title: 'Test', day: addDays(TODAY, 8), start: 600 }), say1 = () => { const w = d.world(); return { v: verdict(w, 's').subjects.find((x) => x.subject === 'maths')!, r: job.assess(w, { from: ago(6), until: TODAY }, 's') }; };
    let x = say1(); expect(x.v).toMatchObject({ status: 'new', forecast: null, need: 0 }); expect(x.r.advice).toMatch(/Maths exam in 8 days. Give me the lessons/); expect(JSON.stringify(x.r.evidence)).not.toContain('expected');
    d.put('concept', 'lim', { subject: 'maths', title: 'Limits', importance: 3, difficulty: 3 }); expect(say1().r.advice).toMatch(/Tell me a week/);
    for (let i = 7; i >= 1; i--) d.told(ago(i)); x = say1(); expect(x.v.forecast).not.toBeNull(); expect(x.v.status).not.toBe('new');
    // A real grade is enough to know me, even without a week told.
    const e = new Desk().me().put('exam', 'm', { subject: 'maths', title: 'Test', day: addDays(TODAY, 8), start: 600 }).put('exam', 'old', { subject: 'maths', title: 'Old', day: ago(3), start: 600, grade: 11 }); expect(verdict(e.world(), 's').subjects.find((y) => y.subject === 'maths')!.forecast).not.toBeNull();
  });
  it('a new sentence starts with a capital letter', () => { for (let i = 0; i < 6; i++) expect(say('money/earns', { business: 'logo design', perHour: '€3', action: 'asking friends', chance: '50%' }, addDays(TODAY, i))).not.toMatch(/[.!?] [a-z]/); });
  it('the month never says "change nothing" when the grades are low', () => {
    const month = (slips: Record<string, number>, minutes: number) => { const d = new Desk().usual(40); for (let i = 1; i <= 35; i++) { d.told(ago(i), { slips }).block(ago(i), 'study', 1000, { subject: 'maths', minutes }).put('plan', ago(i), { day: ago(i), madeAt: 0, blocks: [{ start: 1000, end: 1090, agent: 'job', title: 'Maths', activity: 'study', subject: 'maths', sport: null, business: null, part: null, action: '', concepts: [], weight: 10, rest: false }], advice: [], conditions: [], bed: 1380, light: false }); } return monthReport(d.world(), ago(1), 's').decision; };
    expect(month({ scrolling: 3 }, 90)).toMatchObject({ code: 'habit', text: expect.stringContaining('Scrolling: 21 times a week') });
    for (const [slips, minutes] of [[{ scrolling: 3 }, 90], [{}, 10]] as const) expect(month(slips as Record<string, number>, minutes).code).not.toBe('continue');
  });
  it('the arrow of the month says the same thing as its sentence', () => {
    const month = (start: number, step: number) => { const d = new Desk().usual(40); for (let i = 40; i >= 1; i -= 2) d.told(ago(i)).block(ago(i), 'sport', 1080, { minutes: 30, sport: 'running', details: { km: String(Math.round((start + step * (40 - i)) * 100) / 100) } }); return monthReport(d.world(), ago(1), 's'); };
    const slower = month(6, -0.03), faster = month(5, 0.03); expect(slower.progress.hercules).toMatch(/-\d/); expect(slower.trend.hercules).toBe('down'); expect(faster.progress.hercules).toMatch(/\+\d/); expect(faster.trend.hercules).toBe('up');
    const money = (old: number, now: number) => { const d = new Desk().usual(70).put('moneyEntry', 'a', { day: ago(45), type: 'revenue', cents: old, business: null }).put('moneyEntry', 'b', { day: ago(5), type: 'revenue', cents: now, business: null }); return monthReport(d.world(), ago(1), 's').trend.money; };
    expect(money(10000, 2000)).toBe('down'); expect(money(2000, 10000)).toBe('up');
  });
  it('one hour of study in a week is never "0 min a day"', () => { const d = new Desk().me(); for (let i = 1; i <= 7; i++) d.told(ago(i)); d.block(ago(3), 'study', 1000, { subject: 'maths', minutes: 70 }); expect(job.assess(d.world(), { from: ago(7), until: ago(1) }, 's').evidence.find((e) => e.label === 'Study per day')!.value).toBe(10); });
  it('no exam in sight: what I do is enough only if my grades say so', () => {
    const text = (grade: number | null) => { const d = new Desk().usual(30); if (grade !== null) d.put('exam', 'old', { subject: 'maths', title: 'Test', day: ago(12), start: 600, grade }).put('subject', 'maths', { subject: 'maths', target: 15 }); return quiet(d.world(), 14); };
    expect(text(8)).toMatch(/Maths: 8\/20, you want 15.*not enough/); expect(text(17)).not.toMatch(/not enough|hold/); expect(text(null)).toMatch(/Half an hour/);
    const d = new Desk().usual(30).put('exam', 'old', { subject: 'maths', title: 'Test', day: ago(12), start: 600, grade: 17 }).put('subject', 'maths', { subject: 'maths', target: 15 }); expect(quiet(d.world(), 90)).toMatch(/1 h 30 a day, and your grades hold/);
  });
  it('a report also holds with missing days', () => {
    for (const holes of [[], [2, 3], [1, 2, 3, 4, 5, 6, 7], [1, 4, 6, 9, 10, 11, 12, 15, 20]]) {
      const d = new Desk().usual(40); for (let i = 1; i <= 35; i++) d.put('plan', ago(i), { day: ago(i), madeAt: 0, blocks: [{ start: 1000, end: 1090, agent: 'job', title: 'Maths', activity: 'study', subject: 'maths', sport: null, business: null, part: null, action: '', concepts: [], weight: 10, rest: false }], advice: [], conditions: [], bed: 1380, light: false });
      for (const h of holes) d.put('dayFacts', ago(h), { told: false });
      const w = d.world(), week = weekReport(w, ago(1), 's'), gone = holes.filter((h) => h <= 7).length, month = monthReport(w, ago(1), 's');
      expect(week.missing).toBe(gone); expect(week.grades.filter((g) => g === null).length).toBe(gone); if (gone) expect(week.lines.join(' ')).toContain(`${gone} day`); if (gone === 7) { expect(week.average).toBeNull(); expect(week.lines[0]).toBe('No grade this week.'); }
      expect(month.missing).toBe(holes.length); for (const t of [...week.lines, ...Object.values(week.verdicts).map((v) => v.advice), month.decision.text, ...month.records, ...Object.values(month.progress)]) expect(t).not.toMatch(bad);
      expect(dayReport(w, ago(1), null).result.grade === null).toBe(holes.includes(1));
    }
  });
  it('a pain told again: the week shows its new end, once', () => {
    const d = new Desk().usual(3), put = (n: number, why: string) => d.put('plan', ago(n), { ...planDay(d.world(300, ago(n)), ago(n), 's').fields, conditions: [{ agent: 'hercules', kind: 'forbidTag', params: { tag: 'muscle:chest' }, from: ago(3), until: ago(0), rank: 1, code: 'pain', data: { why } }] } as never);
    put(2, 'until 19'); put(1, 'until 20'); expect(weekReport(d.world(), TODAY, 's').conditions.map((c) => c.why)).toEqual(['until 20']);
  });
  it('"exam tomorrow", decided on Tuesday, is not said on Sunday any more', () => {
    const d = new Desk().usual(3), put = (n: number, until: string, code: string) => d.put('plan', ago(n), { ...planDay(d.world(300, ago(n)), ago(n), 's').fields, conditions: [{ agent: 'hercules', kind: 'maxMinutes', params: { minutes: 45 }, from: ago(3), until, rank: 1, code, data: { why: code } }] } as never);
    put(2, ago(2), 'exam/sport'); put(1, ago(0), 'pain'); expect(weekReport(d.world(), TODAY, 's').conditions.map((c) => c.why)).toEqual(['pain']);
  });
  it('the first week: the days before I started are not days I forgot', () => {
    const w = new Desk().usual(3).world(), week = weekReport(w, ago(1), 's'); expect(week.grades.length).toBe(7); expect(week.missing).toBe(0); expect(week.lines.join(' ')).not.toMatch(/not told/);
    const d = new Desk().usual(5); d.put('dayFacts', ago(2), { told: false }); expect(weekReport(d.world(), ago(1), 's').missing).toBe(1);
  });
  it('in bed at 1:00: the morning after is for sleeping, and nothing is planned before I had my hours', () => {
    const first = (bed: number | null) => { const d = student().told(ago(1), { bed }); const w = d.world(300); return Math.min(...planDay(w, TODAY, 's').fields.blocks.map((b) => b.start)); };
    for (const bed of [1500, 1560, 1620]) expect(first(bed)).toBeGreaterThanOrEqual(Math.min(720, bed - 1440 + 480) + 30);
    expect(first(1380)).toBe(first(null)); // in time: nothing changes
  });
  it('no bedtime told, but I was out until 1:30, or I write at 1:30: the morning after is for sleeping too', () => {
    const first = (w: ReturnType<Desk['world']>) => Math.min(...planDay(w, TODAY, 's').fields.blocks.map((b) => b.start)), calm = first(student().told(ago(1), { bed: null }).world(300));
    expect(first(student().told(ago(1), { bed: null }).block(ago(1), 'social', 1200, { minutes: 330 }).world(300))).toBeGreaterThanOrEqual(1530 - 1440 + 480 + 30);
    expect(first(student().told(ago(1), { bed: null }).world(1530, ago(1)))).toBeGreaterThanOrEqual(1530 - 1440 + 480 + 30);
    expect(first(student().told(ago(1), { bed: null }).world(1290, ago(1)))).toBe(calm); // told at 21:30: nothing changes
  });
  it('no sentence shows a date the way a computer writes it', () => {
    const d = student().told(ago(1), { pains: ['shoulder'] }).put('business', 'b', { title: 'Stickers', type: 'product', status: 'active' }).block(ago(2), 'business', 400, { minutes: 1000, business: 'b' }), w = d.world();
    const words = [...conditionsFor(w, TODAY).map((c) => c.why), ...doubts(w).map((x) => x.text)]; expect(words.join(' ')).toMatch(/until \d+ [A-Z][a-z]+/); for (const x of words) expect(x).not.toMatch(/\d{4}-\d\d-\d\d/);
  });
  it('distress: no grade, no order, a number to call', () => { const d = student().told(TODAY, { distress: true }), r = dayReport(d.world(), TODAY, null); expect(r.result.grade).toBeNull(); expect(r.calm).toBe(CALM); expect(CALM.join(' ')).toMatch(/3114/); expect(r.win + r.problem + r.order).toBe(''); });
});

describe('notifications', () => {
  it('at most 4 a day, never in class or at night, each with a length', () => {
    const d = student().put('classBlock', 'c1', { weekday: 4, start: 480, end: 720 }).put('classBlock', 'c2', { weekday: 5, start: 600, end: 960 }), w = d.world(300), all = prepare(w, 's'); expect(all.length).toBeGreaterThan(7);
    for (let i = 0; i < 7; i++) { const day = addDays(TODAY, i), l = all.filter((n) => n.day === day); expect(l.length).toBeLessThanOrEqual(MOST); for (const n of l) { expect(n.minute).toBeGreaterThan(360); expect(n.minute).toBeLessThan(w.me.bed); for (const c of w.classesOn(day)) expect(n.minute < c.start || n.minute >= c.end).toBe(true); expect(`${n.title} ${n.body}`).toMatch(/\d ?(min|h)\b/); expect(n.body).not.toMatch(bad); } }
  });
  it('a day with eight things still brings 4 notifications, none when a class has just started', () => {
    const d = student().put('classBlock', 'c1', { weekday: 4, start: 480, end: 700 }), w = d.world(300), base = planOf(w), thing = (start: number, i: number) => ({ ...base.blocks[0]!, title: `Thing ${i}`, agent: 'job' as const, activity: 'study' as const, subject: 'maths' as const, rest: false, start, end: start + 45 });
    const plan = (starts: number[]): Plan => ({ ...base, light: false, blocks: starts.map(thing), advice: starts.map((_, i) => ({ agent: 'job' as const, title: `Thing ${i}`, priority: 5, activity: 'study' as const, subject: 'maths' as const, sport: null, minutes: 45, code: base.advice[0]!.code, data: base.advice[0]!.data })) });
    expect(noticesOf(w, TODAY, plan([720, 780, 840, 900, 960, 1020, 1080, 1140]))).toHaveLength(4);
    // Class until 11:40, work at 11:42: the phone would ring at 11:37, in class.
    expect(noticesOf(w, TODAY, plan([702])).some((n) => n.code === 'task')).toBe(false); expect(noticesOf(w, TODAY, plan([706])).some((n) => n.code === 'task')).toBe(true);
  });
  it('done already: cancelled', () => {
    const d = student(), w = d.world(300), p = planOf(w), n = noticesOf(w, TODAY, p).find((x) => x.about)!; expect(useful(w, n)).toBe(true);
    const b = p.blocks.find((x) => x.start === n.minute + 5)!; d.told(TODAY, { bed: null }).block(TODAY, b.activity, 460, { minutes: minutesOf(b), subject: b.subject, sport: b.sport }); expect(useful(d.world(400), n)).toBe(false);
  });
  it('on a light day after an illness, the one message never denies the plan', () => {
    const w = student().world(300), p = planOf(w), task = { ...p.blocks.find((b) => !b.rest)! }, body = (blocks: Plan['blocks']) => noticesOf(w, TODAY, { ...p, light: true, blocks }).map((n) => n.body);
    expect(body([])).toEqual(['All day. Nothing else is asked. You were not well.']); expect(body([task])).toHaveLength(1); expect(body([task])[0]).toMatch(/^You were not well\. Only (\d+ min|\d+ h( \d+)?) is planned, and it can wait\.$/);
  });
});
describe('a month with three illnesses', () => {
  /** Healthy weeks of 4 hours a day, then ill again and again. Many ill days are never told. */
  const month = (sickDays: number[], silent: number[]) => { const d = student(0); for (let i = 75; i >= 1; i--) { const day = ago(i), sick = sickDays.includes(i); if (silent.includes(i)) continue; d.told(day, { sick }); if (!sick) d.block(day, 'study', 900, { minutes: i > 28 ? 240 : 160, subject: 'physics' }); } return d.world(); };
  const bad = [26, 25, 24, 18, 17, 9, 8], quiet = [23, 22, 21, 16, 15, 14, 13, 7, 6, 5];
  it('the days of illness I did not tell count as nothing done, 4 at most, and old healthy weeks no longer count', () => {
    const l = lately(month(bad, quiet), TODAY); expect(l).toHaveLength(28); expect(l.filter((m) => m === 0)).toHaveLength(17); expect(Math.max(...l)).toBeLessThan(240);
    const lost = lately(month([20], [19, 18, 17, 16, 15, 14, 13]), TODAY); expect(lost.filter((m) => m === 0)).toHaveLength(5); expect(lost).toHaveLength(25);
  });
  it('small steps: long days on my own business do not make a wall of study I never touch; the ask grows with what I do of the plan', () => {
    const life = (study: number, exam?: number) => { const d = new Desk(); if (exam) d.put('exam', 'p', { subject: 'physics', title: 'Test', day: addDays(TODAY, exam), start: 600 }); for (let i = 1; i <= 16; i++) { const day = ago(i); d.told(day).put('plan', day, { day, madeAt: 0, blocks: [{ start: 900, end: 1170, agent: 'job', title: 'Maths', activity: 'study', subject: 'maths', sport: null, business: null, part: null, action: "", concepts: [], weight: 50, rest: false }], advice: [], conditions: [] });
      d.put('block', `${day}/b`, { day, start: 540, end: 540 + 360 - study, activity: 'business', title: 'x' }); if (study) d.put('block', `${day}/s`, { day, start: 900, end: 900 + study, activity: 'study', subject: 'maths', title: 'x' }); } return capacity(d.world(), TODAY).minutes; };
    expect(life(0)).toBeLessThanOrEqual(75); expect(life(30)).toBeGreaterThan(life(0) + 40); expect(life(150)).toBeGreaterThan(200);
    expect(life(0, 3), 'one more hour in the week of an exam').toBe(life(0) + 60); expect(life(0, 12), 'not twelve days before').toBe(life(0));
  });
  it('telling one day in two: the silent days count a little, so the ask stays careful', () => {
    const life = (every: number) => { const d = new Desk().me(); for (let i = 41; i >= 1; i--) if (i % every === 0 || i === 1) d.told(ago(i)).block(ago(i), 'study', 800, { minutes: 60 + 40 * (Math.floor(i / 3) % 7), subject: 'maths' }); return capacity(d.world(), TODAY).minutes; };
    expect(life(3)).toBeLessThan(0.85 * life(1)); expect(life(3)).toBeGreaterThan(90);
  });
  it('never close to twice what I really managed: 150 minutes at most', () => { const w = month(bad, quiet); expect(capacity(w, TODAY).minutes).toBeLessThanOrEqual(120); const work = planDay(w, TODAY, 's').fields.blocks.filter((b) => !b.rest && ['study', 'anki', 'sport', 'business'].includes(b.activity)).reduce((s, b) => s + minutesOf(b), 0); expect(work).toBeLessThanOrEqual(150); });
  it('hardly any news for a month: 2 hours at most until I am back; a new person is not a silent one', () => {
    const plan = (d: Desk, i: number) => d.put('plan', ago(i), { day: ago(i), madeAt: 0, blocks: [], advice: [], conditions: [] });
    // Busy days of 5 hours, long ago, and then only a few days told.
    const life = (lately: number[], since = 60) => { const d = new Desk().me(); for (let i = since; i >= 1; i--) { plan(d, i); if (i > 28 || lately.includes(i)) d.told(ago(i)).block(ago(i), 'study', 800, { minutes: 300, subject: 'maths' }); } return capacity(d.world(), TODAY).minutes; };
    expect(life([20, 11, 4])).toBeLessThanOrEqual(120); expect(life([])).toBeLessThanOrEqual(120); expect(life([20, 16, 11, 7, 4]), 'five days told: back to my usual').toBeGreaterThan(160); expect(life([5, 3], 6), 'a new person').toBeGreaterThan(120);
  });
  it('almost no day told lately: what I told before still counts', () => { const l = lately(month([], Array.from({ length: 26 }, (_, i) => i + 1)), TODAY); expect(l).toHaveLength(28); expect(Math.max(...l)).toBeGreaterThanOrEqual(240); });
});
describe('questions', () => {
  it('never more than 3 in one evening', () => {
    const texts = ['slept badly', 'maths from 5 to 6', 'gym 6 to 7, maths 1h', 'did nothing', 'physics 2h, chilled'];
    for (const t of texts) for (const two of [true, false]) { const d = student(); if (two) d.put('exam', 'p', { subject: 'physics', title: 'Test', day: addDays(TODAY, 12), start: 600 }); d.save([change('plan', TODAY, planDay(d.world(), TODAY, 's').fields as never) as never]); expect(questionsFor(d.world(1400), TODAY, understand([{ text: t, writtenAt: 1380 }], EMPTY_CONTEXT)).length).toBeLessThanOrEqual(3); }
  });
  it('a bad habit I said I did not have is not asked again', () => {
    const d = student(); d.save([change('plan', TODAY, planDay(d.world(), TODAY, 's').fields as never) as never]); const asked = (text: string) => questionsFor(d.world(1400), TODAY, understand([{ text, writtenAt: 1380 }], EMPTY_CONTEXT)).flatMap((q) => (q.ask === 'habit' ? [q.habit] : []));
    const before = asked('maths 1h'); expect(before.length).toBeGreaterThan(0); const words: Record<string, string> = { scrolling: 'tiktok: 0', 'video-games': 'video games: 0', alcohol: 'alcohol: 0' }; for (const h of before) if (words[h]) expect(asked(`maths 1h\n${words[h]}`)).not.toContain(h); expect(before.some((h) => words[h])).toBe(true);
  });
});
