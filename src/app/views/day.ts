// One day on the screen: what was planned, what I really did, what Zeus understood, the grade and where each point went.
import { careFor, type Care } from '../../parser/care.ts';
import { SPORTS } from '../../agents/hercules/sports.ts';
import { sayLifts } from '../../core/model/lifts.ts';
import { minutesOf, type Block, type Plan, type World } from '../../agents/world.ts';
import { gradeDay, gradeWith, progressOf, together, type Step } from '../../agents/zeus/grade.ts';
import { dayReport } from '../../agents/zeus/report.ts';
import { bedtime } from '../../agents/zeus/habits.ts';
import { lates } from '../../agents/zeus/timetable.ts';
import { CALM, say } from '../../agents/zeus/voice.ts';
import { clock, duration, euros, habitName, SUBJECT_NAME } from '../../agents/words.ts';
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { Activity, Agent, Severity, Subject } from '../../core/model/kinds.ts';
import { row, rows } from '../../core/model/read.ts';
import type { Question } from '../../parser/types.ts';
import type { At, Olympus } from '../olympus.ts';
import { nameOf, sayDay, longDate, toneOf, type Tone } from './common.ts';

/** Why Zeus switches the light off earlier than I wanted. */
const EARLY = { target: '', early: 'For 8 hours of sleep', debt: 'To repair your short nights', exam: 'Exam tomorrow: sleep wins' } as const;
export interface Line { key: string; start: number; end: number; tone: Tone; title: string; sub: string; activity: Activity; subject: Subject | null; sport: string | null; guessed: boolean; rest: boolean; /** Where it comes from. */ from: 'text' | 'tap' | 'form' | 'plan'; /** For a planned line: from 0 to 1. */ done: number; why: string }

