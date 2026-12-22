// At most 3 quick questions, each answered with one tap: those that can change the grade the most.
// Some come from the text (a word with two meanings), some from the plan (something planned that I did not mention).
import type { Day } from '../../core/day.ts';
import type { Question, Understood } from '../../parser/types.ts';
import type { World } from '../world.ts';
import { minutesOf } from '../world.ts';
import { clamp, mean } from '../stats.ts';
import { gradeWith } from './grade.ts';
import { completion } from './habits.ts';
import { answer } from './timetable.ts';

const FUN = new Set(['hobby', 'social', 'family']);
/** Below this many points of 20, a question is not worth a tap. */
const WORTH = 0.15;
type Answers = [value: number | string | boolean, chance: number][];
/** What I could answer, and how likely each answer is. */
function possible(world: World, q: Question): Answers {
  const even = (l: readonly (number | string)[]): Answers => l.map((x) => [x, 1 / l.length]), told = world.last(28);
  switch (q.ask) {
    case 'slip': return [[true, 0.5], [false, 0.5]];
    case 'habit': { const rate = (told.filter((d) => (d.slips[q.habit] ?? 0) > 0).length + 1) / (told.length + 4); return [[true, rate], [false, 1 - rate]]; }
    case 'done': { const l = world.last(21).map((d) => completion(world, d.day)).filter((x) => x !== null), p = clamp(l.length >= 4 ? mean(l) * 0.8 : 0.4, 0.15, 0.8); return [[1, p], [0.5, 0.15], [0, 0.85 - p]]; }
    case 'subject': return even(world.subjects); case 'activity': case 'minutes': return even(q.options);
    case 'wake': return even(q.options); case 'bed': return even(q.options);
  }
}
export function questionsFor(world: World, day: Day, u: Understood): Question[] {
  if (u.distress) return [];
  const plan = world.plans.get(day), all: Question[] = [...u.questions]; if (!plan || u.sick) return all;
  const lines = plan.blocks.filter((b) => !b.rest && minutesOf(b) >= 20), seen = new Set<string>();
  for (const b of lines) {
    const name = `${FUN.has(b.activity) ? 'fun' : b.activity}/${b.subject ?? b.sport ?? ''}`; if (seen.has(name)) continue; seen.add(name);
    // Mentioned, even vaguely, or clearly not done: nothing to ask.
    if (u.blocks.some((x) => (x.activity === b.activity || (FUN.has(x.activity) && FUN.has(b.activity))) && (!b.subject || !x.subject || x.subject === b.subject) && (!b.sport || !x.sport || x.sport === b.sport))) continue;
    if (u.notDone.some((x) => x.activity === b.activity && (!x.subject || x.subject === b.subject) && (!x.sport || x.sport === b.sport))) continue;
    all.push({ ask: 'done', title: b.title, activity: b.activity, subject: b.subject, sport: b.sport ?? null, start: b.start, minutes: lines.filter((x) => x.activity === b.activity && x.subject === b.subject && x.sport === b.sport).reduce((s, x) => s + minutesOf(x), 0) });
  }
  // Habits I said nothing about.
  for (const habit of Object.keys(world.severities).sort()) if (!habit.startsWith('late-') && !world.habitOff(habit) && !u.slips[habit] && !all.some((q) => q.ask === 'slip' && q.habit === habit) && !u.notDone.some((x) => x.activity === habit)) all.push({ ask: 'habit', habit });
  const value = (x: Understood) => gradeWith(world, plan, x).value;
  return all.map((q, i) => {
    const list = possible(world, q).map(([v, p]) => [value(answer(u, q, v)), p] as const), middle = list.reduce((s, [g, p]) => s + g * p, 0), moves = Math.sqrt(list.reduce((s, [g, p]) => s + p * (g - middle) ** 2, 0));
    // A word I may have misread comes a bit first: the answer also teaches it for good.
    return { q, i, moves: moves * (q.ask === 'slip' || q.ask === 'activity' ? 1.5 : 1) };
  }).filter((x) => x.moves >= WORTH || x.q.ask === 'slip').sort((a, b) => b.moves - a.moves || a.i - b.i).slice(0, 3).map((x) => x.q);
}
