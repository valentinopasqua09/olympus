// The day of an exam, and the evening before (D190). Found by playing an overworked student by hand.
import { describe, expect, it } from 'vitest';
import { noticesOf } from '../../src/agents/zeus/notices.ts';
import { planDay, problemOf } from '../../src/agents/zeus/plan.ts';
import { Olympus, type At } from '../../src/app/olympus.ts';
import { dayView } from '../../src/app/views/day.ts';
import { homeView } from '../../src/app/views/home.ts';
import { addDays, momentOf, weekday } from '../../src/core/day.ts';
import { change, rows, type Change } from '../../src/core/model/read.ts';
import { whenSaid } from '../../src/parser/when.ts';
import { ago, Desk, TODAY, TZ } from './world.ts';

const at = (minute: number, day = TODAY): At => ({ now: momentOf(day, minute, TZ), tz: TZ });
/** A student with a month behind them, and a maths exam at this hour of this day. */
const student = (start: number | null, day: string, second?: string): Olympus => {
  const d = new Desk().usual(30); let n = 0;
  for (const s of ['maths', 'physics', 'chemistry'] as const) for (let i = 0; i < 6; i++) d.put('concept', `${s}/${i}`, { subject: s, title: `${s} chapter ${i}`, importance: 4, difficulty: 3, since: ago(40), hours: 5 });
  d.put('exam', 'm', { subject: 'maths', title: 'Test', day, start, coefficient: 2 }).put('exam', 'p', { subject: 'physics', title: 'Test', day: addDays(TODAY, 12), start: 600, coefficient: 2 }); if (second) d.put('exam', 'n', { subject: 'maths', title: 'Second test', day: second, start: 600, coefficient: 2 });
  return new Olympus(d.state, () => `e${n++}`, 'mac');
};
const planOf = (app: Olympus, minute = 470) => planDay(app.world(at(minute)), TODAY, 's').fields;

