// What the screens show, on full lives and on an empty app: always complete, never a broken number, and the same as the engines.
import { describe, expect, it } from 'vitest';
import { demo, TZ } from '../../scripts/demo-life.ts';
import { gradeDay } from '../../src/agents/zeus/grade.ts';
import type { At } from '../../src/app/olympus.ts';
import { Olympus } from '../../src/app/olympus.ts';
import { VIEWS, type ViewName, type ViewOf } from '../../src/app/views/index.ts';
import { addDays, momentOf, weekday } from '../../src/core/day.ts';
import { change, rows, type Change } from '../../src/core/model/read.ts';
import { PEOPLE } from '../../simlab/people.ts';
import { toldBefore } from '../../src/ui/told.ts';
import { spot } from '../../src/ui/kit/spot.ts';
import { lanes, LEAST, nameOf, PX, reach } from '../../src/ui/kit/lanes.ts';

const at = (day: string, minute: number): At => ({ now: momentOf(day, minute, TZ), tz: TZ });
const show = <N extends ViewName>(app: Olympus, n: N, a: At, args?: unknown): ViewOf<N> => (VIEWS[n] as (app: Olympus, at: At, args?: unknown) => ViewOf<N>)(app, a, args);
/** Every place where a screen would show something broken. */
const broken = (x: unknown, path = ''): string[] => (typeof x === 'number' && !Number.isFinite(x) ? [path] : typeof x === 'string' ? (/NaN|undefined|Infinity|\[object|null/.test(x) ? [`${path}: ${x}`] : []) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => broken(v, `${path}.${k}`)) : x === undefined || typeof x === 'function' ? [`${path} is ${typeof x}`] : []);
const SCREENS: ViewName[] = ['home', 'day', 'job', 'money', 'hercules', 'life', 'week', 'month', 'days', 'inbox', 'settings'];

