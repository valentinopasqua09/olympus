// One virtual person living day after day. Everything here is the hidden truth.
// Every weight written directly in this file is an assumption, tuned only so that lives look believable (tests/sim).
import { addDays, daysBetween, weekday, type Day } from '../src/core/day.ts';
import { SUBJECTS, type Activity, type Part, type Subject } from '../src/core/model/kinds.ts';
import { Body, SPORTS } from './body.ts';
import { buildYear, isHoliday, type SimConcept, type SimEvent, type SimExam, type SimHomework, type SimTrip, type Year } from './calendar.ts';
import { Mind } from './mind.ts';
import { ACTIONS, Business, wantsNewBusiness, type MoneyMove } from './money.ts';
import { P } from './params.ts';
import type { Person } from './people.ts';
import { clamp, Rng } from './rng.ts';

export interface TrueBlock {
  start: number; end: number; activity: Activity; title: string;
  subject?: Subject; concepts?: string[]; sport?: string; session?: string; effort?: number; details?: Record<string, string>;
  business?: string; part?: Part; action?: string; drinks?: number; advised?: boolean;
}
export interface ExamResult { exam: SimExam; grade: number; toldOn: Day }
export interface TrueDay {
  day: Day; index: number; tz: string; trip: SimTrip | null; school: boolean;
  wake: number; bed: number; sleepHours: number; blocks: TrueBlock[]; drinks: number;
  mood: number; stress: number; motivation: number; trust: number; sick: boolean; injured: boolean; /** Where it hurts. */ hurts: string | null;
  sleepDebt: number; hormone: number; cardio: number; strength: number; money: MoneyMove[]; examsSat: ExamResult[];
}
/** What a coach (the app, or a rival) asks for the next day. */
export interface GuidanceItem { activity: Activity; subject?: Subject; sport?: string; minutes: number; start?: number; priority: number; /** For the business: what to do exactly. */ part?: Part; action?: string; /** For study: what to work on. */ concepts?: string[] }
export interface Guidance { items: GuidanceItem[]; bed?: number }
interface Option extends Omit<TrueBlock, 'start' | 'end'> { pull: number; minutes: number; item?: GuidanceItem; homework?: SimHomework }
type Duty = Omit<TrueBlock, 'advised'> & { event?: SimEvent; exam?: SimExam };

const HOME = 'Europe/Paris';
export const DAY_LIMIT = 27 * 60 + 30;
/** Somebody who follows the advice to study or to train also takes the advised topic, sport and session, this often. Assumption. */
const FOLLOWS_TOPIC = 0.75;

export class Life {
  readonly person: Person; readonly year: Year;
  readonly mind: Mind; readonly body: Body; readonly businesses: Business[] = []; readonly results: ExamResult[] = [];
  readonly history: TrueDay[] = [];
  readonly finished: { id: string; index: number; minutes: number }[] = [];
  readonly #rng: Rng; readonly #concepts: Map<string, SimConcept>;
  readonly #homeworkLeft = new Map<string, number>();
  #index = 0; #bed: number; #mood = 0.2; #stress = 0.2; #motivation: number; #trust = 0.5; #lastSport = -2; #fun = 0;

