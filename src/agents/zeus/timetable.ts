// "Here is what I understood", once I agreed, becomes facts in the log.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { LogState } from '../../core/log/state.ts';
import type { FieldsOf } from '../../core/model/kinds.ts';
import { change, remove, rows, type Change } from '../../core/model/read.ts';
import type { Question, Understood } from '../../parser/types.ts';

type Right = Pick<Understood['blocks'][number], 'activity' | 'subject' | 'sport'>;
/** The log accepts hours until noon of the next day. */
const LAST_MINUTE = 36 * 60;
const HABIT_BLOCKS = new Set(['scrolling', 'video-games', 'alcohol', 'masturbation']);
/** I corrected one line of the timetable: what it really was. A bad habit that was not one no longer counts, and the other way round. */
export function fix(u: Understood, line: number, right: Right): Understood {
  const old = u.blocks[line];
  if (!old) return u;
  const slips = { ...u.slips };
  if (HABIT_BLOCKS.has(old.activity) && old.activity !== right.activity && slips[old.activity]) { slips[old.activity]!--; if (!slips[old.activity]) delete slips[old.activity]; }
  if (HABIT_BLOCKS.has(right.activity) && old.activity !== right.activity) slips[right.activity] = (slips[right.activity] ?? 0) + 1;
  return { ...u, slips, blocks: u.blocks.map((b, i) => (i === line ? { ...b, ...right, confidence: 1 } : b)) };
}
/** "Did maths", without how long: the time I usually give it, or the planned time, is a better guess than a default. */
export function settle(u: Understood, planned: readonly { activity: string; subject: string | null; sport: string | null; start: number; end: number; rest: boolean }[], usual: (b: Right) => number | null): Understood {
  const blocks = u.blocks.map((b) => {
    if (b.said.minutes !== null || b.said.end !== null || !['study', 'anki', 'sport', 'business'].includes(b.activity)) return b;
    const asked = planned.filter((p) => !p.rest && p.activity === b.activity && p.subject === b.subject && (!b.sport || p.sport === b.sport)).reduce((s, p) => s + p.end - p.start, 0), mine = usual(b), guess = asked && mine ? Math.min(asked, (asked + mine) / 2) : asked || mine;
    return guess ? { ...b, end: b.start + Math.round(guess / 5) * 5 } : b;
  });
  return { ...u, blocks };
}
/** Usual length of a study session I forgot to tell. Assumption: the forgotten ones are the short ones. */
const MORE = 40;
/** I answered one quick question. */
export function answer(u: Understood, q: Question, value: number | string | boolean): Understood {
  const at = (block: number, change: Partial<Understood['blocks'][number]>): Understood => ({ ...u, blocks: u.blocks.map((b, i) => (i === block ? { ...b, ...change, confidence: 1 } : b)) });
  switch (q.ask) {
    case 'minutes': { const b = u.blocks[q.block]; return b && typeof value === 'number' ? at(q.block, { end: b.start + value, said: { ...b.said, minutes: value } }) : u; }
    case 'activity': { const b = u.blocks[q.block]; return b ? fix(u, q.block, { activity: value as Right['activity'], subject: b.subject, sport: b.sport }) : u; }
    case 'subject': return at(q.block, { subject: value as Right['subject'] });
    case 'slip': return value !== true ? u : q.block !== null && HABIT_BLOCKS.has(q.habit) && u.blocks[q.block] ? fix(u, q.block, { activity: q.habit as Right['activity'], subject: null, sport: null }) : { ...u, slips: { ...u.slips, [q.habit]: Math.max(1, u.slips[q.habit] ?? 0) } };
    case 'habit': return typeof value === 'number' && value > (u.slips[q.habit] ?? 0) ? { ...u, slips: { ...u.slips, [q.habit]: value } } : u;
    case 'done': {
      const part = Number(value); if (!(part > 0)) return { ...u, notDone: [...u.notDone, { activity: q.activity, subject: q.subject, sport: q.sport, why: 'denied' }] };
      const minutes = Math.round((q.minutes * Math.min(1, part)) / 5) * 5;
      return { ...u, blocks: [...u.blocks, { activity: q.activity, title: q.title, subject: q.subject, concepts: [], sport: q.sport, business: null, part: null, action: '', details: {}, start: q.start, end: q.start + minutes, said: { start: null, end: null, minutes, vague: true }, confidence: 0.8, spans: [], words: '' }] };
    }
    case 'more': {
      if (typeof value !== 'string') return u;
      const end = Math.max(...u.blocks.map((b) => b.end), 1080), start = Math.min(end, 1380);
      return { ...u, blocks: [...u.blocks, { activity: 'study', title: value, subject: value as Right['subject'], concepts: [], sport: null, business: null, part: null, action: '', details: {}, start, end: start + MORE, said: { start: null, end: null, minutes: null, vague: true }, confidence: 0.8, spans: [], words: '' }] };
    }
    case 'wake': return typeof value === 'number' ? { ...u, wake: value } : u;
    case 'bed': return typeof value === 'number' ? { ...u, bed: value } : u;
  }
}
/** Late = more than 30 minutes after my own target. Counted from the hours, so a corrected hour corrects the grade. */
export function lates(day: { wake: number | null; bed: number | null }, me: { wake: number; bed: number }): Record<string, number> {
  return { ...(day.wake !== null && day.wake > me.wake + 30 ? { 'late-wake': 1 } : {}), ...(day.bed !== null && day.bed > me.bed + 30 ? { 'late-bed': 1 } : {}) };
}

/** No activity lasts more than 16 hours or ends after 4 in the morning of the second night. A wrong hour must never make the app refuse a whole day. */
function possibleHours(start: number, end: number): { start: number; end: number } {
  const a = Math.min(Math.max(0, start), LAST_MINUTE - 5), b = Math.min(Math.max(a, end), LAST_MINUTE);
  return { start: a, end: b - a > 16 * 60 ? a + 60 : b };
}

/** Replaces everything known about this day, except what I typed in the forms. */
export function confirm(state: LogState, day: Day, u: Understood): Change[] {
  const out: Change[] = [], add = (...c: Change[]) => void out.push(...c);
  u.blocks.forEach((b, i) => {
    const fields: FieldsOf<'block'> = {
      day, ...possibleHours(b.start, b.end), activity: b.activity, title: b.title.slice(0, 300), subject: b.subject, concepts: b.concepts, business: b.business, part: b.part, action: b.action.slice(0, 60),
      sport: b.sport, effort: null, details: b.details, confidence: b.confidence, guessed: b.said.minutes === null && b.said.end === null,
    };
    add(change('block', `${day}/${i}`, fields) as Change);
  });
  for (const b of rows(state, 'block')) if (b.day === day && b.key.startsWith(`${day}/`) && Number(b.key.slice(day.length + 1)) >= u.blocks.length) add(remove('block', b.key));
  add(change('dayFacts', day, { day, told: true, confirmed: true, slips: Object.fromEntries(Object.entries(u.slips).filter(([h]) => !h.startsWith('late-'))), sick: u.sick, distress: u.distress, pains: [...new Set(u.pains)].slice(0, 20), wishes: u.tomorrow.slice(0, 20).map((w) => ({ ...w })), ...(u.wake === null ? {} : { wake: u.wake }), ...(u.bed === null ? {} : { bed: u.bed }) }) as Change);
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
