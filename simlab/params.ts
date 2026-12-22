// How the virtual human works. Every number says where it comes from: a source, or "assumption".
// None of these formulas may be copied by the app's agents (see DECISIONS.md D17).
interface Param { value: number; why: string }
const p = (value: number, why: string): Param => ({ value, why });
const guess = 'assumption';

export const PARAMS = {
  // sleep
  sleepNeedTeen: p(9, 'middle of 8-10 h, https://pubmed.ncbi.nlm.nih.gov/29073412/'),
  sleepNeedAdult: p(8, 'middle of 7-9 h, https://pubmed.ncbi.nlm.nih.gov/29073412/'),
  sleepDebtMemory: p(0.8, guess), // share of yesterday's debt that remains
  sleepDebtMaxHours: p(9, guess),
  // memory: sum of power-law traces, then a logistic. The app uses a single stability per concept instead.
  forgettingPower: p(0.45, 'power-law forgetting, doi 10.1111/j.1467-9280.1991.tb00174.x; the exponent itself is an assumption'),
  recallThreshold: p(-0.55, guess),
  recallSpread: p(0.45, guess),
  classUnderstanding: p(0.27, guess),
  hoursPerConcept: p(1.9, guess),
  hoursDifficultyGrowth: p(0.27, guess),
  homeworkDifficulty: p(0.16, guess),
  homeworkLuck: p(0.27, guess),
  examNoise: p(0.055, guess),
  examHardness: p(1.15, guess),
  examFloor: p(0.07, guess),
  // body
  muscleRecoveryHours: p(20, 'mostly recovered after 24-48 h, https://pubmed.ncbi.nlm.nih.gov/28965198/'),
  strengthGain: p(0.0052, guess),
  strengthHoldDays: p(21, 'strength kept up to 3 weeks, https://pubmed.ncbi.nlm.nih.gov/23529287/'),
  strengthLossPerDay: p(0.0045, 'about 14.5% over a mean of 7 weeks, https://pubmed.ncbi.nlm.nih.gov/23529287/'),
  cardioGain: p(0.02, guess),
  cardioLossPerDay: p(0.007, guess),
  illnessPerYear: p(2.4, guess),
  injuryPerYearAtNormalLoad: p(0.35, guess),
  hormoneLossShortSleep: p(0.125, '10-15% after a week at 5 h, https://pubmed.ncbi.nlm.nih.gov/21632481/'),
  hormoneLossPerDrink: p(0.012, guess),
  // mood and will
  moodInertia: p(0.62, guess),
  moodNoise: p(0.16, guess),
  stressInertia: p(0.8, guess),
  trustSpeed: p(0.06, guess),
  adviceBase: p(2.2, 'a clear plan of when and what to do has a medium effect (d = 0.65, odds x3.2) for an average person, doi 10.1016/S0065-2601(06)38002-1; how it splits with priority is an assumption'),
  advicePriority: p(0.35, guess),
  slipTiredness: p(1.1, guess),
  slipStress: p(0.8, guess),
  slipEvening: p(0.9, guess),
  // business
  goodIdeaShare: p(0.35, guess),
  awarenessLossPerDay: p(0.03, guess),
} as const satisfies Record<string, Param>;

type Values = { readonly [K in keyof typeof PARAMS]: number };
export const P = Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, v.value])) as Values;
