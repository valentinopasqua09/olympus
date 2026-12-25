// The notification section and the settings.
import { SPORTS } from '../../agents/hercules/sports.ts';
import { mySports } from '../../agents/hercules/hercules.ts';
import { CHANNELS, CUSTOMERS, criteriaOf, SKILLS, type Criteria } from '../../agents/money/ideas.ts';
import { addDays, type Day } from '../../core/day.ts';
import { SUBJECTS, type Agent, type Severity, type Subject } from '../../core/model/kinds.ts';
import { row } from '../../core/model/read.ts';
import type { At, Olympus } from '../olympus.ts';
import { sayDay } from './common.ts';
import { HABIT_NAME } from '../../agents/words.ts';

export interface InboxView { today: Day; items: { key: string; title: string; body: string; code: string; when: string; at: number; read: boolean; day: string }[]; unread: number }
export function inboxView(app: Olympus, at: At): InboxView {
  const world = app.world(at), items = [...world.all('notice')].sort((a, b) => b.at - a.at || (a.key < b.key ? 1 : -1)).slice(0, 80).map((n) => { const day = n.key.slice(0, 10); return { key: n.key, title: n.title, body: n.body, code: n.code, when: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: at.tz }).format(n.at), at: n.at, read: n.read, day: sayDay(day, world.today) }; });
  return { today: world.today, items, unread: world.all('notice').filter((n) => !n.read).length };
}
export interface SettingsView {
  today: Day; me: { birthDate: string | null; heightCm: number | null; wake: number; bed: number; lunch: number; dinner: number; minFunMinutesWeek: number }; weights: Record<Agent, number>; habits: { key: string; title: string; severity: Severity; active: boolean; own: boolean; words: string[] }[];
  classes: { key: string; weekday: number; start: number; end: number; title: string; subject: Subject | null }[]; periods: { key: string; type: string; from: Day; until: Day; title: string }[]; events: { key: string; day: Day; when: string; start: number; end: number; title: string }[]; subjects: { subject: Subject; target: number; coefficient: number }[]; sports: { id: string; name: string; active: boolean }[]; words: { key: string; word: string; means: string }[]; criteria: Criteria; sick: { key: string; from: Day } | null; size: number; days: number; lastBackup: Day | null;
}
export function settingsView(app: Olympus, at: At): SettingsView {
  const world = app.world(at), own = world.all('habit'), known = Object.keys(HABIT_NAME), me = world.me, sick = world.all('period').find((p) => p.type === 'sick' && p.from <= world.today && p.until >= world.today);
  return {
    today: world.today, me: { birthDate: me.birthDate, heightCm: me.heightCm, wake: me.wake, bed: me.bed, lunch: me.lunch, dinner: me.dinner, minFunMinutesWeek: me.minFunMinutesWeek }, weights: world.weights,
    habits: [...known.map((key) => { const h = own.find((x) => x.key === key); return { key, title: HABIT_NAME[key]!, severity: h?.severity ?? world.severities[key] ?? 'minor', active: h?.active ?? true, own: false, words: h?.words ?? [] }; }), ...own.filter((h) => !known.includes(h.key)).map((h) => ({ key: h.key, title: h.title, severity: h.severity, active: h.active, own: true, words: h.words }))],
    classes: [...world.all('classBlock')].sort((a, b) => a.weekday - b.weekday || a.start - b.start).map((c) => ({ key: c.key, weekday: c.weekday, start: c.start, end: c.end, title: c.title, subject: c.subject })), periods: world.all('period').filter((p) => p.until >= addDays(world.today, -7)).sort((a, b) => (a.from < b.from ? -1 : 1)).map((p) => ({ key: p.key, type: p.type, from: p.from, until: p.until, title: p.type === 'nosport' ? `No ${SPORTS[p.title]?.name.toLowerCase() ?? 'sport'}: doctor` : p.title })),
    events: world.all('fixedEvent').filter((e) => e.day >= world.today).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.start - b.start)).map((e) => ({ key: e.key, day: e.day, when: sayDay(e.day, world.today), start: e.start, end: e.end, title: e.title })), subjects: SUBJECTS.map((s) => { const t = world.target(s); return { subject: s, target: t.target, coefficient: t.coefficient }; }),
    sports: Object.values(SPORTS).map((s) => ({ id: s.id, name: s.name, active: mySports(world).includes(s.id) })), words: world.all('learnedWord').map((w) => ({ key: w.key, word: w.word, means: w.subject ?? w.sport ?? w.activity })), criteria: criteriaOf(world), sick: sick ? { key: sick.key, from: sick.from } : null, size: app.state.size, days: world.days.filter((d) => d.told).length, lastBackup: row(app.state, 'setting', 'backup')?.value || null,
  };
}
export { CHANNELS, CUSTOMERS, SKILLS };
