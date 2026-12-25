// Where a number can be written near its point without a line running through it.
type Point = readonly [x: number, y: number];
/** The foot of the text nearest to `want`, between `top` and `bottom`, where none of the lines crosses the box from `left` to `right`. If every place is crossed, the wanted one. */
export function spot(want: number, left: number, right: number, lines: readonly (readonly Point[])[], top: number, bottom: number): number {
  const spans: [number, number][] = [];
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1]!, [bx, by] = l[i]!, from = Math.max(left, ax), to = Math.min(right, bx); if (from > to) continue;
    const at = (x: number) => (bx === ax ? by : ay + ((by - ay) * (x - ax)) / (bx - ax)), p = at(from), q = at(to); spans.push([Math.min(p, q) - 3, Math.max(p, q) + 3]);
  }
  const free = (foot: number) => foot >= top && foot <= bottom && !spans.some(([a, b]) => a < foot + 1 && b > foot - 11);
  for (let d = 0; d <= bottom - top; d++) { if (free(want - d)) return want - d; if (free(want + d)) return want + d; }
  return want;
}
