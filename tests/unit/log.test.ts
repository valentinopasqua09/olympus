import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clockTime, isClock, nextClock, type Clock } from '../../src/core/log/clock.ts';
import { createEvent, DELETED, parseEvent, type Json, type LogEvent } from '../../src/core/log/event.ts';
import type { Migrations } from '../../src/core/log/migrate.ts';
import { LogState } from '../../src/core/log/state.ts';

const build = (events: Iterable<LogEvent>, m?: Migrations) => { const s = new LogState(m); s.applyAll(events); return s; };
const device = fc.constantFrom('mac', 'phone', 'ipad');
const fieldName = fc.oneof(fc.constantFrom('title', 'minutes', DELETED), fc.string({ minLength: 1, maxLength: 8 }), fc.constant('__proto__'));

/** Small ranges on purpose: many events fight for the same field, with the same clocks. */
const events = fc.uniqueArray(fc.record({
  n: fc.nat(400), type: fc.constantFrom('task', 'session'), key: fc.constantFrom('a', 'b', 'constructor'),
  fields: fc.dictionary(fieldName, fc.jsonValue() as fc.Arbitrary<Json>, { maxKeys: 4 }), ms: fc.nat(4), device,
}), { selector: (e) => e.n, maxLength: 40 }).map((list) => list.map((e): LogEvent => ({
  id: `e${e.n}`, type: e.type, schemaVersion: 1, payload: { key: e.key, fields: e.fields },
  at: e.ms, tz: 'Europe/Paris', deviceId: e.device, clock: nextClock(null, e.ms, e.device),
})));

describe('merge between devices', () => {
  it('is commutative, associative and idempotent', () => fc.assert(fc.property(events, events, events, (x, y, z) => {
    // Same id = same event, as in real life.
    const pool = new Map([...x, ...y, ...z].map((e) => [e.id, e]));
    const [a, b, c] = [x, y, z].map((l) => l.map((e) => pool.get(e.id)!)) as [LogEvent[], LogEvent[], LogEvent[]];
    const ab = build([...a, ...b]);
    expect(build([...b, ...a]).fingerprint()).toBe(ab.fingerprint());
    expect(build([...build([...a, ...b]).events(), ...c]).fingerprint()).toBe(build([...a, ...build([...b, ...c]).events()]).fingerprint());
    expect(ab.applyAll([...a, ...b])).toBe(0);
    expect(build([...a, ...b, ...a]).fingerprint()).toBe(ab.fingerprint());
  }), { numRuns: 500 }));

  it('does not depend on the order of arrival', () => fc.assert(fc.property(
    events.chain((l) => fc.tuple(fc.constant(l), fc.shuffledSubarray(l, { minLength: l.length }))),
    ([a, b]) => { expect(build(b).fingerprint()).toBe(build(a).fingerprint()); },
  ), { numRuns: 500 }));

  it('two devices, random offline periods and wrong clocks: same data at the end, last edit wins', () => fc.assert(fc.property(
    fc.array(fc.record({
      who: fc.constantFrom(0, 1), sync: fc.boolean(), drift: fc.integer({ min: -5_000_000, max: 5_000_000 }),
      key: fc.constantFrom('a', 'b'), field: fc.constantFrom('x', 'y', DELETED), value: fc.oneof(fc.nat(9), fc.boolean()),
    }), { maxLength: 60 }), (steps) => {
      const states = [new LogState(), new LogState()] as const;
      const syncBoth = () => { states[0].applyAll([...states[1].events()]); states[1].applyAll([...states[0].events()]); };
      let last: { key: string; field: string; value: Json } | null = null;
      steps.forEach((s, i) => {
        const state = states[s.who as 0 | 1];
        if (s.sync) syncBoth();
        state.apply(createEvent({ id: `e${i}`, now: 1e12 + i * 1000 + s.drift, tz: 'UTC', deviceId: `d${s.who}`, seen: state.seen }, 'task', 1, s.key, { [s.field]: s.value }));
        // Right after a sync, a new edit beats everything older, even with a clock set in the past.
        last = s.sync ? { key: s.key, field: s.field, value: s.value } : null;
        if (last) {
          syncBoth();
          const e = states[(1 - s.who) as 0 | 1].fingerprint();
          expect(e).toContain(JSON.stringify([s.field, s.value]).slice(0, -1));
        }
      });
      syncBoth();
      expect(states[0].size).toBe(steps.length);
      expect(states[0].fingerprint()).toBe(states[1].fingerprint());
    }), { numRuns: 300 }));

  it('edits to different fields of the same thing are both kept', () => {
    const a = createEvent({ id: '1', now: 5, tz: 'UTC', deviceId: 'mac', seen: null }, 'task', 1, 't', { title: 'Maths' });
    const b = createEvent({ id: '2', now: 5, tz: 'UTC', deviceId: 'phone', seen: null }, 'task', 1, 't', { minutes: 40 });
    const t = build([a, b]).get('task', 't')!;
    expect([t.fields.get('title')!.value, t.fields.get('minutes')!.value]).toEqual(['Maths', 40]);
  });

  it('deleting hides, and can be undone without losing anything', () => {
    const s = new LogState();
    const add = (id: string, fields: Record<string, Json>) => s.apply(createEvent({ id, now: 1, tz: 'UTC', deviceId: 'mac', seen: s.seen }, 'task', 1, 't', fields));
    add('1', { title: 'Maths' }); add('2', { [DELETED]: true });
    expect(s.get('task', 't')).toBeUndefined();
    expect(s.all('task')).toEqual([]);
    add('3', { [DELETED]: false });
    expect(s.get('task', 't')!.fields.get('title')!.value).toBe('Maths');
    expect(s.size).toBe(3);
  });
});

