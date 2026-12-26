// What the agents see: the log turned into days, subjects, sessions. Read only, computed when first asked.
import { addDays, dayOf, dayStart, daysBetween, weekday, type Day } from '../core/day.ts';
import type { LogState } from '../core/log/state.ts';
import { AGENTS, SUBJECTS, type Activity, type Agent, type Kind, type RowOf, type Severity, type Subject } from '../core/model/kinds.ts';
import { row, rows } from '../core/model/read.ts';

export type Block = RowOf<'block'>;
export type Plan = RowOf<'plan'>;
export interface DayRecord {
  day: Day; /** Did I tell this day? */ told: boolean;
  wake: number | null; bed: number | null; /** Minutes slept the night before, told as a length. */ slept: number | null; slips: Record<string, number>; sick: boolean; distress: boolean; pains: string[]; /** Said that day: it does not hurt any more. */ healed: string[];
  wishes: { activity: Activity; subject: Subject | null; sport: string | null; minutes: number | null }[]; blocks: Block[];
}
/** Severity of a bad habit until I choose it myself in the tutorial. */
export const FIRST_SEVERITY: Record<string, Severity> = { alcohol: 'major', scrolling: 'major', 'video-games': 'major', masturbation: 'minor', 'late-wake': 'minor', 'late-bed': 'minor' };
const ME: Omit<RowOf<'profile'>, 'key'> = { birthDate: null, heightCm: null, wake: 480, bed: 1410, lunch: 750, dinner: 1170, weightJob: 0.4, weightHercules: 0.25, weightMoney: 0.2, weightLife: 0.15, minFunMinutesWeek: 240 };
export const minutesOf = (b: { start: number; end: number }): number => Math.max(0, b.end - b.start);

const both = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => { const out = { ...a }; for (const [k, n] of Object.entries(b)) if (n > (out[k] ?? 0)) out[k] = n; return out; };

