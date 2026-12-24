// My week of classes, drawn with a finger: one tap paints an hour, a second one erases it. Any class typed by hand is cut and joined cleanly.
import type { Subject } from '../core/model/kinds.ts';
export interface Class { key: string; weekday: number; start: number; end: number; title: string; subject: Subject | null }
export interface Brush { title: string; subject: Subject | null }
/** Under this, a piece left by a cut is not a class any more. */
const LEAST = 15;
const same = (a: Brush, b: Brush): boolean => a.subject === b.subject && a.title === b.title;
export const paintedAt = (list: readonly Class[], weekday: number, from: number, to: number): Class | null => list.filter((c) => c.weekday === weekday && c.start < to && c.end > from).sort((a, b) => Math.min(b.end, to) - Math.max(b.start, from) - (Math.min(a.end, to) - Math.max(a.start, from)))[0] ?? null;
/** What to save and what to erase. The same brush twice on the same hour erases it. */
export function paint(list: readonly Class[], brush: Brush, weekday: number, from: number, to: number, key: () => string): { put: Class[]; gone: string[] } {
  const here = list.filter((c) => c.weekday === weekday), under = paintedAt(here, weekday, from, to), off = under !== null && same(under, brush), put: Class[] = [], gone: string[] = [];
  for (const c of here) {
    if (c.end <= from || c.start >= to) continue;
    const before = { ...c, end: from }, after = { ...c, start: to }, parts = [before, after].filter((x) => x.end - x.start >= LEAST);
    if (!parts.length) gone.push(c.key); else parts.forEach((x, i) => put.push(i ? { ...x, key: key() } : x));
  }
  if (off) return { put, gone };
  // Two hours of the same class that touch are one class.
  const kept = here.filter((c) => !gone.includes(c.key)).map((c) => put.find((x) => x.key === c.key) ?? c).concat(put.filter((x) => !here.some((c) => c.key === x.key))), left = kept.find((c) => same(c, brush) && c.end === from), right = kept.find((c) => same(c, brush) && c.start === to);
  const one: Class = { key: left?.key ?? right?.key ?? key(), weekday, ...brush, start: left?.start ?? from, end: right?.end ?? to };
  if (left && right) gone.push(right.key);
  return { put: [...put.filter((x) => x.key !== one.key && !gone.includes(x.key)), one], gone };
}
