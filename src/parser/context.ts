// Gathers from the log what Zeus must know before he reads the text of one day.
import { addDays, weekday, type Day } from '../core/day.ts';
import type { LogState } from '../core/log/state.ts';
import { row, rows } from '../core/model/read.ts';
import type { ReadingContext } from './types.ts';
import { lessonCounts } from './understand.ts';

export const EMPTY_CONTEXT: ReadingContext = { lunch: 750, dinner: 1170, wakeTarget: 480, bedTarget: 1410, classes: [], exams: [], businesses: [], concepts: [], habits: [], learned: [] };

export function contextOf(state: LogState, day: Day): ReadingContext {
  const me = row(state, 'profile', 'me');
  const away = rows(state, 'period').some((p) => p.type !== 'nosport' && day >= p.from && day <= p.until);
  const names = [...rows(state, 'business'), ...rows(state, 'concept')].map((x) => x.title);
  return {
    lunch: me?.lunch ?? EMPTY_CONTEXT.lunch, dinner: me?.dinner ?? EMPTY_CONTEXT.dinner, wakeTarget: me?.wake ?? EMPTY_CONTEXT.wakeTarget, bedTarget: me?.bed ?? EMPTY_CONTEXT.bedTarget,
    classes: away ? [] : rows(state, 'classBlock').filter((c) => c.weekday === weekday(day) && (!c.from || day >= c.from) && (!c.until || day <= c.until)).map(({ start, end, subject }) => ({ start, end, subject })).sort((a, b) => a.start - b.start),
    exams: rows(state, 'exam').filter((e) => e.day === day).map(({ subject, start }) => ({ subject, start })),
    businesses: rows(state, 'business').filter((b) => !b.archived).map((b) => ({ id: b.key, title: b.title })),
    concepts: rows(state, 'concept').map((c) => ({ id: c.key, subject: c.subject, title: c.title })),
    habits: rows(state, 'habit').filter((h) => h.active && h.words.length > 0).map((h) => ({ key: h.key, words: h.words })),
    drankBefore: (row(state, 'dayFacts', addDays(day, -1))?.slips.alcohol ?? 0) > 0 || (row(state, 'healthDay', addDays(day, -1))?.drinks ?? 0) > 0,
    awful: row(state, 'mood', day)?.value === 1, up: row(state, 'dayFix', day)?.wake ?? null,
    learned: rows(state, 'learnedWord').filter((l) => lessonCounts(l, names)).map(({ word, activity, subject, sport }) => ({ word, activity, subject, sport })),
  };
}
