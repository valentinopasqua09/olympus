// Disasters, on whole devices and on the server's real database code. Survived means: nothing lost, no crash, a clear message.
// The full list, with the browser tests, is checked in tests/unit/disasters.test.ts.
import { describe, expect, it } from 'vitest';
import { server } from './play.ts';
import { gradeDay } from '../../src/agents/zeus/grade.ts';
import { callsOf } from '../../src/app/calls.ts';
import { points } from '../../src/app/game.ts';
import type { DayView } from '../../src/app/views/day.ts';
import type { HomeView } from '../../src/app/views/home.ts';
import * as backend from '../../src/core/backend.ts';
import { deriveKeys, toBase64Url } from '../../src/core/crypto.ts';
import { addDays, dayOf, dayStart, momentOf } from '../../src/core/day.ts';
import type { Space, Wire } from '../../src/core/exchange.ts';
import { change, rows, type Change } from '../../src/core/model/read.ts';
import { calm, Device, dream, ME, TZ } from '../unit/devices.ts';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', WORDS = 'river table seven clouds happy piano';
/** One more space on the server, and the way to it. */
async function space(words = WORDS): Promise<{ space: Space; wire: Wire; code: string; salt: Uint8Array<ArrayBuffer> }> {
  const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => LETTERS[b % 32]).join(''), salt = crypto.getRandomValues(new Uint8Array(16)), keys = await deriveKeys(words, salt);
  await server.db.exec('delete from private.spaces'); const spaceId = await backend.createSpace(code, toBase64Url(salt), keys.authToken);
  return { code, salt, space: { spaceId, dataKey: keys.dataKey }, wire: wireOf(spaceId, keys.authToken) };
}
const wireOf = (spaceId: string, authToken: string): Wire => ({ push: (items) => backend.pushMessages({ spaceId, authToken }, items), pull: (after) => backend.pullMessages({ spaceId, authToken }, after) });
const EVENINGS = ['Up at 7. Maths from 9 to 11, then lunch. Gym from 17:00 to 18:15. Bed at 23h.', 'up at 7:10, physique de 10h à 11h30, scrolled 30 min, read from 21 to 22, bed at 23:10', 'Up at 7. Chemistry from 14:00 to 15:00. Dinner with friends at 20h.'];
/** A person who opens the app every morning and tells every evening. */
async function live(d: Device, from: string, days: number, tz = TZ): Promise<string> {
  let day = from; for (let i = 0; i < days; i++, day = addDays(from, i)) { await d.act({ do: 'open' }, 450, day, tz); await d.act({ do: 'tell', day, text: EVENINGS[i % 3]! }, 1290, day, tz); await d.act({ do: 'seal', day }, 1292, day, tz); }
  return addDays(from, days - 1);
}
const START = '2026-11-02', /** What the clock on the wall shows, in minutes. */ minuteOfDay = (at: number, tz: string): number => (at - dayStart(dayOf(at, tz), tz)) / 60_000 + 240;
async function person(wire: Wire, s: Space, days = 6, from = START): Promise<{ d: Device; last: string }> {
  const d = await Device.on('mac', wire, s); await d.act({ do: 'form', changes: [...ME, change('mySport', 'gym', { sport: 'gym' }) as Change, ...['Limits', 'Derivatives', 'Integrals'].map((title, i) => change('concept', `c${i}`, { subject: 'maths', title, since: from }) as Change)] }, 440, from);
  return { d, last: await live(d, from, days) };
}
const gradeOf = (d: Device, day: string, on: string, minute = 1300) => gradeDay(d.core.app.world({ now: momentOf(on, minute, TZ), tz: TZ }), day).grade?.shown ?? null;
const planOf = (d: Device, day: string, on = day, minute = 600, tz = TZ) => d.core.app.world({ now: momentOf(on, minute, tz), tz }).plans.get(day);
const offline: Space = { spaceId: 'none', dataKey: (await deriveKeys(WORDS, new Uint8Array(16))).dataKey }, nowhere: Wire = { push: () => Promise.reject(new Error('offline')), pull: () => Promise.reject(new Error('offline')) };

