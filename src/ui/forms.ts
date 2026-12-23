// Writing from a form: new keys, and the names of everything I can choose.
import { ACTIVITIES, SUBJECTS, type Activity, type FieldsOf, type Kind, type Subject } from '../core/model/kinds.ts';
import { change, remove, type Change } from '../core/model/read.ts';
import { SPORTS } from '../agents/hercules/sports.ts';
import { ACTIVITY_NAME, SUBJECT_NAME } from '../agents/words.ts';
import { act } from './hooks.ts';

export const newKey = (): string => crypto.randomUUID();
export const make = <K extends Kind>(kind: K, key: string, fields: Partial<FieldsOf<K>>): Change => change(kind, key, fields) as unknown as Change;
export const save = (changes: Change | Change[], said?: string) => act({ do: 'form', changes: Array.isArray(changes) ? changes : [changes] }, said);
export const erase = (kind: Kind, key: string, said = 'Deleted') => act({ do: 'form', changes: [remove(kind, key)] }, said);
export const SUBJECT_LIST = SUBJECTS.map((s): [Subject, string] => [s, SUBJECT_NAME[s]]);
export const SPORT_LIST = Object.values(SPORTS).map((s): [string, string] => [s.id, s.name]).sort((a, b) => a[1].localeCompare(b[1]));
export const activityName = (a: Activity): string => (a === 'study' ? 'Study' : a === 'anki' ? 'Cards' : a === 'sport' ? 'Sport' : a === 'business' ? 'Business' : ACTIVITY_NAME[a]);
export const GOOD: Activity[] = ['study', 'anki', 'sport', 'business', 'social', 'family', 'hobby'], PLAIN: Activity[] = ['class', 'exam', 'meal', 'rest', 'nap', 'chores', 'transport', 'other'], BAD: Activity[] = ['scrolling', 'video-games', 'alcohol', 'masturbation'];
export const ALL_ACTIVITIES = ACTIVITIES;
export const euro = (cents: number): string => { const s = (Math.abs(cents) / 100).toFixed(Math.abs(cents) % 100 && Math.abs(cents) < 100_000 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return `${cents < 0 ? '−' : ''}€${s}`; };
/** For big numbers to read in one second: no cents above €100. */
export const round = (cents: number): string => euro(Math.abs(cents) >= 10_000 ? Math.round(cents / 100) * 100 : cents);
export { duration as spell } from '../agents/words.ts';
export function addDay(day: string, n: number): string { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
