// "Here is what I understood", once I agreed, becomes facts in the log.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { LogState } from '../../core/log/state.ts';
import type { FieldsOf } from '../../core/model/kinds.ts';
import { change, remove, rows, type Change } from '../../core/model/read.ts';
import type { Understood } from '../../parser/types.ts';

/** Replaces everything known about this day, except what I typed in the forms. */
export function confirm(state: LogState, day: Day, u: Understood): Change[] {
  const out: Change[] = [], add = (...c: Change[]) => void out.push(...c);
  u.blocks.forEach((b, i) => {
    const fields: FieldsOf<'block'> = {
      day, start: b.start, end: Math.max(b.start, b.end), activity: b.activity, title: b.title.slice(0, 300), subject: b.subject, concepts: b.concepts, business: b.business, part: b.part, action: b.action.slice(0, 60),
      sport: b.sport, effort: null, details: b.details, confidence: b.confidence,
    };
    add(change('block', `${day}/${i}`, fields) as Change);
  });
  for (const b of rows(state, 'block')) if (b.day === day && b.key.startsWith(`${day}/`) && Number(b.key.slice(day.length + 1)) >= u.blocks.length) add(remove('block', b.key));
  add(change('dayFacts', day, { day, told: true, confirmed: true, wake: u.wake, slips: u.slips, sick: u.sick, distress: u.distress, pains: [...new Set(u.pains)].slice(0, 20), wishes: u.tomorrow.slice(0, 20).map((w) => ({ ...w })), ...(u.bed === null ? {} : { bed: u.bed }) }) as Change);
  // "I went to bed at 2" told the next day belongs to the night before.
  if (u.lastBed !== null) { const before = addDays(day, -1), known = state.get('dayFacts', before)?.fields.get('bed')?.value; if (known === undefined || known === null) add(change('dayFacts', before, { day: before, bed: u.lastBed }) as Change); }
  if (u.mood !== null) add(change('mood', day, { day, value: u.mood }) as Change);
  if (u.drinks !== null) add(change('healthDay', day, { day, drinks: u.drinks }) as Change);
  if (u.weightKg !== null) add(change('measure', `${day}/weight`, { day, metric: 'weight', value: u.weightKg, unit: 'kg' }) as Change);
  u.money.forEach((m, i) => add(change('moneyEntry', `${day}/m${i}`, { ...m, day }) as Change));
  for (const m of rows(state, 'moneyEntry')) if (m.key.startsWith(`${day}/m`) && Number(m.key.slice(day.length + 2)) >= u.money.length) add(remove('moneyEntry', m.key));
  const exams = rows(state, 'exam');
  for (const g of u.grades) {
    // Already typed in the form these last days? Nothing to do. Otherwise it goes to the last exam still waiting for its grade.
    if (exams.some((e) => e.subject === g.subject && e.grade === g.value && e.day <= day && daysBetween(e.day, day) <= 21)) continue;
    const waiting = exams.filter((e) => e.subject === g.subject && e.grade === null && e.day <= day && daysBetween(e.day, day) <= 45).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
    add(change('exam', waiting?.key ?? `${day}/told/${g.subject}`, waiting ? { grade: g.value } : { subject: g.subject, title: 'Test', day, grade: g.value }) as Change);
  }
  return out;
}
