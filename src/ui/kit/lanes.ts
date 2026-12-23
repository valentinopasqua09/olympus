// Where the lines of a day are drawn: side by side only when they really happen together.
import type { Line } from '../../app/views/day.ts';

/** Pixels for one minute, and the least height of a line. */
export const PX = 0.92, LEAST = 24;
/** Lines that cross share the width. A quarter of an hour is drawn a little taller than it lasts: the next line only starts a few pixels lower. */
export function lanes(list: readonly Pick<Line, 'key' | 'start' | 'end'>[]): Map<string, [lane: number, of: number, lower: number]> {
  type L = (typeof list)[number]; const out = new Map<string, [number, number, number]>(), sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end); let group: L[] = [], until = -1, low = -1e9;
  const flush = () => {
    const ends: number[] = [], feet: number[] = [], at = group.map((l): [number, number] => { let k = ends.findIndex((e) => e <= l.start); if (k < 0) k = ends.length; const top = l.start * PX, lower = Math.max(0, (feet[k] ?? low) + 1 - top); ends[k] = Math.max(l.end, l.start + 5); feet[k] = Math.max(top + lower + LEAST, l.end * PX - 2); return [k, lower]; });
    group.forEach((l, i) => out.set(l.key, [at[i]![0], ends.length, Math.round(at[i]![1])])); low = Math.max(low, ...feet); group = [];
  };
  for (const l of sorted) { if (group.length && l.start >= until) flush(); group.push(l); until = Math.max(group.length === 1 ? 0 : until, l.end, l.start + 5); } flush(); return out;
}
/** A short line is thin on the drawing, not for the finger: it also answers in the free room above and below it, never on another line. */
export function reach(list: readonly Pick<Line, 'key' | 'start' | 'end'>[], places = lanes(list), finger = 44): Map<string, [up: number, down: number]> {
  const boxes = list.map((l) => { const lower = places.get(l.key)?.[2] ?? 0, top = l.start * PX + lower; return { key: l.key, top, foot: Math.max(top + LEAST, l.end * PX - 2) }; });
  return new Map(boxes.map((b) => {
    const need = Math.max(0, finger - (b.foot - b.top)), others = boxes.filter((x) => x !== b), above = Math.min(...others.filter((x) => x.top <= b.top).map((x) => b.top - x.foot), need), below = Math.min(...others.filter((x) => x.top > b.top).map((x) => x.top - b.foot), need), up = Math.max(0, Math.floor(above));
    return [b.key, [up, Math.max(0, Math.min(need - up, Math.floor(below)))]];
  }));
}
