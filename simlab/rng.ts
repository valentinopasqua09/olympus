// Repeatable luck. `fork(label)` depends only on the seed and the label, never on what was drawn before.
// So two lives with the same seed meet the same events, even if they behave differently: fair comparisons.
function hash(text: string): [number, number, number, number] {
  let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067); b = c ^ Math.imul(b ^ k, 2869860233);
    c = d ^ Math.imul(c ^ k, 951274213); d = a ^ Math.imul(d ^ k, 2716044179);
  }
  a = Math.imul(c ^ (a >>> 18), 597399067); b = Math.imul(d ^ (b >>> 22), 2869860233);
  c = Math.imul(a ^ (c >>> 17), 951274213); d = Math.imul(b ^ (d >>> 19), 2716044179);
  return [(a ^ b ^ c ^ d) >>> 0, (b ^ a) >>> 0, (c ^ a) >>> 0, (d ^ a) >>> 0];
}

export class Rng {
  readonly #seed: string;
  #a: number; #b: number; #c: number; #d: number;
  constructor(seed: string) { this.#seed = seed; [this.#a, this.#b, this.#c, this.#d] = hash(seed); for (let i = 0; i < 12; i++) this.next(); }
  fork(label: string): Rng { return new Rng(`${this.#seed}/${label}`); }
  next(): number {
    const t = (this.#a + this.#b + this.#d) | 0;
    this.#d = (this.#d + 1) | 0; this.#a = this.#b ^ (this.#b >>> 9); this.#b = (this.#c + (this.#c << 3)) | 0;
    this.#c = (this.#c << 21) | (this.#c >>> 11); this.#c = (this.#c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  chance(p: number): boolean { return this.next() < p; }
  range(min: number, max: number): number { return min + (max - min) * this.next(); }
  int(min: number, max: number): number { return Math.floor(this.range(min, max + 1)); }
  normal(mean = 0, sd = 1): number { return mean + sd * Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next()); }
  lognormal(median: number, sigma: number): number { return median * Math.exp(this.normal(0, sigma)); }
  gumbel(): number { return -Math.log(-Math.log(Math.min(Math.max(this.next(), 1e-12), 1 - 1e-12))); }
  poisson(mean: number): number {
    if (mean > 30) return Math.max(0, Math.round(this.normal(mean, Math.sqrt(mean))));
    const limit = Math.exp(-mean);
    let n = 0;
    for (let p = this.next(); p > limit; p *= this.next()) n++;
    return n;
  }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]!; }
  weighted<T>(list: readonly (readonly [T, number])[]): T {
    let left = this.next() * list.reduce((s, [, w]) => s + w, 0);
    for (const [v, w] of list) if ((left -= w) < 0) return v;
    return list.at(-1)![0];
  }
  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { const j = this.int(0, i); [out[i], out[j]] = [out[j]!, out[i]!]; }
    return out;
  }
}

export const clamp = (x: number, min = 0, max = 1): number => Math.min(max, Math.max(min, x));
export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));
