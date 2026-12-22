// Knowledge and forgetting. Each piece of work leaves its own trace, and each trace fades as a power of time.
import type { SimConcept } from './calendar.ts';
import { P } from './params.ts';
import { clamp, sigmoid } from './rng.ts';

export class Mind {
  readonly #understanding = new Map<string, number>();
  readonly #traces = new Map<string, [time: number, weight: number][]>();
  readonly #memory: number;
  constructor(memory: number) { this.#memory = memory; }
  /** The same mind, to try "what if". */
  copy(): Mind { const m = new Mind(this.#memory); for (const [k, v] of this.#understanding) m.#understanding.set(k, v); for (const [k, v] of this.#traces) m.#traces.set(k, [...v]); return m; }

  /** `time` in days. `quality` 0-1: attention during this work. */
  learn(concept: SimConcept, minutes: number, quality: number, time: number): void {
    const u = this.understanding(concept.id);
    this.#understanding.set(concept.id, u + (1 - u) * (1 - Math.exp(-1.9 * quality * minutes / 60 / concept.hoursNeeded)));
    this.#trace(concept.id, time, quality * (minutes / 30) ** 0.7);
  }
  hearInClass(concept: SimConcept, attention: number, time: number): void {
    this.#understanding.set(concept.id, Math.max(this.understanding(concept.id), P.classUnderstanding * attention * clamp(1.35 - concept.difficulty * 0.1)));
    this.#trace(concept.id, time, 0.5 * attention);
  }
  /** Flash cards refresh memory, but teach little that is new. */
  review(id: string, minutes: number, quality: number, time: number): void {
    if (this.understanding(id) > 0.05) this.#trace(id, time, 1.6 * quality * (minutes / 10) ** 0.6);
  }
  #trace(id: string, time: number, weight: number): void {
    if (weight <= 0) return;
    const list = this.#traces.get(id);
    if (list) list.push([time, weight]); else this.#traces.set(id, [[time, weight]]);
  }
  understanding(id: string): number { return this.#understanding.get(id) ?? 0; }
  recall(id: string, time: number): number {
    let sum = 0;
    for (const [t, w] of this.#traces.get(id) ?? []) if (t < time) sum += w * Math.max(0.04, time - t) ** -(P.forgettingPower / this.#memory);
    return sum > 0 ? sigmoid((Math.log(sum) - P.recallThreshold) / P.recallSpread) : 0;
  }
  /** What the person can really do with this concept now. */
  mastery(id: string, time: number): number { return this.understanding(id) * this.recall(id, time); }
}
