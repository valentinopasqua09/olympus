// "My day" ends at 4:00 by default, so a late evening stays in one piece.
export type Day = string; // 'YYYY-MM-DD'
export const DAY_END_HOUR = 4;
const HOUR = 3_600_000;

const formats = new Map<string, Intl.DateTimeFormat>();
function format(tz: string): Intl.DateTimeFormat {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    formats.set(tz, f);
  }
  return f;
}

/** Wall-clock time at that moment, written as if it were UTC. */
function wall(at: number, tz: string): number {
  const p: Record<string, number> = {};
  for (const { type, value } of format(tz).formatToParts(at)) p[type] = Number(value);
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
}

/** Same question, same answer: the same few hundred days are asked thousands of times. */
function remember<A, B>(make: (a: A) => B): (a: A) => B { const seen = new Map<A, B>(); return (a) => { let b = seen.get(a); if (b === undefined) { b = make(a); if (seen.size > 5000) seen.clear(); seen.set(a, b); } return b; }; }
const isoText = remember((utc: number): Day => new Date(utc).toISOString().slice(0, 10));
const iso = (utc: number): Day => (utc % (24 * HOUR) === 0 ? isoText(utc) : new Date(utc).toISOString().slice(0, 10));
const midnight = remember((day: Day): number => Date.parse(`${day}T00:00:00Z`));

export const isTimeZone = (tz: string): boolean => { try { format(tz); return true; } catch { return false; } };
export const isDay = (text: string): boolean => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(midnight(text)) && iso(midnight(text)) === text;
export const addDays = (day: Day, n: number): Day => iso(midnight(day) + n * 24 * HOUR);
export const daysBetween = (from: Day, to: Day): number => Math.round((midnight(to) - midnight(from)) / (24 * HOUR));
/** 1 = Monday ... 7 = Sunday */
export const weekday = (day: Day): number => new Date(midnight(day)).getUTCDay() || 7;

export const dayOf = (at: number, tz: string, endHour = DAY_END_HOUR): Day => iso(wall(at, tz) - endHour * HOUR);

/** Moment when the clock on the wall shows this time. In a skipped hour (summer time), the moment just after. */
export function momentOf(day: Day, minutes: number, tz: string): number {
  const target = midnight(day) + minutes * 60_000;
  const candidates = [-1, 1].map((side) => {
    const near = target + side * 24 * HOUR;
    return target - (wall(near, tz) - near);
  });
  const exact = candidates.filter((c) => wall(c, tz) === target);
  return exact.length ? Math.min(...exact) : Math.max(...candidates);
}

export const dayStart = (day: Day, tz: string, endHour = DAY_END_HOUR): number => momentOf(day, endHour * 60, tz);
/** 24 hours, except on the two clock-change days (23 or 25). */
export const dayHours = (day: Day, tz: string): number => (dayStart(addDays(day, 1), tz) - dayStart(day, tz)) / HOUR;
