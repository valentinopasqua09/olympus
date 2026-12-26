// A ninth person played by hand: somebody who sells lessons, hurts a wrist, and finishes small steps.
import { describe, expect, it } from 'vitest';
import { painful } from '../../src/agents/hercules/hercules.ts';
import { dreams, nextStep } from '../../src/agents/life/life.ts';
import { planDay } from '../../src/agents/zeus/plan.ts';
import { Olympus, type At } from '../../src/app/olympus.ts';
import { dayView } from '../../src/app/views/day.ts';
import { monthView, weekView } from '../../src/app/views/reports.ts';
import { addDays, momentOf } from '../../src/core/day.ts';
import { change, row, type Change } from '../../src/core/model/read.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';
import { ago, Desk, TODAY, TZ } from './world.ts';

const read = (text: string, title = 'Maths tutoring') => understand([{ text, writtenAt: 1300 }], { ...EMPTY_CONTEXT, businesses: [{ id: 'b', title }] });
describe('I sell lessons', () => {
  it.each(['taught 2h this afternoon', 'one lesson 1h, 25€', 'lesson with my student 1h', 'cours avec un élève 1h30', 'wrote 5 messages to parents for lessons 40 min', 'gave a lesson 1h', 'tutored a kid 1h30'])('%s: my business', (text) => { expect(read(text).blocks.map((b) => [b.activity, b.business])).toEqual([['business', 'b']]); expect(read(text).unknown).toEqual([]); });
  it.each(['lessons at school 3h', 'cours 8h-12h, payé 5€ de cantine', 'math class 2h', 'maths lesson with my teacher 1h', 'cours de 8h à 12h'])('%s: my own classes', (text) => { expect(read(text).blocks[0]!.activity).toBe('class'); });
  it('somebody who sells stickers goes to lessons', () => { expect(read('lessons 3h, bought lunch 8€', 'Stickers').blocks[0]!.activity).toBe('class'); });
  it('what a lesson brought is a sale of that business', () => { expect(read('one lesson 1h, 25€').money).toEqual([{ type: 'revenue', cents: 2500, business: 'b' }]); });
  it('"2 x 25€" is fifty euros', () => { expect(read('found 2 clients for tutoring!! 2 x 25€').money.map((m) => m.cents)).toEqual([5000]); expect(read('bench 3x8 80kg, spent 2 x 5€ on snacks').money.map((m) => m.cents)).toEqual([1000]); expect(read('found 2 clients for tutoring!!').unknown).toEqual([]); });
});
it('"I hate any sport" is an opinion', () => { expect(read('I hate any sport').blocks).toEqual([]); expect(read('i hate sport but ran 5km').blocks.map((b) => b.sport)).toEqual(['running']); });
describe('a pain can end', () => {
  it.each([['wrist is fine now', 'wrist'], ['no more pain in my wrist', 'wrist'], ['poignet guéri', 'wrist'], ["j'avais mal au genou ça va maintenant", 'knee'], ['the pain in my knee is finally fine', 'knee'], ["plus mal au genou ça va", 'knee'], ["j'ai plus mal au poignet", 'wrist'], ['mon genou ne me fait plus mal', 'knee'], ["wrist doesn't hurt anymore, boxing 1h", 'wrist'], ['knee hurts. gym 1h. knee is fine now', 'knee']])('%s', (text, where) => { const u = read(text); expect(u.healed).toEqual([where]); expect(u.pains).toEqual([]); });
  it('the pain stays when I only say that I am fine', () => { expect(read('taffé la physique ensuite encore mal à la cuisse ça va').pains).toEqual(['thigh']); });
  it.each(['my wrist is better', 'my shoulder still hurts', "plus mal au poignet qu'hier", 'my knee is not fine', 'gym 1h shoulder day', 'knee fine now. ran 5km, knee hurts again', 'ensuite encore mal à la cuisse ça va', "j'ai mal à la cuisse ça va", 'sore knee feels ok', 'still pain in my knee is ok now'])('not over: %s', (text) => { expect(read(text).healed).toEqual([]); });
  it('Hercules uses the muscle again the day after I say so, and not before', () => {
    const world = (healed: boolean) => { const d = new Desk().usual(30); d.told(ago(4), { pains: ['wrist'] }); if (healed) d.told(ago(1), { healed: ['wrist'] }); return d.world(); };
    expect(painful(world(false)).words).toEqual(['wrist']); expect(painful(world(true)).words).toEqual([]);
    expect(planDay(world(false), TODAY, 's').fields.conditions.some((c) => c.code === 'pain')).toBe(true); expect(planDay(world(true), TODAY, 's').fields.conditions.some((c) => c.code === 'pain')).toBe(false);
  });
});
describe('a small step I finish does not come back', () => {
  const at = (m: number, day = TODAY): At => ({ now: momentOf(day, m, TZ), tz: TZ });
  const app = () => { let n = 0; const d = new Desk().usual(20); d.put('planStep', 's', { title: 'Find five clients', business: null, order: 1 }).put('dream', 'd', { title: 'Live by the sea', deadlineAge: 30, importance: 5 }).put('profile', 'me', { birthDate: '2006-03-14' });  const a = new Olympus(d.state, () => `e${n++}`, 'mac'); a.open(at(480)); return a; };
  const line = (a: Olympus, title: string) => a.world(at(490)).plans.get(TODAY)!.blocks.findIndex((b) => b.title === title);
  it('ticked: closed that day; unticked: open again', () => {
    const a = app(), i = line(a, 'Find five clients'); expect(i).toBeGreaterThanOrEqual(0);
    a.tick(TODAY, i, 0.5, at(700)); expect(row(a.state, 'planStep', 's')!.done).toBe(false);
    a.tick(TODAY, i, 1, at(700)); expect(row(a.state, 'planStep', 's')).toMatchObject({ done: true, doneOn: TODAY }); expect(planDay(a.world(at(500, addDays(TODAY, 1))), addDays(TODAY, 1), 's').fields.blocks.some((b) => b.title === 'Find five clients')).toBe(false);
    a.tell(TODAY, 'maths 1h', at(1300)); expect(JSON.stringify(dayView(a, at(1310), { day: TODAY }))).toContain('Step done: Find five clients');
    a.tick(TODAY, i, 0, at(1320)); expect(row(a.state, 'planStep', 's')).toMatchObject({ done: false, doneOn: null });
  });
  it('answered "Yes" in the evening: closed; "No" instead: open again', () => {
    const a = app(), given = row(a.state, 'plan', TODAY)!; a.save([change('plan', TODAY, { blocks: given.blocks.filter((b) => b.title === 'Find five clients') }) as Change], at(485)); a.tell(TODAY, 'studied 3h, gym 1h, read my book 1h, saw a friend 1h, no phone, no games, no alcohol', at(1300)); const q = a.questions(TODAY, at(1300)).find((x) => x.q.ask === 'done' && x.q.title === 'Find five clients'); expect(q).toBeDefined();
    a.answer(TODAY, q!.key, 1, at(1301)); expect(row(a.state, 'planStep', 's')!.done).toBe(true); a.answer(TODAY, q!.key, 0, at(1302)); expect(row(a.state, 'planStep', 's')!.done).toBe(false);
  });
  it('a dream goes on to its next step, and never runs out of words', () => {
    const a = app(), step = () => nextStep(a.world(at(500)), dreams(a.world(at(500)))[0]!), seen: string[] = [];
    for (let i = 0; i < 4; i++) { const s = step(); seen.push(s); const d = row(a.state, 'dream', 'd')!; a.save([change('dream', 'd', { did: [...d.did, { step: s, day: TODAY }] }) as Change], at(600 + i)); }
    expect(seen).toEqual(['Find out what it takes', 'Choose a date and tell someone', 'Do the first small part of it', 'Write your next step in Life']);
  });
});
describe('the money of a week and of a month', () => {
  it('counts the days named in the title, not the last 7 or 30 days', () => {
    let n = 0; const d = new Desk().usual(20), day = '2026-11-20' as typeof TODAY, at: At = { now: momentOf(day, 1000, TZ), tz: TZ };
    ([['2026-10-28', 'revenue', 9000], ['2026-11-14', 'revenue', 5000], ['2026-11-16', 'cost', 1200], ['2026-11-17', 'revenue', 2500]] as const).forEach(([on, type, cents], i) => d.put('moneyEntry', `m${i}`, { day: on, type, cents }));
    const a = new Olympus(d.state, () => `e${n++}`, 'mac'), week = weekView(a, at, { until: '2026-11-22' as typeof TODAY });
    expect(week.verdicts.find((v) => v.agent === 'money')!.report.evidence.find((e) => e.label === 'Gain')!.value).toBe(13);
    expect(monthView(a, at, { month: '2026-11' }).progress.find((p) => p.agent === 'money')!.text).toContain('63');
  });
});
