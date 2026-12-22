import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createEvent, DELETED, type Json } from '../../src/core/log/event.ts';
import { LogState } from '../../src/core/log/state.ts';
import { KINDS, type Kind } from '../../src/core/model/kinds.ts';
import { change, checkFields, problems, row, rows } from '../../src/core/model/read.ts';

const put = (s: LogState, kind: string, key: string, fields: Record<string, Json>) =>
  s.apply(createEvent({ id: `e${s.size}`, now: s.size, tz: 'UTC', deviceId: 'mac', seen: s.seen }, kind, 1, key, fields));

describe('data model', () => {
  it('fills safe defaults, keeps what I typed', () => {
    const s = new LogState();
    put(s, 'profile', 'me', { wake: 7 * 60 });
    expect(row(s, 'profile', 'me')).toMatchObject({ wake: 420, bed: 1410, lunch: 750, birthDate: null });
  });
  it('leaves out a thing without its essential part, and reports it', () => {
    const s = new LogState();
    put(s, 'exam', 'a', { subject: 'maths', day: '2027-01-15' });
    put(s, 'exam', 'b', { subject: 'maths' });
    put(s, 'exam', 'c', { subject: 'latin', day: '2027-02-30' });
    expect(rows(s, 'exam').map((e) => e.key)).toEqual(['a']);
    expect(problems(s)).toEqual([
      { kind: 'exam', key: 'b', field: 'day', what: 'missing' },
      { kind: 'exam', key: 'c', field: 'subject', what: 'invalid' }, { kind: 'exam', key: 'c', field: 'day', what: 'invalid' },
    ]);
    put(s, 'exam', 'c', { [DELETED]: true });
    expect(problems(s).length).toBe(1);
  });
  it('money is whole cents, never decimals', () => {
    const base = { type: 'revenue', day: '2027-01-01' };
    expect(checkFields('moneyEntry', { ...base, cents: 1999 }, false)).toEqual([]);
    for (const bad of [19.99, -5, '20', NaN]) expect(checkFields('moneyEntry', { ...base, cents: bad }, false).map((p) => p.field)).toEqual(['cents']);
  });
  it('accepts a full plan and refuses a broken one', () => {
    const block = { start: 600, end: 700, agent: 'job', title: 'Physics', activity: 'study', subject: 'physics', weight: 1, rest: false };
    expect(checkFields('plan', { day: '2027-01-01', madeAt: 1, blocks: [block], advice: [] }, false)).toEqual([]);
    expect(checkFields('plan', { day: '2027-01-01', madeAt: 1, blocks: [{ ...block, activity: 'flying' }] }, false).map((p) => p.field)).toEqual(['blocks']);
  });
  it('typed changes only accept fields of their kind', () => {
    expect(change('mood', '2027-01-01', { value: 4 }).fields).toEqual({ value: 4 });
    // @ts-expect-error a mood has no colour
    change('mood', 'x', { colour: 'red' });
  });
  it('never crashes and never invents an invalid value, whatever is in the log', async () => {
    const kind = fc.constantFrom(...(Object.keys(KINDS) as Kind[]));
    await fc.assert(fc.property(kind.chain((k) => fc.tuple(fc.constant(k), fc.dictionary(fc.constantFrom(...Object.keys(KINDS[k])), fc.jsonValue() as fc.Arbitrary<Json>))), ([k, fields]) => {
      const s = new LogState();
      put(s, k, 'x', fields);
      for (const { key: _, ...rest } of rows(s, k)) expect(checkFields(k, rest as Record<string, Json>, false)).toEqual([]);
    }), { numRuns: 2000 });
  });
});