export class World {
  readonly state: LogState; readonly now: number; readonly tz: string; readonly today: Day;
  /** Minutes since midnight of my day (25 h = 1:00 at night). */
  readonly minute: number;
  readonly #cache = new Map<string, unknown>();
  constructor(state: LogState, now: number, tz: string, today: Day = dayOf(now, tz)) {
    this.state = state; this.now = now; this.tz = tz; this.today = today;
    this.minute = Math.round((now - dayStart(today, tz)) / 60_000) + 240;
  }
  once<T>(name: string, make: () => T): T {
    if (!this.#cache.has(name)) this.#cache.set(name, make());
    return this.#cache.get(name) as T;
  }
  all<K extends Kind>(kind: K): RowOf<K>[] { return this.once(`rows/${kind}`, () => rows(this.state, kind)); }

  get me(): Omit<RowOf<'profile'>, 'key'> { return this.once('me', () => row(this.state, 'profile', 'me') ?? ME); }
  /** How much each part of my life counts. Always adds up to 1. */
  get weights(): Record<Agent, number> {
    return this.once('weights', () => {
      const w = { job: this.me.weightJob, hercules: this.me.weightHercules, money: this.me.weightMoney, life: this.me.weightLife };
      const total = AGENTS.reduce((s, a) => s + w[a], 0);
      return Object.fromEntries(AGENTS.map((a) => [a, total > 0 ? w[a] / total : 1 / AGENTS.length])) as Record<Agent, number>;
    });
  }
  /** Every day I told something about, in order. */
  get days(): DayRecord[] {
    return this.once('days', () => {
      const map = new Map<Day, DayRecord>();
      const of = (day: Day) => { let d = map.get(day); if (!d) map.set(day, d = { day, told: false, wake: null, bed: null, slept: null, slips: {}, sick: false, distress: false, pains: [], healed: [], wishes: [], blocks: [] }); return d; };
      for (const f of this.all('dayFacts')) Object.assign(of(f.day), { told: f.told, wake: f.wake, bed: f.bed, slept: f.slept, slips: both(f.slips, f.tapped), sick: f.sick, distress: f.distress, pains: f.pains, healed: f.healed, wishes: f.wishes });
      // Glasses typed in the quick log are the same fact as glasses told in the text.
      for (const h of this.all('healthDay')) if (h.drinks !== null) { const d = map.get(h.day); if (d?.told) { const { alcohol: _told, ...others } = d.slips; d.slips = h.drinks > 0 ? { ...others, alcohol: Math.max(1, d.slips.alcohol ?? 0) } : others; } }
      for (const b of this.all('block')) of(b.day).blocks.push(b);
      for (const d of map.values()) d.blocks.sort((a, b) => a.start - b.start || (a.key < b.key ? -1 : 1));
      return [...map.values()].filter((d) => d.day <= this.today).sort((a, b) => (a.day < b.day ? -1 : 1));
    });
  }
  day(day: Day): DayRecord | undefined { return this.once('dayMap', () => new Map(this.days.map((d) => [d.day, d]))).get(day); }
  /** Hours of sleep before this day: the length I told, or the time in bed if I told both ends. */
  sleep(day: Day): number | null {
    const said = this.day(day)?.slept; if (said !== null && said !== undefined) return said / 60;
    const up = this.day(day)?.wake, down = this.day(addDays(day, -1))?.bed;
    if (up === null || up === undefined || down === null || down === undefined) return null;
    const h = (up + 1440 - down) / 60;
    return h >= 1 && h <= 16 ? h : null;
  }
  /** The last `n` days before today, only those I told. */
  /** Do I know this week well enough to say "nothing for 7 days"? A day I never told is not an empty day. */
  /** The hour and a half before bed: nothing hard is asked any more, only for tomorrow. */
  get winding(): boolean { return this.minute >= this.me.bed - 90; }
  get knowsWeek(): boolean { return this.last(7).length >= 5; }
  last(n: number): DayRecord[] { const from = addDays(this.today, -n); return this.days.filter((d) => d.day >= from && d.day < this.today && d.told); }
  /** A past day that never got its plan (evening skipped, app not opened) has the one made in advance. */
  get plans(): Map<Day, Plan> { return this.once('plans', () => new Map([...this.all('draft').filter((p) => p.day < this.today), ...this.all('plan')].map((p) => [p.day, p]))); }
  get severities(): Record<string, Severity> { return this.once('severities', () => ({ ...FIRST_SEVERITY, ...Object.fromEntries(this.all('habit').filter((h) => h.active).map((h) => [h.key, h.severity])) })); }
  habitOff(key: string): boolean { return this.all('habit').some((h) => h.key === key && !h.active); }

  period(day: Day, type?: 'holiday' | 'trip' | 'sick'): RowOf<'period'> | undefined { return this.all('period').find((p) => p.type !== 'nosport' && day >= p.from && day <= p.until && (!type || p.type === type)); }
  /** What a doctor stops on this day, until I say I may start again. */
  stops(day: Day): RowOf<'period'>[] { return this.all('period').filter((p) => p.type === 'nosport' && day >= p.from && day <= p.until && !this.days.some((d) => d.day > p.from && d.day <= day && d.healed.includes('sport'))); }
  classesOn(day: Day): RowOf<'classBlock'>[] {
    if (this.period(day)) return [];
    return this.all('classBlock').filter((c) => c.weekday === weekday(day) && (!c.from || day >= c.from) && (!c.until || day <= c.until)).sort((a, b) => a.start - b.start);
  }
  get exams(): RowOf<'exam'>[] { return this.once('exams', () => this.all('exam').slice().sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.key < b.key ? -1 : 1))); }
  /** The exams of a day, each with an hour. I often say only the day (the start asks nothing else): then the hour of its class that day, or 9:00. `sure`: I said it. */
  sittings(day: Day): (RowOf<'exam'> & { start: number; sure: boolean })[] {
    return this.exams.filter((e) => e.day === day).map((e) => ({ ...e, sure: e.start !== null, start: e.start ?? this.all('classBlock').filter((c) => c.weekday === weekday(day) && c.subject === e.subject && (!c.from || day >= c.from) && (!c.until || day <= c.until)).sort((a, b) => a.start - b.start)[0]?.start ?? 540 })).sort((a, b) => a.start - b.start);
  }
  /** Exams I still have to sit, nearest first. */
  comingExams(subject?: Subject, within = 1000, from = this.today): RowOf<'exam'>[] { return this.exams.filter((e) => e.day > from && e.grade === null && daysBetween(from, e.day) <= within && (!subject || e.subject === subject)); }
  get concepts(): Map<string, RowOf<'concept'>> { return this.once('concepts', () => new Map(this.all('concept').map((c) => [c.key, c]))); }
  target(subject: Subject): RowOf<'subject'> { return this.once(`target/${subject}`, () => this.all('subject').find((s) => s.subject === subject) ?? { key: subject, subject, target: 14, coefficient: 1 }); }
  /** Always my four subjects. A subject I never touched keeps its usual target: it must not vanish because I changed another one. */
  get subjects(): readonly Subject[] { return SUBJECTS; }
  get businesses(): RowOf<'business'>[] { return this.all('business').filter((b) => !b.archived); }
  /** I asked this agent to forget what it learned: it only looks at what happened since. */
  learnFrom(agent: Agent): Day { const v = row(this.state, 'setting', `forget/${agent}`)?.value; return v && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '0000-00-00'; }
}
