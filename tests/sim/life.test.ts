// Gate 2: twelve virtual people live one year, and their life looks believable.
import { beforeAll, describe, expect, it } from 'vitest';
import { SPORTS } from '../../simlab/body.ts';
import { DAY_LIMIT, Life } from '../../simlab/life.ts';
import { avg, describeLife, hours, spread } from '../../simlab/look.ts';
import { Mind } from '../../simlab/mind.ts';
import { PEOPLE } from '../../simlab/people.ts';
import { seeds, type Group } from '../../simlab/seeds.ts';
import { simulate, type AppUnderTest, type Run } from '../../simlab/window.ts';

const wanted = (process.env.SIM_GROUP ?? 'training') as Group;
const group = seeds(wanted, Number(process.env.SIM_SEEDS ?? 3), undefined, process.env.SIM_DATE ?? 'manual');
const runs = new Map<string, Run[]>();
let all: Run[] = [];
let look: Record<string, ReturnType<typeof describeLife>> = {};
beforeAll(() => {
  for (const p of PEOPLE) runs.set(p.id, group.map((s) => simulate(p, s, '2026-09-07', 365)));
  all = [...runs.values()].flat();
  look = Object.fromEntries([...runs].map(([id, r]) => [id, describeLife(r)]));
}, 120_000);
const most = (f: (l: ReturnType<typeof describeLife>) => number) => Object.entries(look).sort((a, b) => f(b[1]) - f(a[1])).map(([id]) => id);

describe('a short life', () => {
  it('has no exam about nothing: every exam comes after at least one lesson, and has a real grade', () => {
    for (const p of PEOPLE) for (const days of [3, 9, 20]) for (const seed of group) { const r = simulate(p, seed, '2026-09-07', days); for (const e of r.life.year.exams) expect(e.concepts.length, `${p.id} ${days} ${e.id}`).toBeGreaterThan(0); }
  });
});
describe('a day holds together', () => {
  it('covers the whole day, no hole, no overlap, no impossible number', () => {
    for (const r of all) {
      expect(r.life.history).toHaveLength(365);
      for (const d of r.life.history) {
        const where = `${r.person.id} ${r.seed} ${d.day}`;
        expect(d.blocks[0]!.start, where).toBe(d.wake); expect(d.blocks.at(-1)!.end, where).toBe(d.bed);
        d.blocks.forEach((b, i) => { if (i) expect(b.start, where).toBe(d.blocks[i - 1]!.end); expect(b.end, where).toBeGreaterThan(b.start); expect(Number.isInteger(b.start), where).toBe(true); });
        expect(d.bed, where).toBeLessThanOrEqual(DAY_LIMIT + 60); expect(d.wake, where).toBeGreaterThanOrEqual(240);
        for (const n of [d.sleepHours, d.mood, d.stress, d.motivation, d.trust, d.sleepDebt, d.hormone, d.cardio, d.strength]) expect(Number.isFinite(n), where).toBe(true);
        expect(d.sleepHours, where).toBeGreaterThan(1.5); expect(d.sleepHours, where).toBeLessThan(15);
      }
    }
  });
  it('is repeatable, and different seeds give different lives', () => {
    const year = (seed: string) => JSON.stringify(simulate(PEOPLE[1]!, seed, '2026-09-07', 365).days);
    expect(year(group[0]!)).toBe(JSON.stringify(runs.get(PEOPLE[1]!.id)![0]!.days));
    expect(year('training-other')).not.toBe(year(group[0]!));
  });
  it('rivals get the same luck: same exams, invitations and ideas, whatever the advice', () => {
    const pushy: AppUnderTest = { receive() {}, guide: () => ({ items: [{ activity: 'study', subject: 'physics', minutes: 120, priority: 5 }] }) };
    const a = simulate(PEOPLE[2]!, group[0]!, '2026-09-07', 200), b = simulate(PEOPLE[2]!, group[0]!, '2026-09-07', 200, pushy);
    expect(b.life.year.exams).toEqual(a.life.year.exams); expect([...b.life.year.events]).toEqual([...a.life.year.events]);
    const physics = (r: Run) => r.life.history.reduce((s, d) => s + d.blocks.filter((x) => x.subject === 'physics' && x.activity === 'study').reduce((q, x) => q + x.end - x.start, 0), 0);
    expect(physics(b)).toBeGreaterThan(physics(a) * 1.5);
  });
});

