// The whole app without a screen: what I write, tap and correct in a day, in any order, never loses anything and never lies.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { doneOf, gradeDay } from '../../src/agents/zeus/grade.ts';
import { whyChange } from '../../src/agents/zeus/plan.ts';
import { painful } from '../../src/agents/hercules/hercules.ts';
import { World } from '../../src/agents/world.ts';
import { earned, levelOf, points, rankOf, streak, threshold } from '../../src/app/game.ts';
import { Olympus, type At } from '../../src/app/olympus.ts';
import { merge } from '../../src/app/replan.ts';
import { addDays, weekday, momentOf } from '../../src/core/day.ts';
import { LogState } from '../../src/core/log/state.ts';
import { change, rows, type Change } from '../../src/core/model/read.ts';
import { ago, Desk, TODAY, TZ } from './world.ts';

const at = (minute: number, day = TODAY): At => ({ now: momentOf(day, minute, TZ), tz: TZ });
const NEXT = addDays(TODAY, 1);
/** A student with a month behind them, who opens the app at 8. */
const student = (days = 30, more: (d: Desk) => Desk = (d) => d): Olympus => { const d = more(new Desk().usual(days)); let n = 0;
  for (const s of ['maths', 'physics', 'chemistry'] as const) for (let i = 0; i < 6; i++) d.put('concept', `${s}/${i}`, { subject: s, title: `${s} chapter ${i}`, importance: 4, difficulty: 3, since: ago(40), hours: 5 });
  d.put('exam', 'e', { subject: 'physics', title: 'Test', day: addDays(TODAY, 12), start: 600, coefficient: 2 }).put('exam', 'f', { subject: 'maths', title: 'Test', day: addDays(TODAY, 20), start: 600, coefficient: 2 });
  const app = new Olympus(d.state, () => `e${n++}`, 'mac'); app.open(at(480)); app.take(); return app; };
const day = (app: Olympus, minute = 1300, d = TODAY) => ({ ...app.world(at(minute, d)).day(d)!, confirmed: rows(app.state, 'dayFacts').find((f) => f.day === d)?.confirmed ?? false, mood: rows(app.state, 'mood').find((f) => f.day === d)?.value ?? null });
const lines = (app: Olympus, d = TODAY) => rows(app.state, 'block').filter((b) => b.day === d).sort((a, b) => a.start - b.start).map((b) => `${b.start}-${b.end} ${b.activity}${b.subject || b.sport ? ` ${b.subject ?? b.sport}` : ''}`);
const plan = (app: Olympus, minute = 1300) => app.world(at(minute)).plans.get(TODAY)!;

