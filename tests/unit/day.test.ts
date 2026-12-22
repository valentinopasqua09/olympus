import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, dayHours, dayOf, daysBetween, dayStart, isDay, isTimeZone, momentOf, weekday } from '../../src/core/day.ts';

const PARIS = 'Europe/Paris';
const zone = fc.constantFrom(PARIS, 'UTC', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Apia', 'America/St_Johns');
const day = fc.integer({ min: 0, max: 4000 }).map((n) => addDays('2024-01-01', n));

describe('my day', () => {
  it('ends at 4:00: what I write at 1:00 belongs to yesterday', () => {
    expect(dayOf(Date.parse('2026-12-23T01:00:00+01:00'), PARIS)).toBe('2026-12-22');
    expect(dayOf(Date.parse('2026-12-23T03:59:59+01:00'), PARIS)).toBe('2026-12-22');
    expect(dayOf(Date.parse('2026-12-23T04:00:00+01:00'), PARIS)).toBe('2026-12-23');
  });
  it('days follow each other with no gap and no overlap, everywhere', () => fc.assert(fc.property(day, zone, (d, tz) => {
    const start = dayStart(d, tz);
    expect(dayOf(start, tz)).toBe(d);
    expect(dayOf(start - 1000, tz)).toBe(addDays(d, -1));
    expect(dayOf(dayStart(addDays(d, 1), tz) - 1000, tz)).toBe(d);
  }), { numRuns: 2000 }));
  it('every moment belongs to the day that contains it', () => fc.assert(fc.property(day, zone, fc.double({ min: 0, max: 0.9999, noNaN: true }), (d, tz, part) => {
    const [a, b] = [dayStart(d, tz), dayStart(addDays(d, 1), tz)];
    expect(dayOf(a + (b - a) * part, tz)).toBe(d);
  }), { numRuns: 2000 }));
});

describe('clock changes and calendar', () => {
  it('summer and winter time: 23 and 25 hour days', () => {
    // The change happens at 2:00-3:00 on Sunday, so it belongs to my Saturday.
    expect([dayHours('2026-03-28', PARIS), dayHours('2026-10-24', PARIS), dayHours('2026-06-01', PARIS)]).toEqual([23, 25, 24]);
  });
  it('a time that does not exist becomes the moment just after; a time that exists twice is the first', () => {
    expect(new Date(momentOf('2026-03-29', 150, PARIS)).toISOString()).toBe('2026-03-29T01:30:00.000Z');
    expect(new Date(momentOf('2026-10-25', 150, PARIS)).toISOString()).toBe('2026-10-25T00:30:00.000Z');
  });
  it('29 February, weekdays, impossible dates', () => {
    expect([addDays('2028-02-28', 1), addDays('2028-02-29', 1), addDays('2027-02-28', 1)]).toEqual(['2028-02-29', '2028-03-01', '2027-03-01']);
    expect([daysBetween('2028-02-01', '2028-03-01'), weekday('2026-12-22'), weekday('2026-12-27')]).toEqual([29, 2, 7]);
    expect(['2028-02-29', '2027-02-29', '2026-13-01', 'x'].map(isDay)).toEqual([true, false, false, false]);
    expect([isTimeZone(PARIS), isTimeZone('Mars/Base')]).toEqual([true, false]);
  });
});
