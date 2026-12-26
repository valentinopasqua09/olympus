// The only opening in the wall. The app gets plain copies of what the person says or types. Never the truth.
import { addDays, momentOf } from '../src/core/day.ts';
import { ACTIVITIES } from '../src/core/model/kinds.ts';
import type { Activity, Subject } from '../src/core/model/kinds.ts';
import { change, type Change } from '../src/core/model/read.ts';
import { holidays } from './calendar.ts';
import { Life, type Guidance, type TrueDay } from './life.ts';
import type { Question } from '../src/parser/types.ts';
import type { Person } from './people.ts';
import { clamp, Rng } from './rng.ts';
import { speak, type Said } from './speech/speak.ts';

/** One line of the timetable that the person corrects: what it really was. */
export interface Fix { line: number; activity: Activity; subject: Subject | null; sport: string | null }
/** `now` is a real instant (ms). `changes` = what the person typed in forms. `fixes` = corrections of the timetable the app showed. */
export interface Message { now: number; tz: string; day: string; text: string | null; changes: Change[]; fixes: Fix[]; answers: Answer[] }
/** One tap on a question of the app. */
export interface Answer { question: number; value: number | string | boolean }
/** A line of the timetable, as the person sees it on the screen. */
export interface Line { start: number; activity: Activity; subject: Subject | null; sport: string | null }
/** Anything that plays the role of the app: the real engines, or a rival. */
export interface AppUnderTest { receive(message: Message): void; guide(now: number, tz: string, day: string): Guidance; /** What the app understood of a day, if it shows it. */ timetable?(day: string): Line[]; /** The quick questions it asks about a day. */ questions?(day: string): Question[]; /** What is on the screen later the same day. Null: nothing changed since the morning. */ shown?(now: number, tz: string, day: string): Guidance | null }
export interface SimDay { truth: TrueDay; said: Said | null; guidance: Guidance }
export interface Run { person: Person; seed: string; life: Life; days: SimDay[] }

