// Hybrid logical clock. Always moves forward, even if the device clock jumps back, and sorts as plain text.
export type Clock = string;

const MS = 9;
const COUNT = 4;
const MAX_COUNT = 36 ** COUNT - 1;
const pad = (n: number, size: number) => n.toString(36).padStart(size, '0');
const PATTERN = /^[0-9a-z]{9}-[0-9a-z]{4}-[0-9a-z-]{1,64}$/;

export const isClock = (value: unknown): value is Clock => typeof value === 'string' && PATTERN.test(value);
export const clockTime = (clock: Clock): number => parseInt(clock.slice(0, MS), 36);

/** `seen` is the highest clock this device knows, its own or received. */
export function nextClock(seen: Clock | null, now: number, deviceId: string): Clock {
  let ms = Math.max(0, Math.floor(now));
  let count = 0;
  if (seen !== null && clockTime(seen) >= ms) {
    ms = clockTime(seen);
    count = parseInt(seen.slice(MS + 1, MS + 1 + COUNT), 36) + 1;
    if (count > MAX_COUNT) { ms += 1; count = 0; }
  }
  return `${pad(ms, MS)}-${pad(count, COUNT)}-${deviceId}`;
}

export const maxClock = (a: Clock | null, b: Clock | null): Clock | null => (a === null || (b !== null && b > a) ? b : a);