describe('telling my day', () => {
  it('several texts add up, and the grade waits for the end of the day', () => {
    const app = student(); app.tell(TODAY, 'maths from 9 to 10', at(610));
    expect(lines(app)).toEqual(['540-600 study maths']); expect(day(app).told).toBe(false); expect(app.world(at(610)).plans.has(NEXT)).toBe(false);
    app.tell(TODAY, 'gym 14 to 15', at(910)); expect(lines(app)).toEqual(['540-600 study maths', '840-900 sport gym']); expect(day(app).told).toBe(false);
    app.tell(TODAY, 'physics 17 to 18, bed soon', at(1300)); expect(lines(app)).toHaveLength(3); expect(day(app).told).toBe(true); expect(day(app).confirmed).toBe(false);
    expect(app.world(at(1300)).plans.has(NEXT)).toBe(true); app.seal(TODAY, at(1305)); expect(day(app).confirmed).toBe(true); expect(gradeDay(app.world(at(1310)), TODAY).grade).not.toBeNull();
  });
  it.each(['constructor', '__proto__', 'toString', 'has own property'])('my lessons, my business, my habit and my steps may be called "%s"', (name) => {
    const app = student(20, (d) => d.put('concept', 'odd', { subject: 'cs', title: name, importance: 5, difficulty: 3, since: ago(10), hours: 4 }).put('business', 'odd', { title: name }).put('habit', name, { title: name, severity: 'major' }).put('dream', 'odd', { title: name }));
    app.tell(TODAY, `cs ${name} 1h, ${name} 30 min, gym 14 to 15, bed soon`, at(1300)); const b = rows(app.state, 'block').find((x) => x.day === TODAY && x.activity === 'study')!; app.editBlock(b.key, { right: { activity: 'hobby', subject: null, sport: null } }, at(1301));
    app.seal(TODAY, at(1305)); expect(gradeDay(app.world(at(1310)), TODAY).grade).not.toBeNull(); app.open(at(480, NEXT)); expect(app.world(at(480, NEXT)).plans.has(NEXT)).toBe(true); expect(rows(app.state, 'concept').find((x) => x.key === 'odd')!.title).toBe(name);
  });
  it('told in the afternoon, "that was all" closes the day', () => {
    const app = student(); app.tell(TODAY, 'maths from 9 to 10', at(900)); app.close(TODAY, at(901)); expect(day(app, 901).told).toBe(true); expect(app.world(at(901)).plans.has(NEXT)).toBe(true);
  });
  it('a corrected hour stays corrected when I write again', () => {
    const app = student(); app.tell(TODAY, 'maths from 9 to 10, gym 14 to 15', at(1290)); const key = rows(app.state, 'block').find((b) => b.day === TODAY && b.subject === 'maths')!.key;
    app.editBlock(key, { start: 550, end: 640 }, at(1291)); app.tell(TODAY, 'and physics 17 to 18', at(1295)); expect(lines(app)).toEqual(['550-640 study maths', '840-900 sport gym', '1020-1080 study physics']);
  });
  it('a corrected activity stays corrected, and Zeus learns the word', () => {
    const app = student(); app.tell(TODAY, 'polishing my zorb from 15 to 16', at(1290)); const b = rows(app.state, 'block').find((x) => x.day === TODAY)!;
    app.editBlock(b.key, { right: { activity: 'hobby', subject: null, sport: null } }, at(1291)); expect(lines(app)).toEqual(['900-960 hobby']); expect(rows(app.state, 'learnedWord').length).toBe(1);
    app.tell(TODAY, 'maths 17 to 18', at(1300)); expect(lines(app)).toEqual(['900-960 hobby', '1020-1080 study maths']);
  });
  it('a line I remove does not come back, a text I erase takes its facts with it', () => {
    const app = student(); app.tell(TODAY, 'woke up at 11, maths 14 to 15, tiktok 16 to 17', at(1290)); expect(day(app).slips.scrolling).toBe(1); expect(day(app).wake).toBe(660);
    app.removeBlock(rows(app.state, 'block').find((b) => b.day === TODAY && b.activity === 'scrolling')!.key, at(1291)); expect(day(app).slips.scrolling).toBeUndefined();
    app.tell(TODAY, 'gym 18 to 19', at(1292)); expect(lines(app)).toEqual(['840-900 study maths', '1080-1140 sport gym']);
    app.rewrite(TODAY, app.raw(TODAY, at(1293)).texts[0]!.key, 'maths 14 to 15', at(1293)); expect(day(app).wake).toBeNull(); expect(day(app).slips).toEqual({}); expect(lines(app)).toHaveLength(2);
    app.rewrite(TODAY, app.raw(TODAY, at(1294)).texts[0]!.key, '', at(1294)); expect(lines(app)).toEqual(['1080-1140 sport gym']);
  });
  it('"it is fine now": one tap ends a pain, until I say again that it hurts', () => {
    const app = student(), pain = (minute: number, d = TODAY) => painful(app.world(at(minute, d))), stop = (minute: number, d = TODAY) => app.world(at(minute, d)); app.tell(TODAY, 'maths 9 to 10, my wrist hurts', at(700)); expect(pain(701)).toEqual({ words: ['wrist'], muscles: ['forearms'] });
    app.quick(TODAY, { fine: 'wrist' }, at(702)); expect(pain(703).words).toEqual([]); expect(day(app).told).toBe(false); app.tell(TODAY, 'gym 14 to 15', at(910)); expect(pain(911).words).toEqual([]);
    app.tell(TODAY, 'wrist pain again', at(1000)); expect(pain(1001).words).toEqual(['wrist']); app.tell(TODAY, 'bed soon', at(1300)); app.open(at(480, NEXT)); expect(pain(481, NEXT).words).toEqual(['wrist']);
    app.quick(NEXT, { fine: 'wrist' }, at(482, NEXT)); expect(pain(483, NEXT).words).toEqual([]); expect(stop(483, NEXT).day(NEXT)?.told ?? false).toBe(false); expect(day(app).pains).toEqual(['wrist']); app.tell(NEXT, 'physics 9 to 10', at(610, NEXT)); expect(pain(611, NEXT).words).toEqual([]);
  });
  it('"not me" clears a habit for good, unless I say it again', () => {
    const app = student(); app.tell(TODAY, 'maths 14 to 15 then scrolled 16 to 17 and got up at 11', at(1290)); const before = gradeDay(app.world(at(1290)), TODAY).grade!.value;
    app.notMe(TODAY, 'scrolling', at(1291)); app.notMe(TODAY, 'late-wake', at(1291)); expect(day(app).slips).toEqual({}); expect(day(app).blocks.some((b) => b.activity === 'scrolling')).toBe(false);
    expect(gradeDay(app.world(at(1292)), TODAY).grade!.value).toBeGreaterThan(before);
    app.tell(TODAY, 'gym 18 to 19', at(1293)); expect(day(app).slips).toEqual({}); app.tell(TODAY, 'scrolled 21 to 21:30', at(1295)); expect(day(app).slips.scrolling).toBe(1);
  });
  it('a tap wins over the text; a later word about the same thing wins over the tap', () => {
    const app = student(); app.tell(TODAY, 'got up at 9, maths 14 to 15', at(1290)); app.quick(TODAY, { wake: 480, mood: 4 }, at(1291)); expect(day(app).wake).toBe(480); expect(day(app).mood).toBe(4);
    app.tell(TODAY, 'gym 18 to 19', at(1292)); expect(day(app).wake).toBe(480); app.tell(TODAY, 'no wait, I got up at 8:30', at(1293)); expect(day(app).wake).toBe(510);
  });
  it('a wrong tap is repaired by a second one: the last answer counts as if it was the only one', () => {
    const kinds = new Set<string>(); let pairs = 0;
    for (const text of ['did stuff at 15:00, saw people', 'worked on physics, some sport', 'studied from 14:00 to 15:00 then blorped at 16:00', 'gym, then a beer maybe, revised a bit', 'gym, then a beer maybe', 'nothing much', 'phone at 21:00, cleaned']) {
      const start = () => { const app = student(); app.tell(TODAY, text, at(1290)); return app; }, seen = (app: Olympus) => JSON.stringify([lines(app), day(app).slips, day(app).wake, day(app).bed, gradeDay(app.world(at(1300)), TODAY).grade?.value]);
      for (const { key, q } of start().questions(TODAY, at(1290))) {
        const values: (number | string | boolean)[] = q.ask === 'slip' ? [true, false] : q.ask === 'done' ? [1, 0.5, 0] : q.ask === 'subject' ? ['maths', 'physics', 'cs'] : [...q.options]; kinds.add(q.ask);
        // What one tap gives is worked out once for each value, then compared with every other way to get there.
        const alone = new Map<unknown, string>(), only = (v: number | string | boolean) => { let s = alone.get(v); if (s === undefined) { const once = start(); once.answer(TODAY, key, v, at(1295)); alone.set(v, s = seen(once)); } return s; };
        for (const [i, b] of values.entries()) for (const a of new Set([values[(i + 1) % values.length]!, values.at(-1)!])) if (a !== b) { const twice = start(); twice.answer(TODAY, key, a, at(1294)); twice.answer(TODAY, key, b, at(1295)); expect(seen(twice), `${text}: ${q.ask}, ${a} then ${b}`).toBe(only(b)); pairs++; }
      }
    }
    expect(pairs).toBeGreaterThan(30); expect(kinds.size, [...kinds].join()).toBeGreaterThanOrEqual(5);
  }, 240_000 /* GitHub's machine is three times slower than the Mac */);
  // Found by the first fresh round: my "Yes" changed nothing, so Zeus also believed the question was not worth asking.
  it('"a bad habit?" about a line of my day: "Yes" counts it, "Not me" makes it a rest, and it is always asked', () => {
    for (const [text, others] of [['révisé les maths 1h anki physique et après sur mon tel acheté une coque de téléphone', 0], ['scrolled from 14:00 to 15:00. maths 1h puis sur mon tel sorti avec les copains 1h30', 1]] as const) {
      const start = () => { const app = student(); app.tell(TODAY, text, at(1290), true); return app; }, count = (app: Olympus) => day(app).slips.scrolling ?? 0, drawn = (app: Olympus) => lines(app).filter((b) => b.endsWith(' scrolling')).length, grade = (app: Olympus) => gradeDay(app.world(at(1300)), TODAY).grade!.value;
      const yes = start(), no = start(), q = yes.questions(TODAY, at(1290)).find((x) => x.q.ask === 'slip')!; expect(q, text).toBeDefined(); expect(count(yes)).toBe(others); expect(drawn(yes)).toBe(others + 1);
      yes.answer(TODAY, q.key, true, at(1291)); expect(count(yes)).toBe(others + 1); expect(drawn(yes)).toBe(others + 1);
      no.answer(TODAY, q.key, false, at(1291)); expect(count(no)).toBe(others); expect(drawn(no)).toBe(others); expect(grade(yes)).toBeLessThan(grade(no));
      expect(rows(no.state, 'learnedWord'), 'one "Not me" about my phone teaches nothing for the other days').toEqual([]);
      yes.answer(TODAY, q.key, false, at(1292)); expect(count(yes)).toBe(others); expect(drawn(yes)).toBe(others); expect(grade(yes)).toBeCloseTo(grade(no));
    }
  });
  it('two doubtful phone lines: each answer counts for itself, also when I change one, and a later sentence still counts', () => {
    const start = () => { const app = student(); app.tell(TODAY, 'maths 1h puis sur mon tel sorti avec les copains 1h30. physique 1h et après sur mon tel acheté une coque', at(1290), true); return app; }, count = (app: Olympus) => day(app).slips.scrolling ?? 0;
    const keys = (app: Olympus) => app.questions(TODAY, at(1290)).filter((x) => x.q.ask === 'slip').map((x) => x.key), one = start(); expect(count(one)).toBe(0); expect(keys(one).length).toBeGreaterThanOrEqual(1);
    if (keys(one).length === 2) { const [a, b] = keys(one) as [string, string]; one.answer(TODAY, a, true, at(1291)); expect(count(one)).toBe(1); one.answer(TODAY, b, true, at(1292)); expect(count(one)).toBe(2); one.answer(TODAY, b, false, at(1293)); expect(count(one)).toBe(1); one.answer(TODAY, a, false, at(1294)); expect(count(one)).toBe(0); one.answer(TODAY, b, true, at(1295)); expect(count(one)).toBe(1); }
    for (const [said, n] of [[false, 1], [true, 2]] as const) { const app = start(); app.answer(TODAY, keys(app)[0]!, said, at(1291)); app.tell(TODAY, 'tiktok from 21:00 to 21:20', at(1296)); expect(count(app), `${said}`).toBe(n); }
    expect(keys(one)).toHaveLength(2);
  });
  it('the day after a party: the glasses are paid once, and "did nothing all day" is already an answer', () => {
    const app = student(), eve = addDays(TODAY, -1); app.tell(eve, "gym 6 to 7, pre drinks at Tom's, 5 beers and 2 shots", at(1500, eve), true); expect(day(app, 600, eve).slips.alcohol).toBe(1);
    app.tell(TODAY, 'up at noon, hungover. rien foutu de la journée', at(1400), true); expect(day(app, 1405).slips.alcohol).toBeUndefined();
    const asked = app.questions(TODAY, at(1405)).filter(({ q }) => q.ask === 'done' && ['study', 'anki', 'business', 'sport'].includes(q.activity)); expect(plan(app, 1405).blocks.some((b) => b.activity === 'study')).toBe(true); expect(asked).toEqual([]);
    const other = student(); other.tell(TODAY, 'hungover', at(1400), true); expect(day(other, 1405).slips.alcohol).toBe(1);
  });
  it('at most 3 questions about one day, whatever I write', () => {
    const app = student(); for (const [i, t] of ['did stuff', 'worked on physics', 'some sport', 'blorped a bit', 'saw people', 'studied'].entries()) { app.tell(TODAY, t, at(1250 + i)); const q = app.questions(TODAY, at(1250 + i)); expect(q.length).toBeLessThanOrEqual(3); const open = q.find((x) => x.answered === undefined); if (open) app.answer(TODAY, open.key, open.q.ask === 'activity' ? 'hobby' : open.q.ask === 'subject' ? 'maths' : open.q.ask === 'slip' ? false : 30, at(1250 + i)); }
    expect(app.questions(TODAY, at(1300)).length).toBeLessThanOrEqual(3);
  });
  it('an answer counts once, even when I write again', () => {
    const app = student(); app.tell(TODAY, 'nothing much', at(1290)); const q = app.questions(TODAY, at(1290)).find((x) => x.q.ask === 'done')!; app.answer(TODAY, q.key, 1, at(1291)); const n = lines(app).length; expect(n).toBe(1);
    app.tell(TODAY, 'and tiktok 21 to 21:20', at(1292)); expect(lines(app)).toHaveLength(2); expect(app.questions(TODAY, at(1293)).find((x) => x.key === q.key)?.answered).toBe(1);
  });
});