  constructor(person: Person, seed: string, start: Day, days: number) {
    this.person = person;
    this.#rng = new Rng(`${seed}/${person.id}`);
    this.year = buildYear(person, start, days, this.#rng.fork('year'));
    this.mind = new Mind(person.memory); this.body = new Body(person);
    this.#concepts = new Map(this.year.concepts.map((c) => [c.id, c]));
    this.#bed = person.bedHabit; this.#motivation = person.diligence;
    if (person.businessDrive > 0.25) this.businesses.push(new Business(1, 0, this.#rng.fork('business/1')));
  }

  get today(): Day { return addDays(this.year.start, this.#index); }
  inBadMonth(index = this.#index): boolean { const b = this.person.badMonth; return b !== undefined && index >= b && index < b + 32; }

  /** How far the person feels from their target, 0-1. They judge themselves a bit wrong. */
  #examNeed(subject: Subject, day: Day, i: number, r: Rng): number {
    let need = 0;
    for (const e of this.year.exams) {
      if (e.subject !== subject || e.day <= day || e.knownFrom > day) continue;
      const left = daysBetween(day, e.day);
      if (left > 45) continue;
      const known = e.concepts.reduce((s, id) => s + this.mind.mastery(id, i), 0) / e.concepts.length;
      const felt = clamp(known + 0.12 * this.person.optimism + r.normal(0, 0.05));
      need += Math.max(0, this.person.targets[subject] / 20 + 0.08 - felt) * Math.exp(-left / this.person.foresight) * Math.sqrt(e.coefficient);
    }
    return need;
  }

  #duties(day: Day, i: number, trip: SimTrip | null, r: Rng): Duty[] {
    const duties: Duty[] = [];
    const free = (a: number, b: number) => duties.every((d) => b <= d.start || a >= d.end);
    const add = (d: Duty) => { if (d.end > d.start && free(d.start, d.end)) duties.push(d); };
    const sick = this.body.sick > 0;
    if (!trip) for (const exam of this.year.exams) if (exam.day === day) add({ start: exam.start, end: exam.start + exam.minutes, activity: 'exam', subject: exam.subject, title: exam.title, exam });
    if (this.year.schoolDay(day) && !(sick && r.chance(0.75))) {
      for (const c of this.year.classes) if (c.weekday === weekday(day)) add({ start: c.start, end: c.end, activity: 'class', title: c.title, ...(c.subject ? { subject: c.subject } : {}) });
      const school = duties.filter((d) => d.activity === 'class' || d.activity === 'exam');
      if (school.length) {
        const first = Math.min(...school.map((d) => d.start)), last = Math.max(...school.map((d) => d.end));
        add({ start: first - 25, end: first, activity: 'transport', title: 'to school' });
        add({ start: last, end: last + 25, activity: 'transport', title: 'home' });
      }
    }
    const examTomorrow = this.year.exams.some((e) => e.day === addDays(day, 1));
    for (const e of this.year.events.get(day) ?? []) {
      const will = clamp(e.invited * (0.45 + this.person.sociability * 0.6) * (examTomorrow ? 0.35 : 1) * (this.inBadMonth(i) ? 0.4 : 1));
      if (sick || (e.kind !== 'errand' && !r.chance(e.kind === 'family' ? 0.92 : will))) continue;
      const drinks = e.kind === 'party' ? r.poisson(this.person.drinks * 5.5) : e.kind === 'friends' && e.start >= 18 * 60 ? r.poisson(this.person.drinks * 1.3) : 0;
      add({ start: e.start, end: Math.min(e.end, DAY_LIMIT - 20), activity: e.kind === 'family' ? 'family' : e.kind === 'errand' ? 'chores' : 'social', title: e.title, event: e, ...(drinks ? { drinks } : {}) });
    }
    const meal = (title: string, wanted: number, minutes: number, until: number) => {
      for (let t = wanted; t <= until; t += 5) if (free(t, t + minutes)) { add({ start: t, end: t + minutes, activity: 'meal', title }); return; }
    };
    meal('lunch', 12 * 60 + 20 + r.int(0, 6) * 5, r.int(6, 10) * 5, 14 * 60 + 30);
    meal('dinner', 19 * 60 + 15 + r.int(0, 9) * 5, r.int(6, 10) * 5, 21 * 60 + 30);
    return duties.sort((a, b) => a.start - b.start);
  }

  nextDay(guidance: Guidance = { items: [] }): TrueDay {
    const { person, mind, body } = this;
    const i = this.#index, day = this.today;
    const r = this.#rng.fork(`day/${day}`);
    const trip = this.year.trips.find((t) => day >= t.from && day <= t.until) ?? null;
    const bad = this.inBadMonth(i);
    const duties = this.#duties(day, i, trip, r.fork('duties'));
    const money: MoneyMove[] = [], examsSat: ExamResult[] = [], blocks: TrueBlock[] = [];

    // --- waking up ---
    const lastBed = this.#bed - 24 * 60;
    const natural = lastBed + (person.sleepNeed + Math.min(1.8, body.sleepDebt * 0.24) + (body.sick ? 1 : 0)) * 60 + r.normal(0, 25);
    const early = duties.find((d) => d.activity === 'class' || d.activity === 'exam')?.start;
    const snooze = r.lognormal(person.snooze, 0.7);
    const alarm = early !== undefined ? Math.min(early - 65, Math.max(person.wakeTarget, early - 110)) : person.wakeTarget + (weekday(day) >= 6 ? 40 : 0) + r.lognormal(15 + 70 * (1 - person.diligence), 0.6) * (bad ? 2 : 1);
    const wake = Math.round(clamp(Math.min(natural, alarm + snooze), Math.max(5 * 60, lastBed + 170), 13 * 60) / 5) * 5;
    const sleepHours = (wake - lastBed) / 60;

    // --- the day ---
    const did = new Map<Activity, number>();
    let t = wake, tired = 0, trainedToday = 0, drinks = 0, funToday = 0, screens = 0;
    const left = guidance.items.map((item) => ({ item, minutes: item.minutes }));
    const asked = guidance.items.reduce((s, x) => s + x.minutes, 0);
    const time = () => i + t / 1440;
    const push = (b: Omit<TrueBlock, 'start' | 'end'>, minutes: number) => {
      const end = t + minutes;
      const last = blocks.at(-1);
      if (last && last.activity === b.activity && last.title === b.title && ['rest', 'social', 'hobby', 'scrolling', 'video-games'].includes(b.activity) && !b.drinks) last.end = end; else blocks.push({ ...b, start: t, end });
      t = end;
    };
    const need = Object.fromEntries(SUBJECTS.map((s) => [s, this.#examNeed(s, day, i, r.fork(`need/${s}`))])) as Record<Subject, number>;
    const homework = this.year.homework.filter((h) => h.givenOn <= day && h.due > day && (this.#homeworkLeft.get(h.id) ?? h.minutes) > 0);

    const attention = () => clamp(0.92 - 0.045 * body.sleepDebt - 0.35 * tired + 0.12 * (this.#motivation - 0.5) - (body.sick ? 0.35 : 0)
      - 0.1 * Math.abs(clamp((t - (person.bedHabit - 14 * 60)) / 60 / 12, -1, 1.4) - 0.25) + r.normal(0, 0.04), 0.12, 1);

    const study = (minutes: number, subject: Subject, hw?: SimHomework, asked?: readonly string[]): string[] => {
      const exam = this.year.exams.find((e) => e.subject === subject && e.day > day && e.knownFrom <= day);
      // Nobody revises what was not taught yet.
      const taught = exam?.concepts.filter((id) => this.#concepts.get(id)!.taughtOn <= day) ?? [];
      const pool = hw ? hw.concepts : (taught.length ? taught : this.year.concepts.filter((c) => c.subject === subject && c.taughtOn <= day).slice(-4).map((c) => c.id));
      const scored = pool.map((id) => ({ id, score: (1 - mind.mastery(id, time())) * (0.5 + this.#concepts.get(id)!.importance / 5) + r.normal(0, 0.12) })).sort((a, b) => b.score - a.score);
      // Told what to work on, most people do it, when it exists and was taught.
      const named = (asked ?? []).filter((id) => (this.#concepts.get(id)?.taughtOn ?? '9') <= day).slice(0, 2);
      const chosen = !hw && named.length && r.chance(FOLLOWS_TOPIC) ? named : scored.slice(0, minutes > 50 ? 2 : 1).map((x) => x.id);
      const quality = attention();
      for (const id of chosen) mind.learn(this.#concepts.get(id)!, minutes / chosen.length, quality, time());
      if (hw) { const before = this.#homeworkLeft.get(hw.id) ?? hw.minutes; this.#homeworkLeft.set(hw.id, before - minutes); if (before > 0 && before <= minutes) this.finished.push({ id: hw.id, index: i, minutes: hw.minutes }); }
      return chosen;
    };

    const options = (room: number, evening: boolean, slot: number): Option[] => {
      const will = clamp(0.45 + 0.5 * person.diligence - 0.45 * tired - 0.035 * body.sleepDebt - (bad ? 0.25 : 0));
      const list: Option[] = [];
      const sick = body.sick > 0;
      const holiday = isHoliday(day);
      const weekend = weekday(day) >= 6 || !this.year.schoolDay(day);
      for (const subject of SUBJECTS) {
        const hw = homework.filter((h) => h.subject === subject && (this.#homeworkLeft.get(h.id) ?? h.minutes) > 0).sort((a, b) => (a.due < b.due ? -1 : 1))[0];
        const press = hw ? 1.5 * Math.exp(-(daysBetween(day, hw.due) - 1) / Math.max(1, person.foresight * 0.35)) : 0;
        list.push({ activity: 'study', subject, title: subject, minutes: r.lognormal(62, 0.35), ...(hw && press > 0.5 ? { homework: hw } : {}),
          pull: -4.3 + 2.7 * person.diligence + 1.3 * this.#motivation + Math.min(2.6, 5.5 * need[subject]) + press - (holiday ? 1.1 : 0) - 0.22 * (did.get('study') ?? 0) - 2.6 * tired - (sick ? 2.5 : 0) - (trip ? 2 : 0) - (weekend ? 0.3 : 0) - (evening ? 0.4 : 0) });
      }
      list.push({ activity: 'anki', subject: r.pick(SUBJECTS), title: 'flashcards', minutes: r.lognormal(16, 0.35), pull: -2.4 + 1.9 * person.diligence - tired - (sick ? 2 : 0) });
      if (t >= 8 * 60 && t < 21 * 60 && !trainedToday && room >= 45) {
        // Somebody who follows an advice to train does the advised sport, not another one picked by chance. Same luck with or without advice.
        const own = trip ? 'running' : r.pick(person.sports), advised = left.find((l) => l.minutes >= 10 && l.item.activity === 'sport' && l.item.sport && (trip ? l.item.sport === 'running' : person.sports.includes(l.item.sport)))?.item, follows = r.fork(`${slot}/coach`).chance(FOLLOWS_TOPIC);
        const sport = advised && follows ? advised.sport! : own;
        const spec = SPORTS[sport]!;
        const sessions = spec.sessions ? Object.entries(spec.sessions).filter(([, w]) => !body.hurts(w)).sort((a, b) => body.freshness(b[1]) - body.freshness(a[1])) : [];
        if (spec.sessions ? sessions.length : !body.hurts(spec.work)) {
          const session = advised && follows && sessions.some(([k]) => k === advised.action) ? advised.action : sessions[0]?.[0];
          list.push({ activity: 'sport', sport, title: session ?? sport, ...(session ? { session } : {}), minutes: spec.minutes * r.lognormal(1, 0.18), effort: Math.round(clamp(r.normal(spec.effort, 1), 3, 10)),
            pull: -3.1 + 2.9 * person.sportiness + 0.42 * Math.min(4, i - this.#lastSport - 1) - 0.12 * body.sleepDebt - (sick ? 6 : 0) - 0.8 * tired });
        }
      }
      const active = this.businesses.filter((b) => !b.stopped);
      if (active.length && t >= 9 * 60 && t < 22 * 60) {
        const b = r.pick(active);
        const part = b.nextPart(r);
        list.push({ activity: 'business', business: b.id, title: b.title, part, action: part === 'clients' ? r.pick(Object.keys(ACTIONS)) : part === 'selling' ? 'selling' : 'setup', minutes: r.lognormal(58, 0.4),
          pull: -2.7 + 3.6 * person.businessDrive + (b.waiting > 3 ? 0.7 : 0) - 1.2 * tired - (sick ? 2.5 : 0) });
      }
      const slip = P.slipTiredness * clamp(tired) + P.slipStress * this.#stress + (evening ? P.slipEvening : 0) - 1.6 * will;
      list.push({ activity: 'scrolling', title: 'phone', minutes: r.lognormal(24, 0.65), pull: -1.6 + 2.2 * person.scroll + slip });
      list.push({ activity: 'video-games', title: 'games', minutes: r.lognormal(58, 0.5), pull: -2.6 + 2.8 * person.games + slip * 0.8 - 0.35 * (did.get('video-games') ?? 0) });
      list.push({ activity: 'hobby', title: trip ? 'visiting' : person.hobby, minutes: r.lognormal(trip ? 110 : 50, 0.4), pull: -0.7 + (weekend ? 0.5 : 0) + (trip ? 2.6 : 0) - 0.4 * this.#fun - 0.45 * (did.get('hobby') ?? 0) });
      list.push({ activity: 'social', title: 'friends', minutes: r.lognormal(75, 0.4), pull: -2.2 + 2 * person.sociability + (weekend ? 0.7 : 0) - (sick ? 3 : 0) - (bad ? 1 : 0) - 0.75 * (did.get('social') ?? 0) });
      list.push({ activity: 'chores', title: r.pick(['laundry', 'shopping', 'cleaning', 'cooking']), minutes: r.lognormal(32, 0.4), pull: -1.2 });
      list.push({ activity: 'rest', title: 'rest', minutes: r.lognormal(22, 0.4), pull: -0.9 + 1.6 * tired + (sick ? 2.2 : 0) });
      if (t > 13 * 60 && t < 17 * 60) list.push({ activity: 'nap', title: 'nap', minutes: r.lognormal(28, 0.4), pull: -3.4 + 0.42 * body.sleepDebt + (sick ? 1.5 : 0) });
      for (const o of list) {
        const plan = left.find((l) => l.minutes >= 10 && l.item.activity === o.activity && (!l.item.subject || l.item.subject === o.subject) && (!l.item.sport || l.item.sport === o.sport));
        if (plan) {
          const near = plan.item.start === undefined ? 1 : Math.abs(t - plan.item.start) < 50 ? 1.45 : 0.5;
          const realistic = Math.exp(-Math.max(0, asked / 420 - 1) * 1.5);
          o.pull += this.#trust * person.obedience * (P.adviceBase + P.advicePriority * plan.item.priority) * near * realistic * (1 - 0.5 * clamp(tired));
          o.minutes = Math.max(15, Math.min(o.minutes * 1.3, plan.minutes)); o.item = plan.item; o.advised = true;
          // Looking for clients the way the coach says, if the business is ready for it.
          if (o.activity === 'business' && o.part === 'clients' && plan.item.action && plan.item.action in ACTIONS) o.action = plan.item.action;
        }
        // The noise depends on the slot and the option only: same luck for every rival.
        o.pull += 0.75 * r.fork(`${slot}/${o.activity}/${o.subject ?? ''}`).gumbel();
      }
      return list;
    };

    const live = (o: Option | Duty, minutes: number) => {
      const { pull: _p, minutes: _m, item, homework: hw, event: _e, exam, ...block } = { pull: 0, minutes: 0, item: undefined, homework: undefined, event: undefined, exam: undefined, ...o };
      delete (block as Partial<TrueBlock>).start; delete (block as Partial<TrueBlock>).end;
      const b: Omit<TrueBlock, 'start' | 'end'> = block;
      const h = minutes / 60;
      did.set(b.activity, (did.get(b.activity) ?? 0) + h);
      switch (b.activity) {
        case 'study': b.concepts = study(minutes, b.subject!, hw, item?.concepts); tired += h / 5.5; break;
        case 'anki': {
          const seen = this.year.concepts.filter((c) => c.subject === b.subject && c.taughtOn < day);
          const q = attention();
          b.concepts = r.shuffle(seen).slice(0, 5).map((c) => c.id);
          for (const id of b.concepts) mind.review(id, minutes / b.concepts.length, q, time());
          const cards = Math.round(minutes * r.range(3, 6));
          const correct = b.concepts.reduce((s, id) => s + mind.recall(id, time()), 0) / Math.max(1, b.concepts.length);
          b.details = { cards: String(cards), new: String(Math.round(cards * r.range(0.05, 0.25))), correct: clamp(correct * 0.9 + r.normal(0.05, 0.05)).toFixed(2) };
          tired += h / 7; break;
        }
        case 'class': {
          for (const c of this.year.concepts) if (c.subject === b.subject && c.taughtOn <= day && daysBetween(c.taughtOn, day) <= 4) mind.hearInClass(c, attention(), time());
          tired += h / 10; break;
        }
        case 'exam': {
          const e = exam!;
          const form = clamp(1 - 0.018 * body.sleepDebt - 0.09 * Math.max(0, this.#stress - 0.6) - (body.sick ? 0.12 : 0), 0.6, 1);
          const parts = e.concepts.map((id) => ({ w: this.#concepts.get(id)!.importance, m: mind.mastery(id, time()) }));
          const known = parts.reduce((s, p) => s + p.w * p.m, 0) / parts.reduce((s, p) => s + p.w, 0);
          const grade = Math.round(clamp((P.examFloor + (1 - P.examFloor) * known ** P.examHardness) * form + r.normal(0, P.examNoise)) * 40) / 2;
          const result = { exam: e, grade, toldOn: addDays(day, r.int(3, 9)) };
          examsSat.push(result); this.results.push(result); tired += h / 5; break;
        }
        case 'sport': {
          const n = clamp(minutes / SPORTS[b.sport!]!.minutes, 0.4, 1.5);
          const quality = body.train(b.sport!, b.session ?? '', minutes, b.effort!, i, r);
          b.details = this.#sportDetails(b.sport!, b.session, minutes, quality, r);
          this.#lastSport = i; trainedToday++; funToday += 0.35 * n; tired += h / 9; break;
        }
        case 'business': money.push(...this.businesses.find((x) => x.id === b.business)!.work(b.part!, b.action!, minutes, i, r)); tired += h / 7; break;
        case 'scrolling': case 'video-games': screens += h; tired -= h / 9; funToday += 0.08 * h; break;
        case 'social': case 'family': drinks += b.drinks ?? 0; funToday += 0.3 * h; tired -= h / 7; break;
        case 'hobby': funToday += 0.28 * h; tired -= h / 5; break;
        case 'rest': case 'meal': tired -= h / 2.6; break;
        case 'nap': tired -= h / 1.2; body.sleepDebt = Math.max(0, body.sleepDebt - h * 0.8); break;
        default: break;
      }
      tired = clamp(tired, 0, 1.4);
      if (item) { const l = left.find((x) => x.item === item)!; l.minutes -= minutes; }
      push(b, minutes);
    };

    live({ activity: 'other', title: 'getting ready', start: 0, end: 0 }, Math.min(25, Math.max(10, (duties[0]?.start ?? 9999) - t)));
    const queue = duties.filter((d) => d.end > t + 5);
    let bedPref = person.bedHabit + (weekday(day) === 5 || weekday(day) === 6 ? 40 : 0) + (trip ? 20 : 0) + (bad ? 35 : 0);
    if (guidance.bed !== undefined) bedPref += (guidance.bed - bedPref) * this.#trust * person.obedience * 0.6;
    for (let slot = 0; ; slot++) {
      const next = queue[0];
      if (next && next.start - t < 10) {
        if (next.start > t) push({ activity: 'rest', title: 'rest' }, next.start - t);
        queue.shift();
        if (next.end - t >= 5) live(next, next.end - t);
        continue;
      }
      const evening = t >= 20 * 60;
      const room = next ? next.start - t : DAY_LIMIT - t;
      if (!next && t >= 20 * 60 + 30) {
        const sleepy = (t - bedPref) / 24 + 1.2 + 0.05 * body.sleepDebt + r.fork(`bed/${slot}`).normal(0, 0.45);
        if (sleepy > 1.2 || t >= DAY_LIMIT - 10) break;
      }
      const best = options(room, evening, slot).reduce((a, b) => (b.pull > a.pull ? b : a));
      let minutes = Math.round(clamp(best.minutes, 10, 170) / 5) * 5;
      if (room - minutes < 15) minutes = Math.min(room, minutes + 15);
      live(best, Math.max(5, minutes));
    }
    if (!blocks.some((b) => b.activity === 'social' && b.end > 22 * 60) && r.chance(clamp(person.masturbation * (0.75 + 0.5 * this.#stress + (bad ? 0.3 : 0)))) && t < DAY_LIMIT - 15) live({ activity: 'masturbation', title: '', start: 0, end: 0 }, r.int(2, 4) * 5);
    live({ activity: 'other', title: 'getting ready for bed', start: 0, end: 0 }, 10);
    this.#bed = t;

    // --- the night ---
    for (const b of this.businesses) money.push(...b.passive(i, r.fork(`sales/${b.id}`)));
    for (const b of this.businesses) if (!b.stopped && b.minutes > 1800 && i - b.lastSale > 45 && r.chance(0.04)) b.stopped = true;
    if (wantsNewBusiness(person, this.businesses.filter((b) => !b.stopped).length, r.fork('new-business'))) { const n = this.businesses.length + 1; this.businesses.push(new Business(n, i, this.#rng.fork(`business/${n}`))); }
    body.night(i, sleepHours, drinks, r.fork('night'));
    const news = this.results.filter((x) => x.toldOn === day).reduce((s, x) => s + clamp((x.grade - this.person.targets[x.exam.subject]) / 8, -0.5, 0.4), 0) + Math.min(0.25, money.filter((m) => m.type === 'revenue').length * 0.08);
    this.#fun = clamp(this.#fun * 0.6 + funToday, 0, 2);
    const pressure = clamp(SUBJECTS.reduce((s, x) => s + need[x], 0) * 1.9 + homework.length * 0.03, 0, 1);
    this.#stress = clamp(this.#stress * P.stressInertia + (1 - P.stressInertia) * (pressure + (bad ? 0.45 : 0)) + r.normal(0, 0.03));
    const target = 0.12 + 0.24 * Math.min(1.8, funToday) - 0.055 * body.sleepDebt - 0.45 * this.#stress - 0.07 * Math.max(0, screens - 1) - 0.05 * Math.max(0, drinks - 3) + news - (body.sick ? 0.35 : 0) - (bad ? 0.75 : 0);
    this.#mood = clamp(this.#mood * P.moodInertia + (1 - P.moodInertia) * target + r.normal(0, P.moodNoise), -1, 1);
    this.#motivation = clamp(this.#motivation * 0.85 + 0.15 * clamp(person.diligence + 0.3 * this.#mood) + r.normal(0, 0.03));
    if (asked > 0) {
      // People listen to a coach who asks for something short and possible, and who was right before.
      const done = 1 - left.reduce((s, l) => s + Math.max(0, l.minutes), 0) / asked;
      const possible = Math.exp(-Math.max(0, asked / (150 + 200 * person.diligence) - 1) * 1.6);
      const short = Math.exp(-Math.max(0, guidance.items.length - 5) * 0.2);
      const goal = clamp((0.3 + 0.45 * done) * possible * short + 0.2 * possible + 0.5 * news, 0.02, 1);
      this.#trust = clamp(this.#trust + P.trustSpeed * (goal - this.#trust) + r.normal(0, 0.01), 0.02, 1);
    }
    const mean = (m: Map<string, number>) => [...m.values()].reduce((s, x) => s + x, 0) / m.size;
    const truth: TrueDay = {
      day, index: i, tz: trip?.tz ?? HOME, trip, school: duties.some((d) => d.activity === 'class'), wake, bed: t, sleepHours, blocks, drinks,
      mood: Math.round(clamp(3 + this.#mood * 2.4 + r.normal(0, 0.25), 1, 5)), stress: this.#stress, motivation: this.#motivation, trust: this.#trust, sick: body.sick > 0, injured: body.injury !== null, hurts: body.injury?.muscle ?? null,
      sleepDebt: body.sleepDebt, hormone: body.hormone, cardio: body.cardio, strength: mean(body.strength), money, examsSat,
    };
    this.history.push(truth);
    this.#index++;
    return truth;
  }

  #sportDetails(sport: string, session: string | undefined, minutes: number, quality: number, r: Rng): Record<string, string> {
    const { body, person } = this;
    if (sport === 'gym') {
      const lift: Record<string, [string, string, number]> = { push: ['bench press', 'chest', 1.05], pull: ['row', 'back', 0.95], legs: ['squat', 'thighs', 1.5], 'full body': ['deadlift', 'lower back', 1.7] };
      const [exercise, muscle, ratio] = lift[session ?? 'full body']!;
      const max = person.weightKg * ratio * (0.45 + body.strength.get(muscle)!) * (0.93 + 0.07 * quality) * r.normal(1, 0.015);
      const reps = r.int(4, 10);
      return { exercise, sets: String(r.int(3, 5)), reps: String(reps), kg: String(Math.round((max / (1 + reps / 32)) / 2.5) * 2.5) };
    }
    const speed = { running: 8 + 7 * body.cardio, swimming: 1.6 + 1.9 * body.cardio, cycling: 17 + 15 * body.cardio }[sport];
    return speed ? { km: ((minutes / 60) * speed * (0.9 + 0.1 * quality) * r.normal(1, 0.02)).toFixed(1) } : {};
  }
}
