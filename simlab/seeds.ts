// Groups of luck. Locked seeds open only at a gate, and are never used to tune anything (spec 14e).
/** `locked-b`: a second locked group. A target counts only when it is reached on both. */
export type Group = 'training' | 'validation' | 'locked' | 'locked-b' | 'night';
const LOCKED_VERSION = { locked: 25, 'locked-b': 26 }; // raise them to throw the locked seeds away (23: refused by the second gate 8, D284; 24: never opened; 21 and 22: read by gate 8; 19 and 20: read by the gate of steps 6 and 7; 17 and 18: too much asked after a trip and a slow planner, D220; 15 and 16: that gate was stopped by GitHub after 5 h 50 without any score, D199; 13 and 14: that gate was stopped five minutes after its start, nothing read, to repair the reader first, D185; 11: gate 6, a rest of five minutes found, D153; 12: opened with it; 9 and 10: gate 5; 3 and 4: opened on 23 December, a fault found, D80; 5 and 6: gate 4; 7 and 8: opened on 24 December, a false bad habit found, D141)
const VALIDATION_VERSION = 2; // version 1 helped to find the fever mistake: it no longer proves anything
export function seeds(group: Group, count: number, gate = process.env.OLYMPUS_GATE === '1', date = ''): string[] {
  const locked = group === 'locked' || group === 'locked-b';
  if (locked && !gate) throw new Error('Locked seeds open only at a gate: OLYMPUS_GATE=1');
  const prefix = locked ? `locked-v${LOCKED_VERSION[group]}` : group === 'night' ? `night-${date}` : group === 'validation' ? `validation-v${VALIDATION_VERSION}` : group;
  return Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
}
