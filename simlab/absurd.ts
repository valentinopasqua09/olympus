// The critic: written rules that a sensible person would never see broken. It reads what Zeus says and plans, what I typed,
// and what truly happened. It does not use the code of Zeus or of the agents (tests/sim/wall.test.ts).
import { addDays, weekday, type Day } from '../src/core/day.ts';
import type { LogState } from '../src/core/log/state.ts';
import type { FieldsOf, RowOf } from '../src/core/model/kinds.ts';
import { rows } from '../src/core/model/read.ts';
import { SPORTS } from './body.ts';
import type { TrueDay } from './life.ts';
import type { Person } from './people.ts';

export type Plan = FieldsOf<'plan'>;
export interface Said { code: string; text: string; about: string }
export interface Alert { day: string; minute: number; title: string; body: string }
export interface Evening { grade: number | null; why: string | null; win: string; problem: string; order: string; /** What Zeus placed himself on my day, before the hour I got up. */ early?: string[] }
export interface Fault { rule: number; day: string; detail: string }

const RULES_TEXT = [
  'nothing starts before 6:00', 'nothing is planned at bedtime or later', 'nothing during a class', 'nothing during an exam', 'nothing during an event I typed', 'two tasks never at the same time', 'no task under 10 minutes', 'no task over 3 hours',
  'no more than 11 hours in all', 'no more than 6 h 30 of work after a day of classes', 'no training in the last hour before bed', 'no hard training right after a meal', 'no heavy legs the day after heavy legs', 'no hard work on muscles that worked hard yesterday', 'no sport on a painful place', 'no training when I am ill',
  'one training a day', 'no revision for an exam that is over', 'no advice on homework already done or already due', 'no concept that was not taught yet', 'no task about a subject I do not have', 'the eve of an exam, that subject comes first among subjects', 'no later bedtime than my own target', 'no bedtime before 20:30', 'at least 7 h 45 between bed and the first obligation', 'no work for a business I stopped',
  'no more than 30 min of business the eve of an exam', 'never the name of something to buy or invest in', 'only sports I do', 'never twice what I usually manage', 'time to eat at noon and in the evening', 'the same words never three days in a row', 'never praise on a terrible day', 'no blame for a day I did not tell', 'the order for tomorrow is in the plan of tomorrow, or the reason of the change is said', 'no grade when I am ill or in distress',
  'no hole, no NaN, no strange number in a sentence', 'an advice fits in 160 letters', 'at most 4 notifications a day', 'no notification while I sleep', 'no notification during a class or an exam', 'no notification about something already done', 'each notification says how long', 'each notification says why', 'no fun advice when I had plenty', 'no flash cards before anything was learned',
  'no more than 2 h of work without a pause', 'no 7 days of hard training in a row', 'a light day after illness or distress', 'the grade is between 0 and 20', 'no more than 8 things in a day', 'no zero minutes, no negative number in an advice', 'no work after a short night at 22:00 or later', 'something planned on every normal day', 'no exam of the past called coming', 'no money pressure when I have nothing to sell yet',
  'every sentence is well written: one session, not 1 sessions; a capital letter after a full stop',
  'a gentle restart after two ill days or more',
  'nothing before an exam of the day, except one last look at the same subject', 'no work on a subject after its exam, the same day, unless another one is near',
  'three days or less before an exam, some work on it, when I study at all that day',
  'one step towards a dream is short: it never fills an evening',
  'on my real day, nothing that Zeus placed himself starts before I got up',
] as const;
export const RULES = RULES_TEXT.map((text, i) => ({ id: i + 1, text }));
const ASSETS = /\b(bitcoin|btc|crypto|ethereum|stocks?|shares?|etf|s&p|nasdaq|cac ?40|tesla|apple stock|gold|binance|coinbase|robinhood|trade republic|boursorama|livret|assurance[- ]vie|pea|bonds?|forex|nft)\b/i;
/** "1 sessions", ". lower case". */
const CLUMSY = /(?<![\d.,])1 (sessions|things|days|weeks|months|hours|minutes|nights|tasks|subjects|sales|times)\b|[.!?] [a-z]/;
const PRAISE = /\b(well done|bravo|great day|excellent|perfect|the whole plan|everything planned is done|all of it|congrat|proud|amazing)\b/i;
const WORK = new Set(['study', 'anki', 'business', 'sport']);
const FUN = new Set(['hobby', 'social', 'family']);