describe('on the real server code', () => {
  it('two devices edit the same thing offline: both edits arrive, the last word wins, the same on both', async () => {
    const { space: s, wire } = await space(), { d: mac, last } = await person(wire, s), phone = await Device.on('phone', wire, s); await calm(mac, phone); expect(phone.face).toBe(mac.face); expect(rows(phone.core.app.state, 'block').length).toBeGreaterThan(8);
    const day = addDays(last, 1), key = rows(mac.core.app.state, 'block').find((b) => b.day === last && b.activity === 'study')!.key;
    await mac.act({ do: 'edit', key, end: 920 }, 600, day); await phone.act({ do: 'edit', key, end: 935 }, 601, day); await phone.act({ do: 'edit', key, start: 830 }, 602, day); await mac.act({ do: 'tell', day, text: 'maths from 9 to 10' }, 1290, day); await phone.act({ do: 'tell', day, text: 'gym from 17 to 18' }, 1291, day);
    await calm(mac, phone); expect(phone.face).toBe(mac.face); expect(rows(mac.core.app.state, 'block').find((b) => b.key === key)).toMatchObject({ start: 830, end: 935 });
    expect(rows(mac.core.app.state, 'block').filter((b) => b.day === day).map((b) => b.activity).sort()).toEqual(['sport', 'study']);
  });
  it('the server is down for a week, in three different ways: both devices go on, then everything meets', async () => {
    const { space: s, wire } = await space(), { d: mac, last } = await person(wire, s, 3), phone = await Device.on('phone', wire, s); await calm(mac, phone); const moods = ['down', 'error', 'hotel', 'deaf'] as const;
    for (let i = 1; i <= 7; i++) {
      const day = addDays(last, i), who = i % 2 ? mac : phone; server.mood = moods[i % 4]!; await who.act({ do: 'open' }, 450, day); await who.act({ do: 'tell', day, text: EVENINGS[i % 3]! }, 1290, day); await who.act({ do: 'form', changes: [dream(`d${i}`)] }, 1295, day);
      await expect(who.trip(1300, Infinity, day)).rejects.toMatchObject({ kind: i % 4 === 1 ? 'server' : 'offline' });
    }
    server.mood = 'up'; await calm(mac, phone); expect(phone.face).toBe(mac.face); expect(rows(phone.core.app.state, 'dream')).toHaveLength(7); for (let i = 1; i <= 7; i++) expect(rows(mac.core.app.state, 'dayFacts').find((f) => f.day === addDays(last, i))?.told, `day ${i}`).toBe(true);
    // An answer that was lost made nothing twice.
    const ids = (await server.rows<{ id: string }>('select id from private.messages')).map((m) => m.id); expect(new Set(ids).size).toBe(ids.length);
  });
  it('the app is killed at any step of an exchange: the next one finishes the work', async () => {
    const { space: s, wire } = await space(), { d: mac, last } = await person(wire, s, 2), phone = await Device.on('phone', wire, s); await calm(mac, phone); const day = addDays(last, 1);
    for (let step = 0; step < 8; step++) {
      await mac.act({ do: 'form', changes: [dream(`mac ${step}`)] }, 700 + step, day); await phone.act({ do: 'form', changes: [dream(`phone ${step}`)] }, 700 + step, day);
      for (const d of [mac, phone]) { await d.trip(710 + step, step, day).catch(() => undefined); await d.restart(); }
    }
    await calm(mac, phone); expect(phone.face).toBe(mac.face); expect(rows(phone.core.app.state, 'dream')).toHaveLength(16);
  });
  it('wrong secret words: refused, nothing arrives, nothing is touched', async () => {
    const { space: s, wire, salt } = await space(), { d: mac } = await person(wire, s, 2); await calm(mac); const held = await server.rows('select id from private.messages');
    const wrong = await deriveKeys(WORDS.replace('piano', 'violin'), salt), thief = await Device.on('phone', wireOf(s.spaceId, wrong.authToken), { spaceId: s.spaceId, dataKey: wrong.dataKey }); await thief.act({ do: 'form', changes: [dream('mine')] }, 500);
    await expect(thief.trip()).rejects.toMatchObject({ kind: 'wrong_passphrase' }); expect(rows(thief.core.app.state, 'dream')).toHaveLength(1); expect(rows(thief.core.app.state, 'block')).toHaveLength(0); expect(await server.rows('select id from private.messages')).toHaveLength(held.length);
  });
  it('10,000 entries: everything travels, in few packs, and nothing is read twice', async () => {
    const { space: s, wire } = await space(), { d: mac } = await person(wire, s, 2); for (let i = 0; i < 20; i++) await mac.act({ do: 'form', changes: Array.from({ length: 500 }, (_, j) => dream(`d${i * 500 + j}`)) }, 500); expect(mac.core.app.state.size).toBeGreaterThan(10_000);
    await mac.trip(); const phone = await Device.on('phone', wire, s), first = await phone.trip(); expect(first.taken).toBe(mac.core.app.state.size); await calm(mac, phone); expect(phone.face).toBe(mac.face);
    expect((await server.rows<{ n: number }>('select count(*)::int as n from private.messages'))[0]!.n).toBeLessThan(60); expect((await phone.trip()).taken).toBe(0);
  }, 120_000);
});