describe('quests', () => {
  it('ticked, then told: counted once', () => {
    const app = student(), p = plan(app), i = p.blocks.findIndex((b) => !b.rest && b.activity === 'study'), b = p.blocks[i]!; expect(i).toBeGreaterThanOrEqual(0);
    app.tick(TODAY, i, 1, at(b.end + 5)); expect(day(app).blocks).toHaveLength(1); expect(plan(app)).toEqual(p); app.tell(TODAY, `worked on ${b.subject} for 1h`, at(1300)); expect(doneOf(day(app).blocks).filter((x) => x.activity === 'study')).toHaveLength(1); expect(day(app).blocks).toHaveLength(1);
  });
  it('a second tap takes it back, half counts for half', () => {
    const app = student(), i = plan(app).blocks.findIndex((b) => !b.rest); app.tick(TODAY, i, 1, at(1200)); app.tick(TODAY, i, 0, at(1201)); expect(day(app).blocks ?? []).toHaveLength(0);
    app.tick(TODAY, i, 0.5, at(1202)); const b = plan(app).blocks[i]!, d = day(app).blocks[0]!; expect(Math.abs(d.end - d.start - (b.end - b.start) / 2)).toBeLessThanOrEqual(5);
  });
  it('a form at 9:00 and "gym" without any hour: one training. Two told, one typed: two', () => {
    const count = (text: string): number => { const app = student(); app.add(TODAY, { activity: 'sport', sport: 'gym', start: 540, end: 600 }, at(700)); app.tell(TODAY, text, at(1290)); return rows(app.state, 'block').filter((b) => b.day === TODAY && b.sport === 'gym').length; };
    expect(count('maths 14h to 16h, gym')).toBe(1); expect(count('gym from 18h to 19h')).toBe(2); expect(count('gym from 9 to 10')).toBe(1);
  });
  it('a training typed in the form and told in the text is one training', () => {
    const app = student(); app.add(TODAY, { activity: 'sport', sport: 'gym', start: 1080, end: 1150, effort: 7, details: { session: 'push' } }, at(1160)); app.tell(TODAY, 'gym 18 to 19, maths 14 to 15', at(1300));
    expect(lines(app)).toEqual(['840-900 study maths', '1080-1150 sport gym']);
  });
});

