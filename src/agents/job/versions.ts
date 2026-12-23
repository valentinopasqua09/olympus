// What I know cannot be seen. So Job imagines many possible versions of me. Each one lives the days I told, with my doubts: what I worked on, how long, what I forgot to say.
// My real grades, my flash cards and my quick answers then decide which versions stay.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { LogState } from '../../core/log/state.ts';
import type { RowOf, Subject } from '../../core/model/kinds.ts';
import { Luck } from '../../core/luck.ts';
import { minutesOf, type World } from '../world.ts';
import { clamp } from '../stats.ts';
import { curve, grow, MEMORY } from './memory.ts';
import { learningHours } from './work.ts';

type Exam = RowOf<'exam'>;
/** One number per version of me. */
export type Many = Float64Array;
export interface Topic { id: string; title: string; subject: Subject; /** As I typed it. */ importance: number; need: number; /** Day it was seen in class. -1: always known. */ since: number; needs: string[]; /** In every version of me: understood (0-1), stability of the memory (days), day of the last work, hours it takes, weight in an exam. */ known: Many; strength: Many; last: Many; hours: Many; weight: Many }
/** Tuned on training lives only, on how often the best subject is chosen (scripts/tune-choice.ts). Shares, minutes, or doubts on a log scale. */
export const DOUBT = {
  versions: 60, hours: 0.26, pace: 0.3, memory: 0.5, /** An importance typed by hand is a rough opinion: pulled towards my average, then doubted. */ trust: 0.97, weight: 0.8,
  told: 0.12, guessed: 0.5, /** Study left out on a day I told, as a share of my usual. */ omitted: 0.2, silent: 1,
  /** I work on what the plan names, this often. */ follow: 0.6, /** Homework due within a week, and I only said "maths": this often it was the homework. */ homework: 0.67,
  /** Versions that stay are moved apart by this much. */ move: 0.05, /** How far a surprising card score changes how fast a version forgets. */ believe: 2,
  cards: 0.14, grade: 1.5, /** Sometimes a number means nothing: a typing error, an exam gone wrong. */ odd: 0.04,
};
/** From what I know (0-1) to a grade out of 20: the first guess, before my real grades correct it. */
export const CURVE = { floor: 1.2, scale: 17.2, power: 0.8 };
export const toGrade = (known: number): number => CURVE.floor + CURVE.scale * clamp(known) ** CURVE.power;

const EVENING = 0.8, CLASS = 0.5, EXAM = 0.4;
export interface Versions { start: Day; today: number; topics: Map<string, Topic>; bySubject: Map<Subject, Topic[]>; /** Middle prediction of each past exam, made without its grade. */ past: { exam: Exam; raw: number }[]; program(exam: Exam): Topic[]; /** How long each version remembers, compared with most people. */ memory(subject: Subject): Many | undefined; /** Share I would still remember at that time, in version k. */ recall(t: Topic, k: number, time: number): number; work(t: Topic, k: number, minutes: number, time: number): void; time(exam: Exam): number; /** Importance I usually give to a concept: for those of an exam I have not seen yet. */ usualWeight(subject: Subject): number; /** How well these settings foresaw my grades and my cards. Only to tune them. */ evidence: number }

