// What I already told, seen from a form.
import type { Line } from '../app/views/day.ts';
import type { Activity, Subject } from '../core/model/kinds.ts';

/** The line of my text that a form is about to complete: the same cards, or the same sport. With two of them, the later one. */
export function toldBefore(real: readonly Line[], x: { activity: Activity | null; subject: Subject | null; sport: string | null }): Line | null {
  if (!(x.activity === 'anki' && x.subject) && !(x.activity === 'sport' && x.sport)) return null;
  const same = real.filter((l) => l.activity === x.activity && (x.activity === 'anki' ? l.subject === x.subject : l.sport === x.sport)); if (same.some((l) => l.from === 'form')) return null;
  return same.filter((l) => l.from === 'text').at(-1) ?? null;
}