describe('a plan that changes during the day', () => {
  it('ticking never moves the others', () => {
    const app = student(), p = plan(app); p.blocks.forEach((b, i) => { app.tick(TODAY, i, 1, at(Math.min(1430, b.end + 5))); expect(plan(app)).toEqual(p); });
  });
  it('replanning never erases what I did not do', () => {
    const app = student(), p = plan(app), total = p.blocks.reduce((s, b) => s + b.end - b.start, 0), late = 1140; app.replan(at(late)); const q = plan(app); expect(q.changed).toBe('you asked');
    for (const b of q.blocks.filter((x) => x.start >= late)) expect(b.start).toBeGreaterThanOrEqual(late); q.blocks.reduce((e, b) => { expect(b.start).toBeGreaterThanOrEqual(e); return b.end; }, 0);
    expect(q.blocks.reduce((s, b) => s + b.end - b.start, 0)).toBeGreaterThanOrEqual(total * 0.6);
    // The same evening, with and without the button: the button never gives points.
    const same = student(); for (const a of [app, same]) { a.tell(TODAY, 'stayed home, scrolled from 21 to 22', at(1320)); a.seal(TODAY, at(1321)); } const g = (a: Olympus) => gradeDay(a.world(at(1322)), TODAY).grade!.value;
    expect(g(app)).toBeLessThanOrEqual(g(same) + 0.3);
  });
  // Found by gate 6, once in 60 years of life: a stretch begun five minutes before a new plan stayed as a rest of five minutes.
  it('a plan changed at any minute never leaves a line under ten minutes, not even a rest', () => {
    const line = (start: number, minutes: number, rest: boolean) => ({ start, end: start + minutes, agent: rest ? 'hercules' as const : 'job' as const, title: rest ? 'Recovery' : 'CS', activity: rest ? 'rest' as const : 'study' as const, subject: rest ? null : 'cs' as const, sport: null, business: null, part: null, action: '', concepts: [], weight: 30, rest });
    const plan = (blocks: ReturnType<typeof line>[]) => ({ day: TODAY, madeAt: 0, blocks, advice: [], conditions: [], bed: null, light: false, basis: '', changed: '' });
    return fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 6 }), fc.boolean(), fc.boolean(), (into, a, b, first, second) => {
      const given = plan([line(480, 15 * a, first), line(600, 15 * b, second)]);
      for (const minute of [480 + into, 600 + into]) for (const x of merge(given, plan([line(minute + 30, 30, false)]), minute, []).blocks) expect(x.end - x.start).toBeGreaterThanOrEqual(10);
    }));
  });
  it('a missed quest is forgiven before an order of Zeus is broken, and before a ninth thing', () => {
    const line = (start: number, minutes: number, subject: 'maths' | 'cs' | 'physics', weight: number) => ({ start, end: start + minutes, agent: 'job' as const, title: subject, activity: 'study' as const, subject, sport: null, business: null, part: null, action: '', concepts: [], weight, rest: false });
    const plan = (blocks: ReturnType<typeof line>[], most: number | null) => ({ day: TODAY, madeAt: 0, blocks, advice: [], conditions: most === null ? [] : [{ agent: 'job' as const, kind: 'maxMinutes' as const, from: TODAY, until: TODAY, code: 'overwork', data: { minutes: most } }], bed: null, light: false, basis: '', changed: '' });
    const study = (p: { blocks: { start: number; end: number }[] }) => p.blocks.reduce((t, b) => t + b.end - b.start, 0), given = plan([line(525, 90, 'cs', 60)], null), later = [line(630, 60, 'cs', 40), line(885, 90, 'maths', 50), line(1050, 90, 'physics', 50)];
    expect(study(merge(given, plan(later, null), 625, []))).toBe(270); expect(study(merge(given, plan(later, 240), 625, []))).toBe(240);
    // Really done: it stays, whatever the order says.
    const did = [{ start: 525, end: 555, activity: 'study', subject: 'cs', sport: null }] as never; expect(merge(given, plan(later, 240), 625, did).blocks[0]!.start).toBe(525);
    const eight = Array.from({ length: 8 }, (_, k) => line(640 + 40 * k, 30, k % 2 ? 'maths' : 'physics', 10)); expect(merge(given, plan(eight, null), 625, []).blocks).toHaveLength(8);
  });
  it('a new plan at noon: one training in the day, and never more work than I manage', () => {
    const line = (start: number, minutes: number, what: { subject?: 'maths' | 'cs'; sport?: string }, weight = 50) => ({ start, end: start + minutes, agent: what.sport ? 'hercules' as const : 'job' as const, title: what.sport ?? what.subject!, activity: what.sport ? 'sport' as const : 'study' as const, subject: what.subject ?? null, sport: what.sport ?? null, business: null, part: null, action: '', concepts: [], weight, rest: false });
    const plan = (blocks: ReturnType<typeof line>[]) => ({ day: TODAY, madeAt: 0, blocks, advice: [], conditions: [], bed: null, light: false, basis: '', changed: '' }), names = (p: { blocks: { title: string }[] }) => p.blocks.map((b) => b.title);
    const morning = plan([line(480, 45, { sport: 'running' }), line(540, 90, { subject: 'cs' }, 20)]);
    // The run I missed gives its place to the gym, even a shorter one. Without any other training, it stays: a miss is never erased.
    expect(names(merge(morning, plan([line(1080, 30, { sport: 'gym' })]), 700, []))).toEqual(['cs', 'gym']); expect(names(merge(morning, plan([line(1080, 60, { subject: 'maths' })]), 700, []))).toEqual(['running', 'cs', 'maths']);
    // I manage 90 minutes: the afternoon holds them already, so the morning is forgiven. With room, it stays.
    const after = plan([line(900, 90, { subject: 'maths' })]); expect(names(merge(morning, after, 700, [], undefined, 90))).toEqual(['maths']); expect(names(merge(morning, after, 700, [], undefined, 240))).toEqual(['running', 'cs', 'maths']);
    // What I really did is never touched, and never counted against me.
    const did = [{ start: 540, end: 630, activity: 'study', subject: 'cs', sport: null }] as never; expect(names(merge(morning, after, 700, did, undefined, 90))).toEqual(['cs', 'maths']);
  });
  it('pressing it ten times changes nothing more', () => {
    const app = student(); app.replan(at(1000)); const once = plan(app).blocks; for (let i = 0; i < 10; i++) app.replan(at(1000)); expect(plan(app).blocks).toEqual(once);
  });
  it('ill at noon: the rest of the day becomes light, and Zeus says why', () => {
    const app = student(); app.tell(TODAY, 'i feel sick, fever', at(720)); const p = plan(app, 720); expect(p.light).toBe(true); expect(p.changed).toBe('your body comes first'); expect(p.blocks.filter((b) => b.start > 720 && b.activity === 'sport' && !b.rest)).toEqual([]);
  });
  it('the first day, everything I add shapes the plan at once; the next days, the word of the evening is kept', () => {
    const app = new Olympus(), put = (kind: string, key: string, fields: object, minute: number) => app.form([change(kind as 'concept', key, fields as never) as Change], at(minute)), plan = () => app.world(at(620)).plans.get(TODAY)!;
    put('profile', 'me', { wake: 450, bed: 1380 }, 600); app.open(at(600)); expect(plan().blocks.some((b) => b.title.includes('Derivatives'))).toBe(false);
    for (const subject of ['maths', 'physics', 'chemistry', 'cs']) put('concept', `c-${subject}`, { subject, title: subject === 'maths' ? 'Derivatives' : `Lesson of ${subject}`, importance: 4, difficulty: 3, hours: 4, since: TODAY }, 602);
    expect(plan().blocks.filter((b) => b.activity === 'study').every((b) => /Derivatives|Lesson/.test(b.title))).toBe(true); expect(plan().changed).toBe('');
    put('classBlock', 'k', { weekday: 4, start: 840, end: 960, title: 'English' }, 605); expect(plan().blocks.every((b) => b.end <= 840 || b.start >= 960)).toBe(true); put('mySport', 'tennis', { sport: 'tennis' }, 606); expect(plan().blocks.filter((b) => b.sport).every((b) => b.sport === 'tennis')).toBe(true);
    const old = student(), before = JSON.stringify(old.world(at(620)).plans.get(TODAY)!.blocks); old.form([change('mySport', 'tennis', { sport: 'tennis' }) as Change], at(620)); expect(JSON.stringify(old.world(at(621)).plans.get(TODAY)!.blocks)).toBe(before);
  });
  it('"yesterday" written this morning is the day I tell; written in the evening, it is not', () => {
    const app = student(); app.tell(TODAY, "hier maths de 14h à 15h", at(450, NEXT)); expect(lines(app)).toEqual(['840-900 study maths']);
    const evening = student(); evening.tell(TODAY, "hier maths de 14h à 15h", at(1300)); expect(lines(evening)).toEqual([]);
  });
  it('an evening skipped and a morning without opening: the day still has the plan made in advance, and a grade', () => {
    const LATER = addDays(TODAY, 2), text = 'maths from 9 to 11, gym from 18 to 19, up at 7, bed at 23h', read = (app: Olympus, d: string, when: At) => app.world(when).plans.get(d);
    const app = student(); expect(read(app, NEXT, at(1300))).toBeUndefined(); const draft = rows(app.state, 'draft'); expect(draft.map((d) => d.day)).toEqual([NEXT, LATER]); for (const d of draft) expect(d.blocks.length).toBeGreaterThan(0);
    // Opened again only in the evening, to tell the day.
    app.open(at(1290, NEXT)); expect(read(app, NEXT, at(1290, NEXT))!.blocks).toEqual(draft[0]!.blocks); app.tell(NEXT, text, at(1295, NEXT)); app.seal(NEXT, at(1296, NEXT)); expect(gradeDay(app.world(at(1300, NEXT)), NEXT).grade).not.toBeNull();
    // Not opened at all: told two days later.
    const away = student(); away.open(at(480, LATER)); away.tell(NEXT, text, at(485, LATER)); away.seal(NEXT, at(486, LATER)); expect(gradeDay(away.world(at(490, LATER)), NEXT).grade).not.toBeNull();
    // Opened at noon: a plan for the hours left, never a line of this morning.
    const noon = student(); noon.open(at(720, NEXT)); expect(read(noon, NEXT, at(720, NEXT))!.blocks.every((b) => b.start >= 720)).toBe(true);
  });
  it('a plan made in advance on one device never replaces the real plan of the other', () => {
    const mac = student(), phone = new Olympus(new LogState(), () => `p${Math.random()}`, 'phone'); for (const e of mac.state.events()) phone.state.apply(e);
    phone.tell(TODAY, 'maths from 9 to 11, up at 7', at(1290)); phone.seal(TODAY, at(1291)); const real = phone.world(at(1300)).plans.get(NEXT)!;
    const late = new Olympus(new LogState(), () => `m${Math.random()}`, 'mac2'); for (const e of mac.state.events()) if (e.type !== 'draft') late.state.apply(e); late.save([change('setting', 'day-started', { value: '' }) as Change], at(1310)); late.open(at(1320)); expect(rows(late.state, 'draft').length).toBeGreaterThan(0);
    for (const e of late.state.events()) phone.state.apply(e); expect(phone.world(at(1330)).plans.get(NEXT)!.blocks).toEqual(real.blocks);
  });
  it('yesterday told only this morning: today follows it, once, and never after I started', () => {
    const next = (minute: number) => at(minute, NEXT), read = (app: Olympus, minute = 700) => app.world(next(minute)).plans.get(NEXT)!, text = 'gym from 18 to 19:30, bench 5x8 at 70 kilos, squats 5x8 at 90, deadlift 4x6 at 100';
    const app = student(); app.open(next(440)); const blind = read(app); app.tell(TODAY, text, next(450)); app.seal(TODAY, next(452)); const known = read(app);
    expect(known.changed).toBe('it follows what you did yesterday'); expect(known.madeAt).toBeGreaterThan(blind.madeAt); expect(known.blocks.some((b) => /full body|legs|push/.test(b.title))).toBe(false); expect(known.blocks.length).toBeGreaterThan(0);
    // Told the evening before: the word of the evening is kept, whatever I correct in the morning.
    const kept = student(); kept.tell(TODAY, text, at(1300)); kept.seal(TODAY, at(1301)); kept.open(next(440)); const word = JSON.stringify(read(kept).blocks); kept.quick(TODAY, { mood: 2 }, next(450)); expect(JSON.stringify(read(kept).blocks)).toBe(word);
    // Something is already done today: nothing moves.
    const begun = student(); begun.open(next(440)); begun.tick(NEXT, 0, 1, next(600)); const now = JSON.stringify(read(begun).blocks); begun.tell(TODAY, text, next(605)); begun.seal(TODAY, next(606)); expect(JSON.stringify(read(begun).blocks)).toBe(now);
  });
  it('in the evening, a word about yesterday never puts a new task on today', () => {
    const next = (minute: number) => at(minute, NEXT), text = 'gym from 18 to 19:30, bench 5x8 at 70 kilos, squats 5x8 at 90, deadlift 4x6 at 100', read = (app: Olympus, minute: number) => app.world(next(minute)).plans.get(NEXT)!;
    for (const minute of [1260, 1290, 1335, 1360, 1375]) for (const about of ['its bedtime', 'its text', 'both'] as const) {
      const app = student(); app.open(next(440)); const morning = JSON.stringify(read(app, 700).blocks); app.open(next(minute));
      if (about !== 'its text') app.quick(TODAY, { bed: 1470 }, next(minute)); if (about !== 'its bedtime') app.tell(TODAY, text, next(minute)); app.quick(NEXT, { wake: 420 }, next(minute + 1));
      expect(JSON.stringify(read(app, minute + 1).blocks), `${about}, told at ${minute}`).toBe(morning); expect(app.world(next(minute + 1)).today).toBe(NEXT);
    }
  });
  it('an exam of today, added today, has its forecast', () => { const app = student(); app.form([change('exam', 'now', { subject: 'maths', day: TODAY, start: 840, title: 'Surprise', coefficient: 1 }) as Change], at(620)); expect(rows(app.state, 'exam').find((e) => e.key === 'now')!.predicted).toBeGreaterThan(0); });
  it('a new exam tomorrow changes today, a finished homework does not', () => {
    const app = student(30, (d) => d.put('studyTask', 'h', { subject: 'maths', title: 'Exercises', due: addDays(TODAY, 3) })), p = plan(app); app.form([change('studyTask', 'h', { done: true, doneOn: TODAY }) as Change], at(700)); expect(whyChange(app.world(at(700)), p)).toBeNull(); expect(plan(app)).toEqual(p);
    app.form([change('exam', 'x', { subject: 'chemistry', title: 'Test', day: NEXT, start: 600 }) as Change], at(705)); expect(plan(app).changed).toBe('a new exam'); expect(plan(app).blocks.some((b) => b.start >= 705 && b.subject === 'chemistry')).toBe(true);
  });
  it('opening the app again writes nothing', () => {
    const app = student(); const n = app.state.size; app.open(at(481)); app.open(at(485)); expect(app.state.size).toBe(n);
  });
});