const freeze = <T>(x: T): T => { if (typeof x === 'object' && x !== null && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
/** A frozen copy: no reference to the living objects can cross. */
export const pass = <T>(x: T): T => freeze(structuredClone(x));

const DREAMS = ['Learn to surf', 'See Japan', 'Write a short book', 'Sleep in a hut', 'Run a marathon', 'Learn to dive'], EVENTS = ['Dentist', 'Haircut', 'Driving lesson', 'Birthday lunch', 'Doctor'];
/** The rest of what the app lets me write: dreams, appointments, a habit of my own, the steps of my plan, my money. Its own luck, so the lives themselves do not change. */
function restOf(life: Life, today: string, index: number, rng: Rng): Change[] {
  const { person } = life, r = rng.fork('own'), out: Change[] = [], add = (c: unknown) => out.push(c as Change);
  if (index === 0) {
    const first = r.int(0, DREAMS.length - 1); for (let k = 0; k < (r.chance(0.8) ? (r.chance(0.5) ? 2 : 1) : 0); k++) add(change('dream', `dream-${k}`, { title: DREAMS[(first + k * 2) % DREAMS.length]!, deadlineAge: r.int(person.age + 1, 40), importance: r.int(2, 5), ...(r.chance(0.3) ? { step: 'Ask two people who did it' } : {}) }));
    if (person.businessDrive > 0.25 && r.chance(0.6)) { add(change('planStep', 'step-0', { business: null, title: 'Spend less', order: 1 })); add(change('cash', today, { day: today, cents: r.int(0, 60) * 1000 })); }
    if (r.chance(0.4)) add(change('habit', 'own-habit', { title: 'Energy drinks', severity: 'minor', words: ['energy drinks', 'energy drink'] }));
  }
  if (r.chance(0.08)) { const start = r.int(18, 38) * 30; add(change('fixedEvent', `event-${today}`, { day: addDays(today, r.int(1, 6)), start, end: start + 30 * r.int(1, 4), title: r.pick(EVENTS) })); }
  return out;
}
function formsOf(life: Life, today: string, index: number, rng: Rng): Change[] {
  const { year, person, results } = life;
  const out: Change[] = [];
  const add = (...c: Change[]) => out.push(...c);
  if (index === 0) {
    add(change('profile', 'me', { wake: person.wakeTarget, bed: person.bedTarget, heightCm: person.heightCm }) as Change);
    for (const [subject, target] of Object.entries(person.targets)) add(change('subject', subject, { subject: subject as never, target, coefficient: 1 }) as Change);
    for (const sport of person.sports) add(change('mySport', sport, { sport, active: true }) as Change);
    holidays(year.start, year.days).forEach((h, k) => add(change('period', `holiday-${k}`, { type: 'holiday', from: h.from, until: h.until }) as Change));
    year.classes.forEach((c, i) => add(change('classBlock', `class-${i}`, { weekday: c.weekday, start: c.start, end: c.end, title: c.title, subject: c.subject }) as Change));
  }
  for (const c of year.concepts) if (c.taughtOn === today) {
    // The person's opinion of a concept, not its true cost.
    const r = rng.fork(`opinion/${c.id}`);
    const opinion = (x: number) => Math.round(clamp(x + r.normal(0, 0.7), 1, 5));
    add(change('concept', c.id, { subject: c.subject, title: c.title, importance: opinion(c.importance), difficulty: opinion(c.difficulty), prerequisites: c.prerequisites, since: today,
      // The AI that read the programme also guesses the hours for an average student. It does not know this person.
      hours: Math.round(Math.max(0.5, c.hoursNeeded * person.aptitude[c.subject] * r.lognormal(1, 0.35)) * 2) / 2 }) as Change);
  }
  for (const e of year.exams) if (e.knownFrom === today || (index === 0 && e.knownFrom < today)) add(change('exam', e.id, { subject: e.subject, title: e.title, day: e.day, start: /* the start of the app asks only the day; later, one in three is told without its hour */ index === 0 || Number(e.day.slice(8)) % 3 === 0 ? null : e.start, coefficient: e.coefficient, concepts: e.concepts }) as Change);
  for (const h of year.homework) if (h.givenOn === today) add(change('studyTask', h.id, { subject: h.subject, title: h.title, due: h.due, concepts: h.concepts }) as Change);
  // Ticks the finished homework, most of the time, with about the time it took.
  for (const f of life.finished) if (f.index === index - 1) { const r = rng.fork(`done/${f.id}`); if (r.chance(0.85)) add(change('studyTask', f.id, { done: true, doneOn: addDays(today, -1), spent: Math.max(5, Math.round((f.minutes * r.lognormal(1, 0.08)) / 5) * 5) }) as Change); }
  for (const g of results) if (g.toldOn === today) add(change('exam', g.exam.id, { grade: g.grade }) as Change);
  for (const t of year.trips) if (addDays(t.from, -7) === today) add(change('period', `trip-${t.from}`, { type: 'trip', from: t.from, until: t.until, title: t.place }) as Change);
  for (const b of life.businesses) if (index === 0 || b.bornOn === index - 1) add(change('business', b.id, { title: b.title, type: b.type, budget: b.budget, status: 'active' }) as Change);
  return out;
}

export const nobody: AppUnderTest = { receive() {}, guide: () => ({ items: [] }) };

/** The person checks the timetable and corrects one line that got the wrong name. Most of the time. */
function correct(said: Said, lines: readonly Line[], rng: Rng): Fix[] {
  const fits = (l: Line, c: Said['claims'][number]) => c.what === l.activity && (!c.subject || c.subject === l.subject) && (!c.sport || !l.sport || c.sport === l.sport);
  // The app only offers activities: a wake-up or a bedtime is not one of them.
  const left = said.claims.filter((c) => c.about === 'today' && c.real && (ACTIVITIES as readonly string[]).includes(c.what)), wrong: number[] = [];
  lines.forEach((l, i) => { const near = left.map((c, k) => ({ k, gap: fits(l, c) ? Math.abs(c.real![0] - l.start) : Infinity })).sort((a, b) => a.gap - b.gap)[0]; if (near && near.gap < Infinity) left.splice(near.k, 1); else wrong.push(i); });
  const c = left[0];
  if (wrong.length !== 1 || left.length !== 1 || !rng.chance(CORRECTS)) return [];
  return [{ line: wrong[0]!, activity: c!.what as Activity, subject: c!.subject ?? null, sport: c!.sport ?? null }];
}
/** What the person taps when the app asks something: the truth as they remember it, sometimes a small lie. */
function answers(questions: readonly Question[], lines: readonly Line[], truth: TrueDay, person: Person, nextMorning: boolean, rng: Rng): Answer[] {
  const quarter = (x: number) => Math.round(x / 15) * 15, out: Answer[] = [], used = new Map<string, number>();
  questions.forEach((q, question) => {
    const r = rng.fork(`${question}`);
    if (!r.chance(ANSWERS)) return;
    const near = (block: number | null, ok: (b: TrueDay['blocks'][number]) => boolean) => { const l = block === null ? undefined : lines[block]; return l && truth.blocks.filter(ok).sort((a, b) => Math.abs(a.start - l.start) - Math.abs(b.start - l.start))[0]; };
    switch (q.ask) {
      case 'slip': { const real = q.habit === 'alcohol' ? truth.drinks > 0 : truth.blocks.some((b) => b.activity === q.habit); out.push({ question, value: real && !r.chance(person.optimism * 0.45) }); break; }
      case 'minutes': { const b = near(q.block, (x) => x.activity === lines[q.block]?.activity); if (b) out.push({ question, value: Math.max(10, quarter(b.end - b.start)) }); break; }
      case 'subject': { const b = near(q.block, (x) => (x.activity === 'study' || x.activity === 'anki') && x.subject !== undefined); if (b) out.push({ question, value: b.subject! }); break; }
      case 'activity': { const b = near(q.block, (x) => !['other', 'transport'].includes(x.activity)); if (b) out.push({ question, value: b.activity }); break; }
      case 'habit': {
        // Short times are forgotten, and an optimist leaves some out.
        const times = q.habit === 'alcohol' ? Number(truth.drinks > 0 && !r.chance(person.optimism * 0.45)) : truth.blocks.filter((b) => b.activity === q.habit && r.chance(b.end - b.start >= 20 ? 0.95 : 0.6) && !r.chance(person.optimism * 0.45)).length;
        out.push({ question, value: Math.max(q.options[0]!, Math.min(q.options.at(-1)!, times)) }); break;
      }
      case 'done': {
        const fun = (a: string) => (['hobby', 'social', 'family'].includes(a) ? 'fun' : a), minutes = truth.blocks.filter((b) => fun(b.activity) === fun(q.activity) && (!q.subject || b.subject === q.subject) && (!q.sport || b.sport === q.sport)).reduce((s, b) => s + b.end - b.start, 0) - (/* the same hour is never told twice */ used.get(fun(q.activity)) ?? 0), share = minutes / q.minutes;
        const real = share >= 0.8 ? 1 : share >= 0.3 ? 0.5 : 0; if (real && !q.subject && !q.sport) used.set(fun(q.activity), (used.get(fun(q.activity)) ?? 0) + q.minutes * real); out.push({ question, value: real < 1 && r.chance(person.optimism * 0.45) ? real + 0.5 : real }); break;
      }
      case 'wake': out.push({ question, value: quarter(truth.wake) }); break;
      case 'bed': if (nextMorning) out.push({ question, value: quarter(truth.bed) }); break;
    }
  });
  return out;
}
/** The quick log: mood in one tap, when I woke up, when I went to bed the night before, and the numbers the flash-card app shows. */
function quickLog(life: Life, truth: TrueDay, person: Person, rng: Rng): Change[] {
  const out: Change[] = [], quarter = (x: number) => Math.round(x / 15) * 15, before = life.history.at(-2);
  if (rng.chance(0.75)) out.push(change('mood', truth.day, { day: truth.day, value: truth.mood }) as Change);
  if (rng.chance(0.75)) { out.push(change('dayFacts', truth.day, { day: truth.day, wake: quarter(truth.wake) }) as Change); if (before) out.push(change('dayFacts', before.day, { day: before.day, bed: quarter(before.bed) }) as Change); }
  // One tap per bad habit. Not every evening, short ones are forgotten, and an optimist leaves some out.
  const k = rng.fork('habits'); if (k.chance(TAPS)) {
    const tapped: Record<string, number> = {}; for (const b of truth.blocks) if (['scrolling', 'video-games', 'masturbation'].includes(b.activity) && k.chance(b.end - b.start >= 20 ? 0.9 : 0.4) && !k.chance(person.optimism * 0.45)) tapped[b.activity] = (tapped[b.activity] ?? 0) + 1;
    if (Object.keys(tapped).length) out.push(change('dayFacts', truth.day, { day: truth.day, tapped }) as Change);
  }
  // Food, protein, alcohol: the health part of the quick log. Optimists forget a glass.
  const h = rng.fork('health'); if (h.chance(0.65)) { const lie = h.chance(person.optimism * 0.45), food = clamp(3.2 + 1.4 * (person.diligence - 0.5) + 0.5 * person.sportiness - (truth.drinks > 3 ? 0.8 : 0) + h.normal(0, 0.8), 1, 5); out.push(change('healthDay', truth.day, { day: truth.day, drinks: lie ? Math.floor(truth.drinks / 2) : truth.drinks, food: Math.round(food), protein: food > 3.8 ? 'high' : food > 2.4 ? 'ok' : 'low' }) as Change); }
  truth.blocks.forEach((b, i) => { if (b.activity === 'anki' && b.details && rng.fork(`cards/${i}`).chance(0.6)) out.push(change('anki', `${truth.day}/${b.subject}/${i}`, { subject: b.subject!, day: truth.day, reviewed: Number(b.details.cards), fresh: Number(b.details.new), minutes: b.end - b.start, correct: Number(b.details.correct) }) as Change); });
  return out;
}
/** How often the habits are tapped in the quick log. Assumption. */
const TAPS = 0.65;
/** How often a question gets its tap. Assumption. */
const ANSWERS = 0.85;
/** How often somebody bothers to correct a wrong line. An assumption: the app makes it one tap. */
const CORRECTS = 0.8;

/** `watch` is for the judge only: it sees the hidden life every morning, just before the app speaks. The app never gets it. */
export function simulate(person: Person, seed: string, start: string, count: number, app: AppUnderTest = nobody, watch?: (life: Life) => void): Run {
  const life = new Life(person, seed, start, count);
  const rng = new Rng(`${seed}/${person.id}/outside`);
  const days: SimDay[] = [];
  /** Writes the text, then looks at what the app understood: answers its questions, corrects one line. */
  const tell = (message: Message, said: Said, truth: TrueDay, nextMorning: boolean): void => {
    const day = message.day, after = { ...message, text: null, changes: [] };
    app.receive(pass(message));
    const lines = app.timetable?.(day) ?? [], fixes = correct(said, lines, rng.fork(`fix/${day}`)), taps = answers(app.questions?.(day) ?? [], lines, truth, person, nextMorning, rng.fork(`answer/${day}`));
    if (fixes.length || taps.length) app.receive(pass({ ...after, fixes, answers: taps }));
  };
  let late: { message: Message; said: Said; truth: TrueDay } | null = null; // written the next morning: it arrives after that day's plan
  for (let i = 0; i < count; i++) {
    const day = life.today;
    const before = life.year.trips.find((t) => day >= t.from && day <= t.until)?.tz ?? 'Europe/Paris';
    const forms = [...formsOf(life, day, i, rng), ...restOf(life, day, i, rng)];
    const morning = momentOf(day, 5 * 60, before);
    if (forms.length) app.receive(pass({ now: morning, tz: before, day, text: null, changes: forms, fixes: [], answers: [] }));
    watch?.(life);
    const guidance = structuredClone(app.guide(morning, before, day));
    // Told in the morning: today's plan may change at once, and the person sees the new one.
    let seen = guidance;
    if (late) { tell(late.message, late.said, late.truth, true); seen = structuredClone(app.shown?.(late.message.now, late.message.tz, day) ?? guidance); }
    late = null;
    const truth = life.nextDay(seen);
    const said = speak(person, truth, life.results, (id) => life.businesses.find((b) => b.id === id)!.title, rng);
    if (said) {
      const message: Message = { now: momentOf(day, said.writtenAt, truth.tz), tz: truth.tz, day, text: said.text, changes: quickLog(life, truth, person, rng.fork(`quick/${day}`)), fixes: [], answers: [] };
      if (said.writtenAt > 28 * 60) late = { message, said, truth };
      else tell(message, said, truth, false);
    }
    days.push({ truth, said, guidance: seen });
  }
  return { person, seed, life, days };
}