describe('time does strange things', () => {
  it('10 days without opening: no crash, no reproach, a plan for today, and the old days are still there', async () => {
    const { d, last } = await person(nowhere, offline), day = addDays(last, 10), before = gradeOf(d, last, last), had = rows(d.core.app.state, 'block').length;
    await d.act({ do: 'open' }, 560, day); expect(planOf(d, day)!.blocks.length).toBeGreaterThan(0); expect(gradeOf(d, last, day)).toBe(before); expect(rows(d.core.app.state, 'block')).toHaveLength(had);
    const home = d.core.view('home', { now: momentOf(day, 560, TZ), tz: TZ }) as HomeView; expect(JSON.stringify(home)).not.toMatch(/10 days|lazy|shame|failed|disappoint|gave up/i);
    expect(rows(d.core.app.state, 'notice').filter((n) => n.at >= momentOf(day, 0, TZ)).length).toBeLessThanOrEqual(4);
    // One of the silent days, told late, still counts.
    const quiet = addDays(last, 1); await d.act({ do: 'tell', day: quiet, text: EVENINGS[0]!, closes: true }, 570, day); await d.act({ do: 'seal', day: quiet }, 571, day); expect(gradeOf(d, quiet, day)).not.toBeNull();
    const calls = (await callsOf(d.core.app, { now: momentOf(day, 580, TZ), tz: TZ }))!; expect(calls.length).toBeGreaterThan(3); for (const c of calls) expect(c.at).toBeGreaterThan(momentOf(day, 580, TZ));
  });
  it('the clock goes back two days, then right again: what I wrote stays, the last edit wins, no day is judged twice', async () => {
    const { d, last } = await person(nowhere, offline), grade = gradeOf(d, last, last), at = { now: momentOf(last, 1300, TZ), tz: TZ }, won = points(d.core.app.world(at)), told = JSON.stringify(rows(d.core.app.state, 'block')), plans = JSON.stringify(planOf(d, last)!.blocks), past = addDays(last, -2);
    await d.act({ do: 'open' }, 540, past); await d.act({ do: 'form', changes: [dream('written in the past')] }, 541, past); const key = rows(d.core.app.state, 'block').find((b) => b.day === last && b.activity === 'study')!.key; await d.act({ do: 'edit', key, start: 825 }, 545, past);
    expect(d.core.view('home', { now: momentOf(past, 545, TZ), tz: TZ })).toBeTruthy(); await callsOf(d.core.app, { now: momentOf(past, 545, TZ), tz: TZ });
    const next = addDays(last, 1); await d.act({ do: 'open' }, 450, next); expect(gradeOf(d, last, next)).toBe(grade); expect(JSON.stringify(planOf(d, last, next)!.blocks)).toBe(plans); expect(rows(d.core.app.state, 'dream')).toHaveLength(1);
    expect(rows(d.core.app.state, 'block').find((b) => b.key === key)!.start).toBe(825); expect(rows(d.core.app.state, 'block')).toHaveLength((JSON.parse(told) as unknown[]).length); expect(points(d.core.app.world({ now: momentOf(next, 451, TZ), tz: TZ }))).toEqual(won);
  });
  it('a flight to New York, then to Tokyo: my hours are kept as I lived them, no day is told or asked twice', async () => {
    const { d, last } = await person(nowhere, offline), blocks = rows(d.core.app.state, 'block').map((b) => `${b.day} ${b.start}`), grade = gradeOf(d, last, last), NY = 'America/New_York', TOKYO = 'Asia/Tokyo', day = addDays(last, 1);
    await d.act({ do: 'open' }, 450, day); await d.act({ do: 'open' }, 900, day, NY); const plan = planOf(d, day)!; expect(plan.blocks.length).toBeGreaterThan(0); await d.act({ do: 'tell', day, text: EVENINGS[1]! }, 1290, day, NY); await d.act({ do: 'seal', day }, 1291, day, NY);
    const after = addDays(day, 2); await d.act({ do: 'open' }, 450, after, TOKYO); expect(planOf(d, after, after, 600, TOKYO)!.blocks.length).toBeGreaterThan(0); expect(rows(d.core.app.state, 'block').map((b) => `${b.day} ${b.start}`).filter((x) => blocks.includes(x))).toHaveLength(blocks.length); expect(gradeOf(d, last, after)).toBe(grade);
    const facts = rows(d.core.app.state, 'dayFacts').map((f) => f.day); expect(new Set(facts).size).toBe(facts.length); const calls = (await callsOf(d.core.app, { now: momentOf(after, 500, TOKYO), tz: TOKYO }))!; expect(calls.length).toBeGreaterThan(3);
    // Never in the night of the place where I am.
    for (const c of calls) { const m = minuteOfDay(c.at, TOKYO); expect(m, `${c.title} at ${m}`).toBeGreaterThanOrEqual(420); expect(m).toBeLessThanOrEqual(1380); }
  });
  for (const [name, from, change_] of [['summer time begins (a day of 23 hours)', '2027-03-25', '2027-03-28'], ['winter time begins (a day of 25 hours)', '2027-10-28', '2027-10-31'], ['29 February', '2028-02-26', '2028-02-29']] as const) it(`${name}: the day is planned, told, graded, called at the right hour`, async () => {
    const { d } = await person(nowhere, offline, 3, from); expect(await live(d, change_, 3)).toBe(addDays(change_, 2)); const end = addDays(change_, 2);
    for (const day of [change_, addDays(change_, 1)]) { expect(gradeOf(d, day, end), day).not.toBeNull(); const v = d.core.view('day', { now: momentOf(end, 1300, TZ), tz: TZ }, { day }) as DayView; expect(v.planned.length, day).toBeGreaterThan(0); expect(v.real.length).toBeGreaterThan(1); for (const l of [...v.planned, ...v.real]) expect(l.end).toBeGreaterThan(l.start); }
    const eve = await person(nowhere, offline, 3, from), now = { now: momentOf(eve.last, 1300, TZ), tz: TZ }, calls = (await callsOf(eve.d.core.app, now))!; const morning = calls.filter((c) => c.title === 'Your day is ready' || c.to === '#/plan'); expect(morning.length).toBeGreaterThan(2);
    for (const c of morning) expect(minuteOfDay(c.at, TZ), dayOf(c.at, TZ)).toBe(minuteOfDay(morning[0]!.at, TZ)); for (const view of ['week', 'month'] as const) expect(d.core.view(view, { now: momentOf(end, 1300, TZ), tz: TZ })).toBeTruthy();
  });
});

