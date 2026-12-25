// The grade: golden numbers, the example of the specification, the worked days, and what must always be true.
import { existsSync, readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { gradeDay, gradeOf, type GradeInput, doneOf } from '../../src/agents/zeus/grade.ts';
import { confirm } from '../../src/agents/zeus/timetable.ts';
import { World } from '../../src/agents/world.ts';
import { momentOf } from '../../src/core/day.ts';
import { createEvent, type Json } from '../../src/core/log/event.ts';
import { LogState } from '../../src/core/log/state.ts';
import { AGENTS, SUBJECTS, type Severity } from '../../src/core/model/kinds.ts';
import { change, type Change } from '../../src/core/model/read.ts';
import { contextOf } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';
import { DAYS, HABITS_OF_THE_EXAMPLES, type WorkedDay } from '../worked/days.ts';

const DAY = '2026-11-12', TZ = 'Europe/Paris';
/** The whole road: my texts, what Zeus understands, the timetable, the grade. */
function live(d: WorkedDay) {
  const state = new LogState(), now = momentOf(DAY, d.nextMorning ? 33 * 60 : 23 * 60 + 40, TZ);
  const save = (list: Change[]) => list.forEach((c) => state.apply(createEvent({ id: `e${state.size}`, now, tz: TZ, deviceId: 'test', seen: state.seen }, c.kind, 1, c.key, c.fields as Record<string, Json>)));
  const [weightJob, weightHercules, weightMoney, weightLife] = d.weights ?? [0.5, 0.3, 0.2, 0];
  save([change('profile', 'me', { wake: d.wake ?? 480, bed: d.bed ?? 1410, lunch: 750, weightJob, weightHercules, weightMoney, weightLife }) as Change, change('business', 'b1', { title: 'My business', type: 'service' }) as Change,
    ...Object.entries({ ...HABITS_OF_THE_EXAMPLES, ...d.habits }).map(([key, severity]) => change('habit', key, { title: key, severity: severity as Severity }) as Change)]);
  const split = (activity: string, name: string | null) => ({ subject: activity === 'study' || activity === 'anki' ? name as never : null, sport: activity === 'sport' ? name : null });
  if (d.plan.length || d.advice) save([change('plan', DAY, {
    day: DAY, madeAt: now, bed: null, light: false, conditions: [],
    blocks: d.plan.map(([agent, activity, name, minutes, weight = 1, rest]) => ({ start: 600, end: 600 + minutes, agent, title: name ?? activity, activity, ...split(activity, name), business: null, part: null, action: '', concepts: [], weight, rest: rest === 'rest' })),
    advice: (d.advice ?? []).map(([agent, activity, name, minutes, priority]) => ({ agent, title: name ?? activity, priority, activity, ...split(activity, name), minutes, code: '', data: {} })),
  }) as Change]);
  if (d.text.length) save(confirm(state, DAY, understand(d.text.map((text) => ({ text, writtenAt: d.nextMorning ? 33 * 60 : 23 * 60 + 40 })), contextOf(state, DAY))));
  return { state, result: gradeDay(new World(state, now, TZ, DAY), DAY) };
}
function check(d: WorkedDay) {
  const { state, result } = live(d), e = d.expected, story = JSON.stringify(state.all('block').map((b) => [b.fields.get('activity')!.value, b.fields.get('subject')!.value, b.fields.get('sport')!.value, b.fields.get('start')!.value, b.fields.get('end')!.value]));
  if (e.grade === null) { expect(result, story).toEqual({ grade: null, why: e.why }); return; }
  const g = result.grade!;
  expect(g, `${result.why} ${story}`).not.toBeNull();
  if (e.slips) expect(Object.fromEntries(g.slips.map((s) => [s.habit, s.times])), story).toEqual(e.slips);
  for (const [area, c] of Object.entries(e.areas ?? {})) expect(g.areas[area as 'job'], `${area} ${story}`).toBeCloseTo(c, 4);
  expect(Object.keys(g.areas).sort()).toEqual(Object.keys(e.areas ?? g.areas).sort());
  if (e.O !== undefined) expect(g.objectives, story).toBeCloseTo(e.O, 4);
  if (e.A === null) expect(g.advice).toBeNull(); else if (e.A !== undefined) expect(g.advice, story).toBeCloseTo(e.A, 4);
  if (e.R !== undefined) expect(g.result).toBeCloseTo(e.R, 4);
  expect(g.value, story).toBeCloseTo(e.grade, 3);
  expect(20 + g.steps.reduce((s, x) => s + x.points, 0), 'the waterfall ends on the grade').toBeCloseTo(g.value, 9);
}

const simple = (over: Partial<GradeInput>): GradeInput => ({ lines: [{ agent: 'job', title: 'x', activity: 'study', subject: 'maths', minutes: 100, weight: 1, rest: false }], advice: [], done: [{ activity: 'study', subject: 'maths', sport: null, minutes: 100 }], slips: {}, severities: { a: 'minor', b: 'major', c: 'ruins' }, weights: { job: 1, hercules: 0, money: 0, life: 0 }, ...over });
const did = (minutes: number) => ({ done: [{ activity: 'study' as const, subject: 'maths' as const, sport: null, minutes }] });

describe('golden numbers', () => {
  it.each([[100, {}, 20], [100, { c: 1 }, 7], [90, { b: 1 }, 11.7], [80, { a: 2 }, 12.96]])('%s%% done, habits %j: %s', (minutes, slips, grade) => {
    expect(gradeOf(simple({ ...did(minutes), slips })).value).toBeCloseTo(grade, 6);
  });
  it('0.8 with two minor habits is shown as 13.0', () => { expect(gradeOf(simple({ ...did(80), slips: { a: 2 } })).shown).toBe(13); });
});

describe('worked days, from my words to the grade', () => {
  const file = 'Life_tracker_build_prompt_v2.md';
  // The example lives only in the private file: it is read there, never copied here.
  it.skipIf(!existsSync(file))('the example of the specification: 5.0', () => {
    const words = /^> "(.+)"$/m.exec(readFileSync(file, 'utf8'))![1]!;
    const plan: WorkedDay['plan'] = [['money', 'business', null, 30], ['hercules', 'sport', 'gym', 90], ['job', 'study', 'physics', 120], ['job', 'study', 'maths', 150]];
    const advice: WorkedDay['advice'] = [['money', 'business', null, 30, 2], ['hercules', 'sport', 'gym', 90, 3], ['job', 'study', 'physics', 120, 5]];
    const slips = { scrolling: 1, 'late-bed': 1, 'late-wake': 1 };
    const d: WorkedDay = { name: 'spec', text: [words], nextMorning: true, plan, advice, expected: { areas: { money: 0, hercules: 1, job: 0.5 }, R: 0.475, A: 0.3, O: 0.55, slips, grade: 5.00175 } };
    check(d); expect(live(d).result.grade!.shown).toBe(5);
  });
  it('there are at least 25 others', () => { expect(DAYS.length).toBeGreaterThanOrEqual(25); expect(new Set(DAYS.map((d) => d.name)).size).toBe(DAYS.length); });
  it.each(DAYS.map((d) => [d.name, d] as const))('%s', (_, d) => check(d));
});

const maybe = <T>(a: fc.Arbitrary<T>): fc.Arbitrary<T | null> => fc.oneof(a, fc.constant(null));
const thing = fc.record({ activity: fc.constantFrom('study', 'anki', 'sport', 'business', 'hobby', 'social', 'rest', 'nap', 'chores', 'class', 'scrolling' as const), subject: maybe(fc.constantFrom(...SUBJECTS)), sport: maybe(fc.constantFrom('gym', 'running')), minutes: fc.integer({ min: 1, max: 200 }), company: fc.boolean() });
const input: fc.Arbitrary<GradeInput> = fc.record({
  lines: fc.array(fc.record({ agent: fc.constantFrom(...AGENTS), title: fc.constant('t'), activity: fc.constantFrom('study', 'anki', 'sport', 'business', 'hobby', 'rest' as const), subject: maybe(fc.constantFrom(...SUBJECTS)), sport: maybe(fc.constantFrom('gym', 'running')), minutes: fc.integer({ min: 5, max: 180 }), weight: fc.double({ min: 0, max: 10, noNaN: true }), rest: fc.boolean() }), { minLength: 1, maxLength: 7 }),
  advice: fc.array(fc.record({ agent: fc.constantFrom(...AGENTS), title: fc.constant('a'), activity: fc.constantFrom('study', 'sport', 'business', 'hobby', 'rest' as const), subject: maybe(fc.constantFrom(...SUBJECTS)), sport: fc.constant(null), priority: fc.integer({ min: 1, max: 5 }), minutes: maybe(fc.integer({ min: 0, max: 180 })) }), { maxLength: 5 }),
  done: fc.array(thing, { maxLength: 10 }), slips: fc.dictionary(fc.constantFrom('a', 'b', 'c', 'd'), fc.integer({ min: 0, max: 4 })), severities: fc.constant({ a: 'minor', b: 'major', c: 'ruins' } as Record<string, Severity>),
  weights: fc.record({ job: fc.double({ min: 0, max: 1, noNaN: true }), hercules: fc.double({ min: 0, max: 1, noNaN: true }), money: fc.double({ min: 0, max: 1, noNaN: true }), life: fc.double({ min: 0, max: 1, noNaN: true }) }),
});
const times = { numRuns: 2000 };
describe('sport with somebody', () => {
  const line = (activity: 'sport' | 'social', sport: string | null) => ({ agent: activity === 'sport' ? 'hercules' as const : 'life' as const, title: 't', activity, subject: null, sport, minutes: 60, weight: 5, rest: false });
  const value = (lines: ReturnType<typeof line>[], minutes: number, company: boolean) => gradeOf({ lines, advice: [], done: [{ activity: 'sport', subject: null, sport: 'walking', minutes, company }], slips: {}, severities: {}, weights: { job: 0, hercules: 0.5, money: 0, life: 0.5 } });
  it('a walk with a friend is seeing a friend; a walk alone is not', () => { expect(value([line('social', null)], 60, true).objectives).toBe(1); expect(value([line('social', null)], 60, false).objectives).toBe(0); });
  it('the same hour never pays twice', () => { expect(value([line('sport', 'walking'), line('social', null)], 60, true).objectives).toBeCloseTo(0.5, 6); expect(value([line('sport', 'walking'), line('social', null)], 120, true).objectives).toBe(1); });
});
describe('what I tell twice', () => {
  const block = (activity: 'study' | 'sport', start: number, end: number, subject: 'maths' | 'physics' | null = null) => ({ activity, subject, sport: null, start, end });
  it('the same hour told twice counts once', () => {
    const sum = (l: Parameters<typeof doneOf>[0]) => doneOf(l).reduce((a, d) => a + d.minutes, 0);
    expect(sum([block('study', 600, 660, 'maths'), block('study', 600, 660, 'maths')])).toBe(60);
    expect(sum([block('study', 630, 720, 'maths'), block('study', 600, 660, 'maths')])).toBe(120);
    expect(sum([block('study', 600, 660, 'maths'), block('study', 600, 660, 'physics')])).toBe(120);
  });
});
describe('always true', () => {
  it('between 0 and 20, and the waterfall ends exactly on the grade', () => fc.assert(fc.property(input, (i) => {
    const g = gradeOf(i); expect(g.value).toBeGreaterThanOrEqual(-1e-9); expect(g.value).toBeLessThanOrEqual(20 + 1e-9);
    expect(20 + g.steps.reduce((s, x) => s + x.points, 0)).toBeCloseTo(g.value, 6);
  }), times));
  it('doing more never lowers the grade', () => fc.assert(fc.property(input, thing, (i, more) => { expect(gradeOf({ ...i, done: [...i.done, more] }).value).toBeGreaterThanOrEqual(gradeOf(i).value - 1e-9); }), times));
  it('one more bad habit never raises it', () => fc.assert(fc.property(input, fc.constantFrom('a', 'b', 'c', 'd'), (i, h) => { expect(gradeOf({ ...i, slips: { ...i.slips, [h]: (i.slips[h] ?? 0) + 1 } }).value).toBeLessThanOrEqual(gradeOf(i).value + 1e-9); }), times));
  it('the order of what I say never changes it', () => fc.assert(fc.property(input, fc.nat(), (i, n) => { const k = i.done.length ? n % i.done.length : 0; expect(gradeOf({ ...i, done: [...i.done.slice(k), ...i.done.slice(0, k)].reverse() }).value).toBeCloseTo(gradeOf(i).value, 9); }), times));
  it('the order of the plan does not either', () => fc.assert(fc.property(input, (i) => { expect(gradeOf({ ...i, lines: [...i.lines].reverse(), advice: [...i.advice].reverse() }).value).toBeCloseTo(gradeOf(i).value, 6); }), times));
});
