// What I know and how fast I forget it. One stability per concept (in days), as in flash-card apps.
import { clamp } from '../stats.ts';

export interface Memory { id: string; /** Hours to learn it well. */ need: number; importance: number; /** Understood, 0-1. */ known: number; /** Days for recall to fall to 90%. */ stability: number; last: number }
/** Tuned on training lives only (scripts/tune-job.ts). */
export const MEMORY = { learn: 1.3, first: 40, grow: 0.9, cards: 0.55, heard: 0.25, /** Share of my usual work on a day I did not tell. */ silent: 0.85, asked: 0.6, longest: 400 };

export const recall = (m: Memory, day: number): number => (m.known <= 0 ? 0 : (1 + ((19 / 81) * Math.max(0, day - m.last)) / m.stability) ** -0.5);
export const mastery = (m: Memory, day: number): number => m.known * recall(m, day);

/** Work on a concept. Working when I had started to forget makes the memory last longer. */
export function work(m: Memory, minutes: number, day: number, kind: 'study' | 'cards' = 'study'): void {
  if (minutes <= 0) return;
  const before = recall(m, day), strength = kind === 'study' ? 1 : MEMORY.cards;
  if (kind === 'study') m.known += (1 - m.known) * (1 - Math.exp((-MEMORY.learn * minutes) / 60 / m.need));
  else if (m.known > 0) m.known += (1 - m.known) * (1 - Math.exp((-0.25 * MEMORY.learn * minutes) / 60 / m.need));
  m.stability = clamp(Math.max(m.stability, MEMORY.first) * (1 + MEMORY.grow * strength * Math.sqrt(minutes / 30) * (1.1 - before)), MEMORY.first, MEMORY.longest);
  m.last = day;
}
/** Heard in class: a first idea, quickly forgotten. */
export function hear(m: Memory, day: number): void {
  if (m.known < MEMORY.heard) m.known = MEMORY.heard;
  m.stability = Math.max(m.stability, MEMORY.first); m.last = day;
}
/** Flash cards tell how much I really remember: the estimate moves towards it. */
export function correct(m: Memory, share: number, day: number, trust = 0.35): void {
  const days = Math.max(0.5, day - m.last), p = clamp(share, 0.3, 0.985);
  const seen = ((19 / 81) * days) / (p ** -2 - 1);
  if (m.known > 0) m.stability = clamp(m.stability ** (1 - trust) * seen ** trust, 0.5, MEMORY.longest);
}
/** Average of a list of concepts, the important ones count more. */
export function score(list: readonly Memory[], day: number): number {
  let sum = 0, weight = 0;
  for (const m of list) { sum += m.importance * mastery(m, day); weight += m.importance; }
  return weight ? sum / weight : 0;
}