describe('points, levels, streaks', () => {
  it('a level is always further than the one before', () => { for (let l = 1; l < 100; l++) { expect(threshold(l + 1) - threshold(l)).toBeGreaterThanOrEqual(l === 1 ? 1 : threshold(l) - threshold(l - 1)); expect(levelOf(threshold(l)).level).toBe(l); if (l > 1) expect(levelOf(threshold(l) - 1).level).toBe(l - 1); } expect(rankOf(1)).toBe('Mortal'); expect(rankOf(60)).toBe('Olympian'); });
  it('ninety minutes count fully, the rest for a third: one long night is not worth a week', () => {
    const job = (minutes: number): number => { const a = student(); a.tell(TODAY, `maths from 8:00 to ${8 + Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`, at(1290)); return earned(a.world(at(1291)), TODAY).job ?? 0; };
    expect(job(60)).toBe(60); expect(job(90)).toBe(90); expect(job(180)).toBe(120); expect(job(300)).toBe(160); expect(job(480)).toBe(160);
  });
  it('sealing a day gives points once; correcting it down takes nothing back', () => {
    const app = student(); app.tell(TODAY, 'maths 14 to 17', at(1290)); const won = app.seal(TODAY, at(1291)).won; expect(won.job).toBeGreaterThan(100); expect(won.zeus).toBeGreaterThan(0); expect(app.seal(TODAY, at(1292)).won).toEqual({});
    const before = points(app.world(at(1293))); app.removeBlock(rows(app.state, 'block').find((b) => b.day === TODAY)!.key, at(1294)); app.seal(TODAY, at(1295)); expect(points(app.world(at(1296)))).toEqual(before);
  });
  it('the same day sealed on two devices: the best one counts, once', () => {
    const app = student(), two = (first: number, second: number) => { const a = student(); for (const p of [first, second]) a.save([change('xp', `${TODAY}/job/${p}`, { day: TODAY, agent: 'job', points: p }) as Change], at(1300)); return points(a.world(at(1301))).job - points(app.world(at(1301))).job; };
    expect(two(90, 150)).toBe(150); expect(two(150, 90)).toBe(150);
  });
  it('a streak counts the days told, forgives today and an illness, and stops at a hole', () => {
    const d = new Desk().me(); for (const n of [1, 2, 4, 5, 7]) d.told(ago(n)); expect(streak(d.world())).toMatchObject({ days: 2, today: false }); d.put('period', 's', { type: 'sick', from: ago(3), until: ago(3) }); expect(streak(d.world()).days).toBe(4); d.told(TODAY); expect(streak(d.world())).toMatchObject({ days: 5, today: true, best: 5 });
  });
});