describe('each person is recognisable', () => {
  it('everyone stays inside human limits', () => {
    for (const [id, l] of Object.entries(look)) {
      const inside = (name: keyof typeof l, min: number, max: number) => { expect(l[name], `${id} ${name}`).toBeGreaterThanOrEqual(min); expect(l[name], `${id} ${name}`).toBeLessThanOrEqual(max); };
      inside('sleep', 4.8, 9.3); inside('studyWeek', 1.5, 50); inside('grade', 5, 19); inside('gradeSpread', 0.8, 5); inside('sportWeek', 0.5, 8);
      inside('screensDay', 0.2, 6); inside('socialWeek', 3, 30); inside('mood', 2, 4.2); inside('stress', 0.03, 0.6); inside('sick', 0.002, 0.12);
    }
  });
  it('the overworker sleeps least, the night owl goes to bed last', () => {
    expect(most((l) => -l.sleep)[0]).toBe('overworker'); expect(most((l) => l.bed)[0]).toBe('night-owl'); expect(most((l) => l.studyWeek)[0]).toBe('overworker');
  });
  it('the athletes train most, the founder works most on business and pays for it at school', () => {
    expect(most((l) => l.sportWeek).slice(0, 2).sort()).toEqual(['athlete', 'injured']);
    expect(most((l) => l.businessWeek)[0]).toBe('founder'); expect(most((l) => -l.grade)[0]).toBe('founder');
  });
  it('the disciplined one has better grades than the procrastinator, who works at the last minute', () => {
    expect(look.disciplined!.grade).toBeGreaterThan(look.procrastinator!.grade + 3);
    expect(look.procrastinator!.lastMinute).toBeGreaterThan(look.disciplined!.lastMinute + 0.1);
  });
  it('the silent one almost never writes, the disciplined one almost always', () => { expect(look.silent!.logs).toBeLessThan(0.25); expect(look.disciplined!.logs).toBeGreaterThan(0.85); });
  it('the very bad month is visible, then it heals', () => {
    for (const r of runs.get('bad-month')!) {
      const mood = (a: number, b: number) => avg(r.life.history.slice(a, b).map((d) => d.mood));
      expect(mood(64, 92)).toBeLessThan(mood(20, 58) - 1.4); expect(mood(110, 150)).toBeGreaterThan(mood(64, 92) + 1.2);
    }
  });
  it('the injured athlete never trains the injured part', () => {
    for (const r of runs.get('injured')!) for (const d of r.life.history.slice(0, 40)) for (const b of d.blocks) if (b.activity === 'sport') {
      const s = SPORTS[b.sport!]!; expect((s.sessions?.[b.session!] ?? s.work).shoulders ?? 0).toBeLessThanOrEqual(0.25);
    }
  });
  it('the traveller changes time zone', () => { for (const r of runs.get('traveller')!) expect(new Set(r.life.history.map((d) => d.tz)).size).toBeGreaterThanOrEqual(3); });
});

describe('cause and effect', () => {
  const days = () => all.flatMap((r) => r.life.history);
  it('holidays and sick days mean less work, weekends more sleep', () => {
    for (const [id, l] of Object.entries(look)) expect(l.studyHoliday, id).toBeLessThan(l.studyWeek * 1.35);
    expect(avg(days().filter((d) => d.sick).map((d) => hours(d, 'study')))).toBeLessThan(0.5 * avg(days().filter((d) => !d.sick).map((d) => hours(d, 'study'))));
    expect(avg(days().filter((d) => !d.school).map((d) => d.sleepHours))).toBeGreaterThan(avg(days().filter((d) => d.school).map((d) => d.sleepHours)));
  });
  it('bad habits come more in the evening, and on stressed days', () => {
    const rate = (from: number, to: number) => { let slip = 0, total = 0; for (const d of days()) for (const b of d.blocks) { const n = Math.max(0, Math.min(b.end, to) - Math.max(b.start, from)); total += n; if (b.activity === 'scrolling' || b.activity === 'video-games') slip += n; } return slip / total; };
    expect(rate(1200, 1500)).toBeGreaterThan(1.5 * rate(600, 1200));
    let up = 0;
    for (const r of all) { const h = r.life.history, mid = [...h].sort((a, b) => a.stress - b.stress)[182]!.stress; const s = (f: (x: number) => boolean) => avg(h.slice(1).filter((_, i) => f(h[i]!.stress)).map((d) => hours(d, 'scrolling', 'video-games'))); if (s((x) => x > mid) > s((x) => x <= mid)) up++; }
    expect(up / all.length).toBeGreaterThan(0.6);
  });
  it('what is not repeated is forgotten, and repeating slows it down', () => {
    const c = { id: 'x', subject: 'maths' as const, title: '', importance: 3, difficulty: 3, hoursNeeded: 3, prerequisites: [], taughtOn: '2026-09-07' };
    const once = new Mind(1), often = new Mind(1);
    once.learn(c, 180, 0.9, 0); for (const t of [0, 3, 10]) often.learn(c, 60, 0.9, t);
    expect(once.mastery('x', 1)).toBeGreaterThan(once.mastery('x', 30) + 0.05); expect(once.mastery('x', 30)).toBeGreaterThan(once.mastery('x', 200));
    expect(often.mastery('x', 60)).toBeGreaterThan(once.mastery('x', 60));
  });
  it('extra work pays: the same life with one hour of physics a day gets better physics grades', () => {
    // An intervention, not a correlation: people study more when they are behind, so simply comparing tests would mislead.
    const coach: AppUnderTest = { receive() {}, guide: () => ({ items: [{ activity: 'study', subject: 'physics', minutes: 60, priority: 5 }] }) };
    const physics = (r: Run) => avg(r.life.results.filter((x) => x.exam.subject === 'physics').map((x) => x.grade));
    const gains = [...runs.values()].flatMap((list) => list.map((r) => physics(simulate(r.person, r.seed, '2026-09-07', 365, coach)) - physics(r)));
    expect(avg(gains)).toBeGreaterThan(1); expect(gains.filter((g) => g > -0.5).length / gains.length).toBeGreaterThan(0.9);
  });
  it('asking far too much destroys trust, a small realistic plan builds it', () => {
    const coach = (minutes: number): AppUnderTest => ({ receive() {}, guide: () => ({ items: (['maths', 'physics', 'cs'] as const).map((subject) => ({ activity: 'study' as const, subject, minutes, priority: 3 })) }) });
    const trust = (m: number) => avg(PEOPLE.map((p) => avg(simulate(p, group[0]!, '2026-09-07', 60, coach(m)).life.history.slice(-20).map((d) => d.trust))));
    expect(trust(30)).toBeGreaterThan(trust(400) + 0.2);
  });
  it('some businesses earn, some lose, nobody becomes a millionaire', () => {
    const profit = all.flatMap((r) => r.life.businesses.map((b) => (b.revenue - b.spent) / 100));
    expect(profit.some((x) => x > 100)).toBe(true); expect(profit.filter((x) => x < 0).length / profit.length).toBeGreaterThan(0.2); expect(Math.max(...profit)).toBeLessThan(25_000);
  });
  it('a life is not a copy-paste of the same day', () => {
    for (const r of all) { expect(spread(r.life.history.map((d) => hours(d, 'study'))), r.person.id).toBeGreaterThan(0.3); expect(new Set(r.life.history.map((d) => d.blocks.map((b) => b.activity).join())).size).toBeGreaterThan(330); }
  });
  it('lives through 29 February', () => { const l = new Life(PEOPLE[0]!, 'training-leap', '2028-02-25', 10); for (let i = 0; i < 10; i++) l.nextDay(); expect(l.history.map((d) => d.day)).toContain('2028-02-29'); });
});

