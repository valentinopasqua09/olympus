// Gate 3, part two: Zeus reads the messy texts of the virtual people, without ever seeing their real day.
import { beforeAll, describe, expect, it } from 'vitest';
import { PEOPLE } from '../../simlab/people.ts';
import { Reader } from '../../simlab/reader.ts';
import { emptyScore, scoreText, summary, type ReadingScore } from '../../simlab/score.ts';
import { seeds, type Group } from '../../simlab/seeds.ts';
import { simulate } from '../../simlab/window.ts';

const list = seeds((process.env.SIM_GROUP ?? 'training') as Group, Number(process.env.SIM_SEEDS ?? 1), undefined, process.env.SIM_DATE ?? 'manual');
const days = Number(process.env.SIM_DAYS ?? 90);
const all = emptyScore(), each = new Map<string, ReadingScore>();
beforeAll(() => {
  for (const p of PEOPLE) {
    const one = emptyScore(); each.set(p.id, one);
    for (const seed of list) {
      const reader = new Reader();
      for (const d of simulate(p, seed, '2026-09-01', days, reader).days) { const got = d.said && reader.read.get(d.said.day); if (d.said && got) for (const s of [one, all]) scoreText(s, d.said, got); }
    }
  }
  if (process.env.SIM_GROUP) console.log(`${process.env.SIM_GROUP} x${list.length} ${days} days:`, JSON.stringify(summary(all)));
}, 180_000);
const show = (what: string) => all.mistakes.filter((m) => m.includes(what)).slice(0, 3).join('\n');

describe('the targets', () => {
  it('there is enough to read, traps included', () => { const s = summary(all); expect(s.texts).toBeGreaterThan(days * list.length * 6); expect(s.trapTexts).toBeGreaterThan(s.texts / 20); });
  it('activities: F1 of 90% or more', () => { expect(summary(all).f1).toBeGreaterThanOrEqual(0.9); });
  it('for everyone, not only on average', () => { for (const [id, s] of each) expect(summary(s).f1, id).toBeGreaterThanOrEqual(0.85); });
  it('median time error of 15 minutes or less', () => { expect(summary(all).startError).toBeLessThanOrEqual(15); });
  it('never a false bad habit on a trap', () => { expect(summary(all).falseSlipsOnTraps, show('FALSE SLIP')).toBe(0); });
  it('almost never anywhere else: less than one in 5,000 texts', () => { expect(all.falseSlips, show('FALSE SLIP')).toBeLessThanOrEqual(Math.floor(all.texts / 5000)); });
  it('and Zeus is not blind: 9 real bad habits out of 10 are seen', () => { expect(summary(all).slipRecall).toBeGreaterThanOrEqual(0.9); });
  it('few questions', () => { expect(summary(all).questionsPerText).toBeLessThanOrEqual(2); });
  it('waking, going to bed, drinks, grades, money and mood: 95% right', () => { for (const [k, f] of Object.entries(all.facts)) if (f.said > 20) expect(f.right / f.said, k).toBeGreaterThanOrEqual(0.95); });
});
