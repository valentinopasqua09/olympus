// Worked days: a plan, the advice, what I tell, and the grade a person finds with a pencil.
// Written BEFORE the grade engine existed. If the engine disagrees, the engine is wrong, not this file.
import type { Activity, Agent, Severity } from '../../src/core/model/kinds.ts';

/** agent, activity, subject or sport, minutes, value of this line (default 1), rest */
export type Line = [Agent, Activity, string | null, number, number?, 'rest'?];
/** agent, activity, subject or sport, minutes, priority 1-5 */
export type Advice = [Agent, Activity, string | null, number, number];
export interface WorkedDay {
  name: string; text: string[]; plan: Line[]; advice?: Advice[];
  weights?: [job: number, hercules: number, money: number, life: number]; wake?: number; bed?: number;
  habits?: Record<string, Severity>;
  /** Written the next morning: nobody can tell at 23:40 that they went to bed at 1:00. */ nextMorning?: boolean;
  expected: { areas?: Partial<Record<Agent, number>>; O?: number; A?: number | null; R?: number; slips?: Record<string, number>; grade: number | null; why?: string };
}
export const HABITS_OF_THE_EXAMPLES: Record<string, Severity> = { 'late-wake': 'minor', 'late-bed': 'minor', scrolling: 'major', 'video-games': 'major', alcohol: 'ruins', masturbation: 'minor' };
const FOUR: [number, number, number, number] = [0.4, 0.25, 0.2, 0.15];

