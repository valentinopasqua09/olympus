// The names I read on the screen. No engine behind them, so the tests can use them too.
import { SUBJECTS, type Activity, type Subject } from '../core/model/kinds.ts';
import { SPORTS } from '../agents/hercules/sports.ts';
import { ACTIVITY_NAME, SUBJECT_NAME } from '../agents/words.ts';

export const SUBJECT_LIST = SUBJECTS.map((s): [Subject, string] => [s, SUBJECT_NAME[s]]);
export const SPORT_LIST = Object.values(SPORTS).map((s): [string, string] => [s.id, s.name]).sort((a, b) => a[1].localeCompare(b[1]));
export const activityName = (a: Activity): string => (a === 'study' ? 'Study' : a === 'anki' ? 'Cards' : a === 'sport' ? 'Sport' : a === 'business' ? 'Business' : ACTIVITY_NAME[a]);
export const GOOD: Activity[] = ['study', 'anki', 'sport', 'business', 'social', 'family', 'hobby'], PLAIN: Activity[] = ['class', 'exam', 'meal', 'rest', 'nap', 'chores', 'transport', 'other'], BAD: Activity[] = ['scrolling', 'video-games', 'alcohol', 'masturbation'];
export { duration as spell } from '../agents/words.ts';