describe('the way they talk', () => {
  const said = () => all.flatMap((r) => r.days.flatMap((d) => (d.said ? [{ ...d.said, truth: d.truth, person: r.person }] : [])));
  it('5 to 300 words, English, French and mixed', () => {
    for (const s of said()) { const n = s.text.split(/\s+/).length; expect(n, s.text).toBeGreaterThanOrEqual(5); expect(n, s.text).toBeLessThanOrEqual(300); }
    const share = (f: (s: ReturnType<typeof said>[number]) => boolean) => avg(said().map((s) => Number(f(s))));
    expect(share((s) => s.langs.length === 2)).toBeGreaterThan(0.08); expect(share((s) => s.langs.join() === 'fr')).toBeGreaterThan(0.2); expect(share((s) => s.langs.join() === 'en')).toBeGreaterThan(0.2);
    expect(share((s) => !/[.,]/.test(s.text.replace(/\d[.,]\d/g, '')))).toBeGreaterThan(0.2);
  });
  it('has corrections, vague times, lies, traps, and never two identical texts', () => {
    const list = said();
    expect(list.filter((s) => /no wait|actually no|non attends|enfin non|je veux dire|i mean/i.test(s.text)).length).toBeGreaterThan(100);
    expect(list.flatMap((s) => s.claims).filter((c) => c.vague).length).toBeGreaterThan(1000); expect(list.flatMap((s) => s.traps).length).toBeGreaterThan(500);
    const lies = (id: string) => avg(list.filter((s) => s.person.id === id).map((s) => Number(s.claims.some((c) => c.lie)))); expect(lies('optimist')).toBeGreaterThan(3 * lies('disciplined'));
    expect(new Set(list.map((s) => s.text)).size / list.length).toBeGreaterThan(0.995);
    const boasts = (id: string) => avg(list.filter((s) => s.person.id === id).flatMap((s) => s.claims.filter((c) => c.what === 'study' && c.minutes)).map((c) => Number(c.lie ?? false)));
    expect(boasts('optimist')).toBeGreaterThan(0.5); expect(boasts('disciplined')).toBeLessThan(0.15);
  });
  it('an honest claim is close to what really happened', () => {
    for (const s of said()) for (const c of s.claims) if (!c.lie && c.start !== undefined && c.about === 'today' && !['class', 'wake', 'bed'].includes(c.what)) {
      expect(s.truth.blocks.some((b) => b.activity === c.what && Math.abs(b.start - c.start!) <= 20), `${s.day} ${JSON.stringify(c)}`).toBe(true);
    }
  });
});
