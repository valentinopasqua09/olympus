// What every screen needs: names, colours, one line of a timetable. Pure: the same log gives the same screen, on every device.
import type { World } from '../../agents/world.ts';
import { minutesOf } from '../../agents/world.ts';
import { SPORTS } from '../../agents/hercules/sports.ts';
import { ACTIVITY_NAME, SUBJECT_NAME } from '../../agents/words.ts';
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { Activity, Agent, Subject } from '../../core/model/kinds.ts';
import { levelOf, points, rankOf, type Level, type Player } from '../game.ts';

export type Tone = Agent | 'zeus' | 'bad' | 'plain';
const TONE: Partial<Record<Activity, Tone>> = { study: 'job', anki: 'job', sport: 'hercules', business: 'money', hobby: 'life', social: 'life', family: 'life', scrolling: 'bad', 'video-games': 'bad', alcohol: 'bad', masturbation: 'bad' };
export const toneOf = (a: Activity): Tone => TONE[a] ?? 'plain';
export interface Thing { activity: Activity; subject: Subject | null; sport?: string | null; business?: string | null; title?: string }
/** The short name of something I did or will do. */
export function nameOf(world: World, b: Thing): string {
  if (b.activity === 'study') return b.subject ? SUBJECT_NAME[b.subject] : 'Study';
  if (b.activity === 'anki') return b.subject ? `${SUBJECT_NAME[b.subject]} cards` : 'Flash cards';
  if (b.activity === 'sport') return (b.sport && SPORTS[b.sport]?.name) || 'Sport';
  if (b.activity === 'business') return world.all('business').find((x) => x.key === b.business)?.title ?? 'Business';
  return ACTIVITY_NAME[b.activity];
}
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (day: Day) => { const d = new Date(`${day}T12:00:00Z`); return { week: DAYS[(d.getUTCDay() + 6) % 7]!, n: d.getUTCDate(), month: MONTHS[d.getUTCMonth()]!, year: d.getUTCFullYear() }; };
export const longDate = (day: Day): string => { const p = parts(day); return `${p.week} ${p.n} ${p.month}`; };
export const shortDate = (day: Day, today?: Day): string => { const p = parts(day); return `${p.n} ${p.month.slice(0, 3)}${today && today.slice(0, 4) !== day.slice(0, 4) ? ` ${p.year}` : ''}`; };
export const weekLetter = (day: Day): string => parts(day).week.slice(0, 3);
export const monthName = (day: Day): string => { const p = parts(day); return `${p.month} ${p.year}`; };
/** "Today", "Yesterday", "Tomorrow", or the date. */
export function sayDay(day: Day, today: Day): string { const n = daysBetween(today, day); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 && n < 7 ? parts(day).week : `${weekLetter(day)} ${shortDate(day, today)}`; }
export interface Rank extends Level { who: Player; rank: string }
export const rankFor = (world: World, who: Player): Rank => { const l = levelOf(points(world)[who]); return { who, rank: rankOf(l.level), ...l }; };
export const sum = (l: readonly { start: number; end: number }[]): number => l.reduce((s, b) => s + minutesOf(b), 0);
export const lastDays = (today: Day, n: number): Day[] => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
