// The state of my knowledge today, replayed from everything I told: classes, study, flash cards. Then the grades it should give.
import { addDays, daysBetween, weekday, type Day } from '../../core/day.ts';
import type { RowOf, Subject } from '../../core/model/kinds.ts';
import { minutesOf, type World } from '../world.ts';
import { clamp, median, quantile, robustMean } from '../stats.ts';
import { Luck } from '../../core/luck.ts';
import { correct, hear, MEMORY, score, work, type Memory } from './memory.ts';
import { learningHours, speedOf } from './work.ts';

type Exam = RowOf<'exam'>;
interface Topic extends Memory { subject: Subject; since: number; needs: string[]; title: string }
/** From what I know (0-1) to a grade out of 20: the first guess, before my real grades correct it. Tuned on training lives only. */
export const GRADES = { floor: 1.2, scale: 17.2, power: 0.65, noise: 2.6, offset: 1.7, common: 1.8, yield: 0.1, /** The doubts overlap: added up as if they were separate, they give a range too wide. Measured on training lives. */ range: 0.78 };
const toGrade = (known: number): number => GRADES.floor + GRADES.scale * clamp(known) ** GRADES.power;

export interface Forecast { grade: number; low: number; high: number; /** Chance to reach my target. */ chance: number; /** Hours of work left before I master the programme of this exam. */ left: number }
export interface Study {
  /** What one hour brings me in this subject, compared with most people. Learned from my real grades. */
  yield: Record<string, number>;
  topics: Map<string, Topic>;
  /** What this exam is about. */
  program(exam: Exam): Topic[];
  /** Points on my coming exams that these extra minutes would bring, if done today. */
  gain(subject: Subject, minutes: number): number;
  /** Which concepts to work on now, the most useful first, never before what they need. */
  focus(subject: Subject, count: number): Topic[];
  forecast(exam: Exam, seed: string, minutesPerDay?: number): Forecast;
  /** Minutes a day I usually give to this subject. */
  usual: Record<string, number>;
  /** For each past exam: what the model says I knew, turned into a grade (before correction), and the real grade. */
  past: { exam: Exam; raw: number }[];
  offset: Record<string, { value: number; sd: number }>; noise: number;
}
const HORIZON = 60, STEP = 15;

