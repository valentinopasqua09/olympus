// The year around the person: term rhythm, classes, programme, exams, homework, invitations, trips.
import { addDays, daysBetween, weekday, type Day } from '../src/core/day.ts';
import { SUBJECTS, type Subject } from '../src/core/model/kinds.ts';
import { P } from './params.ts';
import type { Person } from './people.ts';
import { clamp, type Rng } from './rng.ts';

export interface SimConcept { id: string; subject: Subject; title: string; importance: number; difficulty: number; hoursNeeded: number; prerequisites: string[]; taughtOn: Day }
export interface SimExam { id: string; subject: Subject; title: string; day: Day; start: number; minutes: number; coefficient: number; concepts: string[]; knownFrom: Day }
export interface SimHomework { id: string; subject: Subject; title: string; due: Day; givenOn: Day; minutes: number; concepts: string[] }
export interface SimClass { weekday: number; start: number; end: number; subject: Subject | null; title: string }
export interface SimEvent { day: Day; start: number; end: number; kind: 'party' | 'friends' | 'family' | 'errand'; title: string; invited: number }
export interface SimTrip { from: Day; until: Day; tz: string; place: string }
export interface Year { start: Day; days: number; classes: SimClass[]; concepts: SimConcept[]; exams: SimExam[]; homework: SimHomework[]; events: Map<Day, SimEvent[]>; trips: SimTrip[]; schoolDay: (day: Day) => boolean }

const TITLES: Record<Subject, string[]> = {
  maths: ['Limits', 'Derivatives', 'Integrals', 'Complex numbers', 'Sequences', 'Series', 'Matrices', 'Vector spaces', 'Probability', 'Random variables', 'Differential equations', 'Trigonometry', 'Polynomials', 'Continuity', 'Logarithms', 'Combinatorics', 'Induction', 'Geometry in space', 'Eigenvalues', 'Functions of two variables'],
  physics: ['Kinematics', 'Newton laws', 'Energy', 'Momentum', 'Oscillators', 'Waves', 'Optics', 'Electric fields', 'Circuits', 'Magnetism', 'Induction laws', 'Thermodynamics', 'Heat transfer', 'Fluids', 'Gravitation', 'Rotation', 'Interference', 'Nuclear physics', 'Signals', 'Relativity'],
  chemistry: ['Atoms', 'Bonding', 'Stoichiometry', 'Acids and bases', 'Redox', 'Kinetics', 'Equilibrium', 'Solubility', 'Organic nomenclature', 'Isomers', 'Mechanisms', 'Spectroscopy', 'Thermochemistry', 'Crystals', 'Polymers', 'Batteries'],
  cs: ['Python basics', 'Loops', 'Functions in code', 'Lists', 'Dictionaries', 'Recursion', 'Sorting', 'Complexity', 'Graphs', 'Trees', 'SQL', 'Object programming', 'Dynamic programming', 'Networks', 'Binary numbers', 'Regular expressions'],
};
const HOLIDAYS: [string, string][] = [['10-17', '11-02'], ['12-19', '12-31'], ['01-01', '01-03'], ['02-13', '02-28'], ['04-10', '04-25'], ['07-04', '08-31']];
const HOMEWORK: Record<string, number> = { 'Exercise sheet': 65, 'Problem set': 85, 'Lab report': 100, Exercises: 45 };
const PLACES: [string, string][] = [['America/New_York', 'New York'], ['Asia/Tokyo', 'Tokyo'], ['Europe/London', 'London'], ['Atlantic/Reykjavik', 'Reykjavik'], ['America/Sao_Paulo', 'Sao Paulo'], ['Asia/Kathmandu', 'Kathmandu']];

