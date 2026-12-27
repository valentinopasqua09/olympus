// At most 3 quick questions, each answered with one tap: those that can change the grade the most.
// Some come from the text (a word with two meanings), some from the plan (something planned that I did not mention).
import { addDays, type Day } from '../../core/day.ts';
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
/** What I answered to this same question on other days, newest last. "None" is an answer too: a silent day is not. */
export function before(world: World, day: Day, q: Question): (number | string | boolean)[] {
  if (q.ask !== 'habit' && q.ask !== 'done') return [];
  const since = addDays(day, -60), rows = world.once('zeus/answers', () => world.all('question').filter((r) => r.answer !== '').sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.key < b.key ? -1 : 1)).map((r) => ({ day: r.day, q: JSON.parse(r.question) as Question, answer: JSON.parse(r.answer) as number | string | boolean })));
  return rows.filter((r) => r.day < day && r.day >= since && (q.ask === 'habit' ? r.q.ask === 'habit' && r.q.habit === q.habit && r.q.options[0] === q.options[0] : r.q.ask === 'done')).map((r) => r.answer).slice(-40);
}
/** What I could answer, and how likely each answer is: a first guess, corrected by what I answered before (the guess weighs as much as 4 answers). */
function possible(world: World, day: Day, q: Question, tapped: boolean): Answers {
  const mine = before(world, day, q); return guess(world, q, tapped).map(([v, p]) => [v, (mine.filter((x) => x === v).length + 4 * p) / (mine.length + 4)]);
}
function guess(world: World, q: Question, tapped: boolean): Answers {
  const even = (l: readonly (number | string)[]): Answers => l.map((x) => [x, 1 / l.length]), told = world.last(28);
  switch (q.ask) {
    case 'slip': return [[true, 0.5], [false, 0.5]];
    case 'habit': {
      // How often it happens on my other days, among the answers still possible. If I used the quick log today, silence means a little more.
      const top = q.options.at(-1)!, count = q.options.map((n) => told.filter((d) => Math.min(top, d.slips[q.habit] ?? 0) === n).length + (n === q.options[0] ? 3 : 1 / n)), weigh = count.map((c, i) => (tapped && i ? 0.5 * c : c)), all = weigh.reduce((a, x) => a + x, 0);
      return q.options.map((n, i) => [n, weigh[i]! / all]);
    }
    case 'done': { const l = world.last(21).map((d) => completion(world, d.day)).filter((x) => x !== null), p = clamp(l.length >= 4 ? mean(l) * 0.8 : 0.4, 0.15, 0.8); return [[1, p], [0.5, 0.15], [0, 0.85 - p]]; }
    case 'subject': return even(world.subjects); case 'activity': case 'minutes': return even(q.options);
    case 'wake': return even(q.options); case 'bed': return even(q.options);
  }
}
export function questionsFor(world: World, day: Day, u: Understood): Question[] {
  // Nor the day after a dark evening: nobody counts anything that day.
  if (u.distress || world.day(addDays(day, -1))?.distress) return [];
  const plan = world.plans.get(day), all: Question[] = [...u.questions]; if (!plan || u.sick) return all;
  // A small step (of a dream, of my money plan) is its own thing: its "Yes" never speaks for the rest.
  const step = (b: { title: string; activity: string }): string => (b.activity === 'business' || world.all('dream').some((d) => b.title.startsWith(`${d.title}: `)) ? b.title : '');
  const lines = plan.blocks.filter((b) => !b.rest && minutesOf(b) >= 20), seen = new Set<string>();
  for (const b of lines) {
    const name = `${FUN.has(b.activity) ? 'fun' : b.activity}/${step(b) || (b.subject ?? b.sport ?? '')}`; if (seen.has(name)) continue; seen.add(name);
    // Mentioned, even vaguely, or clearly not done: nothing to ask.
    if (u.blocks.some((x) => (x.activity === b.activity || (FUN.has(x.activity) && FUN.has(b.activity))) && (!b.subject || !x.subject || x.subject === b.subject) && (!b.sport || !x.sport || x.sport === b.sport))) continue;
    if (u.idle && !FUN.has(b.activity)) continue;
    if (u.notDone.some((x) => x.activity === b.activity && (!x.subject || x.subject === b.subject) && (!x.sport || x.sport === b.sport))) continue;
    all.push({ ask: 'done', title: b.title, activity: b.activity, subject: b.subject, sport: b.sport ?? null, start: b.start, minutes: lines.filter((x) => step(x) === step(b) && x.activity === b.activity && x.subject === b.subject && x.sport === b.sport).reduce((s, x) => s + minutesOf(x), 0) });
  }
  // How many times? About habits I said nothing about, or said only once when it is usually more.
  // I gave its hours: I told the whole story. Zeus asks again only if it usually comes back several times a day.
  const often = (habit: string): boolean => { const l = world.last(28).map((d) => d.slips[habit] ?? 0).filter((n) => n > 0); return l.length >= 3 && mean(l) > 1.3; };
  const told = (habit: string): boolean => u.blocks.some((b) => b.activity === habit && b.said.start !== null && b.said.end !== null) && !often(habit);
  const taps = world.day(day)?.slips ?? {}, tapped = Object.keys(taps).length > 0, heard = { ...u, slips: Object.fromEntries([...new Set([...Object.keys(u.slips), ...Object.keys(taps)])].map((h) => [h, Math.max(u.slips[h] ?? 0, taps[h] ?? 0)])) };
  for (const habit of Object.keys(world.severities).sort()) if (!habit.startsWith('late-') && !world.habitOff(habit) && !taps[habit] && !all.some((q) => q.ask === 'slip' && q.habit === habit) && !u.notDone.some((x) => x.activity === habit) && !u.clean?.includes(habit) && !told(habit)) { const from = heard.slips[habit] ?? 0; if (from < 3 && (from === 0 || habit !== 'alcohol')) all.push({ ask: 'habit', habit, options: habit === 'alcohol' ? [0, 1] : Array.from({ length: 4 - from }, (_, i) => from + i) }); }
  const value = (x: Understood) => gradeWith(world, plan, x).value;
  // How wrong would the grade be if Zeus did not ask? Silence counts as "no bad habit" and "not done", so the likely slip that I did not tell comes first.
  const silent = value(heard), sorted = all.map((q, i) => {
    const moves = Math.sqrt(possible(world, day, q, tapped).reduce((s, [v, p]) => s + p * (value(answer(heard, q, v)) - silent) ** 2, 0));
    // A word I may have misread comes a bit first: the answer also teaches it for good.
    return { q, i, moves: moves * (q.ask === 'slip' || q.ask === 'activity' ? 1.5 : 1) };
  }).filter((x) => x.moves >= WORTH || x.q.ask === 'slip').sort((a, b) => b.moves - a.moves || a.i - b.i).map((x) => x.q);
  // A bad habit that is drawn on my day but not counted yet: the day contradicts itself until I answer. It always has one of the three places.
  const first = sorted.slice(0, 3), drawn = (q: Question) => q.ask === 'slip' && q.block !== null && u.blocks[q.block]?.activity === q.habit;
  const open = first.some(drawn) ? undefined : sorted.slice(3).find(drawn), three = open ? [...first.slice(0, 2), open] : [...first];
  // Nobody knows how I slept these last nights: that counts more than one more habit, above all before an exam.
  const up = all.find((q) => q.ask === 'wake'), blind = up && u.sleepMinutes === null && !three.includes(up) && [0, 1, 2].every((i) => world.sleep(addDays(day, -i)) === null), last = three.findLastIndex((q) => q.ask === 'habit');
  if (blind) { if (three.length < 3) three.push(up); else if (last >= 0) three.splice(last, 1, up); }
  // "Sold my old bike, 120€", and my step of the day was to sell it: I may have done it, so Zeus asks before he takes points.
  const gains = u.money.some((m) => m.type === 'revenue' && !m.business), sale = (q: Question) => q.ask === 'done' && q.activity === 'business' && world.all('planStep').some((s) => s.business === null && !s.done && s.title === q.title);
  const sold = gains && !three.some(sale) ? all.find(sale) : undefined;
  return sold ? [sold, ...three.filter((q) => drawn(q)), ...three.filter((q) => !drawn(q))].slice(0, 3) : three;
}