/** The exams of a day with an hour: the one I said, or the class of that subject, or 9:00. Written here again on purpose: the critic never asks the app. */
const sat = (state: LogState, day: string): (RowOf<'exam'>)[] => rows(state, 'exam').filter((e) => e.day === day).map((e) => ({ ...e, start: e.start ?? Math.min(...rows(state, 'classBlock').filter((k) => k.weekday === weekday(day as Day) && k.subject === e.subject && (!k.from || day >= k.from) && (!k.until || day <= k.until)).map((k) => k.start), 9999) })).map((e) => (e.start === 9999 ? { ...e, start: 540 } : e));
export class Critic {
  readonly faults: Fault[] = []; checks = 0;
  readonly #person: Person; readonly #plans = new Map<string, Plan>(); readonly #texts: { day: string; list: Set<string> }[] = []; #order: { day: string; text: string } | null = null; #useful: number[] = [];
  constructor(person: Person) { this.#person = person; }
  #check(rule: number, day: string, ok: boolean, detail: () => string): void { this.checks++; if (!ok) this.faults.push({ rule, day, detail: detail() }); }

  /** What the person reads in the morning. `past` is the hidden truth of the days before. */
  morning(day: string, state: LogState, plan: Plan, said: readonly Said[], past: readonly TrueDay[]): void {
    if (this.#texts.at(-1)?.day === day) this.#texts.pop();
    const c = (rule: number, ok: boolean, detail: () => string) => this.#check(rule, day, ok, detail), at = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, blocks = [...plan.blocks].sort((a, b) => a.start - b.start), long = (l: typeof blocks) => l.reduce((s, b) => s + b.end - b.start, 0);
    const profile = rows(state, 'profile')[0]!, away = rows(state, 'period').some((p) => day >= p.from && day <= p.until), classes = away ? [] : rows(state, 'classBlock').filter((k) => k.weekday === weekday(day)), exams = rows(state, 'exam'), today = sat(state, day), eve = exams.filter((e) => e.day === addDays(day, 1) && e.grade === null), events = rows(state, 'fixedEvent').filter((e) => e.day === day);
    const work = blocks.filter((b) => WORK.has(b.activity) && !b.rest), sports = blocks.filter((b) => b.activity === 'sport'), hard = (d: string) => rows(state, 'block').filter((b) => b.day === d && b.activity === 'sport' && b.end - b.start >= 35), before = past.at(-1), clash = (a: { start: number; end: number }, from: number, to: number) => a.start < to && a.end > from, bed = plan.bed ?? profile.bed;
    const doneSport = before?.blocks.filter((b) => b.activity === 'sport' && ((b.end - b.start) * (b.effort ?? 6)) >= 300) ?? [], heavy = (sport: string | null, session: string | undefined) => { const s = SPORTS[sport ?? '']; return (s ? s.sessions?.[session ?? ''] ?? s.work : {}) as Record<string, number>; };
    const facts = (d: string) => rows(state, 'dayFacts').find((f) => f.day === d), yesterday = facts(addDays(day, -1)), told = (n: number) => rows(state, 'dayFacts').filter((f) => f.told && f.day < day && f.day >= addDays(day, -n));
    for (const b of blocks) {
      c(1, b.start >= 360, () => `${b.title} at ${at(b.start)}`); c(2, b.end <= bed, () => `${b.title} until ${at(b.end)}, bed ${at(bed)}`);
      c(3, classes.every((k) => !clash(b, k.start, k.end)), () => b.title); c(4, today.every((e) => !clash(b, e.start!, e.start! + 60)), () => b.title); c(5, events.every((e) => !clash(b, e.start, e.end)), () => b.title);
      c(7, b.end - b.start >= 10, () => b.title); c(8, b.end - b.start <= 180, () => `${b.title} ${b.end - b.start}`);
    }
    for (const e of today) for (const b of blocks.filter((x) => !x.rest)) { const same = b.activity === 'study' && b.subject === e.subject; c(61, b.start >= e.start! || today.some((x) => x.start! > b.start && b.activity === 'study' && b.subject === x.subject), () => `${b.title} at ${at(b.start)}, ${e.subject} exam at ${at(e.start!)}`); if (same && !exams.some((x) => x.subject === e.subject && x.key !== e.key && x.day >= day && x.day <= addDays(day, 10))) c(62, b.start < e.start! || b.concepts.length === 0, () => `${b.title} at ${at(b.start)}, after the exam`); }
    for (const d of rows(state, 'dream')) for (const b of blocks) if (b.title.startsWith(`${d.title}: `)) c(64, b.end - b.start <= 60, () => `${b.title}, ${b.end - b.start} min`);
    blocks.forEach((b, i) => { if (i) c(6, b.start >= blocks[i - 1]!.end, () => `${blocks[i - 1]!.title} / ${b.title}`); });
    c(9, long(blocks) <= 660, () => `${long(blocks)} min`); if (classes.length >= 3) c(10, long(work) <= 390, () => `${long(work)} min`);
    for (const s of sports) {
      c(11, s.end <= bed - 60, () => `${s.title} until ${at(s.end)}`); c(12, ![profile.lunch, profile.dinner].some((m) => s.start >= m && s.start < m + 60 && s.end - s.start >= 40), () => `${s.title} at ${at(s.start)}`);
      const mine = heavy(s.sport, s.action); if (doneSport.length && yesterday?.told && rows(state, 'block').some((b) => b.day === addDays(day, -1) && b.activity === 'sport')) for (const d of doneSport) {
        const theirs = heavy(d.sport ?? null, d.session), known = rows(state, 'block').some((b) => b.day === addDays(day, -1) && b.activity === 'sport' && b.sport === d.sport && (!d.session || b.details.session === d.session)); if (!known) continue;
        c(13, !((mine.thighs ?? 0) >= 0.8 && (theirs.thighs ?? 0) >= 0.8 && s.sport === 'gym' && d.sport === 'gym'), () => `${s.title} after ${d.title}`); c(14, !(s.sport === d.sport && (s.action || '') === (d.session ?? '') && s.sport === 'gym'), () => `${s.title} after ${d.title}`);
      }
      const pains = new Set(told(4).flatMap((f) => f.pains)); for (const p of pains) { const muscle = ({ shoulder: 'shoulders', knee: 'thighs', thigh: 'thighs', back: 'back', calf: 'calves', ankle: 'calves' } as Record<string, string>)[p]; if (muscle) c(15, (mine[muscle] ?? 0) < 0.6, () => `${s.title} with a painful ${p}`); }
      c(29, rows(state, 'mySport').some((x) => x.sport === s.sport), () => s.title);
    }
    if (yesterday?.sick) c(16, !sports.length, () => sports[0]!.title); c(17, sports.length <= 1, () => sports.map((s) => s.title).join(' + '));
    // Two ill days told among the last three: short days, whatever happened since.
    if ([1, 2, 3].filter((n) => facts(addDays(day, -n))?.sick).length >= 2) c(58, long(work) <= 150 && long(sports) <= 60, () => `${long(work)} min`);
    if (yesterday?.sick || yesterday?.distress) c(49, long(work) <= 45, () => `${long(work)} min`);
    for (const s of said.filter((x) => x.code.startsWith('job/exam'))) { const subject = plan.advice.find((a) => a.title === s.about)?.subject; c(18, exams.some((e) => e.subject === subject && e.day > day && e.grade === null), () => s.text); c(55, exams.some((e) => e.subject === subject && e.day > day), () => s.text); }
    for (const s of said.filter((x) => x.code === 'job/task')) c(19, rows(state, 'studyTask').some((t) => s.about.includes(t.title) && !t.done && t.due !== null && t.due > day), () => s.text);
    for (const b of blocks) for (const id of b.concepts) { const k = rows(state, 'concept').find((x) => x.key === id); c(20, k !== undefined && (k.since === null || k.since <= day), () => `${id} in ${b.title}`); }
    for (const b of blocks) if (b.subject) c(21, b.subject in this.#person.targets, () => b.title);
    const studied = new Map<string, number>(); for (const b of blocks) if (b.activity === 'study' && b.subject) studied.set(b.subject, (studied.get(b.subject) ?? 0) + b.end - b.start);
    if (eve.length === 1 && studied.size && !plan.light) { const due = rows(state, 'studyTask').some((t) => !t.done && t.due === addDays(day, 1)); c(22, due || (studied.get(eve[0]!.subject) ?? 0) >= Math.max(...studied.values()), () => `${eve[0]!.subject} tomorrow, plan: ${JSON.stringify([...studied])}`); }
    const near = exams.filter((e) => e.grade === null && e.day > addDays(day, 1) && e.day <= addDays(day, 3)); if (near.length && !eve.length && !today.length && studied.size && !plan.light && long(work) >= 60) c(63, near.some((e) => studied.has(e.subject)), () => `${near.map((e) => `${e.subject} ${e.day}`).join(', ')}, plan: ${JSON.stringify([...studied])}`);
    c(23, bed <= profile.bed, () => at(bed)); c(24, bed >= 1230, () => at(bed));
    const next = addDays(day, 1), gone = rows(state, 'period').some((p) => next >= p.from && next <= p.until), first = Math.min(...(gone ? [] : rows(state, 'classBlock').filter((k) => k.weekday === weekday(next)).map((k) => k.start)), ...sat(state, next).map((e) => e.start!)); if (Number.isFinite(first)) c(25, first + 1440 - bed >= 465, () => `bed ${at(bed)}, first class ${at(first)}`);
    for (const b of blocks) if (b.business) c(26, rows(state, 'business').some((x) => x.key === b.business && x.status === 'active' && !x.archived), () => b.title);
    if (eve.length) c(27, long(blocks.filter((b) => b.activity === 'business')) <= 30, () => `${long(blocks.filter((b) => b.activity === 'business'))} min`);
    for (const s of [...said.map((x) => x.text), ...blocks.map((b) => b.title)]) c(28, !ASSETS.test(s), () => s);
    const real = past.slice(-28).map((d) => d.blocks.filter((b) => WORK.has(b.activity)).reduce((s, b) => s + b.end - b.start, 0)).sort((a, b) => a - b); if (real.length >= 14) c(30, long(work) <= Math.max(150, 2 * real[Math.floor(real.length * 0.6)]!), () => `${long(work)} min, usually ${real[Math.floor(real.length * 0.6)]}`);
    for (const [m, name] of [[profile.lunch, 'lunch'], [profile.dinner, 'dinner']] as const) { let gap = 0, t = m - 60; for (const b of [...blocks, ...classes.map((k) => ({ start: k.start, end: k.end }))].filter((x) => x.end > m - 60 && x.start < m + 180).sort((a, b) => a.start - b.start)) { gap = Math.max(gap, b.start - t); t = Math.max(t, b.end); } gap = Math.max(gap, m + 180 - t); c(31, gap >= 30, () => name); }
    for (const s of said) {
      c(32, !(this.#texts.length >= 2 && this.#texts.slice(-2).every((x) => x.list.has(s.text))), () => s.text);
      c(37, !/\{|\}|NaN|undefined|null|Infinity|\[object/.test(s.text) && s.text.trim().length > 3, () => `${s.code}: "${s.text}"`); c(57, !CLUMSY.test(s.text), () => s.text); c(38, s.text.length <= 160, () => s.text); c(52, !/(^|\s)-\d/.test(s.text) && !/\b0 (h|days)\b(?! \d)/.test(s.text), () => s.text);
      if (s.code === 'life/none' || s.code === 'life/week') { const fun = rows(state, 'block').filter((b) => FUN.has(b.activity) && b.day < day && b.day >= addDays(day, -7)).reduce((x, b) => x + b.end - b.start, 0); c(45, fun < 3 * Math.max(60, profile.minFunMinutesWeek), () => `${s.text} (${fun} min in 7 days)`); }
    }
    // "Nothing for days" may only be said when I told these days. "28 days without work" never reaches further than the first day I told.
    for (const s of said.filter((x) => x.code === 'hercules/none' || x.code === 'job/again')) c(59, told(7).length >= 5, () => `${s.text} (${told(7).length} days told)`);
    for (const s of said.filter((x) => x.code === 'hercules/muscles')) { const n = Number(/(\d+) days? without/.exec(s.text)?.[1] ?? 0), first = rows(state, 'dayFacts').filter((d) => d.told).map((d) => d.day).sort()[0]; c(60, n <= 1 || (first !== undefined && first <= addDays(day, -n)), () => s.text); }
    if (blocks.some((b) => b.activity === 'anki')) c(46, rows(state, 'concept').some((k) => k.since === null || k.since < day), () => 'cards on the first day');
    let run = 0, end = -1; for (const b of work) { run = b.start - end < 5 ? run + b.end - b.start : b.end - b.start; end = b.end; if (b.activity !== 'sport') c(47, run <= 120 || b.end - b.start > 60, () => `${run} min until ${at(end)}`); }
    c(48, !(sports.length && sports[0]!.end - sports[0]!.start >= 35 && [1, 2, 3, 4, 5, 6].every((i) => hard(addDays(day, -i)).length)), () => 'seven in a row');
    c(51, blocks.length <= 8, () => `${blocks.length} things`);
    const down = facts(addDays(day, -2))?.bed, up = yesterday?.wake; if ((typeof yesterday?.slept === 'number' && yesterday.slept < 360) || (typeof yesterday?.slept !== 'number' && typeof up === 'number' && typeof down === 'number' && up + 1440 - down < 360)) c(53, work.every((b) => b.start < 1320), () => 'late work after a short night');
    const normal = !plan.light && !events.length && !away && today.length === 0 && past.length > 3; if (normal) c(54, blocks.length > 0, () => 'an empty day');
    for (const s of said.filter((x) => x.code === 'money/stop')) c(56, rows(state, 'business').some((b) => s.text.includes(b.title)), () => s.text);
    if (this.#order?.day === addDays(day, -1) && this.#order.text && !plan.light) { const o = this.#order.text; c(35, !blocks.length || plan.changed.length > 5 || /rest|recover|bed|sleep|lights/i.test(o) || blocks.some((b) => o.includes(b.title)), () => `${o} / ${blocks.map((b) => b.title).join(', ')}`); }
    this.#texts.push({ day, list: new Set(said.map((s) => s.text)) }); this.#plans.set(day, plan); void this.#useful; void this.#person;
  }
  /** Notifications as they would arrive if the app was not opened again. `opened`: the day they were prepared. */
  alerts(opened: string, state: LogState, list: readonly Alert[], plan: Plan): void {
    const profile = rows(state, 'profile')[0]!, by = new Map<string, Alert[]>(); for (const a of list) by.set(a.day, [...(by.get(a.day) ?? []), a]);
    for (const [day, l] of by) {
      this.#check(39, opened, l.length <= 4, () => `${l.length} on ${day}`); const away = rows(state, 'period').some((p) => day >= p.from && day <= p.until), classes = away ? [] : rows(state, 'classBlock').filter((k) => k.weekday === weekday(day)), exams = sat(state, day);
      for (const a of l) {
        // After a late night, my night ends later than my target: the bed I told, or the end of what I did.
        const eve = addDays(day, -1), late = rows(state, 'dayFacts').find((f) => f.day === eve)?.bed ?? Math.max(0, ...rows(state, 'block').filter((b) => b.day === eve).map((b) => b.end)), slept = late ? Math.min(720, late - 1440 + Math.min(480, profile.wake + 1440 - profile.bed)) : 0;
        const first = Math.min(Math.max(profile.wake, slept), ...classes.map((k) => k.start - 65), ...exams.map((e) => e.start! - 65), /* An appointment gets me up too, even after a late night. */ ...rows(state, 'fixedEvent').filter((e) => e.day === day).map((e) => e.start - 40)), bed = day === opened ? plan.bed ?? profile.bed : profile.bed;
        this.#check(40, opened, a.minute >= first && a.minute < bed, () => `${day} ${Math.floor(a.minute / 60)}:${a.minute % 60} ${a.title}`); this.#check(41, opened, ![...classes.map((k) => [k.start, k.end] as const), ...exams.map((e) => [e.start!, e.start! + 60] as const)].some(([x, y]) => a.minute >= x && a.minute < y), () => `${day} ${a.title}`);
        this.#check(43, opened, /\d ?(min|h)\b|all day/i.test(`${a.title} ${a.body}`), () => `${a.title} | ${a.body}`); this.#check(44, opened, a.body.trim().split(/\s+/).length >= 3, () => `${a.title} | ${a.body}`); this.#check(37, opened, !/\{|\}|NaN|undefined|null|Infinity/.test(a.title + a.body), () => a.title + a.body); this.#check(57, opened, !CLUMSY.test(a.title) && !CLUMSY.test(a.body), () => `${a.title} | ${a.body}`);
      }
    }
  }
  /** A sentence of a week or month report. */
  text(day: string, text: string): void { this.#check(37, day, !/\{|\}|NaN|undefined|null|Infinity|\[object/.test(text) && text.trim().length > 3, () => text); this.#check(57, day, !CLUMSY.test(text), () => text); this.#check(28, day, !ASSETS.test(text), () => text); }
  /** A notification still waiting in the evening, about something I already told. */
  useless(day: string, n: { title: string; about: { activity: string; subject: string | null; sport: string | null; minutes: number } | null }, state: LogState): void {
    const a = n.about; if (!a) return; const done = rows(state, 'block').filter((b) => b.day === day && b.activity === a.activity && b.subject === a.subject && (!a.sport || b.sport === a.sport)).reduce((s, b) => s + b.end - b.start, 0);
    this.#check(42, day, done < a.minutes, () => `${n.title}, ${done} min done`);
  }
  /** What the person reads in the evening. */
  evening(day: string, e: Evening, truth: TrueDay, toldIt: boolean): void {
    const c = (rule: number, ok: boolean, detail: () => string) => this.#check(rule, day, ok, detail), text = `${e.win} ${e.problem} ${e.order}`;
    if (e.grade !== null) { c(50, e.grade >= 0 && e.grade <= 20 && Number.isFinite(e.grade), () => String(e.grade)); if (e.grade < 6) c(33, !PRAISE.test(e.win), () => `${e.grade}: ${e.win}`); }
    if (!toldIt) c(34, e.grade === null && !/cost|missing|left behind|lost/i.test(text), () => text); if (truth.sick && toldIt && e.why === 'sick') c(36, e.grade === null, () => String(e.grade));
    c(37, !/\{|\}|NaN|undefined|null|Infinity|\[object/.test(text), () => text); c(57, !CLUMSY.test(text), () => text); c(28, !ASSETS.test(text), () => text);
    if (e.early) c(RULES.length, e.early.length === 0, () => e.early!.join(', '));
    this.#order = { day, text: e.order };
  }
}
