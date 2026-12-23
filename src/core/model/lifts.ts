// The exercises of one session. The first one has its own fields; the others are kept together in one short text.
export interface Lift { exercise: string; sets: number | null; reps: number | null; kg: number | null }
const text = (x: number | null): string => (x === null ? '' : String(x)), num = (x: string | undefined): number | null => { const n = Number(x); return x && Number.isFinite(n) && n > 0 ? n : null; };

/** The exercise I said the most about comes first. */
export function writeLifts(list: readonly Lift[]): Record<string, string> {
  const told = (l: Lift) => Number(l.reps !== null) + Number(l.kg !== null), [first, ...more] = [...list].sort((a, b) => told(b) - told(a)).slice(0, 7); if (!first) return {};
  return { ...(first.exercise ? { exercise: first.exercise } : {}), ...(first.sets !== null ? { sets: text(first.sets) } : {}), ...(first.reps !== null ? { reps: text(first.reps) } : {}), ...(first.kg !== null ? { kg: text(first.kg) } : {}), ...(more.length ? { more: more.map((l) => [l.exercise, text(l.sets), text(l.reps), text(l.kg)].join(',')).join(';') } : {}) };
}
export function readLifts(d: Readonly<Record<string, string>>): Lift[] {
  const first: Lift = { exercise: d.exercise ?? '', sets: num(d.sets), reps: num(d.reps), kg: num(d.kg) };
  const more = (d.more ?? '').split(';').filter(Boolean).map((x): Lift => { const [exercise = '', sets, reps, kg] = x.split(','); return { exercise, sets: num(sets), reps: num(reps), kg: num(kg) }; });
  return [...(first.exercise || first.reps !== null || first.kg !== null ? [first] : []), ...more];
}
/** "squat 80 kg × 10", in whole lines only. */
export function sayLifts(d: Readonly<Record<string, string>>, room = 60): string {
  const all = readLifts(d).filter((l) => l.kg !== null && l.reps !== null).map((l) => `${l.exercise ? `${l.exercise} ` : ''}${l.kg} kg × ${l.reps}`);
  let out = all[0] ?? ''; for (const x of all.slice(1)) { if (out.length + x.length + 2 > room) break; out += `, ${x}`; } return out;
}
/** The same session told in two parts. */
export function joinLifts(a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>): Record<string, string> {
  const list = readLifts(a), out: Record<string, string> = { ...a, ...b }; for (const k of ['exercise', 'sets', 'reps', 'kg', 'more']) delete out[k];
  for (const l of readLifts(b)) {
    // Said again with other numbers: the last word counts.
    const same = list.find((x) => x.exercise === l.exercise) ?? list.find((x) => !x.exercise || !l.exercise);
    if (same) { same.exercise ||= l.exercise; same.sets = l.sets ?? same.sets; same.reps = l.reps ?? same.reps; same.kg = l.kg ?? same.kg; } else list.push(l);
  }
  return { ...out, ...writeLifts(list) };
}
