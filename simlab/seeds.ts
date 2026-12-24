// Groups of luck. Locked seeds open only at a gate, and are never used to tune anything (spec 14e).
/** `locked-b`: a second locked group. A target counts only when it is reached on both. */
export type Group = 'training' | 'validation' | 'locked' | 'locked-b' | 'night';
const LOCKED_VERSION = { locked: 7, 'locked-b': 8 }; // raise them to throw the locked seeds away (3 and 4: opened on 23 December, a fault found, D80; 5 and 6: gate 4)
const VALIDATION_VERSION = 2; // version 1 helped to find the fever mistake: it no longer proves anything
export function seeds(group: Group, count: number, gate = process.env.OLYMPUS_GATE === '1', date = ''): string[] {
  const locked = group === 'locked' || group === 'locked-b';
  if (locked && !gate) throw new Error('Locked seeds open only at a gate: OLYMPUS_GATE=1');
  const prefix = locked ? `locked-v${LOCKED_VERSION[group]}` : group === 'night' ? `night-${date}` : group === 'validation' ? `validation-v${VALIDATION_VERSION}` : group;
  return Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
}
