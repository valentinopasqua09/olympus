// Gate 6: whoever I am and whatever the hour, the tour ends with a real first plan, and the critic finds nothing absurd in it.
import { describe, expect, it } from 'vitest';
import { Critic } from '../../simlab/absurd.ts';
import { PEOPLE, type Person } from '../../simlab/people.ts';
import { seeds, type Group } from '../../simlab/seeds.ts';
import { simulate, type Message } from '../../simlab/window.ts';
import { say } from '../../src/agents/zeus/voice.ts';
import { Olympus, type At } from '../../src/app/olympus.ts';
import { lacks, MARK, sideQuest, STEPS } from '../../src/app/setup.ts';
import { addDays, daysBetween } from '../../src/core/day.ts';
import { change, rows, type Change } from '../../src/core/model/read.ts';

/** At a gate: the locked groups. */ const SEEDS = seeds((process.env.SIM_GROUP ?? 'training') as Group, Number(process.env.SIM_SEEDS ?? 1), undefined, process.env.SIM_DATE ?? 'manual');
const START = '2026-11-12', TZ = 'Europe/Paris', HOURS = [['morning', 8, 30], ['noon', 13, 5], ['evening', 19, 40], ['late', 23, 20], ['in the night', 25, 40]] as const, KINDS = new Set(['profile', 'subject', 'mySport', 'period', 'classBlock', 'concept', 'exam', 'business']);
/** What a person answers on the first day: the forms of the simulator, and the screens it does not know. */
function answers(p: Person, day: string, seed: string): Change[] {
  const seen: Message[] = []; simulate(p, seed, day, 2, { receive: (m) => void seen.push(m), guide: () => ({ items: [] }) });
  const typed = structuredClone(seen.flatMap((m) => m.changes).filter((c) => KINDS.has(c.kind))) as Change[], put = (kind: never, key: string, fields: object) => change(kind, key, fields as never) as Change;
  /* The simulated school year starts here, without any date yet. A real person has one in mind. */ const subject = Object.keys(p.targets)[0]!;
  return [...typed, put('exam' as never, 'mine', { subject, title: `${subject} exam`, day: addDays(day, 6), start: 540, coefficient: 1, concepts: [] }), put('profile' as never, 'me', { birthDate: '2006-03-14', weightJob: 0.4, weightHercules: 0.25, weightMoney: 0.2, weightLife: 0.15 }), put('measure' as never, `weight/${day}`, { day, metric: 'weight', value: 72, unit: 'kg' }), put('setting' as never, 'money/criteria', { value: JSON.stringify({ skills: ['teaching'], type: 'both', budget: 5000, wait: 20, people: true }) }),
    put('dream' as never, 'd', { title: 'See the northern lights', deadlineAge: 27, importance: 4 }), put('planStep' as never, 'p', { business: null, part: null, title: 'Put €100 aside first', order: 1 }), ...['scrolling', 'alcohol'].map((h) => put('habit' as never, h, { title: h, severity: 'major', active: true })), ...STEPS.map((s) => put('setting' as never, MARK(s.id), { value: 'done' }))];
}
describe('the first plan', () => {
  for (const [name, hour, minute] of HOURS) it(`${name}: 12 people, a real plan and no absurd advice`, () => {
    const faults: string[] = []; let checks = 0, studied = 0, withExam = 0, examFirst = 0;
    for (const seed of SEEDS) for (const p of PEOPLE) {
      const now = Date.parse(`${START}T00:00:00+01:00`) + (hour * 60 + minute) * 60e3, at: At = { now, tz: TZ }, app = new Olympus(), list = answers(p, START, seed); app.open(at);
      // One screen after the other, a minute each, like a real person.
      for (let i = 0; i < list.length; i += 9) app.form(list.slice(i, i + 9), { now: now - 6e5 + i * 1e3, tz: TZ });
      app.begin(at); const w = app.world(at), next = addDays(w.today, 1), plan = w.plans.get(next)!; expect(plan, p.id).toBeDefined();
      const all = lacks(w); expect(all.job, p.id).toEqual([]); expect([...all.zeus, ...all.hercules, ...all.life].filter((x) => x !== 'classes' && x !== 'sports'), p.id).toEqual([]);
      const judge = (day: string) => { const x = app.world(at).plans.get(day); if (!x) return; const c = new Critic(p); c.morning(day, app.state, x, x.advice.map((a) => ({ code: a.code, about: a.title, text: say(a.code, a.data, day) })), []); checks += c.checks; faults.push(...c.faults.map((f) => `${p.id} ${name} ${f.day}: rule ${f.rule} ${f.detail}`)); };
      judge(next); const first = app.world(at).plans.get(w.today); if (first) { for (const b of first.blocks) if (b.start < w.minute - 15) faults.push(`${p.id}: ${b.title} is planned in the past`); }
      // The next morning, the plan is still the one I was shown.
      const morning: At = { now: Date.parse(`${next}T07:45:00+01:00`), tz: TZ }; app.open(morning); expect(JSON.stringify(app.world(morning).plans.get(next)!.blocks), p.id).toBe(JSON.stringify(plan.blocks)); expect(sideQuest(app.world(morning))?.resume ?? null).toBeNull();
      if (plan.blocks.some((b) => b.activity === 'study')) studied++; expect(plan.blocks.length, `${p.id}: an empty plan`).toBeGreaterThan(0);
      const near = rows(app.state, 'exam').filter((e) => e.day > next && daysBetween(next, e.day) <= 7).sort((a, b) => (a.day < b.day ? -1 : 1))[0]; if (near) { withExam++; if (plan.blocks.some((b) => b.subject === near.subject)) examFirst++; }
    }
    expect(faults.join('\n')).toBe(''); const all = SEEDS.length * PEOPLE.length; expect(checks).toBeGreaterThan(500); expect(studied).toBeGreaterThanOrEqual(all * 0.9); expect(withExam).toBe(all); expect(examFirst).toBe(all);
  }, 120_000);
  it('someone who skips everything still gets a sensible plan', () => {
    for (const [name, hour, minute] of HOURS) {
      const at: At = { now: Date.parse(`${START}T00:00:00+01:00`) + (hour * 60 + minute) * 60e3, tz: TZ }, app = new Olympus(); app.form([change('profile', 'me', {}) as Change, ...STEPS.map((s) => change('setting', MARK(s.id), { value: 'later' }) as Change)], at); app.begin(at);
      const w = app.world(at), next = addDays(w.today, 1), plan = w.plans.get(next)!, c = new Critic({ ...PEOPLE[0]!, targets: { maths: 14, physics: 14, chemistry: 14, cs: 14 } }); c.morning(next, app.state, plan, plan.advice.map((a) => ({ code: a.code, about: a.title, text: say(a.code, a.data, next) })), []);
      // Two sports are proposed before I choose mine: rule 29 speaks about chosen sports only.
      expect(c.faults.filter((f) => f.rule !== 29), name).toEqual([]); expect(plan.blocks.length).toBeGreaterThan(0);
    }
  });
});
