// The books: exact to the cent, and nothing contradictory passes unseen.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { doubts, forecast, overview, totals } from '../../src/agents/money/books.ts';
import { PRINCIPLES, bestAction, money, newIdeas, stopSignal, whatWorks } from '../../src/agents/money/money.ts';
import { ago, Desk } from './world.ts';

describe('books', () => {
  it('1,000 random entries, to the cent, whatever their order', () => {
    let seed = 20261222; const luck = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
    const kinds = ['investment', 'cost', 'revenue'] as const, desk = new Desk().me(), rows = Array.from({ length: 1000 }, (_, i) => ({ type: kinds[Math.floor(luck() * 3)]!, cents: Math.floor(luck() * 9_999_999), business: `b${i % 7}` }));
    // The control adds text amounts with whole numbers of any size: another way than the app's.
    const by = { investment: 0n, cost: 0n, revenue: 0n };
    for (let i = 0; i < 7; i++) desk.put('business', `b${i}`, { title: `Shop ${i}`, type: 'product', status: 'active' });
    rows.forEach((r, i) => { by[r.type] += BigInt(r.cents); desk.put('moneyEntry', `e${i}`, { type: r.type, cents: r.cents, business: r.business, day: ago(i % 300) }); });
    const t = overview(desk.world());
    expect([BigInt(t.investment), BigInt(t.cost), BigInt(t.revenue), BigInt(t.profit)]).toEqual([by.investment, by.cost, by.revenue, by.revenue - by.cost - by.investment]);
    expect(totals([...rows].reverse())).toEqual(totals(rows));
  });
  it('20 contradictory entries, 20 questions', () => {
    const d = new Desk().me(), e = (key: string, fields: object) => d.put('moneyEntry', key, { business: 'a', type: 'revenue', cents: 2000, day: ago(3), note: '', ...fields });
    const b = (key: string, title: string, fields: object = {}) => d.put('business', key, { title, type: 'service', status: 'active', budget: 100_000, ...fields });
    b('a', 'Tutoring'); d.block(ago(2), 'business', 600, { business: 'a' }); for (let i = 0; i < 8; i++) e(`ok${i}`, { day: ago(10 + i), cents: 1900 + i * 50 });
    const expected: [string, string][] = [];
    const bad = (code: string, key: string, make: () => void) => { make(); expected.push([code, key]); };
    bad('zero', 'x1', () => e('x1', { cents: 0, day: ago(4) }));
    bad('future', 'x2', () => e('x2', { day: '2026-12-25', cents: 2100 }));
    bad('too-old', 'x3', () => e('x3', { day: '2009-01-01', cents: 2200 }));
    bad('unknown-business', 'x4', () => e('x4', { business: 'gone', cents: 2300 }));
    bad('twice', 'x6', () => { e('x5', { day: ago(5), cents: 2400, note: 'Lesson' }); e('x6', { day: ago(5), cents: 2400, note: 'lesson' }); });
    bad('huge', 'x7', () => e('x7', { cents: 5_000_000, day: ago(6) }));
    bad('cost-as-revenue', 'x8', () => e('x8', { note: 'Refund to the client', cents: 2500 }));
    bad('revenue-as-cost', 'x9', () => e('x9', { type: 'cost', note: 'Vente du matin', cents: 2600 }));
    bad('idea-with-sales', 'idea', () => { b('idea', 'Candles', { status: 'idea' }); e('x10', { business: 'idea', cents: 2700 }); });
    bad('same-name', 'same', () => b('same', 'tutoring '));
    bad('over-budget', 'over', () => { b('over', 'Print shop', { budget: 5000 }); e('x11', { business: 'over', type: 'investment', cents: 9000 }); });
    bad('no-budget', 'none', () => { b('none', 'Garden help', { budget: 0 }); e('x12', { business: 'none', type: 'investment', cents: 3000 }); });
    bad('stopped-with-sales', 'stop', () => { b('stop', 'Old shop', { status: 'stopped' }); e('x13', { business: 'stop', cents: 2800, day: ago(2) }); });
    bad('stopped-with-work', 'stop2', () => { b('stop2', 'Old site', { status: 'stopped' }); d.block(ago(2), 'business', 700, { business: 'stop2' }); });
    bad('asleep', 'sleep', () => { b('sleep', 'Car wash'); e('x14', { business: 'sleep', cents: 2900, day: ago(90) }); });
    bad('product-without-cost', 'free', () => { b('free', 'Bracelets', { type: 'product' }); d.block(ago(5), 'business', 900, { business: 'free' }); for (let i = 0; i < 3; i++) e(`f${i}`, { business: 'free', cents: 1500, day: ago(5 + i) }); });
    bad('sales-without-work', 'lazy', () => { b('lazy', 'Stickers'); for (let i = 0; i < 2; i++) e(`l${i}`, { business: 'lazy', cents: 1600, day: ago(5 + i) }); });
    bad('step-half-done', 's1', () => d.put('planStep', 's1', { business: 'a', title: 'Find a name', done: false, doneOn: ago(4) }));
    bad('step-in-future', 's2', () => d.put('planStep', 's2', { business: 'a', title: 'Print cards', done: true, doneOn: '2027-01-01' }));
    bad('cash-gap', 'c2', () => d.put('cash', 'c1', { day: ago(30), cents: 10_000 }).put('cash', 'c2', { day: ago(20), cents: 900_000 }));
    const found = doubts(d.world()), seen = found.map((x) => `${x.code} ${x.key}`);
    for (const [code, key] of expected) expect(seen).toContain(`${code} ${key}`);
    expect(expected.length).toBe(20);
    for (const x of found) expect(x.text).not.toMatch(/undefined|NaN|null/);
  });
  it('two sales at my usual price the same day are not a mistake', () => {
    const books = (others: number) => { const d = new Desk().put('business', 'shop', { title: 'Stickers', type: 'product', status: 'active' }); for (let i = 1; i <= others; i++) d.put('moneyEntry', `o${i}`, { type: 'revenue', cents: 800, business: 'shop', day: ago(10 + i), note: '' }); for (const k of ['a', 'b']) d.put('moneyEntry', k, { type: 'revenue', cents: 800, business: 'shop', day: ago(2), note: '' }); return doubts(d.world()).filter((x) => x.code === 'twice').length; };
    expect(books(0)).toBe(1); expect(books(3)).toBe(0);
  });
  it('when nothing pays, one new idea to test', () => {
    const ideas = (sales: number) => { const d = new Desk().usual(60).put('business', 'shop', { title: 'Stickers', type: 'product', status: 'active' }); for (let i = 1; i <= 60; i++) { d.block(ago(i), 'business', 900, { business: 'shop', minutes: 90 }); if (sales) d.put('moneyEntry', `m${i}`, { type: 'revenue', cents: sales, business: 'shop', day: ago(i), note: '' }); } return money.propose(d.world(), [], 's').some((p) => p.id === 'money/idea'); };
    expect(ideas(0)).toBe(true); expect(ideas(4000)).toBe(false);
  });
  it('clean books bring no question', () => {
    const d = new Desk().me().put('business', 'a', { title: 'Tutoring', type: 'service', status: 'active', budget: 10_000 });
    for (let i = 0; i < 6; i++) { d.block(ago(3 + i * 7), 'business', 600, { business: 'a' }); d.put('moneyEntry', `r${i}`, { business: 'a', type: 'revenue', cents: 2000 + i, day: ago(3 + i * 7), note: 'Lesson' }); }
    expect(doubts(d.world())).toEqual([]);
  });
  it('the forecast waits for 8 weeks, then gives a range', () => {
    const make = (weeks: number) => { const d = new Desk().me(); for (let i = 1; i <= weeks * 7; i += 3) d.put('moneyEntry', `r${i}`, { business: null, type: 'revenue', cents: 1500 + ((i * 37) % 900), day: ago(i) }); return forecast(d.world(), null, 's'); };
    expect(make(5).ready).toBe(false);
    const f = make(12); if (!f.ready) throw new Error('not ready'); expect(f.low).toBeLessThanOrEqual(f.middle); expect(f.middle).toBeLessThanOrEqual(f.high); expect(f.low).toBeGreaterThan(5000); expect(f.high).toBeLessThan(40_000);
  });
});
describe('advice about money', () => {
  it('never names something to buy', () => {
    const d = new Desk().usual(30).put('cash', 'c', { day: ago(20), cents: 500_000 }), w = d.world(), all = [...PRINCIPLES, ...newIdeas(w, 40, 's').map((i) => `${i.title} ${i.why.text}`), money.assess(w, { from: ago(7), until: ago(1) }, 's').advice].join('\n');
    expect(all).not.toMatch(/bitcoin|crypto|\bETF\b|S&P|nasdaq|CAC|tesla|binance|trade republic|boursorama|livret|\bPEA\b|\bstock(s)? (of|in)\b/i);
  });
  it('a business that takes hours and gives nothing back is told so', () => {
    const d = new Desk().me().put('business', 'a', { title: 'App', type: 'product', status: 'active' }); for (let i = 1; i <= 60; i++) { d.told(ago(i)); d.block(ago(i), 'business', 600, { business: 'a', part: 'clients', action: 'flyers', minutes: 90 }); }
    const b = d.world().businesses[0]!; expect(stopSignal(d.world(), b)).not.toBeNull();
    d.put('moneyEntry', 'r', { business: 'a', type: 'revenue', cents: 90_000, day: ago(2) }); expect(stopSignal(d.world(), b)).toBeNull();
  });
  it('same log, same seed, same action', async () => {
    const w = () => new Desk().usual(20).put('business', 'a', { title: 'Tutoring', type: 'service', status: 'active' }).world();
    await fc.assert(fc.property(fc.string({ maxLength: 8 }), (s) => { expect(bestAction(w(), s, 'a').action).toBe(bestAction(w(), s, 'a').action); }), { numRuns: 15 });
  });
});
describe('what works', () => {
  it('the verdict names the way that brought money, not the one that brought none', () => {
    const d = new Desk().me().put('business', 'a', { title: 'Tutoring', type: 'service', status: 'active', budget: 100_000 });
    for (let i = 0; i < 6; i++) { d.block(ago(40 + i * 15), 'business', 600, { business: 'a', action: 'flyers', minutes: 60 }); d.block(ago(24 - 4 * i), 'business', 600, { business: 'a', action: 'social post', minutes: 60 }); d.put('moneyEntry', `e${i}`, { type: 'revenue', business: 'a', cents: 1500 + i * 120, day: ago(23 - 4 * i), note: '' }); }
    const w = d.world(), list = whatWorks(w); expect(list.map((x) => x.action)).toEqual(['social post', 'flyers']);
    expect(money.assess(w, { from: ago(6), until: ago(0) }, 's').advice).toMatch(/works best for you: social post/);
  });
});
