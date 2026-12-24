// Dreams in the right order, fun, mood, and links that never pretend to be proof.
import { describe, expect, it } from 'vitest';
import { birthday, dreams, fun, life, LINK, links, memories, nextStep } from '../../src/agents/life/life.ts';
import type { FieldsOf } from '../../src/core/model/kinds.ts';
import { ago, Desk } from './world.ts';

type D = Partial<FieldsOf<'dream'>>;
// I am 19 (born 1 March 2007), today is 12 November 2026.
const order = (list: Record<string, D>, cash?: number) => { const d = new Desk().me({ birthDate: '2007-03-01' }); if (cash !== undefined) d.put('cash', 'c', { day: ago(1), cents: cash }); for (const [k, x] of Object.entries(list)) d.put('dream', k, { title: k, deadlineAge: 30, importance: 3, cost: 0, prepDays: 0, ...x }); return dreams(d.world()); };
/** 10 lists, with the order a sensible person expects. */
const LISTS: [why: string, list: Record<string, D>, expected: string[], cash?: number][] = [
  ['same everything: the most important first', { a: { importance: 2 }, b: { importance: 5 }, c: { importance: 3 } }, ['b', 'c', 'a']],
  ['same importance: the closest age first', { late: { deadlineAge: 40 }, soon: { deadlineAge: 20 }, mid: { deadlineAge: 22 } }, ['soon', 'mid', 'late']],
  ['a long preparation makes it urgent', { quick: { deadlineAge: 23 }, slow: { deadlineAge: 23, prepDays: 1000 } }, ['slow', 'quick']],
  ['what I can pay now before what I cannot', { rich: { cost: 900_000 }, cheap: { cost: 2000 } }, ['cheap', 'rich'], 50_000],
  ['a dream that waits for another comes after it', { trip: { prerequisites: ['licence'] }, licence: {} }, ['licence', 'trip']],
  ['the season: possible now before possible in 8 months', { summer: { months: [7] }, winter: { months: [11, 12] } }, ['winter', 'summer']],
  ['very important and soon beats important and far', { far: { importance: 5, deadlineAge: 60 }, soon: { importance: 4, deadlineAge: 20 } }, ['soon', 'far']],
  ['a small wish never passes a great dream of the same age', { small: { importance: 1, deadlineAge: 21 }, great: { importance: 5, deadlineAge: 21 } }, ['great', 'small']],
  ['too late already is the most urgent', { passed: { deadlineAge: 19 }, normal: { deadlineAge: 24 } }, ['passed', 'normal']],
  ['done dreams leave the list', { done: { importance: 5, deadlineAge: 20, doneOn: '2026-10-01' }, open: {}, other: { importance: 4 } }, ['other', 'open']],
];
describe('dreams', () => {
  it('10 lists, 10 expected orders', () => { expect(LISTS.length).toBe(10); for (const [why, list, expected, cash] of LISTS) expect(order(list, cash).map((r) => r.dream.key), why).toEqual(expected); });
  it('says what blocks, and what to do first', () => {
    const d = new Desk().me({ birthDate: '2007-03-01' }).put('cash', 'c', { day: ago(1), cents: 1000 }).put('dream', 'licence', { title: 'Driving licence', deadlineAge: 21, importance: 4, cost: 150_000 }).put('dream', 'trip', { title: 'Road trip', deadlineAge: 22, importance: 4, cost: 0, prerequisites: ['licence'] }).put('dream', 'mine', { title: 'Marathon', deadlineAge: 24, importance: 4, cost: 0, step: 'Run 10 km' }), w = d.world(), of = (k: string) => dreams(w).find((r) => r.dream.key === k)!;
    expect(of('trip').blockedBy).toBe('before'); expect(nextStep(w, of('trip'))).toBe('First: Driving licence'); expect(of('licence').blockedBy).toBe('money'); expect(nextStep(w, of('licence'))).toMatch(/1\D?500/); expect(nextStep(w, of('mine'))).toBe('Run 10 km');
  });
  it('two weeks of low mood come before dreams and hours of fun; a normal mood does not', () => {
    const says = (value: number) => { const d = new Desk().usual(20); for (let i = 1; i <= 14; i++) d.put('mood', ago(i), { day: ago(i), value }); return life.assess(d.world(), { from: ago(7), until: ago(1) }, 's').advice; };
    expect(says(2)).toMatch(/someone|one person/); expect(says(3)).not.toMatch(/someone|one person|low/i);
  });
  it('a birthday on 29 February', () => { expect(birthday('2008-02-29', 18)).toBe('2026-02-28'); expect(birthday('2008-02-29', 20)).toBe('2028-02-29'); });
  it('a done dream becomes a memory card', () => { const d = new Desk().me().put('dream', 'x', { title: 'Sea', deadlineAge: 25, importance: 3, doneOn: ago(4), memory: 'Cold and beautiful.' }).put('mood', ago(4), { day: ago(4), value: 5 }); expect(memories(d.world())).toEqual([{ title: 'Sea', day: ago(4), mood: 5, sentence: 'Cold and beautiful.' }]); });
});
describe('fun and mood', () => {
  it('counts per told day: silence is not sadness', () => {
    const d = new Desk().me(); for (const i of [1, 3, 5]) d.told(ago(i)).block(ago(i), 'hobby', 1100, { minutes: 60 });
    expect(fun(d.world())).toMatchObject({ week: 420, days: 3, since: 0 });
  });
  it('fun is proposed when it is missing, and left free when there is plenty', () => {
    const none = new Desk().me(), much = new Desk().me(); for (let i = 1; i <= 14; i++) { none.told(ago(i)); much.told(ago(i)).block(ago(i), 'hobby', 1000, { minutes: 200, title: 'Guitar' }); }
    expect(life.propose(none.world(), [], 's').some((p) => p.tags.includes('fun'))).toBe(true); expect(life.propose(much.world(), [], 's').some((p) => p.tags.includes('fun'))).toBe(false);
  });
  it('the day after a fever nobody is invited; something I love at home stays possible', () => {
    const d = new Desk().me(); for (let i = 1; i <= 14; i++) d.told(ago(i), i === 1 ? { sick: true } : {}); const l = life.propose(d.world(), [], 's');
    expect(l.some((p) => p.what.activity === 'social')).toBe(false); expect(l.some((p) => p.tags.includes('fun'))).toBe(true);
    const well = new Desk().me(); for (let i = 1; i <= 14; i++) well.told(ago(i)); expect(life.propose(well.world(), [], 's').some((p) => p.what.activity === 'social')).toBe(true);
  });
  it('a link needs 21 days, and always says that it is not a proof', () => {
    const make = (n: number) => { const d = new Desk().me(); for (let i = 1; i <= n; i++) { d.told(ago(i)).put('mood', ago(i), { day: ago(i), value: i % 2 ? 5 : 2 }); if (i % 2) d.block(ago(i), 'sport', 1000, { sport: 'running' }); } return links(d.world()); };
    expect(make(14)).toEqual([]); const l = make(40); expect(l.length).toBeGreaterThan(0); for (const x of l) expect(x.label).toBe(LINK); expect(l[0]!.change).toBeGreaterThan(1);
  });
});