describe('the notification section', () => {
  it('fills during the day, at most 4, never twice', () => {
    const app = student(); for (let m = 480; m < 1500; m += 20) app.inbox(at(m)); const l = rows(app.state, 'notice'); expect(l.length).toBeGreaterThan(0); expect(l.length).toBeLessThanOrEqual(4); expect(new Set(l.map((n) => n.at)).size).toBe(l.length); for (const n of l) expect(n.at).toBeLessThanOrEqual(at(1500).now);
  });
  it('"your week is ready" only when that week tells something', () => {
    const monday = (silent: number) => { const d = new Desk().me(); let day = TODAY; while (weekday(day) !== 1) day = addDays(day, 1); for (let i = silent + 6; i > silent; i--) d.told(addDays(day, -i)); let n = 0; const app = new Olympus(d.state, () => `w${n++}`, 'mac'); app.inbox(at(600, day)); return rows(app.state, 'notice').some((x) => x.code === 'week'); };
    expect(monday(0)).toBe(true); expect(monday(9)).toBe(false);
  });
});

describe('any evening, in any order', () => {
  const phrase = fc.constantFrom('maths 14 to 15', 'gym at 18 for 1h', 'scrolled 16 to 17', 'slept until 10', 'worked on physics', 'went to bed at 1', 'j\'ai révisé la chimie de 9h à 10h', 'sick today', 'my knee hurts', 'drank 3 beers', 'feeling great', 'sold 2 flyers for 30 euros', 'tomorrow I will do cs', 'did not do maths', 'blorped with my zorb');
  type Act = { do: string; n: number; text: string };
  const act = fc.record({ do: fc.constantFrom('tell', 'tell', 'tell', 'edit', 'move', 'drop', 'tick', 'untick', 'answer', 'answer', 'notme', 'quick', 'replan', 'erase', 'seal', 'open', 'add', 'undo'), n: fc.integer({ min: 0, max: 7 }), text: phrase });
  const play = (app: Olympus, acts: readonly Act[], start = 500): number => {
    let m = start; for (const a of acts) {
      m += 37; const t = at(m), mine = rows(app.state, 'block').filter((b) => b.day === TODAY), b = mine[a.n % Math.max(1, mine.length)];
      if (a.do === 'tell') app.tell(TODAY, a.text, t); else if (a.do === 'edit' && b) app.editBlock(b.key, { right: { activity: 'study', subject: 'cs', sport: null } }, t); else if (a.do === 'move' && b) app.editBlock(b.key, { start: 600 + 15 * a.n, end: 660 + 15 * a.n }, t); else if (a.do === 'drop' && b) app.removeBlock(b.key, t);
      else if (a.do === 'tick' || a.do === 'untick') app.tick(TODAY, a.n, a.do === 'tick' ? 1 : 0, t); else if (a.do === 'answer') { const q = app.questions(TODAY, t).find((x) => x.answered === undefined); if (q) app.answer(TODAY, q.key, 'options' in q.q ? q.q.options[a.n % q.q.options.length]! : q.q.ask === 'subject' ? 'maths' : q.q.ask === 'slip' ? a.n % 2 === 0 : a.n / 7, t); }
      else if (a.do === 'notme') app.notMe(TODAY, 'scrolling', t); else if (a.do === 'quick') app.quick(TODAY, { mood: 1 + (a.n % 5), ...(a.n % 2 ? { wake: 500 } : { habit: { key: 'scrolling', times: a.n % 3 } }) }, t); else if (a.do === 'replan') app.replan(t); else if (a.do === 'erase') { const x = app.raw(TODAY, t).texts[a.n]; if (x) app.rewrite(TODAY, x.key, '', t); }
      else if (a.do === 'seal') app.seal(TODAY, t); else if (a.do === 'open') app.open(t); else if (a.do === 'add') app.add(TODAY, { activity: 'sport', sport: 'gym', start: 1000 + a.n, end: 1060 + a.n }, t); else if (a.do === 'undo' && b) { const c = [change('block', b.key, { start: 5, end: 25 }) as Change], back = app.inverse(c); const was = JSON.stringify(rows(app.state, 'block')); app.save(c, t); app.undo(back, t); expect(JSON.stringify(rows(app.state, 'block'))).toBe(was); }
    } return m;
  };
  it('never breaks, keeps the rules, and points never go down', () => fc.assert(fc.property(fc.array(act, { minLength: 1, maxLength: 9 }), (acts) => {
    const app = student(12); let best = points(app.world(at(490))), m = 500;
    for (const a of acts) { m = play(app, [a], m); const w = app.world(at(m)), p = points(w); for (const k of Object.keys(p) as (keyof typeof p)[]) expect(p[k]).toBeGreaterThanOrEqual(best[k]); best = p; }
    const w = app.world(at(m)), p = w.plans.get(TODAY)!; [...p.blocks].sort((a, b) => a.start - b.start).reduce((e, b) => { expect(b.start).toBeGreaterThanOrEqual(e); expect(b.end).toBeGreaterThan(b.start); return b.end; }, 0);
    expect(app.questions(TODAY, at(m)).length).toBeLessThanOrEqual(3); const g = gradeDay(w, TODAY).grade; if (g) { expect(g.value).toBeGreaterThanOrEqual(0); expect(g.value).toBeLessThanOrEqual(20); }
    // Another device that receives the same events in the opposite order sees the same thing.
    const other = new LogState(); for (const e of [...app.state.events()].reverse()) other.apply(e); expect(new World(other, at(m).now, TZ, TODAY).plans.get(TODAY)).toEqual(p); expect(rows(other, 'block').map((b) => b.key).sort()).toEqual(rows(app.state, 'block').map((b) => b.key).sort());
  }), { numRuns: 60 }), 60_000);
});

