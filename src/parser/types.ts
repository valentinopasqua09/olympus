// What Zeus understands from a text. Plain data only.
import type { Activity, Part, Subject } from '../core/model/kinds.ts';

/** A piece of the text I wrote: which text of the day, and where. */
export interface Span { text: number; from: number; to: number }

/** What I know before reading: comes from the log, never from the text. */
export interface ReadingContext {
  lunch: number; dinner: number; wakeTarget: number; bedTarget: number;
  /** Today's classes, exams and fixed events. */
  classes: { start: number; end: number; subject: Subject | null; /** Of a class outside my four subjects: "English". */ title?: string }[];
  exams: { subject: Subject; start: number | null }[];
  /** My open homework: "ex 12 to 18" is my maths. */ homework?: { title: string; subject: Subject }[];
  /** The sports I practise: "practice 1h30" is one of them. */ sports?: string[];
  /** What I typed in my week for this day: the dentist at 16:00. */ events?: { title: string; start: number; end: number }[];
  businesses: { id: string; title: string }[];
  concepts: { id: string; subject: Subject; title: string }[];
  /** Habits I added myself, with the words I use for them. */
  habits: { key: string; words: string[] }[];
  learned: { word: string; activity: Activity; subject: Subject | null; sport: string | null }[];
  /** I drank the day before, and that day already counts it: a hangover is not a second party. */
  drankBefore?: boolean;
  /** The hour I tapped for getting up. It counts more than the text. */
  up?: number | null;
  /** I tapped the worst mood for this day. */
  awful?: boolean;
}
export interface DayText { text: string; /** Minutes of my day. More than 28 h = written the next morning. */ writtenAt: number; /** Written on the day after: "yesterday" is the day I tell. */ late?: boolean }

export interface ReadBlock {
  activity: Activity; title: string; subject: Subject | null; concepts: string[]; sport: string | null;
  business: string | null; part: Part | null; action: string; details: Record<string, string>;
  /** Best guess, always filled. */
  start: number; end: number;
  /** Only what I really said. */
  said: { start: number | null; end: number | null; minutes: number | null; vague: boolean };
  confidence: number; spans: Span[];
  /** The words that made Zeus choose this activity: what he learns from when I correct him. */
  words: string;
  /** My week gave its hours (an appointment): it never moves and never changes its length. */ booked?: true;
}
export interface NotDone { activity: Activity; subject: Subject | null; sport: string | null; why: 'denied' | 'intended' | 'skipped' | 'almost' }
export interface Wish { activity: Activity; subject: Subject | null; sport: string | null }
/** In so many days, or the next day with this number (Monday 1 … Sunday 7). */
export interface Announced { start: number | null; days: number | null; weekday: number | null; /** "On 24 november", "the 24th". */ date?: number; month?: number | null; /** "Moved to friday": the exam I already have changes its day. */ moved?: true }
/** Away, or no classes, from this day until a day I said: one of the three is known. */
/** A day said in words: a weekday, or a date with or without its month. `plus`: in that many days from the weekday that comes. */
export interface Edge { weekday: number | null; plus: number; date: number | null; month: number | null }
export interface Away { type: 'holiday' | 'trip'; days: number | null; weekday: number | null; /** "Until the 28th". */ date: number | null; /** "From friday to sunday": it has not started yet. */ between?: [Edge, Edge] }
/** "Doctor said no sport for 2 weeks": every sport (null), or one of them. */
export interface Stop { sport: string | null; days: number | null; weekday: number | null; date: number | null }
export interface Money { type: 'investment' | 'cost' | 'revenue'; cents: number; business: string | null }
/** One tap to answer. `options` are values, the screen writes the words. */
export type Question =
  | { ask: 'minutes'; block: number; options: number[] }
  | { ask: 'activity'; block: number; options: Activity[] }
  | { ask: 'subject'; block: number }
  | { ask: 'slip'; habit: string; quote: string; /** The line of the timetable it is about, if any. */ block: number | null }
  | { ask: 'wake' | 'bed'; options: number[] }
  /** Planned, and I did not mention it. Yes (1), partly (0.5), no (0). */
  | { ask: 'done'; title: string; activity: Activity; subject: Subject | null; sport: string | null; start: number; minutes: number }
  /** How many times today? One tap: the last number means "or more". */
  | { ask: 'habit'; habit: string; options: number[] };

export interface Understood {
  blocks: ReadBlock[];
  wake: number | null; bed: number | null; /** Going to bed the night before: belongs to the day before. */ lastBed: number | null; sleepMinutes: number | null;
  mood: number | null; drinks: number | null; sick: boolean; pains: string[]; /** What does not hurt any more. */ healed: string[]; weightKg: number | null;
  grades: { subject: Subject; value: number }[];
  money: Money[];
  /** Habit key -> how many times. Only what is certain: a doubt becomes a question. */
  slips: Record<string, number>; /** Bad habits I said, in the evening, that I did not have today: nothing left to ask. */ clean?: string[];
  notDone: NotDone[]; /** What I say about the days to come. `later`: not tomorrow ("next friday"). */ tomorrow: (Wish & { /** "3h of CS tomorrow". */ minutes?: number; later?: true; /** An exam I announce: its hour, and its day when I said one. */ exam?: Announced })[];
  questions: Question[];
  /** Words that meant nothing to Zeus. Shown, never hidden. */
  unknown: { quote: string; span: Span }[];
  distress: boolean; away: Away | null; /** A doctor stops my sport for a while. */ stop?: Stop;
  /** "Did nothing all day": nothing planned was done, so nobody asks about it. */
  idle?: true;
}
