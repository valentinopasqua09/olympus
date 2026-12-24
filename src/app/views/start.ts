// The tutorial, and the settings page that opens it again.
import type { Agent } from '../../core/model/kinds.ts';
import { addDays, type Day } from '../../core/day.ts';
import { AGENTS } from '../../core/model/kinds.ts';
import { row } from '../../core/model/read.ts';
import type { At, Olympus } from '../olympus.ts';
import { lacks, setupOf, STEPS, type Setup, type StepId } from '../setup.ts';
import { sayDay } from './common.ts';
import { dayView, plannedLines, type Line } from './day.ts';
import { settingsView, type SettingsView } from './settings.ts';

export interface StartView {
  today: Day; minute: number; tour: Setup; /** The profile exists: the app can plan. */ known: boolean; /** Not enough yet, per agent. */ lacks: Record<Agent | 'zeus', StepId[]>;
  me: SettingsView['me'] & { weightKg: number | null }; weights: Record<Agent, number>; habits: SettingsView['habits']; classes: SettingsView['classes']; subjects: SettingsView['subjects']; sports: SettingsView['sports']; criteria: SettingsView['criteria'];
  exams: { key: string; subject: string; title: string; day: Day; start: number | null; when: string; days: number }[]; lessons: Record<string, string[]>; businesses: { key: string; title: string; status: string }[]; goals: { key: string; title: string; order: number }[]; dreams: { key: string; title: string; age: number }[]; mood: number | null;
  /** The first plan: what is left of today, then tomorrow. */ plan: { today: Line[]; next: { day: Day; name: string; lines: Line[]; bed: number | null; why: string } | null };
}
export function startView(app: Olympus, at: At): StartView {
  const world = app.world(at), s = settingsView(app, at), day = world.today, next = addDays(day, 1), given = world.plans.get(next), lessons: Record<string, string[]> = {}, kg = world.all('measure').filter((m) => m.metric === 'weight').sort((a, b) => (a.day < b.day ? -1 : 1)).at(-1);
  for (const c of world.concepts.values()) (lessons[c.subject] ??= []).push(c.title);
  return {
    today: day, minute: world.minute, tour: setupOf(world), known: Boolean(row(app.state, 'profile', 'me')), lacks: lacks(world),
    me: { ...s.me, weightKg: kg?.value ?? null }, weights: s.weights, habits: s.habits, classes: s.classes, subjects: s.subjects, sports: s.sports, criteria: s.criteria,
    exams: world.comingExams().map((e) => ({ key: e.key, subject: e.subject, title: e.title, day: e.day, start: e.start, when: sayDay(e.day, day), days: Math.round((Date.parse(e.day) - Date.parse(day)) / 864e5) })), lessons, businesses: world.businesses.map((b) => ({ key: b.key, title: b.title, status: b.status })),
    goals: world.all('planStep').filter((p) => p.business === null && !p.done).sort((a, b) => a.order - b.order).map((p) => ({ key: p.key, title: p.title, order: p.order })), dreams: world.all('dream').filter((d) => !d.doneOn).map((d) => ({ key: d.key, title: d.title, age: d.deadlineAge })), mood: world.all('mood').find((m) => m.day === day)?.value ?? null,
    plan: { today: dayView(app, at).planned.filter((l) => l.end > world.minute), next: given ? { day: next, name: sayDay(next, day), lines: plannedLines(world, given), bed: given.bed, why: given.advice[0] ? plannedLines(world, given).find((l) => l.title === given.advice[0]!.title)?.why ?? '' : '' } : null },
  };
}
export { AGENTS, STEPS };
