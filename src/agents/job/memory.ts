// How long I remember. The public rule of modern flash-card apps (FSRS): one stability per concept, in days. Nothing here comes from the virtual humans (DECISIONS.md D17, D68).
/** Tuned on training lives only, on how often the best subject is chosen (scripts/tune-choice.ts). The rule is public, only its numbers are tuned. */
export const MEMORY = {
  /** Understanding gained: share of what is left, per hour of work, for a concept of one hour. */ learn: 0.83, /** Understood after hearing it in class. */ heard: 0.12,
  /** Stability after a first session of 30 minutes, after a class, days. */ first: 3.7, class: 1.24,
  /** Growth of the stability at each new session: bigger when I had almost forgotten (space), smaller when the memory is already old (slow), longer sessions count more (long). */
  gain: 10.3, slow: 0.1, space: 1.73, long: 0.95, /** Working again before I forgot anything still helps a little. */ again: 1.03,
  /** 10 minutes of cards on a concept, compared with 30 minutes of study. */ cards: 1.35, longest: 400,
};
/** Share still remembered after some days. */
export const curve = (days: number, stability: number): number => (stability <= 0 ? 0 : 1 / Math.sqrt(1 + ((19 / 81) * Math.max(0, days)) / stability));
/** New stability after a session. `amount`: 1 = 30 minutes of study. `left`: share still remembered just before. */
export function grow(stability: number, left: number, amount: number, first = MEMORY.first): number {
  if (stability <= 0) return Math.min(MEMORY.longest, first * amount);
  return Math.min(MEMORY.longest, stability * (1 + amount * stability ** -MEMORY.slow * (MEMORY.gain * (Math.exp(MEMORY.space * (1 - left)) - 1) + MEMORY.again)));
}
