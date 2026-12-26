// "Here is what I understood", once I agreed, becomes facts in the log.
import { addDays, daysBetween, weekday, type Day } from '../../core/day.ts';
import type { LogState } from '../../core/log/state.ts';
import type { FieldsOf } from '../../core/model/kinds.ts';
import { change, remove, rows, type Change } from '../../core/model/read.ts';
import type { Edge, Question, Understood } from '../../parser/types.ts';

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
    if (b.booked || b.said.minutes !== null || b.said.end !== null || !['study', 'anki', 'sport', 'business'].includes(b.activity)) return b;
    const asked = planned.filter((p) => !p.rest && p.activity === b.activity && p.subject === b.subject && (!b.sport || p.sport === b.sport)).reduce((s, p) => s + p.end - p.start, 0), mine = usual(b), guess = asked && mine ? Math.min(asked, (asked + mine) / 2) : asked || mine;
    return guess ? { ...b, end: b.start + Math.round(guess / 5) * 5 } : b;
  });
  return { ...u, blocks };
}
/** Two things at once, and one of them has no hour of its own (its usual length pushed it, or the day was full): it slides to the nearest free place, two hours away at most, with its length, still between the hours I gave before and after it in my story. A length I did not say stops where the next hour I gave begins. No place near: it stays. */
export function untangle(u: Understood, until: (text: number) => number, up: number): Understood {
  type Line = Understood['blocks'][number]; const blocks = [...u.blocks], loose = (b: Line) => b.said.start === null && b.said.end === null && /* My timetable knows the hours of a class: things happen inside it, it never moves. */ b.activity !== 'class' && b.activity !== 'exam' && !b.booked, near = (s: number, b: Line) => Math.abs(s - b.start) <= 120, order = blocks.map((_, i) => i).sort((i, j) => { const a = blocks[i]!.spans[0], b = blocks[j]!.spans[0]; return a && b ? a.text - b.text || a.from - b.from : i - j; });
  // Lines without an hour that come later in the story make way: they are placed after this one.
  const set = new Set(order.filter((i) => !loose(blocks[i]!))), others = (i: number) => blocks.filter((_, k) => k !== i && set.has(k)), over = (s: number, e: number, i: number) => others(i).some((x) => Math.min(x.end, e) - Math.max(x.start, s) > 0);
  blocks.forEach((b, i) => { if (b.said.start === null || b.said.end !== null || b.said.minutes !== null || b.activity === 'class' || b.activity === 'exam') return; const next = blocks.filter((x, k) => k !== i && x.said.start !== null && x.start >= b.start + 10).map((x) => x.start).sort((x, y) => x - y)[0]; if (next !== undefined && next < b.end) blocks[i] = { ...b, end: next }; });
  order.forEach((i, n) => {
    const b = blocks[i]!, long = b.end - b.start; if (!loose(b)) return; set.add(i); if (!b.spans[0] || !others(i).some((x) => Math.min(x.end, b.end) - Math.max(x.start, b.start) > 5)) return;
    const hour = (l: number[]) => l.map((k) => blocks[k]!).find((x) => !loose(x)), before = hour(order.slice(0, n).reverse()), after = hour(order.slice(n + 1));
    const lo = before && before.start <= b.start ? Math.max(up, before.start) : up, hi = Math.min(until(b.spans[0].text), after && after.end >= b.end ? after.end : Infinity);
    const place = others(i).flatMap((x) => [x.end, x.start - long]).filter((s) => near(s, b) && s >= lo && s + long <= hi && !over(s, s + long, i)).sort((x, y) => Math.abs(x - b.start) - Math.abs(y - b.start) || x - y)[0];
    if (place !== undefined) { blocks[i] = { ...b, start: place, end: place + long }; return; }
    // No hole is long enough: the length was only my guess, so it takes the largest hole.
    if (b.said.minutes !== null) { for (const k of order.slice(0, n)) { const x = blocks[k]!; if (loose(x) && x.said.minutes === null && x.end > b.start && x.start <= b.start - 10) blocks[k] = { ...x, end: b.start }; } return; }
    const from = [lo, ...others(i).map((x) => x.end)].filter((s) => near(s, b) && s >= lo && s < hi && !over(s, s + 10, i)).map((s) => ({ s, e: Math.min(hi, s + long, ...others(i).flatMap((x) => (x.start >= s ? [x.start] : []))) })).filter((x) => x.e - x.s >= 10).sort((x, y) => y.e - y.s - (x.e - x.s) || x.s - y.s)[0];
    if (from) blocks[i] = { ...b, start: from.s, end: from.e };
  });
  return { ...u, blocks };
}
/** I answered one quick question. */
export function answer(u: Understood, q: Question, value: number | string | boolean): Understood {
  const at = (block: number, change: Partial<Understood['blocks'][number]>): Understood => ({ ...u, blocks: u.blocks.map((b, i) => (i === block ? { ...b, ...change, confidence: 1 } : b)) });
  switch (q.ask) {
    case 'minutes': { const b = u.blocks[q.block]; return b && typeof value === 'number' ? at(q.block, { end: b.start + value, said: { ...b.said, minutes: value } }) : u; }
    case 'activity': { const b = u.blocks[q.block]; return b ? fix(u, q.block, { activity: value as Right['activity'], subject: b.subject, sport: b.sport }) : u; }
    case 'subject': return at(q.block, { subject: value as Right['subject'] });
    case 'slip': {
      const b = q.block === null ? undefined : u.blocks[q.block], line = b?.activity === q.habit;
      // The line is drawn already, but it was not counted. "Yes" counts it. "Not me": it was only a pause.
      if (line) return value === true ? { ...u, slips: { ...u.slips, [q.habit]: (u.slips[q.habit] ?? 0) + 1 } } : at(q.block!, { activity: 'rest', title: 'rest' });
      return value !== true ? u : q.block !== null && HABIT_BLOCKS.has(q.habit) && u.blocks[q.block] ? fix(u, q.block, { activity: q.habit as Right['activity'], subject: null, sport: null }) : { ...u, slips: { ...u.slips, [q.habit]: Math.max(1, u.slips[q.habit] ?? 0) } };
    }
    case 'habit': return typeof value === 'number' && value > (u.slips[q.habit] ?? 0) ? { ...u, slips: { ...u.slips, [q.habit]: value } } : u;
    case 'done': {
      const part = Number(value); if (!(part > 0)) return { ...u, notDone: [...u.notDone, { activity: q.activity, subject: q.subject, sport: q.sport, why: 'denied' }] };
      const minutes = Math.round((q.minutes * Math.min(1, part)) / 5) * 5;
      return { ...u, blocks: [...u.blocks, { activity: q.activity, title: q.title, subject: q.subject, concepts: [], sport: q.sport, business: null, part: null, action: '', details: {}, start: q.start, end: q.start + minutes, said: { start: null, end: null, minutes, vague: true }, confidence: 0.8, spans: [], words: '' }] };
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
      sport: b.sport, effort: null, details: b.details, confidence: b.confidence, guessed: b.said.minutes === null && b.said.end === null, anchor: '',
    };
    add(change('block', `${day}/${i}`, fields) as Change);
  });
  for (const b of rows(state, 'block')) if (b.day === day && b.key.startsWith(`${day}/`) && Number(b.key.slice(day.length + 1)) >= u.blocks.length) add(remove('block', b.key));
  add(change('dayFacts', day, { day, told: true, confirmed: true, slips: Object.fromEntries(Object.entries(u.slips).filter(([h]) => !h.startsWith('late-'))), sick: u.sick, distress: u.distress, pains: [...new Set(u.pains)].slice(0, 20), healed: u.healed.slice(0, 20), wishes: u.tomorrow.filter((x) => !x.later && !x.exam).slice(0, 20).map(({ activity, subject, sport, minutes }) => ({ activity, subject, sport, minutes: minutes ?? null })), slept: u.sleepMinutes, ...(u.wake === null ? {} : { wake: u.wake }), ...(u.bed === null ? {} : { bed: u.bed }) }) as Change);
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
  // An exam I announce ("maths exam tomorrow at 8") is written down. One already typed keeps its place, and only gets the hour it missed.
  const next = `${day}/next/`, wanted = new Set<string>(), kept = new Set<string>(), moved = (mark: string): { exam: string; from: string; to: string } | null => { const v = rows(state, 'setting').find((x) => x.key === mark)?.value; return v ? JSON.parse(v) as never : null; };
  for (const { subject, exam } of u.tomorrow) if (subject && exam) {
    let in_ = exam.days ?? 0; if (exam.date) { while (++in_ < 300) { const d = addDays(day, in_); if (Number(d.slice(8)) === exam.date && (!exam.month || Number(d.slice(5, 7)) === exam.month)) break; } if (in_ >= 300) continue; } else if (exam.days === null) in_ = ((exam.weekday! - weekday(day) + 6) % 7) + 1;
    const when = addDays(day, in_), key = `${next}${subject}`, others = exams.filter((e) => e.subject === subject && e.key !== key && e.grade === null && e.day > day), same = others.find((e) => e.day === when);
    // "Moved to friday": the nearest one changes its day, once. The old day is kept aside: if the words go, it comes back.
    if (exam.moved) {
      const mark = `${day}/moved/${subject}`, had = moved(mark), old = exams.find((e) => e.key === had?.exam) ?? exams.filter((e) => e.subject === subject && e.key !== key && e.grade === null && e.day >= day && daysBetween(day, e.day) <= 60).sort((a, b) => (a.day < b.day ? -1 : 1))[0];
      if (old) { kept.add(mark); if (had?.to !== when) add(change('exam', old.key, { day: when, ...(exam.start === null ? {} : { start: exam.start }) }) as Change, change('setting', mark, { value: JSON.stringify({ exam: old.key, from: had?.from ?? old.day, to: when }) }) as Change); continue; }
    }
    if (same) { if (same.start === null && exam.start !== null) add(change('exam', same.key, { start: exam.start }) as Change); continue; }
    if (exam.days === null && others.some((e) => daysBetween(day, e.day) <= 21)) continue; // "on friday", and I typed another day: what I typed wins
    wanted.add(key); add(change('exam', key, { subject, title: 'Exam', day: when, start: exam.start }) as Change);
  }
  for (const { key } of rows(state, 'setting')) if (key.startsWith(`${day}/moved/`) && !kept.has(key)) { const m = moved(key); if (m) { if (exams.find((e) => e.key === m.exam)?.day === m.to) add(change('exam', m.exam, { day: m.from }) as Change); add(change('setting', key, { value: '' }) as Change); } }
  for (const e of exams) if (e.key.startsWith(next) && !wanted.has(e.key) && e.grade === null) add(remove('exam', e.key));
  // "On holiday until thursday". What I typed in Settings wins; when the words go, the holiday goes.
  const mine = `${day}/away`, periods = rows(state, 'period'), had = periods.find((p) => p.key === mine);
  if (u.away) {
    const { type, days, weekday: on, date, between } = u.away; let from: Day | null = null, until = addDays(day, days ?? (on === null ? 0 : ((on - weekday(day) + 6) % 7) + 1));
    if (date !== null) { until = addDays(day, 1); for (let i = 0; i < 45 && Number(until.slice(8)) !== date; i++) until = addDays(until, 1); }
    if (between) {
      const find = (e: Edge, start: Day): Day => { let d = start; if (e.weekday === null && e.date === null) return addDays(d, e.plus); /* tomorrow */ for (let i = 0; i < 400; i++) { if (e.weekday !== null ? weekday(d) === e.weekday : Number(d.slice(8)) === e.date && (e.month === null || Number(d.slice(5, 7)) === e.month)) return addDays(d, e.plus); d = addDays(d, 1); } return start; };
      from = find(between[0], addDays(day, 1)); until = find(between[1], between[1].plus ? addDays(day, 1) : from);
    }
    const first = from ?? addDays(day, 1);
    if (!periods.some((p) => p.key !== mine && p.type !== 'sick' && p.from <= first && p.until >= first)) add(change('period', mine, { type, /* today's classes took place: only a free day of travel starts at once */ from: from ?? (type === 'trip' && !rows(state, 'classBlock').some((c) => c.weekday === weekday(day)) ? day : addDays(day, 1)), until: until > day ? until : addDays(day, 1), title: '' }) as Change);
  } else if (had) add(remove('period', mine));
  // "The doctor said no sport for 2 weeks".
  const halt = `${day}/nosport`;
  if (u.stop) {
    const { sport, days, weekday: on, date } = u.stop; let until = addDays(day, days ?? (on === null ? 0 : ((on - weekday(day) + 6) % 7) + 1));
    if (date !== null) { until = addDays(day, 1); for (let i = 0; i < 45 && Number(until.slice(8)) !== date; i++) until = addDays(until, 1); }
    add(change('period', halt, { type: 'nosport', from: day, until, title: sport ?? '' }) as Change);
  } else if (periods.some((p) => p.key === halt)) add(remove('period', halt));
  return out;
}
