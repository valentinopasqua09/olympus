// The names of things, and small ways to write numbers. Short: one idea per line.
import type { Activity, Agent, Subject } from '../core/model/kinds.ts';
import type { World } from './world.ts';
export const SUBJECT_NAME: Record<Subject, string> = { maths: 'Maths', physics: 'Physics', chemistry: 'Chemistry', cs: 'CS' };
export const AGENT_NAME: Record<Agent, string> = { money: 'Money', job: 'Job', hercules: 'Hercules', life: 'Life' };
export const ACTIVITY_NAME: Record<Activity, string> = { study: 'Study', anki: 'Flash cards', class: 'Class', exam: 'Exam', sport: 'Sport', business: 'Business', meal: 'Meal', social: 'Friends', family: 'Family', hobby: 'Free time', chores: 'Chores', transport: 'Transport', rest: 'Rest', nap: 'Nap', scrolling: 'Scrolling', 'video-games': 'Video games', alcohol: 'Alcohol', masturbation: 'Masturbation', other: 'Other' };
/** 50 -> "50 min", 90 -> "1 h 30", 120 -> "2 h". */
export function duration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes)), h = Math.floor(m / 60), rest = m % 60;
  return h === 0 ? `${rest} min` : rest === 0 ? `${h} h` : `${h} h ${String(rest).padStart(2, '0')}`;
}
/** Hours of work: 0.7 -> "45 min", 6.2 -> "6 h". */
export const workHours = (hours: number): string => (hours < 1.75 ? duration(Math.max(15, Math.round((hours * 60) / 15) * 15)) : `${Math.round(hours)} h`);
/** "2026-11-19" -> "19 November". */
export const dayName = (day: string): string => `${Number(day.slice(8, 10))} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(day.slice(5, 7)) - 1]}`;
export const clock = (minutes: number): string => `${Math.floor(minutes / 60) % 24}:${String(Math.round(minutes) % 60).padStart(2, '0')}`;
export const euros = (cents: number): string => { const abs = Math.abs(cents), whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+$)/g, ' '); return `${cents < 0 ? '-' : ''}€${whole}${abs % 100 ? `.${String(abs % 100).padStart(2, '0')}` : ''}`; };
export const days = (n: number): string => (n <= 0 ? 'today' : n === 1 ? '1 day' : `${n} days`);
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
export const grade = (g: number): string => String(Math.round(g * 2) / 2);
/** The same name on every screen and in every sentence. */
export const HABIT_NAME: Record<string, string> = { alcohol: 'Alcohol', scrolling: 'Scrolling', masturbation: 'Masturbation', 'video-games': 'Video games', 'late-wake': 'Late wake-up', 'late-bed': 'Late bedtime' };
export const habitName = (world: World, key: string): string => HABIT_NAME[key] ?? (world.all('habit').find((h) => h.key === key)?.title || key);