describe('the day of an exam', () => {
  it('a morning exam: nothing before it, and that subject rests afterwards', () => {
    const blocks = planOf(student(660, TODAY)).blocks.filter((b) => !b.rest); expect(blocks.length).toBeGreaterThan(0);
    for (const b of blocks) { expect(b.start, b.title).toBeGreaterThanOrEqual(660); expect(b.subject, b.title).not.toBe('maths'); }
  });
  it('an exam without its hour is at 9:00, or at the hour of its class: nothing is planned on it, and Zeus asks (D271)', () => {
    for (const [app, from] of [[student(null, TODAY), 540], [new Olympus(new Desk().usual(30).put('exam', 'm', { subject: 'maths', title: 'Test', day: TODAY, start: null }).put('classBlock', 'zz', { weekday: weekday(TODAY), start: 840, end: 960, title: 'Maths', subject: 'maths' }).state, () => 'x', 'mac'), null]] as const) {
      const w = app.world(at(470)), sat = w.sittings(TODAY)[0]!; expect(sat.sure).toBe(false); if (from) expect(sat.start).toBe(from); else expect(w.all('classBlock').some((c) => c.subject === 'maths' && c.start === sat.start)).toBe(true);
      const blocks = planOf(app).blocks.filter((b) => !b.rest); for (const b of blocks) expect(b.end <= sat.start || b.start >= sat.start + 120, `${b.title} ${b.start}`).toBe(true);
    }
    const app = student(null, TODAY); app.open(at(470)); expect(homeView(app, at(471)).word).toMatchObject({ text: 'Maths exam today. At what time?', button: 'Say when' }); expect(dayView(app, at(471)).busy.find((b) => b.kind === 'exam')?.title).toBe('Maths exam, at what time?');
    app.form([change('exam', 'm', { start: 840 }) as Change], at(475)); expect(homeView(app, at(476)).word.text).toMatch(/14:00/); expect(planOf(app, 476).blocks.filter((b) => !b.rest && b.start < 840).every((b) => b.subject === 'maths')).toBe(true);
  });
  it('the evening before, Zeus asks for the hour that is missing, and only then', () => {
    const ask = (start: number | null) => { const app = student(start, addDays(TODAY, 1)); app.open(at(480)); app.tell(TODAY, 'maths 9 to 10', at(1320), true); return dayView(app, at(1325)).tomorrow!.ask; }; expect(ask(null)).toEqual([{ key: 'm', title: 'Maths exam' }]); expect(ask(600)).toEqual([]);
  });
  it('an afternoon exam: one last look at its own notes, and nothing else before it', () => {
    const plan = planOf(student(960, TODAY)), before = plan.blocks.filter((b) => !b.rest && b.start < 960), look = plan.advice.find((a) => a.code === 'job/last-look');
    expect(before.length).toBeGreaterThan(0); for (const b of before) expect([b.activity, b.subject]).toEqual(['study', 'maths']); expect(before.reduce((s, b) => s + b.end - b.start, 0)).toBeLessThanOrEqual(60); expect(look?.data).toMatchObject({ subject: 'Maths', time: '16:00' });
    expect(plan.blocks.some((b) => b.start > 960 && b.subject === 'maths')).toBe(false);
  });
  it('hour by hour: the subject is closed after its exam, unless another one is near', () => {
    const open = (app: Olympus) => { const w = app.world(at(470)), p = planDay(w, TODAY, 's'), q = problemOf(w, TODAY, p.busy, p.proposals, [], 480, 1380, 200), t = q.tasks.find((x) => x.id === 'job/maths')!; return { before: q.slots.some((m, i) => m < 960 && t.fit[i]! > 0), after: q.slots.some((m, i) => m > 960 && t.fit[i]! > 0) }; };
    expect(open(student(960, TODAY))).toEqual({ before: true, after: false }); expect(open(student(960, TODAY, addDays(TODAY, 5)))).toEqual({ before: true, after: true });
  });
  it('two exams of the same subject in one week: after the first, the work for the second goes on', () => {
    const offered = (app: Olympus) => { const p = planDay(app.world(at(470)), TODAY, 's'); expect(p.fields.blocks.filter((b) => !b.rest).every((b) => b.start >= 540)).toBe(true); return p; };
    const value = (app: Olympus) => offered(app).proposals.find((p) => p.id === 'job/maths')?.value.at(-1)![1] ?? 0; expect(value(student(540, TODAY, addDays(TODAY, 3)))).toBeGreaterThan(40); expect(offered(student(540, TODAY, addDays(TODAY, 40))).fields.blocks.some((b) => b.subject === 'maths')).toBe(false);
    // The second one is tomorrow: that work really enters the afternoon.
    expect(offered(student(540, TODAY, addDays(TODAY, 1))).fields.blocks.some((b) => b.subject === 'maths' && b.start >= 660)).toBe(true);
  });
  it('three days before an exam, a session on it, even when another subject would bring a little more', () => {
    const app = (own: number) => { const d = new Desk().usual(30); let n = 0; for (const s of ['maths', 'physics', 'chemistry', 'cs'] as const) for (let i = 0; i < (s === 'chemistry' ? 20 : 3); i++) d.put('concept', `${s}/${i}`, { subject: s, title: `${s} chapter ${i}`, importance: 4, difficulty: 3, since: ago(40), hours: s === 'chemistry' ? 80 : 2 }); d.put('exam', 'c', { subject: 'chemistry', title: 'Test', day: addDays(TODAY, own), start: 600, coefficient: 1 }); return new Olympus(d.state, () => `e${n++}`, 'mac'); };
    for (const days of [2, 3]) expect(planOf(app(days)).blocks.some((b) => b.subject === 'chemistry'), `${days} days before`).toBe(true);
  });
  it('the evening before, Zeus speaks of the exam, and tomorrow shows it first', () => {
    const app = student(540, addDays(TODAY, 1)); app.open(at(480)); app.tell(TODAY, 'up at 7, maths 2h, gym 1h, bed at 11', at(1320), true); const v = dayView(app, at(1325));
    expect(v.report?.order).toMatch(/Maths exam tomorrow at 9:00/); expect(v.tomorrow?.exams).toEqual([{ start: 540, title: 'Maths exam' }]);
  });
  it('the morning: Home and the call speak of the exam, not of physics', () => {
    const app = student(660, TODAY); app.open(at(480)); expect(homeView(app, at(490)).word.text).toMatch(/Maths.*11:00/); expect(homeView(app, at(700)).word.text).not.toMatch(/11:00/);
    const world = app.world(at(1)), plan = planDay(world, TODAY, 's').fields, first = noticesOf(world, TODAY, plan).find((n) => n.code === 'morning')!; expect(first.title).toBe('Maths exam today'); expect(first.body).toMatch(/11:00/); expect(first.body).toMatch(/\d ?(min|h)\b/);
  });
  it('the evening after: the exam is the best thing of the day', () => {
    const app = student(540, TODAY); app.open(at(480)); app.tell(TODAY, 'maths exam from 9 to 12, then 45 min of physics', at(1320), true); expect(dayView(app, at(1325)).report?.win).toMatch(/Maths exam/);
  });
});

