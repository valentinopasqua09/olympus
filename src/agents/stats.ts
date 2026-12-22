// Small statistics that one strange day cannot break.
export const clamp = (x: number, min = 0, max = 1): number => Math.min(max, Math.max(min, x));
export const sum = (l: readonly number[]): number => l.reduce((s, x) => s + x, 0);
export const mean = (l: readonly number[]): number => (l.length ? sum(l) / l.length : NaN);
export function quantile(list: readonly number[], q: number): number {
  if (!list.length) return NaN;
  const l = [...list].sort((a, b) => a - b), at = clamp(q) * (l.length - 1), i = Math.floor(at);
  return l[i]! + (at - i) * ((l[i + 1] ?? l[i]!) - l[i]!);
}
export const median = (l: readonly number[]): number => quantile(l, 0.5);
/** Usual distance to the median, on the scale of a standard deviation. */
export function spread(l: readonly number[]): number { const m = median(l); return 1.4826 * median(l.map((x) => Math.abs(x - m))); }
/** Average after pulling extreme values back to 3 usual distances. */
export function robustMean(l: readonly number[]): number {
  if (l.length < 4) return median(l);
  const m = median(l), s = spread(l) || 1e-9;
  return mean(l.map((x) => clamp(x, m - 3 * s, m + 3 * s)));
}
/** Theil-Sen: the median slope between all pairs of points. */
export function slope(points: readonly (readonly [x: number, y: number])[]): number {
  const slopes: number[] = [];
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) { const dx = points[j]![0] - points[i]![0]; if (dx) slopes.push((points[j]![1] - points[i]![1]) / dx); }
  return slopes.length ? median(slopes) : NaN;
}
/** Moving average with a memory of `days`, for daily values. */
export function ewma(values: readonly number[], days: number, start = 0): number { let a = start; for (const v of values) a += (v - a) * (1 - Math.exp(-1 / days)); return a; }
export function correlation(a: readonly number[], b: readonly number[]): number {
  const ma = mean(a), mb = mean(b); let ab = 0, aa = 0, bb = 0;
  a.forEach((x, i) => { const p = x - ma, q = b[i]! - mb; ab += p * q; aa += p * p; bb += q * q; });
  return aa && bb ? ab / Math.sqrt(aa * bb) : NaN;
}
/** Bell curve: share of the values below x. */
export function normalBelow(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804 * Math.exp((-x * x) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - p : p;
}
export const round = (x: number, step = 1): number => Math.round(x / step) * step;