/** The school holidays as a student knows them: written in the calendar in advance. */
export function holidays(start: Day, days: number): { from: Day; until: Day }[] {
  const out: { from: Day; until: Day }[] = [];
  for (let i = 0; i < days; i++) { const day = addDays(start, i), last = out.at(-1); if (!isHoliday(day)) continue; if (last && last.until === addDays(day, -1)) last.until = day; else out.push({ from: day, until: day }); }
  return out;
}
export const isHoliday = (day: Day): boolean => HOLIDAYS.some(([a, b]) => day.slice(5) >= a && day.slice(5) <= b);

export function buildYear(person: Person, start: Day, days: number, rng: Rng): Year {
  const trips: SimTrip[] = [];
  const tripRng = rng.fork('trips');
  for (let i = 0; i < (person.trips ?? (tripRng.chance(0.6) ? 1 : 0)); i++) {
    const from = addDays(start, tripRng.int(20, Math.max(21, days - 15)));
    if (trips.some((t) => Math.abs(daysBetween(t.from, from)) < 16)) continue;
    const [tz, place] = person.trips ? tripRng.pick(PLACES) : ['Europe/Paris', 'the mountains'];
    trips.push({ from, until: addDays(from, tripRng.int(3, 9)), tz: tz!, place: place! });
  }
  const away = (day: Day) => trips.some((t) => day >= t.from && day <= t.until);
  const schoolDay = (day: Day) => weekday(day) <= 5 && !isHoliday(day) && !away(day);

  // Weekly classes: every weekday morning, two or three afternoons.
  const classes: SimClass[] = [];
  const cr = rng.fork('classes');
  const deck = cr.shuffle([...SUBJECTS, ...SUBJECTS, 'maths', 'physics', ...SUBJECTS] as Subject[]);
  const freeAfternoons = cr.shuffle([1, 2, 3, 4, 5]).slice(0, 2);
  for (let w = 1; w <= 5; w++) {
    const first = cr.pick([8 * 60, 8 * 60, 9 * 60]);
    classes.push({ weekday: w, start: first, end: first + 110, subject: deck.pop() ?? 'maths', title: '' });
    classes.push({ weekday: w, start: first + 125, end: Math.min(first + 235, 12 * 60 + 15), subject: deck.pop() ?? 'physics', title: '' });
    if (!freeAfternoons.includes(w)) classes.push({ weekday: w, start: 14 * 60, end: cr.pick([15, 16, 17]) * 60, subject: cr.chance(0.5) ? deck.pop() ?? null : null, title: '' });
  }
  for (const c of classes) c.title = c.subject ?? cr.pick(['English', 'French', 'Philosophy']);

  // Programme: taught bit by bit on school days.
  const school = Array.from({ length: days }, (_, i) => addDays(start, i)).filter(schoolDay);
  const concepts: SimConcept[] = [];
  for (const subject of SUBJECTS) {
    const r = rng.fork(`programme/${subject}`);
    const ids: string[] = [];
    TITLES[subject].forEach((title, i, all) => {
      const id = `${subject}-${i + 1}`;
      const difficulty = clamp(r.normal(3, 1.1), 1, 5);
      concepts.push({
        id, subject, title, difficulty, importance: r.weighted([[1, 1], [2, 2], [3, 4], [4, 3], [5, 2]]),
        hoursNeeded: P.hoursPerConcept * Math.exp(P.hoursDifficultyGrowth * (difficulty - 1)) * r.lognormal(1, 0.25) / person.aptitude[subject],
        prerequisites: ids.length && r.chance(0.55) ? [ids[Math.max(0, ids.length - r.int(1, 3))]!] : [],
        taughtOn: school[Math.min(school.length - 1, Math.floor((i / all.length) * school.length * 0.92))] ?? start,
      });
      ids.push(id);
    });
  }

  const exams: SimExam[] = [];
  const homework: SimHomework[] = [];
  SUBJECTS.forEach((subject, s) => {
    const r = rng.fork(`exams/${subject}`);
    const mine = concepts.filter((c) => c.subject === subject);
    let covered = '';
    for (let i = 12 + s * 5 + r.int(0, 4), n = 1; i < school.length - 12; i += r.int(19, 27), n++) {
      const day = school[i]!;
      const fresh = mine.filter((c) => c.taughtOn < addDays(day, -2));
      const recent = fresh.filter((c) => c.taughtOn > covered);
      const topics = recent.length ? recent : fresh.slice(-2);
      if (!topics.length) continue;
      covered = topics.at(-1)!.taughtOn;
      exams.push({ id: `${subject}-test-${n}`, subject, title: `Test ${n}`, day, start: r.pick([8, 10, 14]) * 60, minutes: 110, coefficient: 1, concepts: topics.map((c) => c.id), knownFrom: addDays(day, -r.int(8, 20)) });
    }
    const final = school[school.length - 3 - s];
    // A life of a few days may end before the first lesson: an exam about nothing has no grade.
    if (final && mine.some((c) => c.taughtOn < final)) exams.push({ id: `${subject}-final`, subject, title: 'Final exam', day: final, start: 8 * 60, minutes: 230, coefficient: 3, concepts: mine.filter((c) => c.taughtOn < final).map((c) => c.id), knownFrom: start });
    for (let i = 3 + s; i < school.length - 6; i += r.int(5, 9)) {
      const known = mine.filter((c) => c.taughtOn <= school[i]!);
      if (known.length) homework.push({ id: `${subject}-hw-${i}`, subject, title: r.pick(Object.keys(HOMEWORK)), givenOn: school[i]!, due: school[Math.min(school.length - 1, i + r.int(2, 6))]!, minutes: 0, concepts: known.slice(-2).map((c) => c.id) });
      const h = homework.at(-1)!;
      // Longer for a lab report, for hard concepts and for a subject the person finds hard. The rest is luck.
      if (known.length && !h.minutes) h.minutes = Math.max(10, Math.round((HOMEWORK[h.title]! * Math.exp(P.homeworkDifficulty * (known.slice(-2).reduce((s, c) => s + c.difficulty, 0) / known.slice(-2).length - 3)) / person.aptitude[subject] * r.lognormal(1, P.homeworkLuck)) / 5) * 5);
    }
  });
  exams.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.start - b.start));

  const events = new Map<Day, SimEvent[]>();
  for (let i = 0; i < days; i++) {
    const day = addDays(start, i);
    const r = rng.fork(`events/${day}`);
    const list: SimEvent[] = [];
    const w = weekday(day);
    const weekendNight = w === 5 || w === 6;
    if (r.chance((weekendNight ? 0.34 : 0.02) * (0.35 + person.sociability * 1.3))) list.push({ day, kind: 'party', title: r.pick(['party', 'birthday']), start: 21 * 60 + r.int(-2, 4) * 15, end: 25 * 60 + r.int(-3, 6) * 15, invited: r.range(0.4, 1) });
    else if (r.chance((weekendNight || w === 7 ? 0.3 : 0.08) * (0.4 + person.sociability * 1.2))) { const s = r.pick([15, 16, 18, 20]) * 60; list.push({ day, kind: 'friends', title: r.pick(['friends', 'cinema', 'coffee']), start: s, end: s + r.int(6, 14) * 15, invited: r.range(0.3, 1) }); }
    if (r.chance(w === 7 ? 0.22 : 0.02)) list.push({ day, kind: 'family', title: 'family', start: 12 * 60, end: 12 * 60 + r.int(8, 16) * 15, invited: 0.95 });
    if (r.chance(0.07)) { const s = r.int(10, 18) * 60; list.push({ day, kind: 'errand', title: r.pick(['doctor', 'administration', 'a broken bike', 'helping a neighbour']), start: s, end: s + r.int(2, 8) * 15, invited: 1 }); }
    if (list.length) events.set(day, list);
  }
  return { start, days, classes, concepts, exams, homework, events, trips, schoolDay };
}