describe('an exam I announce by text', () => {
  const exams = (app: Olympus) => app.world(at(1330)).exams.filter((e) => e.key.startsWith(`${TODAY}/next/`)).map((e) => [e.subject, e.day, e.start]);
  const empty = () => { let n = 0; const app = new Olympus(new Desk().usual(20).state, () => `e${n++}`, 'mac'); app.open(at(480)); return app; };
  it('"tomorrow maths exam at 8": Zeus writes it down, and tomorrow belongs to it', () => {
    for (const t of ['physics 2h. tomorrow maths exam at 8', 'physics 2h. maths exam tomorrow at 8', 'physique 2h. demain examen de maths à 8h']) {
      const app = empty(); app.tell(TODAY, t, at(1320), true); expect(exams(app), t).toEqual([['maths', addDays(TODAY, 1), 480]]);
      const v = dayView(app, at(1325)); expect(v.report?.order, t).toMatch(/Maths exam tomorrow at 8:00/); expect(v.tomorrow?.exams[0], t).toEqual({ start: 480, title: 'Maths exam' }); expect(v.tomorrow!.lines.every((l) => l.start >= 480), t).toBe(true);
    }
  });
  it('without an hour, and with a day of the week', () => {
    const app = empty(); app.tell(TODAY, 'maths 1h. chemistry exam tomorrow', at(1320), true); expect(exams(app)).toEqual([['chemistry', addDays(TODAY, 1), null]]);
    const week = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], day = addDays(TODAY, 4), other = empty(); other.tell(TODAY, `maths 1h. physics exam on ${week[new Date(`${day}T12:00:00Z`).getUTCDay()]}`, at(1320), true); expect(exams(other)).toEqual([['physics', day, null]]);
  });
  it('an exam I already typed is not written twice; its missing hour is filled in', () => {
    const app = student(null, addDays(TODAY, 1)); app.open(at(480)); app.tell(TODAY, 'physics 1h. maths exam tomorrow at 10', at(1320), true); expect(exams(app)).toEqual([]); expect(app.world(at(1330)).exams.filter((e) => e.subject === 'maths').map((e) => e.start)).toEqual([600]);
  });
  it('a text I correct takes its exam back; a grade stays', () => {
    const app = empty(); app.tell(TODAY, 'physics 1h. maths exam tomorrow at 10', at(1320), true); const key = rows(app.state, 'dayText').at(-1)!.key; app.rewrite(TODAY, key, 'physics 1h', at(1325)); expect(exams(app)).toEqual([]);
  });
  it('with a date, in days or in weeks; never an exam of today', () => {
    const date = addDays(TODAY, 11), [, m, d] = date.split('-').map(Number), en = 'january february march april may june july august september october november december'.split(' ')[m! - 1]!, fr = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' ')[m! - 1]!;
    for (const [t, day] of [[`chemistry exam on ${d} ${en}`, date], [`found out my chem exam is the ${d}th`, date], [`chem exam ${d}/${m}`, date], [`examen de chimie le ${d} ${fr}`, date], ['chem exam in 5 days', addDays(TODAY, 5)], ['chem exam in 2 weeks', addDays(TODAY, 14)]] as const) { const app = empty(); app.tell(TODAY, `physics 1h. ${t}`, at(1320), true); expect(exams(app), t).toEqual([['chemistry', day, null]]); expect(rows(app.state, 'block').filter((b) => b.day === TODAY).map((b) => b.activity), t).toEqual(['study']); }
    const app = empty(); app.tell(TODAY, 'physics 1h. chem exam in january', at(1320), true); expect(exams(app)).toEqual([]); expect(rows(app.state, 'block').filter((b) => b.day === TODAY).map((b) => b.activity)).toEqual(['study']);
  });
  it('moved to another day: the exam I have changes its day; the words go, it comes back', () => {
    const day = addDays(TODAY, 3), name = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(`${day}T12:00:00Z`).getUTCDay()]!, now = (app: Olympus) => app.world(at(1330)).exams.filter((e) => e.subject === 'maths').map((e) => [e.key, e.day, e.start]);
    const known = now(student(540, addDays(TODAY, 8)))[0]!;
    for (const t of [`maths test got moved to ${name}`, `maths exam is now on ${name}`, 'maths exam moved, it is in 3 days now']) {
      const app = student(540, addDays(TODAY, 8)); app.open(at(480)); app.tell(TODAY, `physics 1h. ${t}`, at(1300), true); expect(now(app), t).toEqual([[known[0], day, 540]]);
      app.tell(TODAY, 'gym 45 min', at(1310), true); expect(now(app), t).toEqual([[known[0], day, 540]]);
      const key = rows(app.state, 'dayText').find((x) => x.text.includes('maths'))!.key; app.rewrite(TODAY, key, 'physics 1h', at(1325)); expect(now(app), t).toEqual([known]);
    }
    const app = empty(); app.tell(TODAY, `physics 1h. maths test got moved to ${name}`, at(1320), true); expect(exams(app)).toEqual([['maths', day, null]]);
    const mine = student(540, addDays(TODAY, 8)); mine.open(at(480)); mine.tell(TODAY, `physics 1h. maths test got moved to ${name}`, at(1300), true); mine.form([change('exam', known[0] as string, { day: addDays(TODAY, 9) }) as Change], at(1310)); mine.tell(TODAY, 'gym 45 min', at(1320), true); expect(now(mine)[0]![1], 'what I type after wins').toBe(addDays(TODAY, 9));
  });
  it('never invented: an exam behind me, one I only revise for, one that is not mine', () => {
    for (const t of ['had my maths exam today', 'revised 2h for the maths exam', 'my brother has a maths exam tomorrow', 'no maths exam tomorrow', 'maths exam moved to next week']) { const app = empty(); app.tell(TODAY, t, at(1320), true); expect(exams(app), t).toEqual([]); }
  });
});

it('dates as people write them', () => {
  expect(whenSaid('exam on 24 november')).toEqual({ date: 24, month: 11 }); expect(whenSaid('exam nov 24th')).toEqual({ date: 24, month: 11 }); expect(whenSaid('le 3 février')).toEqual({ date: 3, month: 2 }); expect(whenSaid('exam 24/11')).toEqual({ date: 24, month: 11 }); expect(whenSaid('dans une semaine')).toEqual({ days: 7 });
  for (const x of ['got 15/20', 'maths 12/20 at the exam', 'test 8/10', 'exam from 9 to 11', 'exam 2h', 'exam at 10', 'chapter 3 and 4', 'I may 2 times']) expect(whenSaid(x), x).toBeNull(); expect(whenSaid('exam in january')).toBe('far'); expect(whenSaid('exam next week')).toBe('far');
});
