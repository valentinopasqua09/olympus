// How long things take ME: starts from sensible hours, then learns from what each task really took.
import type { RowOf } from '../../core/model/kinds.ts';
import type { World } from '../world.ts';
import { clamp } from '../stats.ts';

/** First guesses, in minutes of work for something of average difficulty. */
const TASK_MINUTES: [RegExp, number][] = [[/report|rapport|essay|dissert|compte rendu|project|projet/i, 100], [/problem|probl[eè]me|\bdm\b|homework|devoir/i, 80], [/sheet|feuille|\btd\b|fiche/i, 70], [/exerci/i, 55], [/read|lire|lecture|course|cours/i, 45]];
export const CONCEPT_HOURS = 2.2;
/** 1 = trivial ... 5 = very hard, and the same for importance: 3 changes nothing. */
const factor = (x: number) => 0.4 + 0.2 * x;

type Task = RowOf<'studyTask'>;
const kindOf = (title: string): string => title.toLowerCase().replace(/[\d#:.\-_/]+/g, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
function firstGuess(world: World, t: Task): number {
  const known = t.concepts.map((id) => world.concepts.get(id)?.difficulty).filter((d) => d !== undefined);
  const difficulty = known.length ? known.reduce((s, d) => s + d, 0) / known.length : 3;
  return (TASK_MINUTES.find(([r]) => r.test(t.title))?.[1] ?? 60) * factor(difficulty);
}

export interface Speed { /** >1: this subject takes me longer than most people. */ subject: Record<string, number>; kind: Record<string, number>; mine: number; /** Usual error, as a share. */ spread: number; done: number }
// How different people, subjects and kinds of tasks usually are, on a log scale.
const PRIOR = { all: 0.3, subject: 0.2, kind: 0.3, noise: 0.32 };

/** A log-normal model with a common part, a part per subject and a part per kind of task, each pulled towards 0 until there is proof. */
export function speedOf(world: World): Speed {
  return world.once('job/speed', () => {
    const since = world.learnFrom('job');
    const logs = world.all('studyTask').filter((t) => t.done && t.spent && (t.doneOn ?? '9999') >= since).map((t) => ({ s: t.subject, k: kindOf(t.title), x: Math.log(t.spent! / firstGuess(world, t)), mine: t.minutes ? Math.log(t.spent! / t.minutes) : null }));
    const subject: Record<string, number> = {}, kind: Record<string, number> = {};
    let all = 0;
    const fit = (sd: number, rest: number[]) => { // one strange task is pulled back to 2.5 usual errors
      const n = rest.length, m = n ? [...rest].sort((a, b) => a - b)[n >> 1]! : 0;
      return rest.reduce((a, r) => a + clamp(r, m - 2.5 * PRIOR.noise, m + 2.5 * PRIOR.noise), 0) / (n + PRIOR.noise ** 2 / sd ** 2);
    };
    for (let round = 0; round < 12; round++) {
      all = fit(PRIOR.all, logs.map((l) => l.x - (subject[l.s] ?? 0) - (kind[l.k] ?? 0)));
      for (const s of new Set(logs.map((l) => l.s))) subject[s] = fit(PRIOR.subject, logs.filter((l) => l.s === s).map((l) => l.x - all - (kind[l.k] ?? 0)));
      for (const k of new Set(logs.map((l) => l.k))) kind[k] = fit(PRIOR.kind, logs.filter((l) => l.k === k).map((l) => l.x - all - (subject[l.s] ?? 0)));
    }
    const errors = logs.map((l) => Math.abs(l.x - all - (subject[l.s] ?? 0) - (kind[l.k] ?? 0))).sort((a, b) => a - b);
    const mine = logs.filter((l) => l.mine !== null).map((l) => l.mine!);
    return {
      subject: Object.fromEntries(world.subjects.map((s) => [s, Math.exp(all + (subject[s] ?? 0))])), kind: Object.fromEntries(Object.entries(kind).map(([k, v]) => [k, Math.exp(v)])),
      mine: Math.exp(fit(0.3, mine)), spread: errors.length >= 5 ? clamp(1.4826 * errors[errors.length >> 1]!, 0.12, 0.6) : PRIOR.noise, done: logs.length,
    };
  });
}

/** Minutes a task should take me in total, with a range that holds 8 times out of 10. */
export function taskMinutes(world: World, t: Task): { minutes: number; low: number; high: number } {
  const speed = speedOf(world), guess = firstGuess(world, t) * (speed.subject[t.subject] ?? 1) * (speed.kind[kindOf(t.title)] ?? 1);
  // My own guess counts too, corrected by how wrong I usually am.
  const minutes = t.minutes ? Math.sqrt(guess * t.minutes * speed.mine) : guess, wide = Math.exp(1.28 * speed.spread);
  return { minutes, low: minutes / wide, high: minutes * wide };
}
export function conceptHours(world: World, c: RowOf<'concept'>): number {
  return (c.hours ?? CONCEPT_HOURS * factor(c.importance) * factor(c.difficulty)) * (speedOf(world).subject[c.subject] ?? 1);
}
/** Hours before a concept is well understood: hard ones take longer, important ones do not. (They deserve more time: that is `conceptHours`.) */
export const PACE = { hours: 3, step: 0.2 };
export function learningHours(world: World, c: RowOf<'concept'>): number {
  const usual = PACE.hours * (1 + PACE.step * (c.difficulty - 3));
  // Two opinions, both rough: the hours written with the concept, and what its difficulty usually means.
  return (c.hours ? Math.sqrt(c.hours * usual) : usual) * (speedOf(world).subject[c.subject] ?? 1);
}