describe('what I type', () => {
  it('300 words without a single comma: my text is kept, a timetable comes out, three questions at most', async () => {
    const { d, last } = await person(nowhere, offline, 2), day = addDays(last, 1), part = 'woke up at 7 then maths from 9 to 11 with my friend then lunch until 1 and i scrolled for 40 minutes after that physics from 2 to 4 it was hard so i went running from 5 to 6 and dinner at 8 then i read from 9 to 10 ';
    const words = part.repeat(8).trim().split(' ').slice(0, 300), text = words.join(' '); expect(words).toHaveLength(300); const t = performance.now(); await d.act({ do: 'tell', day, text }, 1320, day); expect(performance.now() - t).toBeLessThan(5000);
    const v = d.core.view('day', { now: momentOf(day, 1321, TZ), tz: TZ }, { day }) as DayView; expect(v.texts[0]!.text).toBe(text); const kinds = new Set(v.real.map((l) => l.activity)); for (const a of ['study', 'sport', 'hobby', 'meal', 'scrolling']) expect(kinds, [...kinds].join()).toContain(a); expect(v.questions.length).toBeLessThanOrEqual(3);
  });
  it('the same text sent twice by a nervous finger: one day, not two', async () => {
    const { d, last } = await person(nowhere, offline, 2), one = await person(nowhere, offline, 2), day = addDays(last, 1), text = EVENINGS[0]!; await one.d.act({ do: 'tell', day, text }, 1290, day); await Promise.all([d.act({ do: 'tell', day, text }, 1290, day), d.act({ do: 'tell', day, text }, 1290, day)]);
    const lines = (x: Device) => rows(x.core.app.state, 'block').filter((b) => b.day === day).map((b) => `${b.start}-${b.end} ${b.activity}`).sort(); expect(lines(d)).toEqual(lines(one.d)); await Promise.all([d.act({ do: 'seal', day }, 1300, day), d.act({ do: 'seal', day }, 1300, day)]); await one.d.act({ do: 'seal', day }, 1300, day);
    const at = { now: momentOf(day, 1310, TZ), tz: TZ }; expect(points(d.core.app.world(at))).toEqual(points(one.d.core.app.world(at)));
  });
});
