// The three questions of the evening: first the one whose silence would make the grade the most wrong.
import { describe, expect, it } from 'vitest';
import { before } from '../../src/agents/zeus/ask.ts';
import { Olympus } from '../../src/app/olympus.ts';
import { addDays, momentOf } from '../../src/core/day.ts';
import { change } from '../../src/core/model/read.ts';
import type { Question } from '../../src/parser/types.ts';

const TZ = 'Europe/Paris', at = (day: string, h: number, m = 0) => ({ now: momentOf(day, h * 60 + m, TZ), tz: TZ }), FIRST = '2026-11-02';
let n = 0;
const FULL = 'up at 7:30, maths 9 to 11, physics 11 to 12, chemistry 14 to 15, cs 15 to 16, gym 17 to 18, saw a friend 19 to 21';
/** Fourteen evenings of a full day, and the same answer each time Zeus asks about a habit. */
const lived = (reply: (habit: string) => number, days = 14, text = (_i: number) => FULL): { app: Olympus; today: string } => {
  const app = new Olympus(undefined, () => `k${++n}`, 'ask'); app.form([change('profile', 'me', { wake: 450, bed: 1380, birthDate: '2006-05-05' }) as never, change('mySport', 'gym', { sport: 'gym', active: true }) as never], at(FIRST, 7));
  for (let i = 0; i < days; i++) { const day = addDays(FIRST, i); app.tell(day, text(i), at(day, 22, 30)); for (const { key, q } of app.questions(day, at(day, 22, 31))) if (q.ask === 'habit') app.answer(day, key, reply(q.habit), at(day, 22, 32)); }
  return { app, today: addDays(FIRST, days) };
};
const habits = (app: Olympus, day: string) => app.questions(day, at(day, 22, 31)).flatMap(({ q }) => (q.ask === 'habit' ? [q.habit] : []));

describe('which questions Zeus asks', () => {
  it('the habit I admit when he asks comes first', () => { const { app, today } = lived((h) => (h === 'scrolling' ? 2 : 0)); app.tell(today, FULL, at(today, 22, 30)); expect(habits(app, today)[0]).toBe('scrolling'); expect(app.questions(today, at(today, 22, 31))[0]!.q).toMatchObject({ ask: 'habit', habit: 'scrolling' }); });
  it('"None", fourteen times, is an answer: that habit leaves its place', () => { const { app, today } = lived((h) => (h === 'video-games' ? 2 : 0)); app.tell(today, FULL, at(today, 22, 30)); const list = habits(app, today); expect(list[0]).toBe('video-games'); });
  it('I always tell my phone, and I say "none" when I did not: my silence about it is believed, the games I admit one time in four come first', () => {
    let games = 0; const { app, today } = lived((h) => (h === 'video-games' ? Number(++games % 4 === 0) : 0), 20, (i) => (i % 2 ? FULL : `${FULL}, tiktok 21:30 to 22:15`)); app.tell(today, FULL, at(today, 22, 30)); expect(habits(app, today)[0]).toBe('video-games');
  });
  it('a day when he did not ask teaches nothing, and another habit neither', () => {
    const { app, today } = lived(() => 0, 6), w = app.world(at(today, 22), today), ask = (habit: string): Question => ({ ask: 'habit', habit, options: [0, 1, 2, 3] }) as Question, asked = Array.from({ length: 6 }, (_, i) => habits(app, addDays(FIRST, i)));
    for (const h of ['scrolling', 'video-games', 'masturbation']) expect(before(w, today, ask(h)), h).toHaveLength(asked.filter((l) => l.includes(h)).length);
    expect(before(w, FIRST, ask('scrolling'))).toEqual([]); expect(before(w, addDays(today, 90), ask('scrolling'))).toEqual([]);
  });
  it('never more than three, whatever I answered before', () => { for (const reply of [0, 1, 3]) { const { app, today } = lived(() => reply, 8); app.tell(today, 'ok day', at(today, 22, 30)); expect(app.questions(today, at(today, 22, 31)).length).toBeLessThanOrEqual(3); } });
});