/** Four fifths of a task = done, as in the words of the evening. The grade itself counts each minute. */
const ENOUGH = 0.8;
export function plannedLines(world: World, plan: Plan | undefined): Line[] {
  if (!plan) return []; const done = progressOf(plan, world.day(plan.day)?.blocks ?? []).map((x) => (x >= ENOUGH ? 1 : x));
  return plan.blocks.map((b, i): Line => {
    const advice = plan.advice.find((a) => a.title === b.title), name = nameOf(world, b), after = b.title.startsWith(name) ? b.title.slice(name.length).replace(/^[:,]\s*/, '') : b.title, rest = b.rest ? '' : after; // a rest has its whole name in the title already
    return { key: `${plan.day}/plan/${i}`, start: b.start, end: b.end, tone: b.rest ? 'plain' : b.agent ?? toneOf(b.activity), title: b.activity === 'study' || b.activity === 'sport' || b.activity === 'business' || b.activity === 'anki' ? name : b.title, sub: b.activity === 'hobby' || b.activity === 'social' || b.activity === 'family' ? '' : rest, activity: b.activity, subject: b.subject, sport: b.sport ?? null, guessed: false, rest: b.rest, from: 'plan', done: done[i]!, why: advice ? say(advice.code, advice.data, plan.day) : '' };
  });
}
const plainName = (s: string): string => s.toLowerCase().replace(/-/g, ' ');
function realLine(world: World, b: Block): Line {
  const name = nameOf(world, b), told = b.title.trim(), concepts = b.concepts.map((c) => world.concepts.get(c)?.title).filter(Boolean).join(', ');
  const kg = sayLifts(b.details), km = b.details.km ? `${b.details.km} km` : '', sub = concepts || kg || km || (told && told !== b.business && !plainName(name).includes(plainName(told)) ? told : b.action);
  return { key: b.key, start: b.start, end: b.end, tone: toneOf(b.activity), title: name, sub: sub.slice(0, 60), activity: b.activity, subject: b.subject, sport: b.sport, guessed: b.guessed, rest: false, from: b.anchor ? 'text' : b.key[b.day.length + 1] === 'f' ? 'form' : 'tap', done: 1, why: '' };
}
export interface Slip { habit: string; name: string; times: number; severity: Severity; quote: string }
export interface Falls { label: string; points: number; tone: Tone; kind: Step['kind'] }
export interface DayView {
  day: Day; name: string; date: string; today: Day; future: boolean; /** Minutes of my day now, if this is today. */ minute: number | null; me: { wake: number; bed: number };
  planned: Line[]; real: Line[]; busy: { start: number; end: number; title: string; kind: string }[]; bed: number | null; /** Why the light goes out earlier than I wanted. */ bedWhy: string; plan: { changed: string; light: boolean; orders: { agent: Agent; why: string }[] } | null;
  wake: number | null; slept: number | null; wentToBed: number | null; mood: number | null; food: number | null; protein: string | null; drinks: number | null; sick: boolean;
  texts: { key: string; text: string; at: number }[]; told: boolean; sealed: boolean; slips: Slip[]; unknown: string[]; facts: string[]; questions: { key: string; q: Question; /** The line it is about, in words. */ about: { start: number; end: number; title: string; words: string } | null; /** Null: still open. */ answered: number | string | boolean | null }[];
  grade: { value: number; soFar: boolean; objectives: number; advice: number | null; falls: Falls[] } | null; why: string | null; /** Ill, or the day after a dark evening: no grade will come. */ ungraded: boolean;
  report: { win: string; problem: string; order: string } | null; calm: readonly string[] | null; /** One kind sentence: a friend in danger, or a day without food. */ care: Care | null; tapped: Record<string, number>; habits: { key: string; name: string; severity: Severity }[];
  tomorrow: { day: Day; lines: Line[]; bed: number | null; /** The exams of that day come first in the list. */ exams: { start: number | null; title: string }[]; /** The exams whose hour I never said. */ ask: { key: string; title: string }[] } | null; closes: boolean;
}
export function fallsOf(world: World, steps: readonly Step[]): Falls[] {
  const all = together(steps).map((s): Falls => ({ label: s.kind === 'habit' ? habitName(world, s.label) : s.label, points: s.points, tone: s.kind === 'habit' ? 'bad' : s.agent ?? 'plain', kind: s.kind })).filter((f) => Math.abs(f.points) >= 0.05), tasks = all.filter((f) => f.kind !== 'habit').sort((a, b) => a.points - b.points);
  return [...tasks, ...all.filter((f) => f.kind === 'habit')];
}
/** Words that got their kind sentence: never "I did not understand" beside it. */
const HEARD = /kill|suicid|\bdie\b|hurt(s|ing)? (him|her|them)sel|mourir|en finir|se tuer/i;
/** The words around, up to the nearest comma: enough to recognise my own sentence. */
function around(text: string, from: number, to: number): string { const a = Math.max(text.lastIndexOf(',', from - 1), text.lastIndexOf('.', from - 1), text.lastIndexOf('\n', from - 1)) + 1, ends = [',', '. ', '\n'].map((c) => text.indexOf(c, to)).filter((i) => i >= 0), b = Math.min(text.length, ...ends), cut = (i: number, step: 1 | -1, stop: number): number => { let k = i; while (k !== stop && !/\s/.test(text[k] ?? ' ')) k += step; return k; },
  // Never half a word.
  s = text.slice(from - a > 40 ? cut(from - 40, 1, from) : a, b - to > 40 ? cut(to + 40, -1, to) : b).trim(); return s || text.slice(from, to).trim(); }
