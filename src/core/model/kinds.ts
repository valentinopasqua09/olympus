// Everything the app can remember. Adding a field is safe; changing one needs a migration.
import type { Migrations } from '../log/migrate.ts';
import { cents, clockMinutes, day, flag, integer, list, maybe, number, object, oneOf, record, text, type Field, type Row, type Shape } from './schema.ts';

export const SUBJECTS = ['maths', 'physics', 'chemistry', 'cs'] as const;
export const AGENTS = ['money', 'job', 'hercules', 'life'] as const;
export const PARTS = ['initialisation', 'clients', 'selling'] as const;
export const SEVERITIES = ['minor', 'major', 'ruins'] as const;
export const HABITS = ['alcohol', 'scrolling', 'masturbation', 'video-games', 'late-wake', 'late-bed'] as const;
/** What a block of the timetable can be. Unwanted habits that take time are blocks too. */
export const ACTIVITIES = [
  'study', 'anki', 'class', 'exam', 'sport', 'business', 'meal', 'social', 'family', 'hobby', 'chores', 'transport', 'rest', 'nap',
  'scrolling', 'video-games', 'alcohol', 'masturbation', 'other',
] as const;
export type Subject = (typeof SUBJECTS)[number];
export type Agent = (typeof AGENTS)[number];
export type Part = (typeof PARTS)[number];
export type Severity = (typeof SEVERITIES)[number];
export type Activity = (typeof ACTIVITIES)[number];

const id = text(200);
const idOrNone = maybe(id);
const subject = oneOf(SUBJECTS);
const scale5 = integer(1, 5);
const title = text(300);
const oneNumberOrText: Field<number | string> = { ok: (v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 300), fallback: undefined };
const DAY_MINUTES = 24 * 60;

const PLAN = {
  day: day(), madeAt: number(0, 1e15),
  blocks: list(object({ start: clockMinutes(), end: clockMinutes(), agent: maybe(oneOf(AGENTS)), title, activity: oneOf(ACTIVITIES), subject: maybe(subject), sport: maybe(text(40)), business: idOrNone, part: maybe(oneOf(PARTS)), action: text(60, ''), concepts: list(id, 50), weight: number(0, 1e6, 1), rest: flag(false) }), 100),
  advice: list(object({ agent: oneOf(AGENTS), title, priority: integer(1, 5), activity: oneOf(ACTIVITIES), subject: maybe(subject), sport: maybe(text(40)), minutes: maybe(integer(0, DAY_MINUTES)), code: text(60, ''), data: record(oneNumberOrText) }), 20),
  /** What Zeus imposed on the agents that day. */
  conditions: list(object({ agent: oneOf(AGENTS), kind: text(40), from: day(), until: day(), code: text(60), data: record(oneNumberOrText) }), 40),
  bed: maybe(clockMinutes()), light: flag(false), /** A mark of what the plan was built on. */ basis: text(100, ''), /** Why it is not the plan of the evening before. */ changed: text(60, ''),
};

