// The first day: what each part of Olympus must know about me, what is still missing, and when it comes back as a quest.
// Pure: it reads the log, nothing else.
import type { World } from '../agents/world.ts';
import { daysBetween, type Day } from '../core/day.ts';
import type { Agent } from '../core/model/kinds.ts';
import { row } from '../core/model/read.ts';
import type { Player } from './game.ts';

/** In the order of the tutorial. `quest`: how it is asked again later. `has`: I already gave it, here or on another screen. */
interface Step { id: string; who: Player; quest: string; has?: (w: World) => boolean }
export const STEPS = [
  { id: 'hello', who: 'zeus', quest: '' },
  { id: 'me', who: 'zeus', quest: 'Tell Zeus when you were born', has: (w) => w.me.birthDate !== null },
  { id: 'hours', who: 'zeus', quest: 'Set your nights' },
  { id: 'classes', who: 'zeus', quest: 'Draw your week of classes', has: (w) => w.all('classBlock').length > 0 },
  { id: 'weights', who: 'zeus', quest: 'Choose what matters most' },
  { id: 'targets', who: 'job', quest: 'Choose the grades you want', has: (w) => w.all('subject').length >= w.subjects.length },
  { id: 'exams', who: 'job', quest: 'Give Job your exam dates', has: (w) => w.comingExams().length > 0 },
  { id: 'lessons', who: 'job', quest: 'Tell Job what you are learning', has: (w) => w.concepts.size > 0 },
  { id: 'body', who: 'hercules', quest: 'Tell Hercules your height and weight', has: (w) => w.me.heightCm !== null && w.all('measure').some((m) => m.metric === 'weight') },
  { id: 'sports', who: 'hercules', quest: 'Choose your sports', has: (w) => w.all('mySport').some((s) => s.active) },
  { id: 'business', who: 'money', quest: 'Show Money your business', has: (w) => w.businesses.length > 0 },
  { id: 'ideas', who: 'money', quest: 'Tell Money what you are good at', has: (w) => Boolean(row(w.state, 'setting', 'money/criteria')) },
  { id: 'goals', who: 'money', quest: 'Write your money plan', has: (w) => w.all('planStep').some((s) => s.business === null) },
  { id: 'mood', who: 'life', quest: 'Protect your free time' },
  { id: 'dreams', who: 'life', quest: 'Write down a dream', has: (w) => w.all('dream').length > 0 },
  { id: 'habits', who: 'zeus', quest: 'Choose your bad habits', has: (w) => w.all('habit').length > 0 },
  { id: 'tell', who: 'zeus', quest: 'Try to tell your day', has: (w) => w.all('dayText').length > 0 },
  { id: 'safe', who: 'zeus', quest: 'Protect your days with secret words' },
  { id: 'notices', who: 'zeus', quest: 'Let Zeus call you' },
  { id: 'plan', who: 'zeus', quest: '' },
] as const satisfies readonly Step[];
export type StepId = (typeof STEPS)[number]['id'];
export type StepState = 'done' | 'later' | 'new';
/** Asked again in this order: what makes the plan better comes first. */
const FIRST: readonly StepId[] = ['exams', 'lessons', 'habits', 'classes', 'hours', 'sports', 'body', 'weights', 'targets', 'me', 'dreams', 'business', 'safe', 'notices', 'goals', 'ideas', 'mood', 'tell'];
export const MARK = (id: StepId): string => `start/${id}`;
/** The day the tutorial ended. */ export const ENDED = 'start';
/** No quest until this day, included. */ export const QUIET = 'start/quiet';
/** Days without this kind of quest after "Not now". */ export const REST = 3;

export interface Setup { steps: { id: StepId; who: Player; state: StepState }[]; /** The first screen not seen yet. */ at: StepId; begun: boolean; ended: Day | null; left: number }
export function setupOf(world: World): Setup {
  const mark = (id: StepId) => row(world.state, 'setting', MARK(id))?.value, ended = row(world.state, 'setting', ENDED)?.value || null;
  const steps = STEPS.map((s: Step & { id: StepId }) => ({ id: s.id, who: s.who, state: (mark(s.id) === 'done' || s.has?.(world) ? 'done' : mark(s.id) === 'later' ? 'later' : 'new') as StepState }));
  return { steps, at: steps.find((s) => s.state === 'new' && s.id !== 'plan')?.id ?? 'plan', begun: STEPS.some((s) => mark(s.id) !== undefined), ended, left: steps.filter((s) => s.state !== 'done' && !['hello', 'plan'].includes(s.id)).length };
}
export interface SideQuest { id: StepId; who: Player; title: string; /** The tutorial stopped in the middle: it goes on from here. */ resume: { done: number; all: number } | null }
/** What I skipped comes back: one thing a day, never on the day of the tutorial itself. */
export function sideQuest(world: World): SideQuest | null {
  const s = setupOf(world), told = world.days.some((d) => d.told); if (!s.begun || !row(world.state, 'profile', 'me')) return null;
  const quiet = row(world.state, 'setting', QUIET)?.value; if (quiet && world.today <= quiet) return null;
  if (!s.ended && !told) { const step = STEPS.find((x) => x.id === s.at)!; return { id: s.at, who: step.who, title: 'Finish the tour with Zeus', resume: { done: s.steps.filter((x) => x.state !== 'new').length, all: STEPS.length } }; }
  if (s.ended && s.ended >= world.today) return null;
  const open = new Set(s.steps.filter((x) => x.state !== 'done').map((x) => x.id)), list = FIRST.filter((id) => open.has(id)); if (!list.length) return null;
  // Another one each day, so an answer I don't want to give never blocks the others.
  const id = list[Math.max(0, daysBetween(s.ended ?? world.today, world.today) - 1) % list.length]!, step = STEPS.find((x) => x.id === id)!;
  return { id, who: step.who, title: step.quest, resume: null };
}
/** What an agent cannot do without. Empty: it knows enough to work for me. */
export function lacks(world: World): Record<Agent | 'zeus', StepId[]> {
  const { steps } = setupOf(world), open = (who: Player): StepId[] => steps.filter((s) => s.who === who && s.state !== 'done' && !['hello', 'plan', 'tell', 'safe', 'notices'].includes(s.id)).map((s) => s.id);
  return { zeus: open('zeus'), job: open('job'), hercules: open('hercules'), money: open('money'), life: open('life') };
}