/** The past only changes when something new is told: the last replay is kept until then. Same facts, same day, same settings: same versions. */
const kept = new WeakMap<LogState, { key: string; versions: Versions }>();
export function versionsOf(world: World): Versions {
  const key = `${world.today}/${world.state.size}/${JSON.stringify([MEMORY, DOUBT, CURVE])}`, old = kept.get(world.state);
  if (old?.key === key) return old.versions;
  const versions = replay(world); kept.set(world.state, { key, versions });
  return versions;
}
function replay(world: World): Versions {
  const N = DOUBT.versions, start = world.days[0]?.day ?? world.today, at = (day: Day) => daysBetween(start, day), today = at(world.today), since = world.learnFrom('job');
  const topics = new Map<string, Topic>(), bySubject = new Map<Subject, Topic[]>(), past: Versions['past'] = [], many = (x = 0): Many => new Float64Array(N).fill(x);
  for (const s of world.subjects) {
    const mine = world.all('concept').filter((c) => c.subject === s), one = (id: string, title: string, importance: number, need: number, day: number, needs: string[]): Topic => ({ id, title, subject: s, importance, need, since: day, needs, known: many(), strength: many(), last: many(-99), hours: many(need), weight: many(importance) });
    // No concept yet: the whole subject is one big concept.
    const list = mine.length ? mine.map((c) => one(c.key, c.title, c.importance, learningHours(world, c), c.since ? at(c.since) : -1, c.prerequisites)) : [one(`all/${s}`, s, 3, 20, -1, [])];
    bySubject.set(s, list); for (const t of list) topics.set(t.id, t);
  }
  const program = (e: Exam): Topic[] => { const named = e.concepts.map((id) => topics.get(id)).filter((t) => t !== undefined); return named.length ? named : (bySubject.get(e.subject) ?? []).filter((t) => t.since <= at(e.day)); };
  const time = (e: Exam) => at(e.day) + (e.start === null ? EXAM : e.start / 1440);
  /** How long this version of me remembers in this subject, compared with most people. Learned from my cards and grades. */
  const memory = new Map<Subject, Many>();
  const recall = (t: Topic, k: number, when: number): number => curve(when - t.last[k]!, t.strength[k]! * (memory.get(t.subject)?.[k] ?? 1));
  const strengthen = (t: Topic, k: number, amount: number, when: number, first = MEMORY.first): void => { t.strength[k] = grow(t.strength[k]!, recall(t, k, when), amount, first); t.last[k] = when; };
  const work = (t: Topic, k: number, minutes: number, when: number): void => { if (minutes <= 0) return; strengthen(t, k, (minutes / 30) ** MEMORY.long, when); t.known[k]! += (1 - t.known[k]!) * (1 - Math.exp((-MEMORY.learn * minutes) / 60 / t.hours[k]!)); };
  const typical = (s: Subject): number => { const l = world.all('concept').filter((c) => c.subject === s).map((c) => c.importance), all = l.length >= 3 ? l : world.all('concept').map((c) => c.importance); return all.length ? all.reduce((a, x) => a + x, 0) / all.length : 3; };
  let evidence = 0;

  const plans = world.plans, days = new Map(world.days.map((d) => [at(d.day), d])), told = world.days.filter((d) => d.told && at(d.day) < today), school = (d: number) => world.classesOn(addDays(start, d)).length > 0;
  for (const s of world.subjects) {
    const luck = new Luck(`job/${s}`), list = bySubject.get(s)!, middle = typical(s), exams = world.exams.filter((e) => e.subject === s), log = many(), pace = many(1), strong = many(1); memory.set(s, strong);
    for (let k = 0; k < N; k++) { pace[k] = Math.exp(luck.normal(0, DOUBT.pace)); strong[k] = Math.exp(luck.normal(0, DOUBT.memory)); }
    for (const t of list) for (let k = 0; k < N; k++) { t.hours[k] = t.need * pace[k]! * Math.exp(luck.normal(0, DOUBT.hours)); t.weight[k] = clamp(middle + DOUBT.trust * (t.importance - middle) + luck.normal(0, DOUBT.weight), 0.5, 5.5); }
    const blocks = (d: number) => (days.get(d)?.told ? days.get(d)!.blocks.filter((b) => b.activity === 'study' && b.subject === s).sort((a, b) => a.start - b.start) : []);
    /** Keeps the versions that fit what really happened. */
    const keep = (always = false): void => {
      let top = -Infinity; for (const x of log) top = Math.max(top, x);
      const w = log.map((x) => Math.exp(x - top)); let sum = 0, square = 0; for (const x of w) { sum += x; square += x * x; }
      if (sum * sum > square * N * (always ? 0.9999 : 0.5)) return;
      const from = new Int32Array(N), first = luck.next(); let j = 0, c = w[0]!; for (let k = 0; k < N; k++) { while (c < ((k + first) / N) * sum && j < N - 1) c += w[++j]!; from[k] = j; }
      const move = (a: Many) => { const b = a.slice(); for (let k = 0; k < N; k++) a[k] = b[from[k]!]!; };
      for (const t of list) for (const a of [t.known, t.strength, t.last, t.hours, t.weight]) move(a); move(strong); log.fill(0);
      // Versions that stay are copied, then moved apart a little: otherwise they would soon all be the same.
      for (let k = 0; k < N; k++) { strong[k]! *= Math.exp(luck.normal(0, DOUBT.move)); const speed = Math.exp(luck.normal(0, DOUBT.move)); for (const t of list) t.hours[k]! *= speed; }
    };
    /** Something real was seen (a grade, a card score): versions that expected something else lose weight. */
    const see = (value: number, guess: Many, doubt: number, width: number): void => {
      let before = -Infinity, after = -Infinity; const add = (a: number, b: number) => { const m = Math.max(a, b); return m === -Infinity ? m : m + Math.log(Math.exp(a - m) + Math.exp(b - m)); };
      for (let k = 0; k < N; k++) { const z = (value - guess[k]!) / doubt; before = add(before, log[k]!); log[k]! += Math.log((1 - DOUBT.odd) * Math.exp(-0.5 * z * z) / (doubt * 2.5066) + DOUBT.odd / width); after = add(after, log[k]!); }
      evidence += after - before; keep();
    };
    // --- homework I ticked: it took the last hours I told in this subject. More than I told: I worked without saying it. ---
    const tasks = world.all('studyTask').filter((t) => t.subject === s && t.concepts.some((id) => topics.has(id))), placed = new Map<string, string[]>(), unsaid = new Map<number, { minutes: number; ids: string[] }[]>();
    for (const t of tasks.filter((x) => x.done && x.spent && x.doneOn && x.doneOn < world.today).sort((a, b) => (a.doneOn! < b.doneOn! ? -1 : a.doneOn! > b.doneOn! ? 1 : a.key < b.key ? -1 : 1))) {
      const done = at(t.doneOn!); let left = t.spent!;
      for (let d = done; d > done - 7 && left > 10; d--) { const l = blocks(d); for (let i = l.length - 1; i >= 0 && left > 10; i--) if (!placed.has(`${d}/${i}`) && !l[i]!.concepts.length) { placed.set(`${d}/${i}`, t.concepts); left -= minutesOf(l[i]!); } }
      if (left > 10) unsaid.set(done, [...(unsaid.get(done) ?? []), { minutes: left, ids: t.concepts }]);
    }
    const open = tasks.filter((t) => !t.done && t.due).map((t) => ({ due: at(t.due!), ids: t.concepts })).sort((a, b) => a.due - b.due);

    /** Some minutes of work in this subject, in every version of me. `ids`: I know on what. Otherwise: homework due soon, or what the plan named, or, by chance, what I know badly and counts a lot. */
    const study = (d: number, when: number, minutes: Many, ids: readonly string[] | null, named: readonly string[], follow: number): void => {
      const sure = ids?.map((id) => topics.get(id)).filter((t) => t !== undefined) ?? [], next = exams.find((e) => at(e.day) > d && at(e.day) <= d + 30), taught = next ? program(next).filter((t) => t.since <= d) : [];
      const pool = taught.length ? taught : list.filter((t) => t.since <= d).sort((a, b) => b.since - a.since).slice(0, 5), asked = named.map((id) => topics.get(id)).filter((t): t is Topic => t !== undefined && t.since <= d);
      const homework = open.filter((t) => t.due > d && t.due - d <= 7).flatMap((t) => t.ids.map((id) => topics.get(id)).filter((x): x is Topic => x !== undefined && x.since <= d));
      if (!pool.length && !sure.length) return;
      const w = new Float64Array(pool.length);
      for (let k = 0; k < N; k++) {
        const m = minutes[k]!; if (m < 5) continue; let chosen = sure;
        if (!chosen.length) {
          if (asked.length && luck.next() < follow) chosen = asked;
          else if (homework.length && luck.next() < DOUBT.homework) chosen = [luck.pick(homework)];
          else {
            // The same rule as before (weak and important first), but drawn by chance: about one concept per hour.
            let total = 0; for (let i = 0; i < pool.length; i++) { const t = pool[i]!; w[i] = ((1 - t.known[k]! * 0.9) * (0.4 + 0.2 * t.weight[k]!)) ** 2; total += w[i]!; }
            const draw = () => { let x = luck.next() * total; for (let i = 0; i < pool.length; i++) { x -= w[i]!; if (x <= 0) return pool[i]!; } return pool[pool.length - 1]!; };
            chosen = [draw()]; if (luck.next() < m / 60 - 0.5) { const second = draw(); if (second !== chosen[0]) chosen = [...chosen, second]; }
          }
        }
        for (const t of chosen) work(t, k, m / chosen.length, when);
      }
    };
    /** Flash cards: my decks cover everything I have learned. The score is the share I still remembered. */
    const review = (d: number, when: number, minutes: number, correct: number | null): void => {
      const seen = list.filter((t) => t.since < d); if (!seen.length) return;
      const guess = many(), amount = MEMORY.cards * (minutes / seen.length / 10) ** MEMORY.long, score = correct !== null && Number.isFinite(correct) ? correct : null;
      for (let k = 0; k < N; k++) {
        let sum = 0, n = 0; for (const t of seen) if (t.strength[k]! > 0) { sum += recall(t, k, when); n++; } guess[k] = n ? sum / n : 0.5;
        for (const t of seen) if (t.strength[k]! > 0) strengthen(t, k, amount, when);
        // I remembered clearly less (or more) than this version expected: it forgets faster (or slower) than I thought. A small difference is only luck.
        const gap = score === null ? 0 : score - guess[k]!; strong[k] = clamp(strong[k]! * Math.exp(DOUBT.believe * Math.sign(gap) * Math.max(0, Math.abs(gap) - DOUBT.cards)), 0.02, 20);
      }
      if (score !== null) see(score, guess, DOUBT.cards, 1);
    };
    // What I usually do in this subject, on a day with classes or without: for the days I did not tell.
    const usual = [true, false].map((kind) => told.filter((d) => school(at(d.day)) === kind).slice(-40).map((d) => blocks(at(d.day)).reduce((a, b) => a + minutesOf(b), 0))), cards = new Map<number, RowOf<'anki'>[]>();
    for (const a of world.all('anki')) if (a.subject === s) cards.set(at(a.day), [...(cards.get(at(a.day)) ?? []), a]);

    for (let d = 0; d < today; d++) {
      const date = addDays(start, d), f = days.get(d);
      // In class we go on with the newest chapter, until the next one starts.
      if (world.classesOn(date).some((c) => c.subject === s) && !f?.sick) { let newest = -1; for (const t of list) if (t.since <= d && d - t.since < 14) newest = Math.max(newest, t.since); if (newest >= 0) for (const t of list) if (t.since === newest) for (let k = 0; k < N; k++) { strengthen(t, k, 1, d + CLASS, MEMORY.class); if (t.known[k]! < MEMORY.heard) t.known[k] = MEMORY.heard; } }
      const mine = blocks(d), plan = (plans.get(date)?.blocks ?? []).filter((b) => b.activity === 'study' && b.subject === s), asked = plan.map((b) => ({ ids: b.concepts, left: minutesOf(b) })), row = (one: () => number): Many => Float64Array.from({ length: N }, one);
      mine.forEach((b, i) => { const m = minutesOf(b), p = asked.find((a) => a.left >= 10); if (p) p.left -= m; study(d, d + b.start / 1440, row(() => clamp(m * Math.exp(luck.normal(0, b.guessed ? DOUBT.guessed : DOUBT.told)), 5, 240)), b.concepts.length ? b.concepts : placed.get(`${d}/${i}`) ?? null, p?.ids ?? [], DOUBT.follow); });
      for (const x of unsaid.get(d) ?? []) study(d, d + EVENING, many(x.minutes), x.ids, [], 0);
      const days2 = usual[school(d) ? 0 : 1]!, normal = days2.length ? days2.reduce((a, b) => a + b, 0) / days2.length : 0;
      // I was asked "anything else today?": far less is left out.
      if (f?.told) { const chance = 1 - Math.exp((-DOUBT.omitted * (f.blocks.some((b) => b.details.asked) ? 0.3 : 1) * normal) / 45); if (chance > 0.01) study(d, d + EVENING, row(() => (luck.next() < chance ? clamp(35 * Math.exp(luck.normal(0, 0.55)), 10, 120) : 0)), null, asked[0]?.ids ?? [], DOUBT.follow); }
      // A day I did not tell is not a day without work.
      else if (told.length >= 5 && days2.length) study(d, d + EVENING, row(() => DOUBT.silent * luck.pick(days2)), null, asked[0]?.ids ?? [], DOUBT.follow * 0.7);
      const typed = cards.get(d) ?? []; for (const a of typed) review(d, d + EVENING, a.minutes || a.reviewed / 5, a.correct);
      if (!typed.length && f?.told) for (const b of f.blocks) if (b.activity === 'anki' && b.subject === s) review(d, d + b.start / 1440, minutesOf(b), b.details.correct === undefined ? null : Number(b.details.correct));
      for (const e of exams) if (e.day === date) {
        const l = program(e), guess = many(), unseen = middle * e.concepts.filter((id) => !topics.has(id)).length; for (let k = 0; k < N; k++) { let sum = 0, w = unseen; for (const t of l) { sum += t.weight[k]! * t.known[k]! * recall(t, k, time(e)); w += t.weight[k]!; } guess[k] = toGrade(w ? sum / w : 0); }
        past.push({ exam: e, raw: guess.reduce((a, x) => a + x, 0) / N });
        if (e.grade !== null && e.day >= since) see(e.grade, guess, DOUBT.grade, 20);
      }
    }
    // From now on, every version weighs the same.
    keep(true);
  }
  past.sort((a, b) => (a.exam.day < b.exam.day ? -1 : a.exam.day > b.exam.day ? 1 : a.exam.key < b.exam.key ? -1 : 1));
  return { start, today, topics, bySubject, past, program, memory: (s) => memory.get(s), recall, work, time, usualWeight: typical, get evidence() { return evidence; } };
}
