// "The doctor said no sport for 2 weeks": a stop with an end, until I say I may start again.
import { describe, expect, it } from 'vitest';
import { Olympus } from '../../src/app/olympus.ts';
import { addDays, momentOf } from '../../src/core/day.ts';
import { row, rows } from '../../src/core/model/read.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';
import { conditionsFor } from '../../src/agents/zeus/conditions.ts';
import { gradeWith } from '../../src/agents/zeus/grade.ts';
import { planDay } from '../../src/agents/zeus/plan.ts';
import { Desk, TODAY } from './world.ts';

const read = (text: string) => understand([{ text, writtenAt: 1300 }], EMPTY_CONTEXT);
describe('what the doctor said', () => {
  it.each([['doctor said no sport for 2 weeks', null, 14], ['médecin: pas de sport pendant 10 jours', null, 10], ["le kiné m'a interdit la course pendant 1 mois", 'running', 30], ["no running for 3 weeks, doctor's orders", 'running', 21], ['arrêt de sport 2 semaines', null, 14], ['the physio said no climbing for a week', 'climbing', 7], ['ankle sprained, not allowed to do sport for three weeks', null, 21]])('%s', (text, sport, days) => { expect(read(text).stop).toEqual({ sport, days, weekday: null, date: null }); expect(read(text).blocks.filter((b) => b.activity === 'sport')).toEqual([]); });
  it('until a day', () => { expect(read('sprained my ankle, no sport until monday').stop).toMatchObject({ weekday: 1 }); expect(read("entorse, pas de sport jusqu'au 28").stop).toMatchObject({ date: 28 }); });
  it.each(["I haven't trained for 2 weeks", 'no gym for 2 weeks, so lazy', 'doctor today, then gym 1h', 'no tiktok for 2 weeks', 'the doctor told my dad to stop smoking for 2 weeks', 'gym 1h, no sport tomorrow'])('%s: no stop', (text) => { expect(read(text).stop).toBeUndefined(); });
  it('allowed again', () => { for (const t of ['doctor says I can run again', "le kiné dit que c'est bon je peux reprendre le sport", 'allowed to train again']) { expect(read(t).healed).toContain('sport'); expect(read(t).blocks.filter((b) => b.activity === 'sport')).toEqual([]); } for (const t of ["I can't run again before march", 'ran again 30 min']) expect(read(t).healed).not.toContain('sport'); });
});
it.each([['my back is killing me since the deadlifts', 'back'], ['mon dos me tue', 'back'], ['mon genou me tue', 'knee'], ['my shoulder is wrecked', 'shoulder']])('%s is a pain', (text, where) => { expect(read(text).pains).toEqual([where]); });
it('a hard sheet is not a pain', () => { const u = read('this maths sheet is killing me, 2h'); expect(u.pains).toEqual([]); expect(u.blocks).toMatchObject([{ subject: 'maths' }]); });
describe('Hercules obeys the doctor', () => {
  const life = (sport: string, back = false) => { const d = new Desk().usual(20).put('period', 'stop', { type: 'nosport', from: addDays(TODAY, -3), until: addDays(TODAY, 11), title: sport }); if (back) d.told(addDays(TODAY, -1), { healed: ['sport'] }); return d; };
  const sports = (d: Desk) => (planDay(d.world(), TODAY, 's').fields.blocks as { activity: string; sport: string | null }[]).filter((b) => b.activity === 'sport').map((b) => b.sport);
  it('no sport at all: rest, with the reason and the date', () => { const d = life(''); expect(sports(d)).toEqual([]); expect(conditionsFor(d.world(), TODAY).find((c) => c.code === 'doctor')).toMatchObject({ agent: 'hercules', kind: 'requireRest', rank: 1, why: 'Your doctor said no sport until 23/11.' }); });
  it('one sport: never that one, and the others stay', () => { for (const s of ['gym', 'running']) expect(sports(life(s))).not.toContain(s); expect(conditionsFor(life('running').world(), TODAY)).toContainEqual(expect.objectContaining({ kind: 'forbidTag', params: { tag: 'sport:running' } })); });
  it('until I say I may start again', () => { expect(life('', true).world().stops(TODAY)).toEqual([]); expect(conditionsFor(life('', true).world(), TODAY).some((c) => c.code === 'doctor')).toBe(false); });
  it('it is not a holiday: the classes stay', () => { const d = life('').put('classBlock', 'c', { weekday: 4, start: 540, end: 660, title: 'Maths', subject: 'maths' }); expect(d.world().period(TODAY)).toBeUndefined(); expect(d.world().classesOn(TODAY)).toHaveLength(1); });
  it('the sport planned that morning is no longer asked, and costs no point', () => {
    const line = (activity: string, sport: string | null, agent: string) => ({ agent, title: sport ?? 'Maths', activity, subject: sport ? null : 'maths', sport, start: 600, end: 660, weight: 50, rest: false, concepts: [], business: null, part: null, action: '', reason: '' });
    const grade = (stop: string | null) => { const d = new Desk().usual(20); if (stop !== null) d.put('period', 'stop', { type: 'nosport', from: TODAY, until: addDays(TODAY, 10), title: stop }); const w = d.world(), plan = { day: TODAY, blocks: [line('study', null, 'job'), line('sport', 'gym', 'hercules')], advice: [] } as never; return gradeWith(w, plan, { slips: {}, wake: null, bed: null, blocks: [{ activity: 'study', subject: 'maths', sport: null, start: 600, end: 660 }] }); };
    expect(grade('').value).toBe(20); expect(grade('gym').value).toBe(20); expect(grade(null).value).toBeLessThan(18); expect(grade('running').value).toBe(grade(null).value); expect(grade('').steps.some((s) => s.agent === 'hercules')).toBe(false);
  });
  it('told, corrected, gone', () => {
    const a = new Olympus(), at = (m: number) => ({ now: momentOf(TODAY, m, 'Europe/Paris'), tz: 'Europe/Paris' }); a.tell(TODAY, 'doctor said no sport for 2 weeks', at(1300)); expect(row(a.state, 'period', `${TODAY}/nosport`)).toMatchObject({ type: 'nosport', from: TODAY, until: addDays(TODAY, 14) });
    a.rewrite(TODAY, rows(a.state, 'dayText')[0]!.key, 'doctor today', at(1310)); expect(rows(a.state, 'period')).toEqual([]);
  });
});
