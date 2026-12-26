// Real people leave holes: an exam without its hour, homework without a day, a chapter without a length, no class, no business (D271).
// The virtual people of the simulation fill in everything, so these lives are made here.
import { describe, expect, it } from 'vitest';
import { Olympus } from '../../src/app/olympus.ts';
import { dayView } from '../../src/app/views/day.ts';
import { homeView } from '../../src/app/views/home.ts';
import { addDays, momentOf, weekday, type Day } from '../../src/core/day.ts';
import { change, rows, type Change } from '../../src/core/model/read.ts';
import { dayReport } from '../../src/agents/zeus/report.ts';
import { Rng } from '../../simlab/rng.ts';

const S = ['maths', 'physics', 'chemistry', 'cs'] as const, TZ = 'Europe/Paris', at = (day: Day, m: number) => ({ now: momentOf(day, m, TZ), tz: TZ });
const SAID = ['maths 1h', 'gym 1h then maths 2 to 4', 'class then rest', 'worked on my business 1h', 'physics 17 to 18, saw friends', 'cs 2h, homework done', 'guitar 1h'];
describe('lives with holes', () => {
  it.each(Array.from({ length: 24 }, (_, i) => i))('life %i: every plan holds', (n) => {
    const r = new Rng(`holes/${n}`), some = (p: number) => r.next() < p, or = <T,>(x: T, p: number): T | null => (some(p) ? x : null), start = addDays('2026-09-07' as Day, Math.floor(r.next() * 200)), l: Change[] = [change('profile', 'me', some(0.7) ? { wake: 360 + Math.floor(r.next() * 40) * 5, bed: 1320 + Math.floor(r.next() * 40) * 5 } : {}) as Change];
    for (const x of S) {
      if (some(0.5)) for (let i = 0; i < 3; i++) l.push(change('concept', `${x}${i}`, { subject: x, title: `${x} chapter ${i}`, importance: 3, difficulty: 3, hours: or(3, 0.5), since: or(addDays(start, -3), 0.5) }) as Change);
      if (some(0.5)) l.push(change('exam', `e${x}`, { subject: x, title: 'Exam', day: addDays(start, Math.floor(r.next() * 10)), start: or(480 + Math.floor(r.next() * 20) * 30, 0.4) }) as Change);
      if (some(0.5)) l.push(change('studyTask', `t${x}`, { subject: x, title: `${x} homework`, due: or(addDays(start, Math.floor(r.next() * 6)), 0.5), minutes: or(45, 0.5) }) as Change);
      if (some(0.5)) { const from = 480 + Math.floor(r.next() * 5) * 120; l.push(change('classBlock', `c${x}`, { weekday: 1 + Math.floor(r.next() * 6), start: from, end: from + 110, title: x, subject: or(x, 0.7) }) as Change); }
    }
    if (some(0.4)) l.push(change('business', 'b', { title: 'Stickers', type: 'product', status: some(0.5) ? 'idea' : 'active' }) as Change); if (some(0.4)) l.push(change('dream', 'd', { title: 'See Japan', deadlineAge: 30, importance: 3 }) as Change); if (some(0.5)) l.push(change('mySport', 'gym', { sport: 'gym', active: true }) as Change);
    let id = 0; const app = new Olympus(undefined, () => `x${id++}`, 'mac'); app.save(l, at(start, 470));
    for (let k = 0; k < 7; k++) {
      const day = addDays(start, k), t = at(day, 480 + Math.floor(r.next() * 200)); app.open(t); homeView(app, t); dayView(app, t); const w = app.world(t), plan = w.plans.get(day)!; expect(plan, `day ${k}`).toBeTruthy();
      const blocks = [...plan.blocks].sort((a, b) => a.start - b.start), classes = rows(app.state, 'classBlock').filter((c) => c.weekday === weekday(day)), hour = (e: { subject: string; start: number | null }) => e.start ?? classes.filter((c) => c.subject === e.subject).sort((a, b) => a.start - b.start)[0]?.start ?? 540;
      blocks.forEach((b, i) => {
        const say = `day ${k}: ${b.title} ${b.start}-${b.end}`, clear = (a: number, z: number) => b.end <= a || b.start >= z; if (i) expect(b.start, say).toBeGreaterThanOrEqual(blocks[i - 1]!.end); expect(b.end, say).toBeLessThanOrEqual(plan.bed ?? w.me.bed); expect(`${b.title} ${b.action}`, say).not.toMatch(/undefined|null|NaN/);
        for (const c of classes) expect(clear(c.start, c.end), `${say}, class at ${c.start}`).toBe(true); for (const e of rows(app.state, 'exam')) if (e.day === day) expect(clear(hour(e), hour(e) + 60), `${say}, ${e.subject} exam at ${hour(e)}`).toBe(true);
      });
      expect(JSON.stringify(plan.advice)).not.toMatch(/undefined|NaN|Infinity/); if (some(0.8)) { app.tell(day, SAID[Math.floor(r.next() * SAID.length)]!, at(day, 1310), true); dayView(app, at(day, 1311)); }
    }
  });
  it('homework without a day is planned all the same, and says so', () => {
    let id = 0; const app = new Olympus(undefined, () => `x${id++}`, 'mac'), day = '2026-11-16' as Day; app.save([change('profile', 'me', {}) as Change, change('studyTask', 't', { subject: 'maths', title: 'Exercises 4 to 9', due: null }) as Change], at(day, 470)); app.open(at(day, 480));
    const plan = app.world(at(day, 480)).plans.get(day)!; expect(plan.blocks.some((b) => b.title === 'Maths: Exercises 4 to 9')).toBe(true); expect(plan.advice.find((a) => a.title === 'Maths: Exercises 4 to 9')?.code).toBe('job/someday');
  });
});