describe('every screen', () => {
  it('the first evening: the way to a better plan, no invented past, and a reason for an earlier night', () => {
    const app = new Olympus(), a = at('2026-11-12', 1120); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change], a); app.open(a);
    const h = show(app, 'home', a); expect(h.word).toMatchObject({ to: '#/job', button: 'Add' }); expect(h.quests.map((q) => q.why).join(' ')).not.toMatch(/without|silent|waited|nothing/i);
    expect(h.quests.length, 'a first evening is a small win, not a wall').toBeGreaterThan(0); expect(h.quests.length).toBeLessThanOrEqual(2); expect(h.quests.reduce((s, q) => s + q.end - q.start, 0)).toBeLessThanOrEqual(90); expect(h.quests.some((q) => q.tone === 'life')).toBe(false);
    expect(show(app, 'inbox', a).items.filter((x) => x.at < a.now), 'no message from an hour when nothing was planned').toEqual([]);
    expect(h.bed).toBeLessThan(1410); expect(h.bedWhy).toMatch(/8 hours/);
    app.form([change('exam', 'm', { subject: 'maths', title: 'Test', day: '2026-11-20', start: 600 }) as Change], a); expect(show(app, 'home', a).word.button).not.toBe('Add');
    app.form([change('profile', 'me', { bed: 1350 }) as Change], a); expect(show(app, 'home', a).bedWhy).toBe('');
  });
  it('the first week: "not told" counts from the first evening, not from the Monday before', () => {
    const app = new Olympus(), a = (d: number, m: number) => at(addDays('2026-11-12', d), m); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change], a(0, 1120)); // a Thursday
    app.tell('2026-11-12', 'maths 5pm to 6pm, gym 6:30 to 7:30pm', a(0, 1350)); app.tell('2026-11-14', 'physics 2pm to 3pm', a(2, 1350));
    expect(show(app, 'week', a(3, 600)).missing).toBe(1); // only the Friday
  });
  it('Zeus never says that nothing is planned right above what is planned now (a night owl, played by hand)', () => {
    const words = new Set<string>(); let now = 0;
    for (const [who, days] of [['night-owl', 3], ['irregular', 2], ['founder', 20]] as const) {
      const { app, today } = demo(who, days);
      for (let m = 480; m < 1380; m += 15) { const h = show(app.app, 'home', at(today, m)); words.add(h.word.text.replace(/\d\d:\d\d/, 'HH:MM')); if (h.next?.now) now++; if (h.next) expect(h.word.text, `${who} ${m}`).not.toMatch(/Nothing is planned/); if (h.next?.now) expect(h.word.text, `${who} ${m}`).not.toMatch(/^Free until/); }
    }
    expect(now).toBeGreaterThan(10); expect(words.size).toBeGreaterThan(3);
  });
  it('the name of a class never sticks out from under one of my lines', () => {
    const chem = { start: 780, end: 840 }; expect(nameOf(chem, [])).toBe(''); expect(nameOf(chem, [{ start: 840, end: 900 }])).toBe('');
    expect(nameOf(chem, [{ start: 780, end: 828 }, { start: 830, end: 1000 }])).toBe('covered'); expect(nameOf(chem, [{ start: 820, end: 900 }])).toBe('above'); expect(nameOf(chem, [{ start: 700, end: 790 }])).toBe('');
  });
  it('an exam I announce keeps its subject and its day, and Hercules never plans a session when I am ill (a founder, played by hand)', () => {
    const app = new Olympus(), a = at('2026-11-12', 1360); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change], a);
    app.tell('2026-11-12', "physics 1h, interro d'info vendredi", a); expect(show(app, 'day', a, { day: '2026-11-12' }).facts).toContain('Later: CS exam');
    app.tell('2026-11-12', 'physics 1h, maths exam tomorrow', a); expect(show(app, 'day', a, { day: '2026-11-12' }).facts).toContain('Tomorrow: Maths exam');
    expect(show(app, 'hercules', a).ill).toBe(false); app.tell('2026-11-12', 'fever, slept all day', a); expect(show(app, 'hercules', a).ill).toBe(true);
  });
  it('no line shows an internal code, nor the same words twice, and a lesson I give counts for my business', () => {
    const app = new Olympus(), a = at('2026-11-12', 1360), id = '9c584d9d-7dff-40fd-90c9-72eeb805bb01'; app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('business', id, { title: 'Maths tutoring', type: 'service', status: 'active', budget: 5000 }) as Change], a);
    app.tell('2026-11-12', 'bossé sur maths tutoring 14h-15h30. donné un cours de maths à un élève de 17h à 18h, 20€', a); const d = show(app, 'day', a, { day: '2026-11-12' }), lines = d.real.filter((l) => l.activity === 'business');
    expect(lines.map((l) => [l.start, l.end, l.title])).toEqual([[840, 930, 'Maths tutoring'], [1020, 1080, 'Maths tutoring']]); for (const l of lines) expect(l.sub).not.toMatch(/9c58|Maths tutoring/);
    expect(show(app, 'money', a).businesses[0]!.work.map((w) => w.action).join(' ')).not.toMatch(/9c58/); expect(rows(app.state, 'moneyEntry').map((m) => [m.type, m.cents, m.business])).toEqual([['revenue', 2000, id]]);
  });
  it('a planned rest says its name once', () => {
    const { app, today } = demo('athlete', 45); let rests = 0; for (let i = 0; i < 40; i++) for (const l of show(app.app, 'day', at(today, 480), { day: addDays(today, -i) }).planned) { rests += Number(l.rest); if (l.sub) expect(l.sub).not.toBe(l.title); } expect(rests).toBeGreaterThan(0);
  });
  it('a business that still loses money says about when it is paid back, never a day it cannot know', () => {
    const start = (sale: number, weeks: number) => { const app = new Olympus(), a = at('2026-11-12', 720), put = (key: string, type: 'revenue' | 'investment', cents: number, day: string) => change('moneyEntry', key, { business: 'b', type, cents, day, note: '' }) as Change;
      app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('business', 'b', { title: 'Stickers', type: 'product', status: 'active', budget: 90000 }) as Change, put('i', 'investment', 60000, '2026-08-20'), ...Array.from({ length: weeks }, (_, i) => put(`s${i}`, 'revenue', sale, addDays('2026-11-10', -7 * i)))], a); return show(app, 'money', a).businesses[0]!; };
    const slow = start(3000, 11); expect(slow.profit).toBe(-27000); expect(slow.even).toBeNull(); expect(slow.evenSoon).toBe('January 2027'); expect(slow.roi).toBeCloseTo(-0.45);
    expect(start(3000, 3).evenSoon, 'too few facts').toBeNull(); expect(start(1, 11).evenSoon, 'more than two years').toBeNull(); const won = start(9000, 11); expect(won.even).not.toBeNull(); expect(won.evenSoon).toBeNull();
  });
  it('every entry of a business can be reached and corrected, however old', () => {
    const app = new Olympus(), a = at('2026-11-12', 720); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('business', 'b', { title: 'Stickers', type: 'product', status: 'active' }) as Change, ...Array.from({ length: 130 }, (_, i) => change('moneyEntry', `e${i}`, { business: 'b', type: 'revenue', cents: 100, day: addDays('2026-11-11', -i), note: '' }) as Change)], a);
    expect(show(app, 'money', a).businesses[0]!.entries).toHaveLength(130);
  });
  it('Money names as best what its own list puts first', () => {
    const { app, today } = demo('founder', 60), v = show(app.app, 'money', at(today, 480)), best = /works best for you: (.+) \(/.exec(v.head.report.advice)?.[1];
    expect(v.works.length).toBeGreaterThan(0); expect(v.works.every((w) => w.tried >= 2)).toBe(true); if (best) expect(best).toBe(v.works[0]!.action);
    const chances = v.works.map((w) => w.chance); expect(chances).toEqual([...chances].sort((a, b) => b - a));
  });
  it('a dark evening: Home shows a kind word, no list, no circles, no old grades', () => {
    const app = new Olympus(), day = '2026-11-13', now = at(day, 1350); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('concept', 'c', { subject: 'maths', title: 'Limits', importance: 4, difficulty: 3, since: '2026-11-01', hours: 5 }) as Change], at(day, 420)); app.open(at(day, 480));
    expect(show(app, 'home', at(day, 600)).quests.length).toBeGreaterThan(0); app.tell(day, 'je veux que tout s’arrête', now);
    const h = show(app, 'home', now); expect(h.calm).toBe(true); expect(h.quests).toEqual([]); expect(h.next).toBeNull(); expect(h.after).toBeNull(); expect(h.week).toEqual([]); expect(h.grade).toBeNull(); expect(h.side).toBeNull(); expect(h.word.button).toBe('Read');
  });
  it('back after nine days: a welcome, no reproach; not after one missed evening, and not once something is done', () => {
    const told = (days: number) => { const app = new Olympus(), last = '2026-11-13'; app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('concept', 'c', { subject: 'maths', title: 'Limits', importance: 4, difficulty: 3, since: '2026-11-01', hours: 5 }) as Change], at('2026-11-12', 480)); app.tell(last, 'studied maths 1h at 17:00', at(last, 1350)); app.close(last, at(last, 1360)); const day = addDays(last, days), now = at(day, 480); app.open(now); return { app, now, day }; };
    const nine = told(9), text = show(nine.app, 'home', nine.now).word.text; expect(text).toMatch(/^Good to see you again\./); expect(text).not.toMatch(/without|silent|days|missed/i);
    const one = told(2); expect(show(one.app, 'home', one.now).word.text).not.toMatch(/again/);
    nine.app.tick(nine.day, 0, 1, nine.now); expect(show(nine.app, 'home', nine.now).word.text).not.toMatch(/again/);
  });
  it('on a Monday morning the week is the one that just ended; on the first of a month, the month too', () => {
    const app = new Olympus(); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change], at('2026-11-25', 480));
    for (const day of ['2026-11-26', '2026-11-29']) { app.tell(day, 'studied maths 1h at 17:00', at(day, 1350)); app.close(day, at(day, 1360)); }
    const week = (d: string) => show(app, 'week', at(d, 480)); expect(week('2026-11-30')).toMatchObject({ from: '2026-11-23', until: '2026-11-29', empty: false, running: false, hasNext: true }); expect(show(app, 'week', at('2026-11-30', 480), { until: '2026-12-06' }).empty).toBe(true);
    expect(show(app, 'month', at('2026-12-01', 480))).toMatchObject({ from: '2026-11-01', empty: false, hasNext: true }); expect(show(new Olympus(), 'week', at('2026-11-30', 480)).until).toBe('2026-12-06');
  });
  it('Home never reminds me of something done, nor of a bedtime that is over; at the end of the day only one thing counts', () => {
    const app = new Olympus(), day = '2026-11-12', a = (m: number) => at(day, m); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('exam', 'm', { subject: 'maths', title: 'Test', day: '2026-11-20', start: 600 }) as Change], a(480)); app.open(a(485));
    const q = show(app, 'home', a(490)).quests.find((x) => !x.rest && x.why)!, note = (code: string, minute: number, title: string) => app.save([change('notice', `${code}/${minute}`, { at: a(minute).now, title, body: 'Now.', read: false, code }) as Change], a(minute));
    for (const x of show(app, 'home', a(490)).quests) if (!x.rest && x.end <= q.start) app.tick(day, x.index, 1, a(490));
    note('task', q.start - 5, q.title); expect(show(app, 'home', a(q.start + 1)).word.text).toContain(q.title);
    app.tick(day, q.index, 1, a(q.start + 2)); expect(show(app, 'home', a(q.start + 3)).word.text).not.toContain(`${q.title}. Now.`);
    const bed = show(app, 'home', a(1200)).bed!; note('bed', bed - 30, 'Bed soon'); expect(show(app, 'home', a(bed - 20)).word.text).toMatch(/closing/); const late = show(app, 'home', a(bed + 25)); expect(late.word).toMatchObject({ to: '#/tell', button: 'Tell my day' }); expect(late.next).toBeNull();
  });
  it('Home: a new plan is news for two hours; work whose hour is over can move, and asking twice is useless', () => {
    const app = new Olympus(), day = '2026-11-12', a = (m: number) => at(day, m); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('exam', 'm', { subject: 'maths', title: 'Test', day: '2026-11-20', start: 600 }) as Change], a(430)); app.open(a(440));
    app.form([change('exam', 'c', { subject: 'chemistry', title: 'Test', day: '2026-11-13', start: 600 }) as Change, change('dayFacts', '2026-11-10', { day: '2026-11-10', told: true }) as Change], a(500));
    const plan = () => app.world(a(1300)).plans.get(day)!; app.save([change('plan', day, { changed: 'a new exam', madeAt: a(500).now }) as Change], a(500)); expect(show(app, 'home', a(510)).word.text).toBe('New plan: a new exam.'); expect(show(app, 'home', a(700)).word.text).not.toMatch(/New plan/);
    const over = plan().blocks.filter((b) => !b.rest && b.agent !== 'life'), end = Math.max(...over.map((b) => b.end)); expect(over.length).toBeGreaterThan(0);
    const late = show(app, 'home', a(Math.min(1200, end + 20))).word; expect(late.to).toBe('replan'); expect(late.text).toMatch(/not ticked/);
    const then = a(Math.min(1200, end + 20)); app.replan(then); expect(show(app, 'home', then).word.text).not.toMatch(/not ticked|New plan/);
  });
  it('once graded, Home shows tomorrow, and the grade leads to where the points went', () => {
    const app = new Olympus(), day = '2026-11-12', a = (m: number) => at(day, m); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('exam', 'm', { subject: 'maths', title: 'Test', day: '2026-11-20', start: 600 }) as Change], a(480)); app.open(a(485));
    const q = show(app, 'home', a(490)).quests.find((x) => x.activity === 'study')!; app.tell(day, `up at 7, ${q.title} for ${Math.ceil((q.end - q.start) * 0.85)} min`, a(1380));
    const before = show(app, 'home', a(1381)); expect(before.after).toBeNull(); expect(before.quests[q.index]!.done, 'four fifths of a task is a task done').toBe(1);
    app.seal(day, a(1382)); const h = show(app, 'home', a(1383)); expect(h.after!.day).toBe('2026-11-13'); expect(h.after!.lines.length).toBeGreaterThan(0); expect(h.grade!.to).toBe('#/tell'); expect(h.word.to).toBe('#/tell');
    expect(show(app, 'home', at('2026-11-13', 480))).toMatchObject({ after: null, grade: { label: 'yesterday', to: `#/reports/day/${day}` } });
  });
  it('a subject I never touched stays, with its usual target', () => { const app = new Olympus(); app.save([change('profile', 'me', { wake: 450, bed: 1380 }) as Change, change('subject', 'maths', { subject: 'maths', target: 17, coefficient: 1 }) as Change], at('2026-11-12', 600)); expect(show(app, 'job', at('2026-11-12', 601))).toMatchObject({ subjects: [{ name: 'Maths', target: 17 }, { name: 'Physics', target: 14 }, { name: 'Chemistry', target: 14 }, { name: 'CS', target: 14 }] }); });
  it('has something to show on an empty app', () => { const app = new Olympus(); for (const s of SCREENS) expect(broken(show(app, s, at('2026-11-12', 600))), s).toEqual([]); expect(show(app, 'home', at('2026-11-12', 600)).ready).toBe(false); });
  it.each(PEOPLE.map((p) => p.id))('is complete on the life of %s, at any hour', (who) => {
    const { app: sim, today } = demo(who, 30), app = sim.app;
    for (const [day, minute] of [[today, 5], [today, 480], [today, 780], [today, 1290], [addDays(today, 1), 60]] as const) { app.open(at(day, minute)); for (const s of SCREENS) expect(broken(show(app, s, at(day, minute))), `${s} at ${minute}`).toEqual([]); }
    for (let i = 1; i <= 20; i++) { const d = addDays(today, -i), v = show(app, 'day', at(today, 480), { day: d }), g = gradeDay(app.world(at(today, 480)), d).grade; expect(broken(v), d).toEqual([]); expect(v.grade?.value ?? null, d).toBe(g?.shown ?? null); if (v.grade) expect(20 + v.grade.falls.reduce((s, f) => s + f.points, 0), `the points lost explain the grade of ${d}`).toBeCloseTo(v.grade.value, 0); }
  });
});
describe('the lines of a day', () => {
  const at = (...l: [number, number][]) => lanes(l.map(([start, end], i) => ({ key: String(i), start, end })));
  it('a quarter of an hour never pushes the next line into half a column: it is drawn just below', () => {
    const l = at([990, 1005], [1005, 1060]); expect(l.get('0')).toEqual([0, 1, 0]); const [lane, of, lower] = l.get('1')!; expect([lane, of]).toEqual([0, 1]); expect(lower).toBeGreaterThan(0); expect(1005 * PX + lower).toBeGreaterThanOrEqual(990 * PX + LEAST); expect(lower).toBeLessThan(12);
  });
  it('two things at the same time share the width, and the next one has it all again', () => {
    const l = at([600, 700], [630, 690], [700, 760]); expect(l.get('0')!.slice(0, 2)).toEqual([0, 2]); expect(l.get('1')!.slice(0, 2)).toEqual([1, 2]); expect(l.get('2')!.slice(0, 2)).toEqual([0, 1]);
    const beside = at([600, 720], [610, 625], [625, 640]); expect(beside.get('1')!.slice(0, 2)).toEqual([1, 2]); expect(beside.get('2')!.slice(0, 2), 'under the first short line, not in a third column').toEqual([1, 2]);
  });
  it('a thin line answers to the finger in the free room around it, never on its neighbour', () => {
    const l = reach([{ key: 'thin', start: 990, end: 1005 }, { key: 'next', start: 1005, end: 1060 }, { key: 'long', start: 1100, end: 1200 }]); expect(l.get('thin')).toEqual([20, 0]); expect(l.get('long')).toEqual([0, 0]); const [up, down] = l.get('next')!; expect(up).toBe(0); expect(down).toBeGreaterThan(0);
    const packed = reach([600, 615, 630].map((start, i) => ({ key: String(i), start, end: start + 15 }))); expect(packed.get('1')).toEqual([0, 0]);
  });
  it('squeezed between two lines, a short one borrows from a tall neighbour, never from a short one', () => {
    const l = reach([{ key: 'tall', start: 900, end: 1020 }, { key: 'thin', start: 1020, end: 1050 }, { key: 'low', start: 1050, end: 1080 }]), [up, down] = l.get('thin')!; expect(down, 'only the hair between them').toBeLessThanOrEqual(2); expect(up + down).toBeGreaterThanOrEqual(18); expect(2 * 60 * 0.92 - 2 - up, 'the tall one keeps a finger').toBeGreaterThanOrEqual(44); expect(l.get('tall')).toEqual([0, 0]);
  });
  it('the last number of a chart is never written on a line', () => {
    const own = [[0, 60], [290, 60], [310, 62]] as const, other = [[0, 80], [270, 58], [280, 42], [310, 62]] as const, foot = spot(52, 285, 316, [own, other], 12, 118);
    const crossed = (f: number) => [own, other].some((l) => l.some(([x, y], i) => { const b = l[i + 1]; if (!b) return false; for (let k = 0; k <= 20; k++) { const px = x + ((b[0] - x) * k) / 20, py = y + ((b[1] - y) * k) / 20; if (px >= 285 && px <= 316 && py > f - 11 && py < f + 1) return true; } return false; }));
    expect(crossed(52)).toBe(true); expect(crossed(foot)).toBe(false); expect(foot).toBeGreaterThanOrEqual(12); expect(foot).toBeLessThanOrEqual(118);
    expect(spot(52, 285, 316, [[[0, 90], [310, 90]]], 12, 118), 'free: it does not move').toBe(52);
  });
  it('the free room between two short lines is given once', () => {
    const lines = [{ key: 'a', start: 990, end: 1050 }, { key: 'b', start: 1050, end: 1080 }, { key: 'c', start: 1095, end: 1140 }], l = reach(lines), gap = (1095 - 1080) * 0.92 + 2;
    expect(l.get('b')![1] + l.get('c')![0], 'never more than there is').toBeLessThanOrEqual(gap); for (const x of lines) { const [up, down] = l.get(x.key)!; expect((x.end - x.start) * 0.92 - 2 + up + down, x.key).toBeGreaterThanOrEqual(43); }
  });
  it('lines with room between them stay at their exact hour', () => { for (const x of at([600, 660], [690, 700], [800, 900]).values()) expect(x).toEqual([0, 1, 0]); });
});
describe('a form that completes my text', () => {
  const line = (x: object) => ({ key: 'k', start: 1050, end: 1065, activity: 'anki', subject: 'chemistry', sport: null, from: 'text', ...x }) as never;
  it('takes the hour I already told: the same cards or the same sport, once', () => {
    const real = [line({}), line({ subject: 'maths', start: 900 }), line({ activity: 'sport', subject: null, sport: 'gym', start: 1100, end: 1190 })];
    expect(toldBefore(real, { activity: 'anki', subject: 'chemistry', sport: null })?.start).toBe(1050); expect(toldBefore(real, { activity: 'sport', subject: null, sport: 'gym' })?.end).toBe(1190);
    for (const x of [{ activity: 'anki', subject: null, sport: null }, { activity: 'anki', subject: 'cs', sport: null }, { activity: 'sport', subject: null, sport: 'running' }, { activity: 'study', subject: 'chemistry', sport: null }] as const) expect(toldBefore(real, x)).toBeNull();
    expect(toldBefore([...real, line({ from: 'form' })], { activity: 'anki', subject: 'chemistry', sport: null }), 'a second session is a new one').toBeNull();
  });
  it('told at 17:30, numbers typed at 23:00: one session, not two', () => {
    const app = new Olympus(), day = '2026-11-12', a = at(day, 1380); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change], a); app.tell(day, 'anki chemistry from 17:30 to 17:45', a);
    const told = toldBefore(show(app, 'day', a, { day }).real, { activity: 'anki', subject: 'chemistry', sport: null })!; app.add(day, { activity: 'anki', subject: 'chemistry', start: told.start, end: told.end }, a);
    expect(rows(app.state, 'block').filter((b) => b.day === day && b.activity === 'anki').map((b) => [b.start, b.end])).toEqual([[1050, 1065]]);
  });
});

it('a class I said was cancelled is no longer drawn, the others stay', () => {
  const app = new Olympus(), a = at('2026-11-12', 1300); app.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('classBlock', 'c', { subject: 'chemistry', title: 'chemistry', weekday: weekday('2026-11-12'), start: 600, end: 720 }) as Change, change('classBlock', 'm', { subject: 'maths', title: 'maths', weekday: weekday('2026-11-12'), start: 840, end: 900 }) as Change], a); app.open(a);
  const drawn = () => show(app, 'day', a, '2026-11-12').busy.filter((x) => x.kind === 'class').map((x) => x.title); expect(drawn()).toEqual(['Chemistry', 'Maths']);
  app.tell('2026-11-12', 'chem lab was cancelled so I went cycling 40 min instead', a); expect(drawn()).toEqual(['Maths']);
});
