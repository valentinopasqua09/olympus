// Gathers from the log what Zeus must know before he reads the text of one day.
import { addDays, weekday, type Day } from '../core/day.ts';
import type { LogState } from '../core/log/state.ts';
import { row, rows } from '../core/model/read.ts';
import type { Activity } from '../core/model/kinds.ts';
import type { ReadingContext } from './types.ts';
import { shortNames } from './lexicon.ts';
import { plain } from './plain.ts';
import { tokenize } from './text.ts';
import { lessonCounts, understand } from './understand.ts';

export const EMPTY_CONTEXT: ReadingContext = { lunch: 750, dinner: 1170, wakeTarget: 480, bedTarget: 1410, classes: [], exams: [], businesses: [], concepts: [], habits: [], learned: [] };

const nameOf = (title: string): string => { const t = tokenize(title); plain(t); return t.map((x) => x.w).join(' '); };
/** An appointment with a name nobody could know ("pitch night"): its words are enough to say that I was there. */
const KIND: readonly (readonly [RegExp, Activity])[] = [[/\b(clients?|suppliers?|fournisseurs?|pitch|meeting|reunion|investors?|salon|expo|market|marche)\b/, 'business'], [/\b(match|game|tournament|tournoi|race|course|competition|training|entrainement|stage)\b/, 'sport'], [/\b(party|birthday|anniversaire|soiree|concert|festival|wedding|mariage|apero|barbecue|bbq|picnic)\b/, 'social']];
const eventWord = (title: string) => {
  const word = nameOf(title), blocks = (text: string) => understand([{ text, writtenAt: 1400 }], EMPTY_CONTEXT).blocks.filter((b) => b.activity !== 'other');
  return word.split(' ').length < 2 || word.length > 40 || blocks(title).length ? [] : [{ word, activity: blocks(`${title} 1h`)[0]?.activity ?? KIND.find(([re]) => re.test(word))?.[1] ?? 'other' as const, subject: null, sport: null }];
};
export function contextOf(state: LogState, day: Day): ReadingContext {
  const me = row(state, 'profile', 'me');
  const away = rows(state, 'period').some((p) => p.type !== 'nosport' && day >= p.from && day <= p.until);
  const names = [...rows(state, 'business'), ...rows(state, 'concept')].map((x) => x.title);
  const classes = away ? [] : rows(state, 'classBlock').filter((c) => c.weekday === weekday(day) && (!c.from || day >= c.from) && (!c.until || day <= c.until)).map(({ start, end, subject, title }) => ({ start, end, subject, ...(subject ? {} : { title }) })).sort((a, b) => a.start - b.start);
  return {
    lunch: me?.lunch ?? EMPTY_CONTEXT.lunch, dinner: me?.dinner ?? EMPTY_CONTEXT.dinner, wakeTarget: me?.wake ?? EMPTY_CONTEXT.wakeTarget, bedTarget: me?.bed ?? EMPTY_CONTEXT.bedTarget,
    classes,
    exams: rows(state, 'exam').filter((e) => e.day === day).map(({ subject, start }) => ({ subject, /* no hour given: at the hour of its class, or at 9:00, like the plan and the page */ start: start ?? classes.find((c) => c.subject === subject)?.start ?? 540 })),
    events: rows(state, 'fixedEvent').filter((e) => e.day === day).map(({ title, start, end }) => ({ title, start, end })),
    homework: rows(state, 'studyTask').filter((t) => !t.done || t.doneOn === day).map(({ title, subject }) => ({ title, subject })),
    sports: rows(state, 'mySport').filter((x) => x.active).map((x) => x.sport),
    businesses: rows(state, 'business').filter((b) => !b.archived).map((b) => ({ id: b.key, title: b.title })),
    concepts: rows(state, 'concept').map((c) => ({ id: c.key, subject: c.subject, title: c.title })),
    habits: rows(state, 'habit').filter((h) => h.active && h.words.length > 0).map((h) => ({ key: h.key, words: h.words })),
    drankBefore: (row(state, 'dayFacts', addDays(day, -1))?.slips.alcohol ?? 0) > 0 || (row(state, 'healthDay', addDays(day, -1))?.drinks ?? 0) > 0,
    awful: row(state, 'mood', day)?.value === 1, up: row(state, 'dayFix', day)?.wake ?? null,
    learned: [.../* "compiler project 3h": my homework, by its name */ rows(state, 'studyTask').filter((t) => !t.done || t.doneOn === day).map((t) => ({ word: nameOf(t.title), activity: 'study' as const, subject: t.subject, sport: null })).filter((l) => l.word.split(' ').filter((x) => /[a-z]{3}/.test(x)).length >= 2 || /^(td|dm|tp|exo|sheet|worksheet|fiche|homework|hw|exercise|chapter) \d+$/.test(l.word)),
      .../* "anglais", on a day with that class */ classes.filter((c) => c.title && /^[a-z]{3,}( [a-z]+)?$/.test(nameOf(c.title)) && !/^(class|cours|lecture|school|lycee|college|lesson|free|lunch)$/.test(nameOf(c.title))).flatMap((c) => [nameOf(c.title!), ...shortNames(nameOf(c.title!))].map((word) => ({ word, activity: 'class' as const, subject: null, sport: null }))), ...rows(state, 'fixedEvent').filter((e) => e.day === day).flatMap((e) => eventWord(e.title)), ...rows(state, 'learnedWord').filter((l) => lessonCounts(l, names)).map(({ word, activity, subject, sport }) => ({ word, activity, subject, sport }))],
  };
}
