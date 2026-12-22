// The only opening in the wall. The app gets plain copies of what the person says or types. Never the truth.
import { addDays, momentOf } from '../src/core/day.ts';
import { change, type Change } from '../src/core/model/read.ts';
import { Life, type Guidance, type TrueDay } from './life.ts';
import type { Person } from './people.ts';
import { clamp, Rng } from './rng.ts';
import { speak, type Said } from './speech/speak.ts';

/** `now` is a real instant (ms). `changes` = what the person typed in forms. */
export interface Message { now: number; tz: string; day: string; text: string | null; changes: Change[] }
/** Anything that plays the role of the app: the real engines, or a rival. */
export interface AppUnderTest { receive(message: Message): void; guide(now: number, tz: string, day: string): Guidance }
export interface SimDay { truth: TrueDay; said: Said | null; guidance: Guidance }
export interface Run { person: Person; seed: string; life: Life; days: SimDay[] }

const freeze = <T>(x: T): T => { if (typeof x === 'object' && x !== null && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
/** A frozen copy: no reference to the living objects can cross. */
export const pass = <T>(x: T): T => freeze(structuredClone(x));

function formsOf(life: Life, today: string, index: number, rng: Rng): Change[] {
  const { year, person, results } = life;
  const out: Change[] = [];
  const add = (...c: Change[]) => out.push(...c);
  if (index === 0) {
    add(change('profile', 'me', { wake: person.wakeTarget, bed: person.bedTarget, heightCm: person.heightCm }) as Change);
    for (const [subject, target] of Object.entries(person.targets)) add(change('subject', subject, { subject: subject as never, target, coefficient: 1 }) as Change);
    year.classes.forEach((c, i) => add(change('classBlock', `class-${i}`, { weekday: c.weekday, start: c.start, end: c.end, title: c.title, subject: c.subject }) as Change));
  }
  for (const c of year.concepts) if (c.taughtOn === today) {
    // The person's opinion of a concept, not its true cost.
    const r = rng.fork(`opinion/${c.id}`);
    const opinion = (x: number) => Math.round(clamp(x + r.normal(0, 0.7), 1, 5));
    add(change('concept', c.id, { subject: c.subject, title: c.title, importance: opinion(c.importance), difficulty: opinion(c.difficulty), prerequisites: c.prerequisites }) as Change);
  }
  for (const e of year.exams) if (e.knownFrom === today || (index === 0 && e.knownFrom < today)) add(change('exam', e.id, { subject: e.subject, title: e.title, day: e.day, start: e.start, coefficient: e.coefficient, concepts: e.concepts }) as Change);
  for (const h of year.homework) if (h.givenOn === today) add(change('studyTask', h.id, { subject: h.subject, title: h.title, due: h.due, concepts: h.concepts }) as Change);
  for (const g of results) if (g.toldOn === today) add(change('exam', g.exam.id, { grade: g.grade }) as Change);
  for (const t of year.trips) if (addDays(t.from, -7) === today) add(change('period', `trip-${t.from}`, { type: 'trip', from: t.from, until: t.until, title: t.place }) as Change);
  for (const b of life.businesses) if (b.bornOn === index) add(change('business', b.id, { title: b.title, type: b.type, budget: b.budget, status: 'active' }) as Change);
  return out;
}

export const nobody: AppUnderTest = { receive() {}, guide: () => ({ items: [] }) };

export function simulate(person: Person, seed: string, start: string, count: number, app: AppUnderTest = nobody): Run {
  const life = new Life(person, seed, start, count);
  const rng = new Rng(`${seed}/${person.id}/outside`);
  const days: SimDay[] = [];
  let late: Message | null = null; // written the next morning: it arrives after that day's plan
  for (let i = 0; i < count; i++) {
    const day = life.today;
    const before = life.year.trips.find((t) => day >= t.from && day <= t.until)?.tz ?? 'Europe/Paris';
    const forms = formsOf(life, day, i, rng);
    const morning = momentOf(day, 5 * 60, before);
    if (forms.length) app.receive(pass({ now: morning, tz: before, day, text: null, changes: forms }));
    const guidance = structuredClone(app.guide(morning, before, day));
    if (late) app.receive(pass(late));
    late = null;
    const truth = life.nextDay(guidance);
    const said = speak(person, truth, life.results, (id) => life.businesses.find((b) => b.id === id)!.title, rng);
    if (said) {
      const message: Message = { now: momentOf(day, said.writtenAt, truth.tz), tz: truth.tz, day, text: said.text, changes: [] };
      if (said.writtenAt > 28 * 60) late = message; else app.receive(pass(message));
    }
    days.push({ truth, said, guidance });
  }
  return { person, seed, life, days };
}
