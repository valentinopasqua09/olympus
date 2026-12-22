// Twelve invented people. Nobody here is real.
import type { Subject } from '../src/core/model/kinds.ts';

export interface Person {
  id: string; label: string; age: number;
  /** Share of French in what they say: 0 = English only, 1 = French only. */
  french: number;
  sleepNeed: number; bedHabit: number; wakeTarget: number; bedTarget: number; snooze: number;
  diligence: number; /** Days before a deadline when they start to care. */ foresight: number;
  aptitude: Record<Subject, number>; targets: Record<Subject, number>; memory: number;
  sociability: number; sportiness: number; sports: string[]; businessDrive: number; hobby: string;
  scroll: number; games: number; drinks: number; masturbation: number;
  /** How much advice changes what they do, before trust. */
  obedience: number;
  logs: number; talk: number; detail: number; /** > 0 embellishes, tells small lies. */ optimism: number;
  weightKg: number; heightCm: number; startStrength: number; startCardio: number;
  injured?: { muscle: string; days: number }; trips?: number; badMonth?: number;
}

const base: Person = {
  id: '', label: '', age: 18, french: 0.5, sleepNeed: 8.4, bedHabit: 23 * 60 + 45, wakeTarget: 8 * 60, bedTarget: 23 * 60 + 30, snooze: 10,
  diligence: 0.5, foresight: 6, aptitude: { maths: 1, physics: 1, chemistry: 1, cs: 1 }, targets: { maths: 15, physics: 14, chemistry: 14, cs: 16 }, memory: 1,
  sociability: 0.5, sportiness: 0.5, sports: ['gym', 'running'], businessDrive: 0.3, hobby: 'guitar',
  scroll: 0.5, games: 0.35, drinks: 0.35, masturbation: 0.35, obedience: 0.6, logs: 0.85, talk: 0.5, detail: 0.6, optimism: 0.1,
  weightKg: 70, heightCm: 178, startStrength: 0.25, startCardio: 0.3,
};
const person = (id: string, label: string, changes: Partial<Person>): Person => ({ ...base, ...changes, id, label });

export const PEOPLE: readonly Person[] = [
  person('disciplined', 'Disciplined', { french: 0, diligence: 0.85, foresight: 14, scroll: 0.2, games: 0.1, drinks: 0.12, masturbation: 0.15, bedHabit: 23 * 60, snooze: 3, obedience: 0.85, logs: 0.98, detail: 0.85, optimism: 0.03, sportiness: 0.65 }),
  person('irregular', 'Irregular', { french: 0.6, diligence: 0.45, snooze: 25, scroll: 0.6, sociability: 0.65, logs: 0.6, obedience: 0.4, hobby: 'drawing' }),
  person('procrastinator', 'Procrastinator', { french: 1, diligence: 0.4, foresight: 2, scroll: 0.85, games: 0.6, obedience: 0.45, snooze: 20, aptitude: { maths: 1.2, physics: 1.1, chemistry: 0.9, cs: 1.3 }, hobby: 'reading' }),
  person('overworker', 'Overworker', { french: 0.2, diligence: 0.98, foresight: 20, bedHabit: 25 * 60 + 10, wakeTarget: 6 * 60 + 30, sleepNeed: 8.6, sociability: 0.2, scroll: 0.2, games: 0.05, sportiness: 0.25, targets: { maths: 18, physics: 18, chemistry: 17, cs: 18 }, hobby: 'piano' }),
  person('night-owl', 'Night owl', { french: 0.9, bedHabit: 26 * 60, wakeTarget: 9 * 60 + 30, bedTarget: 25 * 60, snooze: 30, games: 0.7, scroll: 0.6, diligence: 0.5, hobby: 'music' }),
  person('athlete', 'Athlete', { french: 0.1, sportiness: 0.95, sports: ['football', 'gym', 'running', 'swimming'], bedHabit: 22 * 60 + 50, sleepNeed: 8.8, drinks: 0.15, startStrength: 0.45, startCardio: 0.6, weightKg: 76, heightCm: 183, diligence: 0.5 }),
  person('injured', 'Injured', { french: 0.75, sportiness: 0.9, sports: ['climbing', 'gym', 'cycling'], injured: { muscle: 'shoulders', days: 45 }, startStrength: 0.5, startCardio: 0.5, weightKg: 68 }),
  person('founder', 'Founder', { french: 0.5, businessDrive: 0.95, diligence: 0.38, foresight: 4, sociability: 0.45, sportiness: 0.35, aptitude: { maths: 0.95, physics: 0.8, chemistry: 0.75, cs: 1.25 }, hobby: 'podcasts' }),
  person('silent', 'Silent', { french: 0.5, logs: 0.15, talk: 0.15, detail: 0.3, obedience: 0.25, hobby: 'cooking' }),
  person('optimist', 'Optimist', { french: 0.35, optimism: 0.75, talk: 0.8, diligence: 0.42, sociability: 0.75, drinks: 0.5, hobby: 'dancing' }),
  person('bad-month', 'Bad month', { french: 0.8, badMonth: 60, sociability: 0.4, diligence: 0.55, hobby: 'photography' }),
  person('traveller', 'Traveller', { french: 0.4, trips: 7, sociability: 0.7, businessDrive: 0.45, sports: ['running', 'tennis', 'swimming'], hobby: 'photography' }),
];