export const KINDS = {
  // --- me ---
  profile: {
    birthDate: maybe(day()), heightCm: maybe(number(80, 250)),
    wake: clockMinutes(8 * 60), bed: clockMinutes(23 * 60 + 30), lunch: clockMinutes(12 * 60 + 30), dinner: clockMinutes(19 * 60 + 30),
    weightJob: number(0, 1, 0.4), weightHercules: number(0, 1, 0.25), weightMoney: number(0, 1, 0.2), weightLife: number(0, 1, 0.15),
    minFunMinutesWeek: integer(0, 5000, 240),
  },
  classBlock: { weekday: integer(1, 7), start: clockMinutes(), end: clockMinutes(), title: text(300, 'Class'), subject: maybe(subject), from: maybe(day()), until: maybe(day()) },
  /** Period without classes: holidays, trip, sick days. */
  period: { type: oneOf(['holiday', 'trip', 'sick', 'nosport']), from: day(), until: day(), title: text(300, '') },
  fixedEvent: { day: day(), start: clockMinutes(), end: clockMinutes(), title },
  // --- job ---
  subject: { subject, target: number(0, 20, 14), coefficient: number(0, 100, 1) },
  concept: { subject, title, importance: scale5, difficulty: scale5, hours: maybe(number(0, 200)), prerequisites: list(id, 50), /** Seen in class since that day. */ since: maybe(day()) },
  /** `minutes`: what I expected. `spent`: what it really took. */
  studyTask: { subject, title, due: maybe(day()), minutes: maybe(integer(1, 6000)), concepts: list(id, 200), done: flag(false), doneOn: maybe(day()), spent: maybe(integer(1, 6000)) },
  exam: { subject, title: text(300, 'Exam'), day: day(), start: maybe(clockMinutes()), coefficient: number(0, 100, 1), concepts: list(id, 500), grade: maybe(number(0, 20)),
    /** Frozen the morning of the exam, to compare later with the real grade. */
    predicted: maybe(number(0, 20)), predictedLow: maybe(number(0, 20)), predictedHigh: maybe(number(0, 20)),
  },
  anki: { subject, day: day(), reviewed: integer(0, 5000, 0), fresh: integer(0, 5000, 0), minutes: integer(0, DAY_MINUTES, 0), correct: maybe(number(0, 1)) },
  // --- money ---
  business: { title, type: oneOf(['service', 'product']), budget: cents(0), status: oneOf(['idea', 'active', 'paused', 'stopped'], 'idea'), archived: flag(false) },
  /** business = null: a step of my general plan. */
  planStep: { business: idOrNone, part: maybe(oneOf(PARTS)), title, order: number(-1e9, 1e9, 0), done: flag(false), doneOn: maybe(day()) },
  moneyEntry: { business: idOrNone, type: oneOf(['investment', 'cost', 'revenue']), cents: cents(), day: day(), note: text(500, '') },
  cash: { day: day(), cents: cents() },
  rejectedIdea: { idea: id },
  // --- hercules ---
  /** The sports I can do. */
  mySport: { sport: text(40), active: flag(true) },
  measure: { day: day(), metric: text(60), value: number(0, 100_000), unit: text(20, '') },
  healthDay: { day: day(), food: maybe(scale5), protein: maybe(oneOf(['low', 'ok', 'high'])), drinks: maybe(integer(0, 60)) },
  // --- life ---
  dream: {
    title, deadlineAge: number(1, 120), importance: scale5, cost: maybe(cents()), minutes: maybe(integer(0, 1e6)), prepDays: integer(0, 20_000, 0),
    months: list(integer(1, 12), 12), prerequisites: list(id, 50), step: text(300, ''), doneOn: maybe(day()), memory: text(500, ''),
    /** The small steps I answered "done" to, with their day: Zeus goes on to the next one. */ did: list(object({ step: text(300), day: day() }), 100),
  },
  mood: { day: day(), value: scale5 },
  // --- my days ---
  habit: { title: text(100), severity: oneOf(SEVERITIES, 'minor'), words: list(text(60), 100), active: flag(true) },
  dayText: { day: day(), text: text(20_000), order: number(0, 1e15, 0) },
  /** One block of the timetable I confirmed. */
  block: {
    day: day(), start: clockMinutes(), end: clockMinutes(), activity: oneOf(ACTIVITIES), title: text(300, ''),
    subject: maybe(subject), concepts: list(id, 50), business: idOrNone, part: maybe(oneOf(PARTS)), action: text(60, ''),
    sport: maybe(text(40)), effort: maybe(number(1, 10)), details: record(text(200)), confidence: number(0, 1, 1), /** I did not say how long: the length is a guess. */ guessed: flag(false),
    /** Where it was said: which text, where in it. Empty: tapped or typed in a form. */ anchor: text(250, ''),
  },
  /** One line of the timetable that I corrected. It stays corrected when the texts of the day are read again. */
  dayEdit: { day: day(), anchor: text(250), removed: flag(false), relabel: flag(false), activity: maybe(oneOf(ACTIVITIES)), subject: maybe(subject), sport: maybe(text(40)), start: maybe(clockMinutes()), end: maybe(clockMinutes()) },
  /** What I tapped about a day. A tap wins over the text, until a later text says something else. `counts`: how many times, per bad habit. */
  dayFix: { day: day(), wake: maybe(clockMinutes()), bed: maybe(clockMinutes()), mood: maybe(scale5), drinks: maybe(integer(0, 60)), sick: maybe(flag(false)), counts: record(integer(0, 100)), /** Parts of the body that are fine again. */ fine: list(text(60), 20) },
  /** A quick question about a day, and my answer (both as JSON). Empty answer: still waiting. */
  question: { day: day(), order: integer(0, 100, 0), anchor: text(250, ''), question: text(4000), answer: text(200, '') },
  /** What the timetable alone can't hold: when I got up, went to bed, bad habits (one count per habit). Confirmed by me. */
  dayFacts: {
    day: day(), wake: maybe(clockMinutes()), bed: maybe(clockMinutes()), slips: record(integer(0, 100)), confirmed: flag(false), /** Minutes slept the night before this day, when I say the length: "slept 3h last night". */ slept: maybe(integer(0, 960)),
    /** I told this day myself. False: only the bedtime is known, from the next day. */
    told: flag(false), sick: flag(false), distress: flag(false), pains: list(text(60), 20), /** "My wrist is fine now". */ healed: list(text(60), 20),
    /** Bad habits tapped in the quick log. The larger of the two counts is kept: text or taps. */
    tapped: record(integer(0, 100)),
    /** What I said I want to do the next day. */
    wishes: list(object({ activity: oneOf(ACTIVITIES), subject: maybe(subject), sport: maybe(text(40)), /** "3h of CS tomorrow". */ minutes: maybe(integer(1, 960)) }), 20),
  },
  /** `times`: how often I made the same correction. */
  learnedWord: { word: text(100), activity: oneOf(ACTIVITIES), subject: maybe(subject), sport: maybe(text(40)), times: integer(1, 1e6, 1) },
  // --- zeus ---
  /** Frozen when given: a day is graded against the plan I really received. */
  plan: PLAN,
  /** The plans of the next two days, made in advance. They count only for a day that never got a real plan. Kept apart, so that a second device can never put one over a real plan. */
  draft: PLAN,
  notice: { at: number(0, 1e15), title, body: text(1000, ''), read: flag(false), code: text(60, '') },
  /** Experience. One row per amount, so points can only go up, even when two devices disagree. */
  xp: { day: day(), agent: oneOf([...AGENTS, 'zeus']), points: integer(0, 1e6) },
  /** A file kept on this device only: the log holds its name. */
  document: { subject, title, day: day(), size: integer(0, 1e10, 0) },
  setting: { value: text(1000, '') },
} satisfies Record<string, Shape>;

export type Kind = keyof typeof KINDS;
export type RowOf<K extends Kind> = Row<(typeof KINDS)[K]>;
export type FieldsOf<K extends Kind> = Omit<RowOf<K>, 'key'>;

/** One list of steps per kind. Never edit a step that has shipped: add a new one. */
export const MIGRATIONS: Migrations = {};
