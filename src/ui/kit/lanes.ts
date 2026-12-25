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
/** A short line is thin on the drawing, not for the finger: it also answers in the free room above and below it. Squeezed between two lines, it borrows the edge of a tall neighbour, which keeps a whole finger for itself. */
export function reach(list: readonly Pick<Line, 'key' | 'start' | 'end'>[], places = lanes(list), finger = 44): Map<string, [up: number, down: number]> {
  const boxes = list.map((l) => { const lower = places.get(l.key)?.[2] ?? 0, top = l.start * PX + lower; return { key: l.key, top, foot: Math.max(top + LEAST, l.end * PX - 2) }; });
  // From top to bottom: the free room between two short lines is given once, not promised to both.
  const taken = new Map<string, number>(), foot = (x: (typeof boxes)[number]) => x.foot + (taken.get(x.key) ?? 0);
  return new Map([...boxes].sort((a, b) => a.top - b.top).map((b) => {
    const need = Math.max(0, finger - (b.foot - b.top)), others = boxes.filter((x) => x !== b), over = others.filter((x) => x.top <= b.top), under = others.filter((x) => x.top > b.top), spare = (x: (typeof boxes)[number]) => Math.max(0, Math.floor((x.foot - x.top - finger) / 2));
    const room = (side: typeof boxes, gap: (x: (typeof boxes)[number]) => number, lend: boolean) => Math.max(0, Math.floor(Math.min(need, ...side.map((x) => gap(x) + (lend ? spare(x) : 0)))));
    const above = (x: (typeof boxes)[number]) => b.top - foot(x), below = (x: (typeof boxes)[number]) => x.top - b.foot;
    let up = room(over, above, false), down = Math.min(need - up, room(under, below, false));
    if (up + down < need) down = Math.min(need - up, room(under, below, true)); if (up + down < need) up = Math.min(need - down, room(over, above, true));
    taken.set(b.key, down); return [b.key, [up, down]];
  }));
}
/** Where the name of a class is written behind my lines: at the bottom, else at the top, else not at all. It never sticks out from under a line. */
export const nameOf = (busy: { start: number; end: number }, lines: readonly { start: number; end: number }[]): '' | 'above' | 'covered' => { const free = (a: number, b: number) => !lines.some((l) => l.start < b && l.end > a); return free(busy.end - 26, busy.end) ? '' : free(busy.start, busy.start + 26) ? 'above' : 'covered'; };
