// Every screen asks for its data by name. The worker answers.
import { readConcepts, promptFor } from '../../agents/job/import.ts';
import type { Subject } from '../../core/model/kinds.ts';
import type { At, Olympus } from '../olympus.ts';
import { herculesView, jobView, lifeView, moneyView } from './agents.ts';
import { dayView } from './day.ts';
import { homeView } from './home.ts';
import { daysView, monthView, weekView } from './reports.ts';
import { inboxView, settingsView } from './settings.ts';
export const VIEWS = {
  home: homeView, day: dayView, job: jobView, money: moneyView, hercules: herculesView, life: lifeView, week: weekView, month: monthView, days: daysView, inbox: inboxView, settings: settingsView,
  prompt: (_: Olympus, __: At, a: { subject: Subject }) => promptFor(a.subject),
  concepts: (app: Olympus, at: At, a: { subject: Subject; answer: string }) => readConcepts(a.answer, [...app.world(at).concepts.values()].filter((c) => c.subject === a.subject).map((c) => c.title)),
};
export type ViewName = keyof typeof VIEWS;
export type ViewOf<N extends ViewName> = ReturnType<(typeof VIEWS)[N]>;
export type ArgsOf<N extends ViewName> = Parameters<(typeof VIEWS)[N]> extends [unknown, unknown, infer A] ? A : undefined;