describe('clock', () => {
  it('always moves forward and sorts as text, whatever the device clock does', () => fc.assert(fc.property(
    fc.array(fc.tuple(fc.integer({ min: 0, max: 4e12 }), device), { minLength: 2, maxLength: 50 }), (list) => {
      let seen: Clock | null = null;
      for (const [now, d] of list) {
        const next = nextClock(seen, now, d);
        expect(isClock(next)).toBe(true);
        expect(clockTime(next)).toBeGreaterThanOrEqual(now);
        if (seen) expect(next > seen).toBe(true);
        seen = next;
      }
    })));
  it('survives a full counter', () => {
    const full = `${(1000).toString(36).padStart(9, '0')}-zzzz-mac`;
    expect(nextClock(full, 0, 'mac') > full).toBe(true);
  });
});

describe('old, newer and broken data', () => {
  const m: Migrations = { task: [(f) => ({ ...f, minutes: Number(f.hours ?? 0) * 60 }), (f) => ({ ...f, title: String(f.title ?? '').trim() })] };
  const event = (schemaVersion: number, fields: Record<string, Json>, id = `v${schemaVersion}`): LogEvent =>
    ({ ...createEvent({ id, now: 1, tz: 'UTC', deviceId: 'mac', seen: null }, 'task', schemaVersion, id, fields) });
  it('upgrades every older version, keeps the original event', () => {
    const s = build([event(1, { hours: 2, title: ' A ' }), event(2, { minutes: 30, title: ' B ' }), event(3, { minutes: 5, title: 'C' })], m);
    expect(s.all('task').map((t) => [t.fields.get('minutes')!.value, t.fields.get('title')!.value])).toEqual([[120, 'A'], [30, 'B'], [5, 'C']]);
    expect([...s.events()][0]!.payload.fields).toEqual({ hours: 2, title: ' A ' });
  });
  it('keeps an event from a newer app without showing it', () => {
    const s = build([event(9, { title: 'future' })], m);
    expect([s.size, s.all('task').length]).toEqual([1, 0]);
  });
  it('accepts every real event after a round trip, and never throws on garbage', async () => {
    await fc.assert(fc.property(events, (l) => { for (const e of l) expect(parseEvent(JSON.parse(JSON.stringify(e)))).toEqual(JSON.parse(JSON.stringify(e))); }));
    await fc.assert(fc.property(fc.anything(), (x) => { expect(parseEvent(x)).toBeNull(); }));
    const good = event(1, { a: 1 });
    for (const bad of [{ id: '' }, { at: NaN }, { clock: 'x' }, { schemaVersion: 1.5 }, { payload: { key: 'k', fields: [] } }, { payload: { key: 'k', fields: { a: Infinity } } }]) {
      expect(parseEvent({ ...good, ...bad })).toBeNull();
    }
  });
});

it('loads 3 heavy years (110,000 events) quickly', () => {
  const list = Array.from({ length: 110_000 }, (_, i): LogEvent => ({
    id: `e${i}`, type: 'session', schemaVersion: 1, payload: { key: `k${i % 60_000}`, fields: { minutes: i % 90, subject: 'maths' } },
    at: i, tz: 'UTC', deviceId: 'mac', clock: nextClock(null, i, 'mac'),
  }));
  const t = performance.now();
  expect(build(list).size).toBe(110_000);
  expect(performance.now() - t).toBeLessThan(1500);
});