export function dayView(app: Olympus, at: At, args: { day?: Day } = {}): DayView {
  const now = app.world(at), day = args.day ?? now.today, world = day === now.today ? now : app.world(at, day), future = day > now.today, plan = now.plans.get(day), d = now.day(day), facts = row(app.state, 'dayFacts', day), health = row(app.state, 'healthDay', day);
  const reading = future ? null : app.reading(day, at), u = reading?.u ?? null, late = d ? lates(d, now.me) : {}, slips = Object.entries({ ...d?.slips, ...late }).filter(([h, n]) => n > 0 && !now.habitOff(h));
  const quote = (habit: string): string => { const b = u?.blocks.find((x) => x.activity === habit), s = b?.spans[0]; return s ? around(reading!.texts[s.text]!.text, s.from, s.to) : habit === 'late-wake' && d?.wake != null ? `Up at ${clock(d.wake)}, target ${clock(now.me.wake)}` : habit === 'late-bed' && d?.bed != null ? `Bed at ${clock(d.bed)}, target ${clock(now.me.bed)}` : habit === 'alcohol' && health?.drinks ? health.drinks === 1 ? '1 drink' : `${health.drinks} drinks` : 'You said it'; };
  const aboutOf = (q: Question) => { const b = 'block' in q && q.block !== null ? u?.blocks[q.block] : undefined; return b ? { start: b.start, end: b.end, title: nameOf(now, b), words: b.words } : null; };
  const result = d?.told ? gradeDay(now, day) : null, soFar = !d?.told && plan && d && d.blocks.length && !future && !d.sick ? gradeWith(now, plan, d) : null, grade = result?.grade ?? soFar, next = now.plans.get(addDays(day, 1));
  const report = d?.told ? dayReport(now, day, next ?? null) : null, chips: string[] = [];
  /** "Maths exam", "CS class": the subject counts as much as the word. */
  const wishName = (w: { activity: Activity; subject: Subject | null; sport: string | null }) => (w.subject && (w.activity === 'exam' || w.activity === 'class') ? `${SUBJECT_NAME[w.subject]} ${w.activity}` : nameOf(now, w));
  if (u) {
    if (d?.wake != null) chips.push(`Up at ${clock(d.wake)}`); if (d?.slept != null) chips.push(d.slept ? `Slept ${duration(d.slept)}` : 'No sleep'); if (d?.bed != null) chips.push(`Bed at ${clock(d.bed)}`);
    for (const g of u.grades) chips.push(`${SUBJECT_NAME[g.subject]}: ${g.value}/20`); for (const m of u.money) chips.push(`${euros(m.cents)} ${m.type}`);
    if (u.weightKg !== null) chips.push(`${u.weightKg} kg`); for (const p of new Set(u.pains)) chips.push(`Pain: ${p}`); for (const p of u.healed) chips.push(p === 'sport' ? 'Sport again' : p === 'well' ? 'Better now' : `Healed: ${p}`); if (d?.sick) chips.push('Ill');
    for (const w of u.tomorrow) chips.push(`${w.later ? 'Later' : 'Tomorrow'}: ${wishName(w)}`); for (const n of u.notDone) if (n.why !== 'denied') chips.push(`Not done: ${wishName(n)}`);
    for (const s of rows(app.state, 'planStep')) if (s.done && s.doneOn === day) chips.push(`Step done: ${s.title}`); for (const x of rows(app.state, 'dream')) for (const s of x.did) if (s.day === day) chips.push(`Step done: ${s.step}`);
    const halt = row(app.state, 'period', `${day}/nosport`); if (halt) chips.push(`No ${SPORTS[halt.title]?.name.toLowerCase() ?? 'sport'} until ${sayDay(halt.until, now.today)}`);
    const off = row(app.state, 'period', `${day}/away`); if (off) chips.push(`${off.type === 'trip' ? 'Away' : 'Holidays'} ${off.from > addDays(day, 1) ? `from ${sayDay(off.from, now.today)} ` : ''}until ${sayDay(off.until, now.today)}`);
  }
  return {
    day, name: sayDay(day, now.today), date: longDate(day), today: now.today, future, minute: day === now.today ? now.minute : null, me: { wake: now.me.wake, bed: now.me.bed },
    planned: plannedLines(now, plan), real: (d?.blocks ?? []).map((b) => realLine(now, b)), bed: plan?.bed ?? null, bedWhy: plan && plan.bed !== null && plan.bed < now.me.bed ? EARLY[bedtime(now, day).why] : '',
    // A class I said was cancelled is no longer drawn.
    busy: [...now.classesOn(day).filter((c) => !u?.notDone.some((x) => x.activity === 'class' && x.subject !== null && x.subject === c.subject)).map((c) => ({ start: c.start, end: c.end, title: c.subject && c.title.toLowerCase() === c.subject ? SUBJECT_NAME[c.subject] : c.title || (c.subject ? SUBJECT_NAME[c.subject] : 'Class'), kind: 'class' })), ...now.all('fixedEvent').filter((e) => e.day === day).map((e) => ({ start: e.start, end: e.end, title: e.title, kind: 'event' })), ...now.sittings(day).map((e) => ({ start: e.start, end: e.start + 120, title: `${SUBJECT_NAME[e.subject]} exam${e.sure ? '' : ', at what time?'}`, kind: 'exam' }))].sort((a, b) => a.start - b.start),
    plan: plan ? { changed: plan.changed, light: plan.light, orders: plan.conditions.map((c) => ({ agent: c.agent, why: String(c.data.why ?? '') })).filter((c, i, l) => c.why && l.findIndex((x) => x.why === c.why) === i) } : null,
    wake: d?.wake ?? null, slept: world.sleep(day), wentToBed: d?.bed ?? null, mood: row(app.state, 'mood', day)?.value ?? null, food: health?.food ?? null, protein: health?.protein ?? null, drinks: health?.drinks ?? null, sick: Boolean(d?.sick || now.period(day, 'sick')),
    texts: (reading?.texts ?? []).map((t) => ({ key: t.key, text: t.text, at: t.order })), told: d?.told ?? false, sealed: facts?.confirmed ?? false,
    slips: slips.map(([habit, times]) => ({ habit, name: habitName(now, habit), times, severity: now.severities[habit] ?? 'minor', quote: quote(habit) })), unknown: [...new Set((u?.unknown ?? []).map((x) => x.quote))].filter((q) => !/* heard, and answered with care */ HEARD.test(q)).slice(0, 6), facts: chips,
    questions: future ? [] : app.questions(day, at).map((q) => ({ key: q.key, q: q.q, about: aboutOf(q.q), answered: (q.answered ?? null) as number | string | boolean | null })),
    grade: grade ? { value: grade.shown, soFar: !d?.told, objectives: grade.objectives, advice: grade.advice, falls: fallsOf(now, grade.steps) } : null, why: result?.why ?? null, ungraded: Boolean(d?.sick || now.period(day, 'sick') || now.day(addDays(day, -1))?.distress),
    report: report && !report.calm ? { win: report.win, problem: report.problem, order: report.order } : null, calm: d?.distress ? CALM : null, care: reading && !d?.distress ? careFor(reading.texts.map((x) => x.text)) : null, tapped: facts?.tapped ?? {},
    habits: Object.entries(now.severities).filter(([h]) => !h.startsWith('late-') && !now.habitOff(h)).map(([key, severity]) => ({ key, name: habitName(now, key), severity })),
    tomorrow: next && daysBetween(now.today, addDays(day, 1)) >= 0 ? { day: addDays(day, 1), lines: plannedLines(now, next), bed: next.bed, exams: now.exams.filter((e) => e.day === addDays(day, 1)).map((e) => ({ start: e.start, title: `${SUBJECT_NAME[e.subject]} exam` })), ask: now.sittings(addDays(day, 1)).filter((e) => !e.sure).map((e) => ({ key: e.key, title: `${SUBJECT_NAME[e.subject]} exam` })) } : null, closes: app.over(day, at),
  };
}
export const sayMinutes = duration; export { minutesOf };
