// Gate 4: Zeus on whole lives. Every day: some lives, no absurd advice, no order forgotten. At a gate (OLYMPUS_GATE=1): all lives, all rivals.
import { beforeAll, describe, expect, it } from 'vitest';
import { RULES } from '../../simlab/absurd.ts';
import { readdirSync } from 'node:fs';
import { everyone, joinLives, jobsFor, keep, RIVALS, score, type Score } from '../../simlab/compare.ts';
import { PEOPLE } from '../../simlab/people.ts';
import { seeds, type Group } from '../../simlab/seeds.ts';

const env = process.env, big = env.OLYMPUS_GATE === '1' || env.ZEUS_FULL === '1', group = seeds((env.SIM_GROUP ?? 'training') as Group, big ? Number(env.SIM_SEEDS ?? 3) : 1, undefined, env.SIM_DATE ?? 'manual'), days = big ? Number(env.SIM_DAYS ?? 200) : 50;
const people = big ? PEOPLE.map((p) => p.id) : ['irregular', 'silent', 'traveller', 'bad-month'];
const engine = new URL('../../simlab/compare.ts', import.meta.url).href;
let s: Score;
// SIM_PARTS: the lives were played by several machines (scripts/lives.ts), and are judged here together.
beforeAll(async () => { const jobs = jobsFor(people, group, big ? [...RIVALS, 'dice'] : ['none', 'zeus'], days, true), parts = env.SIM_PARTS; s = score(parts ? joinLives(readdirSync(parts).filter((f) => /^lives-.*\.bin$/.test(f)).map((f) => `${parts}/${f}`), jobs) : await everyone(jobs, engine)); if (big) keep(env.SIM_GROUP ?? 'training', group.length, days, s); }, 12 * 3_600_000 /* only stops a frozen run: a Mac that sleeps counts its sleep too */);

describe('Zeus on whole lives', () => {
  it('at least 40 written rules, no absurd advice', () => { expect(RULES.length).toBeGreaterThanOrEqual(40); expect(s.checks).toBeGreaterThan(20_000); expect(s.faults.map((f) => `${f.person} ${f.day} rule ${f.rule}: ${f.detail}`)).toEqual([]); });
  it('every order of Zeus is followed', () => { expect(s.orders).toBeGreaterThan(20); expect(s.broken).toEqual([]); });
  it('a plan takes less than 300 ms on average', () => { expect(s.plan.ms).toBeLessThan(300); });
  it.runIf(big)('beats the three rivals, with the same luck', () => { for (const w of ['none', 'equal', 'deadline'] as const) expect(s.versus[w]!.low, `${w}: ${JSON.stringify(s.versus[w])}`).toBeGreaterThan(0); });
  it.runIf(big)('Hercules follows the hidden body, and his plan beats dice without more injuries', () => { expect(s.fitness).toBeGreaterThan(0.6); expect(s.versus.dice!.bodyLow, JSON.stringify(s.versus.dice)).toBeGreaterThan(0); expect(s.versus.dice!.hurt).toBeLessThan(2); expect(s.versus.none!.hurt).toBeLessThan(3); });
  it.runIf(big)('work time is wrong by 25% at most after 20 logs in a subject (median)', () => { expect(s.work.count).toBeGreaterThan(50); expect(s.work.error).toBeLessThanOrEqual(0.25); });
  // How good the choices are is judged alone, by scripts/right-subject.ts (D146). Here: they were measured.
  it.runIf(big)('the choice of the subject is measured, for its own check', () => { expect(s.right.count).toBeGreaterThan(500); expect(s.right.same).toBeGreaterThan(0); expect(s.right.wide).toBeGreaterThan(0); });
  it.runIf(env.OLYMPUS_GATE === '1')('the grade is fair, and the range of an exam holds the real grade 70 to 90% of the time', () => { expect(s.fair).toBeGreaterThanOrEqual(0.8); expect(s.exams.inside).toBeGreaterThanOrEqual(0.7); expect(s.exams.inside).toBeLessThanOrEqual(0.9); });
  it.runIf(big)('nobody sleeps less or feels worse', () => { for (const h of s.harmed) { expect(h.sleep, h.person).toBeGreaterThan(-0.1); expect(h.mood, h.person).toBeGreaterThan(-0.1); } });
});
