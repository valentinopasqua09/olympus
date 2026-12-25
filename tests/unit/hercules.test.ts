// The body: which muscles worked, how fit I am, and what must never be advised.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bodyOf, musclesOf, oneRepMax, performances, raceTime } from '../../src/agents/hercules/body.ts';
import { health, hercules, nextLift, options, painful } from '../../src/agents/hercules/hercules.ts';
import { hormoneIndex, WARNING } from '../../src/agents/hercules/index.ts';
import type { Muscle } from '../../src/agents/hercules/sports.ts';
import { conditionsFor } from '../../src/agents/zeus/conditions.ts';
import { ago, Desk } from './world.ts';

/** 40 sessions: what must be among the most worked muscles, and what must hardly work. Written from anatomy, before looking at the table.
 * One line was wrong and was corrected: boxers do work their calves (footwork, rope). */
const SESSIONS: [sport: string, details: Record<string, string>, works: Muscle[], not: Muscle[]][] = [
  ['gym', { exercise: 'bench press' }, ['chest', 'triceps'], ['thighs', 'calves']], ['gym', { exercise: 'squat' }, ['thighs', 'glutes'], ['chest', 'biceps']], ['gym', { exercise: 'deadlift' }, ['lower back', 'hamstrings', 'glutes'], ['chest', 'triceps']],
  ['gym', { exercise: 'pull up' }, ['back', 'biceps'], ['thighs', 'chest']], ['gym', { exercise: 'overhead press' }, ['shoulders', 'triceps'], ['thighs', 'biceps']], ['gym', { exercise: 'row' }, ['back', 'biceps'], ['chest', 'calves']],
  ['gym', { exercise: 'curl' }, ['biceps'], ['chest', 'thighs', 'triceps']], ['gym', { exercise: 'dips' }, ['triceps', 'chest'], ['thighs', 'back']], ['gym', { exercise: 'push up' }, ['chest', 'triceps'], ['thighs', 'biceps']], ['gym', { exercise: 'lunge' }, ['thighs', 'glutes'], ['chest', 'biceps']],
  ['gym', { exercise: 'leg press' }, ['thighs', 'glutes'], ['chest', 'back']], ['gym', { exercise: 'hip thrust' }, ['glutes', 'hamstrings'], ['chest', 'biceps']], ['gym', { exercise: 'plank' }, ['abs'], ['calves', 'biceps']], ['gym', { exercise: 'lat pulldown' }, ['back', 'biceps'], ['thighs', 'chest']],
  ['gym', { session: 'push' }, ['chest', 'shoulders', 'triceps'], ['thighs', 'biceps']], ['gym', { session: 'pull' }, ['back', 'biceps'], ['chest', 'thighs']], ['gym', { session: 'legs' }, ['thighs', 'glutes', 'hamstrings'], ['chest', 'biceps']], ['gym', { session: 'upper' }, ['chest', 'back'], ['thighs', 'calves']], ['gym', { session: 'lower' }, ['thighs', 'glutes'], ['chest', 'biceps']],
  ['gym', { muscles: 'chest, biceps' }, ['chest', 'biceps'], ['thighs', 'back']], ['running', {}, ['calves', 'thighs'], ['chest', 'biceps']], ['cycling', {}, ['thighs'], ['chest', 'biceps']], ['swimming', {}, ['back', 'shoulders'], ['calves']], ['climbing', {}, ['forearms', 'back'], ['chest', 'calves']],
  ['football', {}, ['thighs', 'calves'], ['chest', 'biceps']], ['basketball', {}, ['thighs', 'calves'], ['biceps']], ['rowing', {}, ['back', 'thighs'], ['chest']], ['tennis', {}, ['shoulders', 'forearms'], ['chest']], ['boxing', {}, ['shoulders'], ['hamstrings', 'biceps']], ['judo', {}, ['back', 'forearms'], ['calves']],
  ['kayaking', {}, ['back', 'shoulders'], ['thighs', 'calves']], ['skiing', {}, ['thighs', 'glutes'], ['chest', 'biceps']], ['jump rope', {}, ['calves'], ['chest', 'back']], ['hiking', {}, ['thighs', 'calves', 'glutes'], ['chest', 'biceps']], ['surfing', {}, ['shoulders', 'back'], ['biceps', 'hamstrings']],
  ['gymnastics', {}, ['shoulders', 'abs'], ['calves']], ['archery', {}, ['back', 'shoulders'], ['thighs', 'calves']], ['volleyball', {}, ['shoulders', 'thighs'], ['biceps']], ['skateboarding', {}, ['thighs', 'calves'], ['chest', 'biceps']], ['core', {}, ['abs'], ['calves', 'biceps']],
];
describe('muscles', () => {
  it('40 sessions work the muscles they should', () => {
    expect(SESSIONS.length).toBe(40); const wrong: string[] = [];
    for (const [sport, details, works, not] of SESSIONS) {
      const m = musclesOf(sport, details), most = Math.max(...Object.values(m)), name = `${sport} ${Object.values(details).join(' ')}`;
      for (const x of works) if (m[x] < 0.5 * most || m[x] < 0.3) wrong.push(`${name}: ${x} only ${m[x]}`);
      for (const x of not) if (m[x] > 0.4) wrong.push(`${name}: ${x} is ${m[x]}`);
    }
    expect(wrong).toEqual([]);
  });
});
describe('numbers', () => {
  it('a speed is brought back to a distance people really do in that sport', () => { const d = new Desk().me().told(ago(1)).block(ago(1), 'sport', 600, { minutes: 30, sport: 'swimming', details: { km: '1' } }); expect(performances(d.world()).get('swimming speed')![0]!.value).toBeCloseTo(2); });
  it('estimated max and race time', () => {
    expect(oneRepMax(100, 1)).toBe(100); expect(oneRepMax(100, 10)).toBeCloseTo(133.3, 1); expect(oneRepMax(100, 20)).toBeNull(); expect(oneRepMax(0, 5)).toBeNull();
    expect(raceTime(50, 10, 21.1) / 60).toBeCloseTo(1.838, 2); // 10 km in 50:00 is a half marathon in about 1:50
  });
  it('the next lift is a small step', () => {
    const at = (kg: number, reps: number) => nextLift(new Desk().me().told(ago(3)).block(ago(3), 'sport', 1000, { sport: 'gym', details: { exercise: 'squat', kg: String(kg), reps: String(reps), sets: '3' } }).world(), 'squat')!;
    expect(at(60, 8)).toMatchObject({ kg: 60, reps: 9 }); expect(at(60, 10).kg).toBeGreaterThan(60); expect(at(60, 10).kg).toBeLessThanOrEqual(63); expect(at(20, 10).kg).toBeLessThanOrEqual(22.5);
  });
});
describe('what Hercules never does', () => {
  it('never says a painful muscle is forgotten, nor that anything is forgotten after three days', () => {
    const says = (days: number, pains: string[]) => { const d = new Desk().me().put('mySport', 'cycling', { sport: 'cycling' }); for (let i = days; i >= 1; i--) { d.told(ago(i), { pains: i <= 3 ? pains : [] }); if (i % 2) d.block(ago(i), 'sport', 1080, { sport: 'cycling', minutes: 45, effort: 5 }); } return hercules.assess(d.world(), { from: ago(6), until: ago(1) }, 's').advice; };
    const calm = says(29, []); expect(calm).toMatch(/^Forgotten: /);
    let same = 0; for (const where of ['shoulder', 'back', 'elbow', 'neck', 'wrist', 'hip', 'knee']) { const sore = says(29, [where]); for (const m of painful(new Desk().usual(3).told(ago(1), { pains: [where] }).world()).muscles) { expect(sore, where).not.toMatch(new RegExp(`(: |and )${m}\\b`)); if (new RegExp(`(: |and )${m}\\b`).test(calm)) same++; } }
    expect(same).toBeGreaterThan(0); // at least one of them was named before it hurt
    expect(says(3, [])).not.toMatch(/Forgotten/);
  });
  const muscle = (o: { tags: string[] }) => o.tags.filter((t) => t.startsWith('muscle:')).map((t) => t.slice(7));
  it('nothing heavy on what worked hard yesterday', () => {
    const d = new Desk().usual(30).put('mySport', 'swimming', { sport: 'swimming' }); d.block(ago(1), 'sport', 1080, { sport: 'gym', minutes: 75, effort: 8, details: { session: 'legs' } });
    const best = options(d.world()).sort((a, b) => b.gain - a.gain)[0]!; expect(best.muscles.thighs ?? 0).toBeLessThan(0.6);
    for (const p of hercules.propose(d.world(), [], 's')) if (p.what.sport === 'gym') expect(['legs', 'lower']).not.toContain(p.what.action);
  });
  it('five training days out of six: the next one is rest, even for muscles that did nothing', () => {
    const train = (days: number[]) => { const d = new Desk().usual(30).put('mySport', 'swimming', { sport: 'swimming' }).put('mySport', 'cycling', { sport: 'cycling' }); for (const i of days) d.told(ago(i)).block(ago(i), 'sport', 1080, { sport: 'cycling', minutes: 60, effort: 5 }); return hercules.propose(d.world(), [], 's').filter((p) => p.what.activity === 'sport').length; };
    expect(train([10])).toBeGreaterThan(0); expect(train([1, 2, 3, 4, 5])).toBe(0);
  });
  it('never the same gym session two days in a row, even a short one', () => {
    const d = new Desk().usual(20); d.told(ago(1)).block(ago(1), 'sport', 1000, { sport: 'gym', minutes: 25, details: { session: 'full body' } }); const w = d.world();
    expect(options(w).some((o) => o.session === 'full body')).toBe(true); for (const p of hercules.propose(w, [], 's')) expect(p.id).not.toBe('hercules/gym/full body');
  });
  it('yesterday is not told yet: the session Zeus asked for is not asked again', () => {
    const line = (action: string) => ({ start: 1000, end: 1060, agent: 'hercules' as const, title: `Gym, ${action}`, activity: 'sport' as const, subject: null, sport: 'gym', business: null, part: null, action, concepts: [], weight: 30, rest: false });
    const life = (action: string | null, told = false) => { const d = new Desk().me().put('mySport', 'gym', { sport: 'gym' }); for (let i = 20; i >= 2; i--) d.told(ago(i)); if (action) d.put('plan', ago(1), { day: ago(1), madeAt: 0, blocks: [line(action)], advice: [], conditions: [] }); if (told) d.told(ago(1)); return hercules.propose(d.world(), [], 's').map((p) => p.what.action); };
    expect(life(null)).toContain('full body'); expect(life('full body')).not.toContain('full body'); expect(life('full body')).not.toContain('legs'); expect(life('push')).not.toContain('push'); expect(life('push')).toContain('legs');
    expect(life('full body', true), 'told, and not done: it can be asked again').toContain('full body');
  });
  it('pain: that place rests, and a doctor is named', () => {
    const d = new Desk().usual(30); d.told(ago(1), { pains: ['knee'] }); const w = d.world(), c = conditionsFor(w);
    expect(c.some((x) => x.kind === 'forbidTag' && x.params.tag === 'muscle:thighs')).toBe(true); expect(c.find((x) => x.code === 'pain')!.why).toMatch(/doctor/i);
    for (const p of hercules.propose(w, c, 's')) expect(muscle(p)).not.toContain('thighs');
  });
  it('ill: rest only', () => {
    const d = new Desk().usual(30); d.told(ago(1), { sick: true }); const w = d.world();
    for (const p of hercules.propose(w, conditionsFor(w), 's')) expect(p.what.rest).toBe(true);
  });
  it('too many bad habits: the one that comes back most is named, with its number of these 7 days, and one step', () => {
    const d = new Desk().usual(30); for (let i = 1; i <= 7; i++) d.told(ago(i), { slips: i <= 5 ? { scrolling: 1, ...(i <= 2 ? { 'video-games': 1 } : {}) } : {} }); for (let i = 8; i <= 13; i++) d.told(ago(i), { slips: { 'video-games': 3 } });
    for (const i of [1, 3, 5]) d.block(ago(i), 'sport', 700, { sport: 'running', minutes: 40, effort: 5 });
    const first = health(d.world()).first; expect(first).toEqual({ code: 'habits', text: 'Scrolling: 5 times in 7 days. Cut one.' });
  });
  it('close to bedtime, Hercules speaks of tomorrow', () => {
    const d = new Desk(); for (let i = 1; i <= 14; i++) d.told(ago(i)); const said = (minute: number) => health(d.world(minute)).first;
    expect(said(600)).toEqual({ code: 'training', text: 'No session in 7 days. Move today.' }); expect(said(1385).text).toBe('No session in 7 days. Move tomorrow.');
  });
  it('the same week told twice is not a jump, even in my first days; and silence never is', () => {
    const life = (first: number, last: number) => { const d = new Desk().me(); for (let i = first; i >= last; i--) { d.told(ago(i)); if (i % 2) d.block(ago(i), 'sport', 1080, { minutes: 75, sport: 'climbing' }); } return d.world(); };
    for (const first of [8, 9, 10, 11, 12, 13, 14, 16]) { const w = life(first, 1); expect(bodyOf(w).jump, `day ${first}`).toBeLessThan(1.5); expect(conditionsFor(w).some((x) => x.code === 'load-jump'), `day ${first}`).toBe(false); }
    // Two days told, then nine days of nothing: nobody says that I train too much.
    for (const last of [5, 8, 10]) { const w = life(last + 2, last); expect(bodyOf(w).jump, `silent for ${last}`).toBeLessThan(1.6); expect(conditionsFor(w).some((x) => x.code === 'load-jump'), `silent for ${last}`).toBe(false); }
  });
  it('a sudden jump of training is cut', () => {
    const d = new Desk().usual(50); for (let i = 1; i <= 6; i++) d.block(ago(i), 'sport', 700, { sport: 'running', minutes: 110, effort: 8 });
    const w = d.world(); expect(bodyOf(w).jump).toBeGreaterThan(1.6); expect(conditionsFor(w).some((x) => x.code === 'load-jump' && x.params.minutes === 40)).toBe(true); expect(['load-jump', 'fatigue']).toContain(health(w).first.code);
  });
  it('never a word about drugs, hormones to take, or a crash diet', () => {
    const d = new Desk().usual(40), w = d.world(), text = [hercules.assess(w, { from: ago(7), until: ago(1) }, 's').advice, health(w).first.text, ...conditionsFor(w).map((c) => c.why)].join(' ');
    expect(text).not.toMatch(/steroid|testosterone booster|inject|pill|fasting|crash diet/i);
  });
});
describe('the test estimate', () => {
  const life = (sleep: number, food: number, drinks: number, sport: boolean) => { const d = new Desk().me(); for (let i = 40; i >= 1; i--) { d.told(ago(i), { wake: 450, bed: Math.round(1440 + 450 - sleep * 60) }); d.put('healthDay', ago(i), { day: ago(i), food, protein: 'ok', drinks }); if (sport && i % 2) d.block(ago(i), 'sport', 1000, { sport: 'gym', effort: 7 }); } return hormoneIndex(d.world())!; };
  it('goes up with sleep, food and training, down with alcohol', async () => {
    await fc.assert(fc.property(fc.double({ min: 4.5, max: 7.5, noNaN: true }), fc.integer({ min: 1, max: 4 }), fc.integer({ min: 0, max: 3 }), fc.boolean(), (sleep, food, drinks, sport) => {
      const now = life(sleep, food, drinks, sport).value;
      expect(life(sleep + 1, food, drinks, sport).value).toBeGreaterThanOrEqual(now); expect(life(sleep, food + 1, drinks, sport).value).toBeGreaterThanOrEqual(now); expect(life(sleep, food, drinks + 1, sport).value).toBeLessThanOrEqual(now); expect(life(sleep, food, drinks, true).value).toBeGreaterThanOrEqual(now);
    }), { numRuns: 25 });
  });
  it('always says that it is not a blood test', () => {
    expect(life(7, 3, 0, true).warning).toBe(WARNING); expect(WARNING).toMatch(/not a blood test/i);
    const line = hercules.assess(new Desk().usual(40).put('healthDay', ago(2), { day: ago(2), food: 3, protein: 'ok', drinks: 0 }).put('healthDay', ago(3), { day: ago(3), food: 4, protein: 'ok', drinks: 0 }).world(), { from: ago(7), until: ago(1) }, 's').evidence.find((e) => /test estimate/i.test(e.label)); expect(line?.label).toMatch(/not a blood test/i);
  });
});