export const DAYS: WorkedDay[] = [
  { name: 'everything done', text: ['woke up at 7:45, maths from 9 to 11, physics from 14:00 to 15:00, gym from 17:00 to 18:00, worked on my business from 18:30 to 19:00, went to bed at 23:15'],
    plan: [['job', 'study', 'maths', 120], ['job', 'study', 'physics', 60], ['hercules', 'sport', 'gym', 60], ['money', 'business', null, 30]],
    advice: [['job', 'study', 'maths', 120, 5], ['hercules', 'sport', 'gym', 60, 3], ['money', 'business', null, 30, 2]],
    expected: { areas: { job: 1, hercules: 1, money: 1 }, O: 1, A: 1, R: 1, slips: {}, grade: 20 } },
  { nextMorning: true, name: 'everything done, then a party with beers', text: ['up at 8, maths from 9 to 11, gym from 17:00 to 18:00, then a party and i had 3 beers, in bed at 23:45'],
    plan: [['job', 'study', 'maths', 120], ['hercules', 'sport', 'gym', 60]], advice: [['job', 'study', 'maths', 120, 5]],
    expected: { areas: { job: 1, hercules: 1 }, O: 1, A: 1, R: 1, slips: { alcohol: 1 }, grade: 7 } },
  { nextMorning: true, name: 'nothing done', text: ["levé à 11h, j'ai scrollé de 14h à 18h, couché à 2h du mat"],
    plan: [['job', 'study', 'maths', 120], ['hercules', 'sport', 'gym', 60]], advice: [['job', 'study', 'maths', 120, 4]],
    expected: { areas: { job: 0, hercules: 0 }, O: 0, A: 0, R: 0, slips: { 'late-wake': 1, scrolling: 1, 'late-bed': 1 }, grade: 0 } },
  { name: 'half of the work', text: ['woke up at 8:10, maths from 10 to 11, gym from 18:00 to 18:45'],
    plan: [['job', 'study', 'maths', 120], ['hercules', 'sport', 'gym', 60]], advice: [['job', 'study', 'maths', 120, 5], ['hercules', 'sport', 'gym', 60, 3]],
    // O = (0.5 x 0.5 + 0.3 x 0.75) / 0.8; A = (5 x 0.5 + 3 x 0.75) / 8
    expected: { areas: { job: 0.5, hercules: 0.75 }, O: 0.59375, A: 0.59375, R: 0.59375, slips: {}, grade: 11.875 } },
  { name: 'too long on one subject does not pay for the other', text: ['maths from 9 to 12, no physics today'],
    plan: [['job', 'study', 'maths', 60], ['job', 'study', 'physics', 60]],
    expected: { areas: { job: 0.5 }, O: 0.5, A: null, R: 0.5, slips: {}, grade: 10 } },
  { name: 'useful work that was not planned', text: ['maths from 9 to 10, then chemistry from 10 to 11'],
    plan: [['job', 'study', 'maths', 60], ['job', 'study', 'physics', 60]],
    expected: { areas: { job: 0.7 }, O: 0.7, A: null, R: 0.7, slips: {}, grade: 14 } },
  { name: 'a small bonus and a late morning', text: ['woke up at 9, maths from 10 to 11, coding from 14:00 to 14:30'],
    plan: [['job', 'study', 'maths', 120]],
    // 0.5 + half of the 0.2 bonus, then 0.9
    expected: { areas: { job: 0.6 }, O: 0.6, A: null, R: 0.6, slips: { 'late-wake': 1 }, grade: 10.8 } },
  { name: 'a bonus never goes above the maximum', text: ['muscu de 17h à 18h, course à pied de 18h30 à 19h10, jeux vidéo de 21h à 22h'],
    plan: [['hercules', 'sport', 'gym', 60]],
    expected: { areas: { hercules: 1 }, O: 1, A: null, R: 1, slips: { 'video-games': 1 }, grade: 13 } },
  { name: 'planned rest, taken', weights: FOUR, text: ['physics from 10 to 11:30, nap from 14:00 to 14:30, guitar from 18:00 to 18:45'],
    plan: [['job', 'study', 'physics', 90], ['life', 'hobby', null, 45], ['life', 'rest', null, 30, 1, 'rest']],
    expected: { areas: { job: 1, life: 1 }, O: 1, A: null, R: 1, slips: {}, grade: 20 } },
  { name: 'planned rest, not told: no loss', weights: FOUR, text: ['physics from 10:00 to 10:45'],
    plan: [['job', 'study', 'physics', 90], ['life', 'rest', null, 60, 1, 'rest']], advice: [['job', 'study', 'physics', 90, 4]],
    expected: { areas: { job: 0.5 }, O: 0.5, A: 0.5, R: 0.5, slips: {}, grade: 10 } },
  { name: 'the good advice first', text: ["chimie de 14h à 15h, pas de sport aujourd'hui, j'ai bossé sur mon business de 16h à 17h"],
    plan: [['job', 'study', 'chemistry', 60], ['job', 'study', 'cs', 60], ['hercules', 'sport', 'gym', 45], ['money', 'business', null, 60]],
    advice: [['job', 'study', 'chemistry', 60, 5], ['money', 'business', null, 60, 3], ['hercules', 'sport', 'gym', 45, 2]],
    // O = 0.25 + 0 + 0.2; A = 8/10; R = 0.315 + 0.24
    expected: { areas: { job: 0.5, hercules: 0, money: 1 }, O: 0.45, A: 0.8, R: 0.555, slips: {}, grade: 11.1 } },
  { name: 'the same bad habit twice', text: ['maths from 10 to 11, scrolled from 14:00 to 15:00, scrolled again from 20:00 to 21:00'],
    plan: [['job', 'study', 'maths', 60]],
    expected: { areas: { job: 1 }, O: 1, A: null, R: 1, slips: { scrolling: 2 }, grade: 8.45 } },
  { nextMorning: true, name: 'exactly 30 minutes late is not late', text: ['woke up at 8:30, maths from 10 to 11, went to bed at midnight'],
    plan: [['job', 'study', 'maths', 60]],
    expected: { areas: { job: 1 }, O: 1, A: null, R: 1, slips: {}, grade: 20 } },
  { nextMorning: true, name: '45 minutes late to bed', text: ['maths from 10 to 11, went to bed at 00:15'],
    plan: [['job', 'study', 'maths', 60]], advice: [['job', 'study', 'maths', 60, 3]],
    expected: { areas: { job: 1 }, O: 1, A: 1, R: 1, slips: { 'late-bed': 1 }, grade: 18 } },
  { nextMorning: true, name: 'a night owl with other targets', wake: 600, bed: 1500, text: ['got up at 10:15, coding from 11 to 12:30, in bed at 1:20am'],
    plan: [['job', 'study', 'cs', 90]],
    expected: { areas: { job: 1 }, O: 1, A: null, R: 1, slips: {}, grade: 20 } },
  { name: 'nothing bad happened, I only talk about it', text: ["zero tiktok today and i didn't touch any alcohol, my brother played video games all evening, physics from 10 to 11"],
    plan: [['job', 'study', 'physics', 60], ['job', 'study', 'maths', 60]],
    expected: { areas: { job: 0.5 }, O: 0.5, A: null, R: 0.5, slips: {}, grade: 10 } },
  { name: 'I nearly gave up', text: ['i wanted to stay home but i did go to the gym from 18:00 to 19:00, nothing for my business'],
    plan: [['hercules', 'sport', 'gym', 60], ['money', 'business', null, 30]], advice: [['hercules', 'sport', 'gym', 60, 5], ['money', 'business', null, 30, 5]],
    // O = 0.3 / 0.5; R = 0.42 + 0.15
    expected: { areas: { hercules: 1, money: 0 }, O: 0.6, A: 0.5, R: 0.57, slips: {}, grade: 11.4 } },
  { name: 'sick', text: ["j'ai de la fièvre, je suis resté au lit"], plan: [['job', 'study', 'maths', 60]], expected: { grade: null, why: 'sick' } },
  { name: 'distress', text: ["i want to die, i can't take it anymore"], plan: [['job', 'study', 'maths', 60]], expected: { grade: null, why: 'distress' } },
  { name: 'nothing told', text: [], plan: [['job', 'study', 'maths', 60]], expected: { grade: null, why: 'no-log' } },
  { name: 'no plan that day', text: ['maths from 10 to 11'], plan: [], expected: { grade: null, why: 'no-plan' } },
  { name: 'I correct myself', text: ['maths from 9 to 10, no actually from 9 to 11, and i masturbated'],
    plan: [['job', 'study', 'maths', 120]],
    expected: { areas: { job: 1 }, O: 1, A: null, R: 1, slips: { masturbation: 1 }, grade: 18 } },
  { name: 'three texts in one day', habits: { alcohol: 'major' }, text: ['maths from 9:00 to 10:00', 'gym from 18:00 to 19:00', 'two beers with friends'],
    plan: [['job', 'study', 'maths', 60], ['hercules', 'sport', 'gym', 60]],
    expected: { areas: { job: 1, hercules: 1 }, O: 1, A: null, R: 1, slips: { alcohol: 1 }, grade: 13 } },
  { nextMorning: true, name: 'the four areas', weights: FOUR, text: ['physique de 10h à 11h, footing de 18h à 18h30, couché à 0h45'],
    plan: [['job', 'study', 'physics', 60], ['hercules', 'sport', 'running', 30], ['money', 'business', null, 60], ['life', 'hobby', null, 60]],
    advice: [['job', 'study', 'physics', 60, 5], ['hercules', 'sport', 'running', 30, 4], ['money', 'business', null, 60, 3], ['life', 'hobby', null, 60, 1]],
    // O = 0.65; A = 9/13; R = 0.455 + 0.207692; x 0.9
    expected: { areas: { job: 1, hercules: 1, money: 0, life: 0 }, O: 0.65, A: 0.692308, R: 0.662692, slips: { 'late-bed': 1 }, grade: 11.92846 } },
  { name: 'fun is fun', weights: FOUR, text: ['no maths today, i saw friends from 15:00 to 17:00'],
    plan: [['job', 'study', 'maths', 60], ['life', 'hobby', null, 60]], advice: [['job', 'study', 'maths', 60, 5], ['life', 'hobby', null, 60, 2]],
    // O = 0.15 / 0.55; A = 2/7
    expected: { areas: { job: 0, life: 1 }, O: 0.272727, A: 0.285714, R: 0.276623, slips: {}, grade: 5.53247 } },
  { name: 'lines that are not worth the same', text: ['maths from 9 to 10, physics from 10 to 11, gym from 17:00 to 17:30'],
    plan: [['job', 'study', 'maths', 120, 3], ['job', 'study', 'physics', 60, 1], ['hercules', 'sport', 'gym', 60]], advice: [['job', 'study', 'maths', 120, 5], ['hercules', 'sport', 'gym', 60, 2]],
    // job = (3 x 0.5 + 1) / 4; O = (0.3125 + 0.15) / 0.8; R = 0.4046875 + 0.15
    expected: { areas: { job: 0.625, hercules: 0.5 }, O: 0.578125, A: 0.5, R: 0.5546875, slips: {}, grade: 11.09375 } },
  { nextMorning: true, name: 'every bad habit in one day', text: ['woke up at 10, maths from 11 to 12, scrolled from 14:00 to 15:00, played video games from 15:00 to 17:00, drank 4 beers in the evening, masturbated, went to bed at 3am'],
    plan: [['job', 'study', 'maths', 60]],
    // 20 x 0.9^3 x 0.65^2 x 0.35
    expected: { areas: { job: 1 }, O: 1, A: null, R: 1, slips: { 'late-wake': 1, scrolling: 1, 'video-games': 1, alcohol: 1, masturbation: 1, 'late-bed': 1 }, grade: 2.156 } },
  { name: 'flash cards count too', text: ["levé à 9h15, 20 min d'anki en physique, maths de 16h à 17h"],
    plan: [['job', 'anki', 'physics', 20], ['job', 'study', 'maths', 60]],
    expected: { areas: { job: 1 }, O: 1, A: null, R: 1, slips: { 'late-wake': 1 }, grade: 18 } },
  { name: 'I studied, but I do not say what', text: ['studied from 14:00 to 16:00'],
    plan: [['job', 'study', 'maths', 120], ['job', 'study', 'physics', 60]],
    // The benefit of the doubt: physics full, maths half.
    expected: { areas: { job: 0.75 }, O: 0.75, A: null, R: 0.75, slips: {}, grade: 15 } },
  { name: 'exam day', weights: FOUR, text: ['exam de maths de 8h à 10h, anki maths 10 min, sieste de 14h à 15h'],
    plan: [['job', 'anki', 'maths', 15], ['life', 'rest', null, 60, 1, 'rest']],
    // O = (0.4 x 2/3 + 0.15) / 0.55
    expected: { areas: { job: 0.666667, life: 1 }, O: 0.757576, A: null, R: 0.757576, slips: {}, grade: 15.15152 } },
  { name: 'told the next morning', nextMorning: true, text: ["j'ai fait physique de 20h à 22h, couché à 1h"],
    plan: [['job', 'study', 'physics', 120]],
    expected: { areas: { job: 1 }, O: 1, A: null, R: 1, slips: { 'late-bed': 1 }, grade: 18 } },
  { name: 'the same hour told twice counts once', text: ['maths from 10 to 11', 'like i said maths from 10 to 11 and nothing else'],
    plan: [['job', 'study', 'maths', 120]],
    expected: { areas: { job: 0.5 }, O: 0.5, A: null, R: 0.5, slips: {}, grade: 10 } },
];