export function studyOf(world: World): Study {
  return world.once('job/study', () => {
    const start = world.days[0]?.day ?? world.today, at = (day: Day) => daysBetween(start, day), today = at(world.today);
    const topics = new Map<string, Topic>(), bySubject = new Map<Subject, Topic[]>();
    for (const s of world.subjects) {
      const mine = world.all('concept').filter((c) => c.subject === s);
      const list = mine.length ? mine.map((c): Topic => ({ id: c.key, title: c.title, subject: s, need: learningHours(world, c), importance: c.importance, known: 0, stability: 1, last: -99, since: c.since ? at(c.since) : -1, needs: c.prerequisites }))
        // No concept yet: the whole subject is one big concept.
        : [{ id: `all/${s}`, title: s, subject: s, need: 20 * (speedOf(world).subject[s] ?? 1), importance: 3, known: 0, stability: 1, last: -99, since: -1, needs: [] }];
      bySubject.set(s, list); for (const t of list) topics.set(t.id, t);
    }
    const program = (e: Exam): Topic[] => { const named = e.concepts.map((id) => topics.get(id)).filter((t) => t !== undefined); return named.length ? named : (bySubject.get(e.subject) ?? []).filter((t) => t.since <= at(e.day)); };
    const examsOf = new Map(world.subjects.map((s) => [s, world.exams.filter((e) => e.subject === s)]));
    /** What I was probably working on that day, when I only said "maths". */
    const pool = (s: Subject, day: number): Topic[] => {
      const next = examsOf.get(s)!.find((e) => at(e.day) > day && at(e.day) <= day + 30);
      const list = next ? program(next).filter((t) => t.since <= day) : [];
      return list.length ? list : (bySubject.get(s) ?? []).filter((t) => t.since <= day).sort((a, b) => b.since - a.since).slice(0, 5);
    };
    const spreadWork = (list: Topic[], minutes: number, day: number, kind: 'study' | 'cards') => {
      const w = list.map((t) => (kind === 'study' ? ((1 - t.known * 0.9) * (0.4 + 0.2 * t.importance)) ** 2 : t.known > 0 ? 1 : 0.1)), total = w.reduce((a, b) => a + b, 0);
      list.forEach((t, i) => { if (total > 0) work(t, (minutes * (kind === 'study' ? gives[t.subject]! : 1) * w[i]!) / total, day, kind); });
    };

    // A finished task tells what I worked on, and that I worked even if I never told it.
    const taskWork = new Map<string, { list: Topic[]; minutes: number }[]>();
    for (const t of world.all('studyTask').filter((x) => x.done && x.spent && x.doneOn && x.doneOn < world.today).sort((a, b) => (a.doneOn! < b.doneOn! ? -1 : a.doneOn! > b.doneOn! ? 1 : a.key < b.key ? -1 : 1))) {
      const list = t.concepts.map((id) => topics.get(id)).filter((x) => x !== undefined);
      let left = t.spent!;
      const give = (day: number, minutes: number) => { const key = `${day}/${t.subject}`; taskWork.set(key, [...(taskWork.get(key) ?? []), { list, minutes }]); left -= minutes; };
      if (!list.length) continue;
      for (let day = at(t.doneOn!); day > at(t.doneOn!) - 7 && left > 0; day--) {
        const told = world.day(addDays(start, day))?.blocks.filter((b) => b.activity === 'study' && b.subject === t.subject).reduce((s, b) => s + minutesOf(b), 0) ?? 0;
        const used = (taskWork.get(`${day}/${t.subject}`) ?? []).reduce((s, x) => s + x.minutes, 0);
        if (told - used > 0) give(day, Math.min(left, told - used));
      }
      if (left > 0) give(at(t.doneOn!), left);
    }

    // --- replay ---
    const cards = new Map<number, RowOf<'anki'>[]>();
    for (const a of world.all('anki')) { const d = at(a.day); cards.set(d, [...(cards.get(d) ?? []), a]); }
    let past: Study['past'] = [], recent: Record<string, number[]> = {};
    const gives: Record<string, number> = Object.fromEntries(world.subjects.map((s) => [s, 1]));
    const told = new Map(world.days.map((d) => [at(d.day), d])), usual = (s: Subject) => { const l = recent[s]!.slice(-28); return l.length >= 5 ? robustMean(l) : 0; };
    const replay = (): void => {
    past = []; recent = Object.fromEntries(world.subjects.map((s) => [s, []]));
    for (const t of topics.values()) { t.known = 0; t.stability = 1; t.last = -99; }
    for (let day = 0; day < today; day++) {
      const date = addDays(start, day);
      for (const e of world.exams) if (e.day === date) past.push({ exam: e, raw: toGrade(score(program(e), day)) });
      if (weekday(date) <= 5) for (const s of new Set(world.classesOn(date).map((c) => c.subject))) if (s) for (const t of bySubject.get(s) ?? []) if (t.since <= day && day - t.since <= 4) hear(t, day);
      const d = told.get(day);
      const typed = cards.get(day) ?? [];
      if (d?.told) {
        const minutes = Object.fromEntries(world.subjects.map((s) => [s, 0]));
        const tasks = Object.fromEntries(world.subjects.map((s) => [s, (taskWork.get(`${day}/${s}`) ?? []).reduce((a, x) => a + x.minutes, 0)]));
        for (const b of d.blocks) if (b.subject && topicsOf(b.subject)) {
          if (b.activity === 'study') {
            const named = b.concepts.map((id) => topics.get(id)).filter((t) => t !== undefined), m = minutesOf(b), task = named.length ? 0 : Math.min(m, tasks[b.subject]!);
            tasks[b.subject]! -= task; minutes[b.subject]! += m;
            // I only said "maths": probably mostly what the plan of that day asked for.
            const asked = named.length ? [] : plannedTopics(date, b.subject).filter((t) => t.since <= day), share = asked.length ? MEMORY.asked : 0;
            if (share) spreadWork(asked, (m - task) * share, day, 'study');
            spreadWork(named.length ? named : pool(b.subject, day), (m - task) * (1 - share), day, 'study');
          }
          else if (b.activity === 'anki' && !typed.some((a) => a.subject === b.subject)) review(b.subject, minutesOf(b), b.details.correct === undefined ? null : Number(b.details.correct), day);
        }
        for (const s of world.subjects) recent[s]!.push(minutes[s]!);
      } else for (const s of world.subjects) if (usual(s) >= 5) spreadWork(pool(s, day), MEMORY.silent * usual(s), day, 'study'); // a day I did not tell is not a day without work
      for (const s of world.subjects) for (const x of taskWork.get(`${day}/${s}`) ?? []) spreadWork(x.list, x.minutes, day, 'study');
      for (const a of typed) if (topicsOf(a.subject)) review(a.subject, a.minutes || a.reviewed / 5, a.correct, day);
    }
    };
    function plannedTopics(date: Day, s: Subject): Topic[] { const ids = new Set((world.plans.get(date)?.blocks ?? []).filter((x) => x.subject === s && x.activity === 'study').flatMap((x) => x.concepts)); return [...ids].map((id) => topics.get(id)).filter((t) => t !== undefined); }
    function topicsOf(s: Subject): Topic[] | undefined { return bySubject.get(s); }
    function review(s: Subject, minutes: number, share: number | null, day: number): void {
      const list = bySubject.get(s)!.filter((t) => t.since < day || t.since < 0);
      if (share !== null && Number.isFinite(share)) for (const t of list) correct(t, share, day);
      spreadWork(list, minutes, day, 'cards');
    }

    // --- my real grades correct the model: one part for all subjects, one part for each ---
    const since = world.learnFrom('job');
    replay();
    const gaps = () => past.filter((p) => p.exam.grade !== null && p.exam.day >= since).map((p) => ({ s: p.exam.subject, x: p.exam.grade! - p.raw }));
    let known = gaps();
    const pull = (list: number[], sd: number, noise: number) => { const m = list.length ? median(list) : 0; return list.reduce((a, x) => a + clamp(x, m - 2.5 * noise, m + 2.5 * noise), 0) / (list.length + noise ** 2 / sd ** 2); };
    let common = 0; const own: Record<string, number> = {};
    const share = () => { common = 0; for (const s of world.subjects) own[s] = 0; for (let i = 0; i < 8; i++) { common = pull(known.map((k) => k.x - (own[k.s] ?? 0)), GRADES.common, GRADES.noise); for (const s of world.subjects) own[s] = pull(known.filter((k) => k.s === s).map((k) => k.x - common), GRADES.offset, GRADES.noise); } };
    share();
    // Better grades than expected: my hours bring more than I told (or I told fewer than I did). The past is replayed with that in mind.
    if (known.length >= 2) for (let i = 0; i < 2; i++) { for (const s of world.subjects) gives[s] = clamp(gives[s]! * Math.exp(GRADES.yield * (common + own[s]!)), 0.25, 4); replay(); known = gaps(); share(); }
    const errors = known.map((k) => k.x - common - (own[k.s] ?? 0));
    const noise = errors.length >= 6 ? clamp(Math.sqrt((errors.length * robustMean(errors.map((e) => e * e)) + 6 * GRADES.noise ** 2) / (errors.length + 6)), 0.8, 3.5) : GRADES.noise;
    const offset = Object.fromEntries(world.subjects.map((s) => { const n = known.filter((k) => k.s === s).length; return [s, { value: common + (own[s] ?? 0), sd: Math.sqrt(1 / (1 / GRADES.offset ** 2 + n / noise ** 2) + 1 / (1 / GRADES.common ** 2 + known.length / noise ** 2)) }]; }));

    const coming = (s: Subject) => examsOf.get(s)!.filter((e) => at(e.day) > today && at(e.day) - today <= HORIZON && e.grade === null);
    const copy = (t: Topic): Topic => ({ ...t });
    const ready = (t: Topic, state: Map<string, Topic> = topics): boolean => t.needs.every((id) => { const p = state.get(id); return !p || p.known >= 0.35 || p.subject !== t.subject; });
    /** The best way to use some minutes on a subject, quarter by quarter. Returns the points after each quarter. */
    const plan = (s: Subject, minutes: number): { points: number[]; order: Topic[] } => {
      const exams = coming(s), list = new Map<string, Topic>();
      for (const e of exams) for (const t of program(e)) if (t.since <= today) list.set(t.id, copy(t));
      if (!exams.length) for (const t of pool(s, today)) list.set(t.id, copy(t));
      const groups = exams.map((e) => ({ day: at(e.day), coefficient: e.coefficient, list: program(e).map((t) => list.get(t.id) ?? t) }));
      const total = () => groups.reduce((sum, g) => sum + g.coefficient * 20 * score(g.list, g.day), 0);
      const points: number[] = [], order: Topic[] = [];
      let now = total(); const before = now;
      for (let m = STEP; m <= minutes; m += STEP) {
        let best: Topic | null = null, most = -1;
        for (const t of list.values()) {
          if (!ready(t, topics) && !ready(t, list)) continue;
          const saved = { known: t.known, stability: t.stability, last: t.last };
          work(t, STEP * gives[s]!, today);
          const g = exams.length ? total() - now : (0.15 * t.importance * (1 - saved.known)) / t.need;
          Object.assign(t, saved);
          if (g > most) { most = g; best = t; }
        }
        if (!best) break;
        work(best, STEP * gives[s]!, today);
        now = exams.length ? total() : now + Math.max(0, most);
        points.push(now - before); order.push(topics.get(best.id)!);
      }
      return { points, order };
    };
    const plans = new Map<Subject, ReturnType<typeof plan>>();
    const planOf = (s: Subject) => { let p = plans.get(s); if (!p) plans.set(s, p = plan(s, 180)); return p; };
    const usualNow = Object.fromEntries(world.subjects.map((s) => [s, usual(s)]));

    const forecast = (exam: Exam, seed: string, minutesPerDay = usualNow[exam.subject] ?? 0): Forecast => {
      const day = at(exam.day), days = Math.max(0, day - today), mine = program(exam), off = offset[exam.subject] ?? { value: 0, sd: GRADES.offset };
      /** If I keep this rhythm until the exam: one session every few days, on what I know least. */
      const until = (pace: number): number => {
        const list = mine.map(copy), n = Math.min(8, Math.ceil(days / 2));
        for (let i = 0; i < n; i++) { const when = today + Math.round((i * days) / n), open = list.filter((t) => t.since <= when); spreadWork(open, (pace * days) / n, when, 'study'); }
        for (const t of list) if (t.known === 0 && t.since > today && t.since < day) hear(t, t.since);
        return toGrade(score(list, day));
      };
      const paces = days > 0 && minutesPerDay > 0 ? [0.5, 1, 1.6].map((f) => until(f * minutesPerDay)) : (() => { const g = until(0); return [g, g, g]; })();
      const luck = new Luck(`${seed}/${exam.key}`), draws: number[] = [];
      for (let i = 0; i < 400; i++) {
        const z = luck.normal(), base = z < 0 ? paces[1]! + z * (paces[1]! - paces[0]!) : paces[1]! + z * (paces[2]! - paces[1]!);
        draws.push(clamp(base + luck.normal(off.value, off.sd) + luck.normal(0, noise), 0, 20));
      }
      const middle = median(draws); draws.forEach((g, i) => { draws[i] = clamp(middle + GRADES.range * (g - middle), 0, 20); });
      const target = world.target(exam.subject).target;
      return { grade: middle, low: quantile(draws, 0.1), high: quantile(draws, 0.9), chance: draws.filter((g) => g >= target).length / draws.length, left: mine.reduce((s, t) => s + t.need * Math.max(0, 1 - t.known / 0.85), 0) };
    };
    return {
      yield: gives, topics, program, past, offset, noise, usual: usualNow, forecast,
      gain: (s, minutes) => { const p = planOf(s).points; if (!p.length || minutes <= 0) return 0; const i = minutes / STEP, a = Math.min(p.length, Math.floor(i)), v = a ? p[a - 1]! : 0; return v + (Math.min(p.length, i) - a) * ((p[a] ?? v) - v); },
      focus: (s, count) => [...new Set(planOf(s).order)].slice(0, count),
    };
  });
}
/** How wrong the predictions were, once the real grades are known. */
export function accuracy(world: World): { count: number; error: number; inside: number } {
  const list = world.exams.filter((e) => e.grade !== null && e.predicted !== null);
  return { count: list.length, error: list.length ? median(list.map((e) => Math.abs(e.grade! - e.predicted!))) : NaN, inside: list.length ? list.filter((e) => e.grade! >= e.predictedLow! && e.grade! <= e.predictedHigh!).length / list.length : NaN };
}
