// What the independent review of step 9 found, kept for ever: my real sleep, my own wishes, true numbers.
import { describe, expect, it } from 'vitest';
import { conditionsFor } from '../../src/agents/zeus/conditions.ts';
import { gradeDay } from '../../src/agents/zeus/grade.ts';
import { noticesOf, prepare } from '../../src/agents/zeus/notices.ts';
import { lifeView } from '../../src/app/views/agents.ts';
import { Olympus } from '../../src/app/olympus.ts';
import { momentOf } from '../../src/core/day.ts';
import { change } from '../../src/core/model/read.ts';

const TZ = 'Europe/Paris', at = (day: string, h: number, m = 0) => ({ now: momentOf(day, h * 60 + m, TZ), tz: TZ });
let n = 0;
const person = (day: string, more: unknown[] = []): Olympus => { const app = new Olympus(undefined, () => `r${++n}`, 'review'); app.form([change('profile', 'me', { wake: 450, bed: 1380, birthDate: '2006-05-05' }), change('mySport', 'gym', { sport: 'gym', active: true }), ...more] as never, at(day, 8)); return app; };
const planned = (app: Olympus, day: string, t: { now: number; tz: string }) => app.world(t).plans.get(day)!;

describe('the hours of sleep I tell', () => {
  it.each(['slept 3h last night. maths 9 to 12', 'dormi 3h cette nuit. maths 9h-12h', 'slept badly, 5h max. maths 9 to 12'])('"%s": the next evening is protected', (text) => {
    const app = person('2026-11-12'); app.tell('2026-11-12', text, at('2026-11-12', 22, 50)); const w = app.world(at('2026-11-12', 22, 52));
    expect(w.sleep('2026-11-12')).toBeLessThan(6); expect(conditionsFor(w, '2026-11-13').map((c) => c.code)).toContain('short-night/evening');
  });
  it('a full night orders nothing, and a text I erase takes its hours away', () => {
    const app = person('2026-11-12'); app.tell('2026-11-12', 'slept 8h last night. maths 9 to 12', at('2026-11-12', 22, 50)); expect(conditionsFor(app.world(at('2026-11-12', 22, 52)), '2026-11-13').map((c) => c.code)).not.toContain('short-night/evening');
    const b = person('2026-11-12'); b.tell('2026-11-12', 'slept 3h last night. maths 9 to 12', at('2026-11-12', 22, 50)); const key = b.world(at('2026-11-12', 22, 51)).all('dayText')[0]!.key; b.rewrite('2026-11-12', key, 'maths 9 to 12', at('2026-11-12', 22, 53)); expect(b.world(at('2026-11-12', 22, 54)).sleep('2026-11-12')).toBeNull();
  });
});
describe('Zeus never rings while I sleep', () => {
  it('a party until 3, told at 3:15: nothing before 11', () => {
    const app = person('2026-11-12'), t = at('2026-11-14', 3, 15); app.tell('2026-11-13', 'maths 9 to 11, party with friends from 10pm to 3am', t); const w = app.world(at('2026-11-14', 3, 20)), list = prepare(w, 'olympus').filter((x) => x.day === '2026-11-14');
    expect(list.length).toBeGreaterThan(1); expect(Math.min(...list.map((x) => x.minute))).toBeGreaterThanOrEqual(660); expect(noticesOf(w, '2026-11-14', planned(app, '2026-11-14', at('2026-11-14', 3, 20)))[0]!.code).toBe('morning');
  });
});
describe('what I say I want to do tomorrow', () => {
  const eve = (text: string, exam: string) => { const app = person('2026-11-12', [change('exam', 'e', { subject: 'cs', day: exam, start: 600, grade: null, title: 'CS' })]); app.tell('2026-11-13', 'cs class 9 to 11, cs 1h30', at('2026-11-13', 23)); app.tell('2026-11-14', text, at('2026-11-14', 23)); return app; };
  const minutes = (app: Olympus, subject: string) => planned(app, '2026-11-15', at('2026-11-14', 23, 5)).blocks.filter((b) => b.subject === subject).reduce((s, b) => s + b.end - b.start, 0);
  it('three hours of CS, then three hours of CS are planned', () => { expect(minutes(eve('cs 11 to 1, guitar 45 min. tomorrow i want to do 3h of cs', '2026-12-10'), 'cs')).toBeGreaterThanOrEqual(150); expect(minutes(eve('cs 11 to 1, guitar 45 min. demain je veux faire 3h de maths', '2026-12-10'), 'maths')).toBeGreaterThanOrEqual(150); });
  it('illness still decides first', () => { expect(minutes(eve('fever all day, cs 1h. tomorrow i want to do 3h of cs', '2026-12-10'), 'cs')).toBeLessThanOrEqual(30); });
  it('on the eve of an exam, free time is offered and never owed', () => {
    const app = eve('cs 11 to 1, nap 1h', '2026-11-16'), p = planned(app, '2026-11-15', at('2026-11-14', 23, 5)); for (const b of p.blocks) if (b.agent === 'life') expect(b.rest).toBe(true);
    const work = p.blocks.filter((b) => !b.rest); app.tell('2026-11-15', work.map((b) => `${b.subject ?? b.title} ${b.end - b.start} min`).join(', ').replace(/_/g, ' '), at('2026-11-15', 22, 30)); expect(gradeDay(app.world(at('2026-11-15', 22, 31)), '2026-11-15').grade!.steps.filter((s) => /love|friend/i.test(s.label))).toEqual([]);
  });
});
it('the fun I am shown is the fun I had', () => {
  const app = person('2026-11-11'); for (const d of ['2026-11-11', '2026-11-12', '2026-11-13']) app.tell(d, 'guitar 1h, maths 1h', at(d, 22)); expect(lifeView(app, at('2026-11-13', 22, 5)).fun.real).toBe(180);
});
