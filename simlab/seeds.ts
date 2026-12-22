// Three groups of luck. Locked seeds open only at a gate, and are never used to tune anything (spec 14e).
export type Group = 'training' | 'validation' | 'locked' | 'night';
const LOCKED_VERSION = 1; // raise it to throw the locked seeds away
export function seeds(group: Group, count: number, gate = process.env.OLYMPUS_GATE === '1', date = ''): string[] {
  if (group === 'locked' && !gate) throw new Error('Locked seeds open only at a gate: OLYMPUS_GATE=1');
  const prefix = group === 'locked' ? `locked-v${LOCKED_VERSION}` : group === 'night' ? `night-${date}` : group;
  return Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);
}