describe('free time and the step of a dream are two things', () => {
  const D = (k: number) => addDays('2026-11-23' as Day, k), begin = () => { let id = 0; const app = new Olympus(undefined, () => `x${id++}`, 'mac'); app.save([change('profile', 'me', { wake: 480, bed: 1410 }), change('dream', 'd', { title: 'Learn to surf', deadlineAge: 30, importance: 3 }), change('mySport', 'gym', { sport: 'gym', active: true })] as Change[], at(D(0), 400)); app.open(at(D(0), 480)); return app; };
  it('a new plan in the day never calls the free evening "Learn to surf: Find out what it takes"', () => {
    const app = begin(); let seen = 0, free = 0;
    for (let k = 0; k < 6; k++) {
      const read = (m: number) => { for (const b of app.world(at(D(k), m)).plans.get(D(k))!.blocks) { if (b.title === 'Something you love') free++; if (b.title.startsWith('Learn to surf: ')) { seen++; expect(b.end - b.start, `day ${k} at ${m}`).toBeLessThanOrEqual(45); } } };
      app.open(at(D(k), 490)); read(490); app.tell(D(k), `new exam: ${S[k % 4]} on saturday`, at(D(k), 960), false); read(960); app.tell(D(k), 'saw friends 1h, gym 1h', at(D(k), 1390)); app.seal(D(k), at(D(k), 1390));
    }
    expect(free).toBeGreaterThan(1);
    expect(seen).toBeGreaterThan(3);
  });
  it('twenty minutes of guitar: my free time was short, not absent', () => {
    let short = 0;
    for (let k = 0; k < 6; k++) { const app = begin(), t = at(D(k), 1390); app.open(at(D(k), 480)); app.tell(D(k), 'physics 1h, chemistry 1h, maths 1h, business 30 min, gym 1h, guitar 20 min', t); app.seal(D(k), t); const p = dayReport(app.world(t), D(k), null).problem; if (/love|friend/.test(p)) { short++; expect(p).toMatch(/too early|only a start|not finished/); } }
    expect(short).toBeGreaterThan(0);
  });
});

it('the first day, a step of my money plan enters the plan like a class or a dream does', () => {
  let id = 0; const day = '2026-09-07' as Day, t = at(day, 480), app = new Olympus(undefined, () => `x${id++}`, 'mac'); app.save([change('profile', 'me', { wake: 480, bed: 1410 })] as Change[], t); app.begin(t);
  app.form([change('planStep', 's', { business: null, part: null, title: 'Spend less', order: 1 })] as Change[], t); expect(app.world(t).plans.get(day)!.blocks.map((b) => b.title)).toContain('Spend less');
});