describe('a step I told in my own words', () => {
  const seller = () => { const app = student(30, (d) => d.put('planStep', 'p', { business: null, title: 'Sell my old bike', order: 0, done: false, doneOn: null, part: null })), all = plan(app).blocks, last = all.at(-1)!;
    app.save([change('plan', TODAY, { blocks: [...all.filter((b) => b.end <= 1140), { ...last, activity: 'business', subject: null, sport: null, concepts: [], title: 'Sell my old bike', start: 1140, end: 1170, rest: false }] }) as Change], at(480)); return app; };
  const step = (app: Olympus) => rows(app.state, 'planStep').find((x) => x.title === 'Sell my old bike')!, asked = (app: Olympus) => app.questions(TODAY, at(1300)).filter((x) => x.q.ask === 'done' && x.q.title === 'Sell my old bike');
  it('"sold my old bike 80€" ticks it: no question left, and I can still take it back', () => {
    const app = seller(); expect(plan(app).blocks.map((b) => b.title)).toContain('Sell my old bike'); app.tell(TODAY, 'sold my old bike 80€!! maths 1h', at(1290));
    expect(asked(app).filter((x) => x.answered === undefined)).toEqual([]); expect(step(app).done).toBe(true); expect(lines(app).some((x) => x.includes('business'))).toBe(true);
    const q = asked(app)[0]!; app.answer(TODAY, q.key, 0, at(1300)); expect(step(app).done).toBe(false); expect(lines(app).some((x) => x.includes('business'))).toBe(false); expect(asked(app)[0]!.answered).toBe(0);
  });
  it('sold something else: Zeus still asks', () => { const app = seller(); app.tell(TODAY, 'sold my old phone 80€, maths 1h', at(1290)); expect(step(app).done).toBe(false); expect(asked(app).map((x) => x.answered)).toEqual([undefined]); });
});
