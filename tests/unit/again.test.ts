// "Better now" ends an illness, and a gym session planned before I told yesterday's same one is dropped.
import { describe, expect, it } from 'vitest';
import { twiceInARow } from '../../src/agents/hercules/hercules.ts';
import { conditionsFor, lightDay } from '../../src/agents/zeus/conditions.ts';
import { Olympus, type At } from '../../src/app/olympus.ts';
import { addDays, momentOf } from '../../src/core/day.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';
import { ago, Desk, TODAY, TZ } from './world.ts';

const read = (text: string) => understand([{ text, writtenAt: 1300 }], EMPTY_CONTEXT), at = (minute: number): At => ({ now: momentOf(TODAY, minute, TZ), tz: TZ });
describe('well again', () => {
  it.each(['better now', 'feeling much better, maths 1h', 'je vais mieux', 'ça va mieux', 'plus malade!', 'the flu is gone, back to work 2h', 'not sick anymore', 'guéri, 30 min de vélo'])('%s', (t) => { const u = read(t); expect(u.healed).toContain('well'); expect(u.sick).toBe(false); expect(u.unknown).toEqual([]); });
  it.each(['knee better now', 'hope I feel better tomorrow', 'felt better than yesterday', 'still not feeling better', 'maths went better today', 'maths 1h'])('%s says nothing about it', (t) => { expect(read(t).healed).not.toContain('well'); });
  it('still ill', () => { for (const t of ['malade', 'better now but still a fever', "j'ai la crève"]) expect(read(t).sick).toBe(true); });
  it('the day after: ill, unless I say I am better; then the restart is gentle', () => {
    const ill = new Desk().usual(20).told(ago(1), { sick: true }), codes = (d: Desk) => conditionsFor(d.world(), TODAY).map((c) => c.code);
    expect(lightDay(ill.world(), TODAY)).toBe('sick'); expect(codes(ill)).toContain('sick/rest');
    const better = new Desk().usual(20).told(ago(1), { sick: true }).told(TODAY, { told: false, healed: ['well'] }), said = conditionsFor(better.world(), TODAY).find((c) => c.code === 'sick/easy'); expect(lightDay(better.world(), TODAY)).toBe(null); expect(codes(better)).not.toContain('sick/rest'); expect(said?.why).toMatch(/^You were ill/);
    const same = new Desk().usual(20).told(ago(1), { sick: true, healed: ['well'] }); expect(lightDay(same.world(), TODAY)).toBe(null);
  });
  it('in the app, the plan changes as soon as I say it', () => { let n = 0; const app = new Olympus(new Desk().usual(20).told(ago(1), { sick: true }).state, () => `e${n++}`, 'mac'), plan = () => app.world(at(700)).plans.get(TODAY)!; app.open(at(480)); expect(plan().light).toBe(true); app.tell(TODAY, 'better now', at(600)); expect(plan().light).toBe(false); expect(plan().changed).toBe('your body comes first'); });
});
describe('the same gym session, planned without knowing yesterday', () => {
  const pulled = new Desk().usual(20).told(ago(1)).block(ago(1), 'sport', 1080, { minutes: 60, sport: 'gym', details: { session: 'pull' } }), legs = new Desk().usual(20).told(ago(1)).block(ago(1), 'sport', 1080, { minutes: 60, sport: 'gym', details: { session: 'legs' } });
  it('is recognised', () => { const w = pulled.world(); expect(twiceInARow(w, 'gym', 'pull')).toBe(true); expect(twiceInARow(w, 'gym', 'push')).toBe(false); expect(twiceInARow(w, 'running', '')).toBe(false); expect(twiceInARow(legs.world(), 'gym', 'legs')).toBe(true); });
  it('goes away from the plan, even when its hour has passed', () => {
    let n = 0; const d = new Desk().usual(20); for (const i of [2, 3]) d.block(ago(i), 'sport', 1080, { minutes: 60, sport: 'running' }); /* a full week: no other session takes its place */ const app = new Olympus(d.state, () => `e${n++}`, 'mac'); app.open(at(300));
    const given = app.world(at(300)).plans.get(TODAY)!, model = given.blocks[0]!; app.form([{ kind: 'plan', key: TODAY, fields: { blocks: [{ ...model, activity: 'sport', agent: 'hercules', sport: 'gym', action: 'pull', subject: null, concepts: [], business: null, title: 'Gym, pull', start: 510, end: 540, rest: false }, ...given.blocks.filter((b) => b.start >= 600)] } } as never], at(301));
    app.tell(addDays(TODAY, -1), 'pull day from 18 to 19, row 3x8 50 kg', at(570)); app.seal(addDays(TODAY, -1), at(571));
    const now = app.world(at(572)).plans.get(TODAY)!; expect(now.changed).toBe('it follows what you did yesterday'); expect(now.blocks.filter((b) => b.sport === 'gym' && b.action === 'pull')).toEqual([]);
  });
});
describe('sent while it happens', () => {
  const now = (text: string, writtenAt: number) => understand([{ text, writtenAt }], EMPTY_CONTEXT);
  it.each([['going to the gym now, back at 7', 1020], ['about to start 2h of maths', 840], ['je pars en cours', 470], ['off to the library, maths 2h', 900], ['je file à la salle', 1000]] as const)('%s: it begins, it is not done', (t, m) => { expect(now(t, m).blocks).toEqual([]); });
  it('told in the evening, it counts', () => { expect(understand([{ text: 'about to start 2h of maths', writtenAt: 840 }, { text: 'maths went well', writtenAt: 1390 }], EMPTY_CONTEXT).blocks).toMatchObject([{ activity: 'study', subject: 'maths' }]); expect(now('up at 7:15, off to uni, lectures all morning', 1390).blocks).toHaveLength(1); });
  it('since an hour: until now', () => { for (const [t, m, a] of [['je bosse les maths depuis 14h', 1000, 840], ['been doing physics since 9', 660, 540], ['taking a break from maths, been at it since 2', 1000, 840]] as const) expect(now(t, m).blocks.map((b) => [b.start, b.end])).toEqual([[a, m]]); });
});
