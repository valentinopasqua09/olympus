// Muscles, heart, sleep debt, illness, injury. Strength and cardio are hidden: the app only sees performances.
import { P } from './params.ts';
import type { Person } from './people.ts';
import { clamp, type Rng } from './rng.ts';

export const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'lower back', 'glutes', 'thighs', 'hamstrings', 'calves'] as const;
type Work = Partial<Record<(typeof MUSCLES)[number], number>>;
export interface SimSport { minutes: number; effort: number; cardio: number; work: Work; sessions?: Record<string, Work> }
const all = (n: number): Work => Object.fromEntries(MUSCLES.map((m) => [m, n]));

export const SPORTS: Record<string, SimSport> = {
  gym: { minutes: 70, effort: 7, cardio: 0.15, work: {}, sessions: {
    push: { chest: 1, shoulders: 0.7, triceps: 0.8 }, pull: { back: 1, biceps: 0.9, forearms: 0.5, 'lower back': 0.3 },
    legs: { thighs: 1, glutes: 0.9, hamstrings: 0.8, calves: 0.5, 'lower back': 0.3 }, 'full body': { ...all(0.45), thighs: 0.6, chest: 0.6, back: 0.6 },
  } },
  running: { minutes: 42, effort: 6, cardio: 1, work: { calves: 0.6, thighs: 0.5, hamstrings: 0.4, glutes: 0.3 } },
  swimming: { minutes: 50, effort: 6, cardio: 0.9, work: { back: 0.6, shoulders: 0.6, chest: 0.3, triceps: 0.3, abs: 0.3 } },
  football: { minutes: 85, effort: 7, cardio: 0.85, work: { thighs: 0.6, calves: 0.6, hamstrings: 0.6, glutes: 0.4, abs: 0.2 } },
  climbing: { minutes: 95, effort: 6, cardio: 0.35, work: { forearms: 1, back: 0.8, biceps: 0.6, shoulders: 0.4, abs: 0.4 } },
  tennis: { minutes: 75, effort: 6, cardio: 0.7, work: { shoulders: 0.5, forearms: 0.5, thighs: 0.4, calves: 0.4 } },
  cycling: { minutes: 75, effort: 5, cardio: 0.95, work: { thighs: 0.8, glutes: 0.5, calves: 0.4 } },
};

export class Body {
  readonly strength = new Map<string, number>();
  readonly fatigue = new Map<string, number>();
  readonly lastWorked = new Map<string, number>();
  cardio: number; sleepDebt = 1; weight: number; hormone = 1;
  sick = 0; injury: { muscle: string; days: number } | null;
  #recentLoad = 0; #usualLoad: number; #sleep7: number; #drinks7 = 0;
  readonly #person: Person;

  constructor(person: Person) {
    this.#person = person;
    for (const m of MUSCLES) { this.strength.set(m, person.startStrength); this.fatigue.set(m, 0); this.lastWorked.set(m, 0); }
    this.cardio = person.startCardio; this.weight = person.weightKg;
    this.injury = person.injured ? { ...person.injured } : null;
    this.#usualLoad = 120 + person.sportiness * 260; this.#sleep7 = person.sleepNeed;
  }

  /** 0 = destroyed, 1 = fresh. */
  freshness(work: Work): number {
    let sum = 0, weight = 0;
    for (const [m, w] of Object.entries(work)) { sum += w * (this.fatigue.get(m) ?? 0); weight += w; }
    return clamp(1 - (weight ? sum / weight : 0));
  }
  hurts(work: Work): boolean { return this.injury !== null && (work[this.injury.muscle as keyof Work] ?? 0) > 0.25; }

  /** Returns how well the session went, 0-1. */
  train(sport: string, session: string, minutes: number, effort: number, day: number, rng: Rng): number {
    const s = SPORTS[sport]!;
    const work = s.sessions?.[session] ?? s.work;
    const quality = clamp((0.35 + 0.65 * this.freshness(work)) * (1 - 0.05 * this.sleepDebt) + rng.normal(0, 0.06), 0.1, 1);
    const dose = (minutes / 60) * (effort / 7);
    for (const [m, w] of Object.entries(work)) {
      const tired = this.fatigue.get(m)!;
      const strength = this.strength.get(m)!;
      // Training a tired muscle gives little and tires a lot.
      this.strength.set(m, clamp(strength + P.strengthGain * w * dose * quality * (1 - strength) * (1 - 0.8 * tired) * (1 - 0.05 * this.sleepDebt)));
      this.fatigue.set(m, clamp(tired + 0.62 * w * dose, 0, 1.3));
      this.lastWorked.set(m, day);
    }
    this.cardio = clamp(this.cardio + P.cardioGain * s.cardio * dose * quality * (1 - this.cardio));
    this.#recentLoad += minutes * effort;
    return quality;
  }

  /** Night: recovery, wear, bad luck. */
  night(day: number, sleepHours: number, drinks: number, rng: Rng): void {
    const slower = 1 + 0.06 * this.sleepDebt + (this.sick ? 0.4 : 0);
    for (const m of MUSCLES) {
      this.fatigue.set(m, this.fatigue.get(m)! * Math.exp(-24 / (P.muscleRecoveryHours * slower)));
      if (day - this.lastWorked.get(m)! > P.strengthHoldDays) this.strength.set(m, this.strength.get(m)! * (1 - P.strengthLossPerDay));
    }
    this.cardio *= 1 - P.cardioLossPerDay;
    this.sleepDebt = clamp(this.sleepDebt * P.sleepDebtMemory + (this.#person.sleepNeed - sleepHours) * 0.5, 0, P.sleepDebtMaxHours);
    this.#sleep7 += (sleepHours - this.#sleep7) / 7;
    this.#drinks7 += (drinks - this.#drinks7) / 7;
    this.hormone = 1 - P.hormoneLossShortSleep * clamp((this.#person.sleepNeed - this.#sleep7) / 3) - P.hormoneLossPerDrink * this.#drinks7 + rng.normal(0, 0.012);
    this.weight += (this.#person.weightKg - this.weight) * 0.004 + rng.normal(0, 0.09);

    const spike = this.#recentLoad / 7 / Math.max(20, this.#usualLoad);
    this.#usualLoad += (this.#recentLoad / 7 - this.#usualLoad) / 28;
    this.#recentLoad *= 6 / 7;
    if (this.sick > 0) this.sick--;
    else if (rng.chance((P.illnessPerYear / 365) * (1 + 0.16 * this.sleepDebt))) this.sick = rng.int(3, 7);
    if (this.injury) { if (--this.injury.days <= 0) this.injury = null; }
    else if (this.#recentLoad > 300 && rng.chance((P.injuryPerYearAtNormalLoad / 365) * Math.max(0.5, spike) ** 2.5)) this.injury = { muscle: rng.pick(MUSCLES), days: rng.int(7, 28) };
  }
}
