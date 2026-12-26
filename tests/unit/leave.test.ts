// Holidays and trips said in the text: Zeus must not plan work at home for somebody on a beach.
import { describe, expect, it } from 'vitest';
import { Olympus } from '../../src/app/olympus.ts';
import { change, row, rows, type Change } from '../../src/core/model/read.ts';
import { addDays, momentOf, type Day } from '../../src/core/day.ts';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';
import { gradeOf } from '../../src/agents/zeus/grade.ts';
import { planDay } from '../../src/agents/zeus/plan.ts';
import { ago, Desk, TODAY } from './world.ts';

const away = (text: string) => { const a = understand([{ text, writtenAt: 1300 }], EMPTY_CONTEXT).away; return a ? `${a.type} ${a.days ?? ''}|${a.weekday ?? ''}|${a.date ?? ''}` : ''; };
const TZ = 'Europe/Paris', at = (day: Day, m: number) => ({ now: momentOf(day, m, TZ), tz: TZ }), saturday = '2026-11-14' as Day;
const app = () => { const a = new Olympus(); a.save([change('profile', 'me', { wake: 420, bed: 1410 }) as Change, change('concept', 'c', { subject: 'maths', title: 'Limits', importance: 4, difficulty: 3, since: '2026-11-01', hours: 5 }) as Change, change('classBlock', 'k', { weekday: 1, start: 480, end: 600, title: 'Maths', subject: 'maths' }) as Change], at(saturday, 400)); a.open(at(saturday, 480)); return a; };
describe('"on holiday until thursday"', () => {
  it.each([['train to spain 4h, on holiday until thursday!! beach at sunset', 'trip |4|'], ['holidays until sunday, maths 1h', 'holiday |7|'], ["en vacances jusqu'à lundi", 'holiday |1|'], ["i'm away for a week, flight 2h", 'trip 7||'], ['vacances pour 2 semaines, dormi 10h', 'holiday 14||'], ['on holiday until the 28th', 'holiday ||28'], ["je pars en espagne jusqu'au 28", 'trip ||28'], ["on est en vacances jusqu'à dimanche", 'holiday |7|'], ['une partie de foot 1h, vacances jusqu’à lundi', 'holiday |1|'], ['away until tomorrow', 'trip 1||']])('%s', (text, answer) => { expect(away(text)).toBe(answer); });
  it.each(['my sister is on holiday until sunday', 'mum is away until friday', '3 days until holidays', 'back from holiday, maths 1h', 'booked a holiday for a week in july', 'phone away from my desk for 2 hours', 'class until 5, away from my phone for 2 days', "worked until friday's deadline, no holidays", 'maths until 5', "besoin de vacances jusqu'à noël", 'read about the holidays 1h'])('not: %s', (text) => { expect(away(text)).toBe(''); });
  it('is written down until that day, seen by the plan, and goes when the words go', () => {
    const a = app(); a.tell(saturday, 'train to spain 4h, on holiday until thursday', at(saturday, 1310)); expect(row(a.state, 'period', `${saturday}/away`)).toMatchObject({ type: 'trip', from: saturday, until: '2026-11-19' });
    const w = a.world(at('2026-11-16' as Day, 480)); expect(w.period('2026-11-16' as Day, 'trip')).toBeTruthy(); expect(w.classesOn('2026-11-16' as Day)).toEqual([]); expect(w.period('2026-11-20' as Day)).toBeUndefined();
    const key = rows(a.state, 'dayText')[0]!.key; a.rewrite(saturday, key, 'train to spain 4h', at(saturday, 1320)); expect(rows(a.state, 'period')).toEqual([]);
  });
  it('a trip typed in Settings is not doubled', () => { const a = app(); a.save([change('period', 'p', { type: 'trip', from: saturday, until: '2026-11-21' as Day, title: 'Spain' }) as Change], at(saturday, 500)); a.tell(saturday, 'on holiday until thursday', at(saturday, 1310)); expect(rows(a.state, 'period')).toHaveLength(1); });
  it('the day itself keeps its classes', () => { const a = app(), monday = '2026-11-16' as Day; a.tell(monday, 'class, then holidays until sunday', at(monday, 1310)); expect(row(a.state, 'period', `${monday}/away`)).toMatchObject({ type: 'holiday', from: '2026-11-17', until: '2026-11-22' }); });
});
describe('the plan of a day away', () => {
  const plan = (trip: boolean, days = 5) => {
    const d = new Desk().usual(30); for (const s of ['maths', 'physics', 'chemistry'] as const) for (let i = 0; i < 4; i++) d.put('concept', `${s}/${i}`, { subject: s, title: `${s} ${i}`, importance: 4, difficulty: 3, since: ago(40), hours: 5 });
    d.put('exam', 'm', { subject: 'maths', title: 'Test', day: addDays(TODAY, days), start: 600, coefficient: 2 }).put('exam', 'p', { subject: 'physics', title: 'Test', day: addDays(TODAY, 18), start: 600, coefficient: 2 }); if (trip) d.put('period', 't', { type: 'trip', from: TODAY, until: addDays(TODAY, 3), title: 'Spain' });
    return planDay(new Olympus(d.state, () => 'e', 'mac').world({ now: momentOf(TODAY, 470, 'Europe/Paris'), tz: 'Europe/Paris' }), TODAY, 's').fields.blocks.filter((b) => b.activity === 'study');
  };
  it('an exam in 20 days: a session at home, none on the beach', () => { expect(plan(false, 20).length).toBeGreaterThan(0); expect(plan(true, 20)).toEqual([]); });
  it('on a trip: only the exam that is close', () => { const blocks = plan(true); expect(blocks.map((b) => b.subject)).toContain('maths'); expect(blocks.every((b) => b.subject === 'maths')).toBe(true); });
});
it('climbing was asked, I went to the gym: half of it counts', () => {
  const of = (sport: string | null, minutes: number) => gradeOf({ lines: [{ agent: 'hercules', title: 'Climbing', activity: 'sport', sport: 'climbing', minutes: 60, weight: 1, rest: false }], advice: [], done: sport ? [{ activity: 'sport', subject: null, sport, minutes }] : [], slips: {}, severities: {}, weights: { money: 0, job: 0, hercules: 1, life: 0 } }).objectives;
  expect(of('climbing', 60)).toBe(1); expect(of('gym', 60)).toBeCloseTo(0.5, 5); expect(of(null, 0)).toBe(0); /* half, and the usual small bonus for the rest */ expect(of('gym', 300)).toBeLessThan(0.75);
});
describe('a trip that has not started (D271)', () => {
  const span = (text: string) => { const b = understand([{ text, writtenAt: 1300 }], EMPTY_CONTEXT).away?.between; return b ? b.map((e) => `${e.weekday ?? ''}${e.plus ? `+${e.plus}` : ''}|${e.date ?? ''}|${e.month ?? ''}`).join(' ') : ''; };
  it.each([
    ['leaving for london friday till sunday', '5|| 7||'], ['je pars à la montagne du 14 au 21 février', '|14|2 |21|2'], ['on part en italie du 3 au 10 avril avec mes parents, maths 1h', '|3|4 |10|4'], ['vacances de noël du 20 décembre au 4 janvier', '|20|12 |4|1'], ['holidays from the 20th of december to the 5th of january', '|20|12 |5|1'],
    ['no classes next week', '1|| 1+6||'], ['pas cours du lundi au mercredi', '1|| 3||'], ['trip to rome 3 to 7 july', '|3|7 |7|7'], ['visiting my grandparents from friday to sunday', '5|| 7||'],
  ])('%s', (text, want) => { expect(span(text)).toBe(want); });
  it.each(['going to study from monday to friday', 'going to the gym from monday to friday', 'my sister is going to spain from friday to sunday', 'away 9 to 5', 'going to work from 9 to 5', 'je pars de 9h à 12h', 'part au lycée du lundi au vendredi', 'my parents are away from friday to sunday', 'holiday homework from monday to friday', 'trip to the dentist from 3 to 4', 'class from monday to friday'])('%s: no trip', (text) => { expect(understand([{ text, writtenAt: 1300 }], EMPTY_CONTEXT).away).toBeNull(); });
  it('its words are used once', () => { const u = understand([{ text: 'maths 1h, trip to rome 3 to 7 july with my parents, gym 2 to 3', writtenAt: 1300 }], EMPTY_CONTEXT); expect(u.blocks.map((b) => b.activity)).toEqual(['study', 'sport']); expect(u.unknown).toEqual([]); });
  it('it goes in the calendar on its own days, and leaves with the words', () => {
    const a = app(), day = '2026-11-16' as Day; a.tell(day, 'maths 1h, leaving for london friday till sunday', at(day, 1310)); expect(row(a.state, 'period', `${day}/away`)).toMatchObject({ type: 'trip', from: '2026-11-20', until: '2026-11-22' });
    a.rewrite(day, a.raw(day, at(day, 1311)).texts[0]!.key, 'maths 1h, no classes next week', at(day, 1311)); expect(row(a.state, 'period', `${day}/away`)).toMatchObject({ type: 'holiday', from: '2026-11-23', until: '2026-11-29' });
    a.rewrite(day, a.raw(day, at(day, 1312)).texts[0]!.key, 'maths 1h, vacances du 20 décembre au 5 janvier', at(day, 1312)); expect(row(a.state, 'period', `${day}/away`)).toMatchObject({ from: '2026-12-20', until: '2027-01-05' });
    a.rewrite(day, a.raw(day, at(day, 1313)).texts[0]!.key, 'maths 1h', at(day, 1313)); expect(row(a.state, 'period', `${day}/away`) ?? null).toBeNull();
  });
});
describe('a trip with its first day and its length (D273)', () => {
  const day = '2026-11-16' as Day, days = (text: string) => { const a = app(); a.tell(day, `maths 1h. ${text}`, at(day, 1310)); const p = row(a.state, 'period', `${day}/away`); return p ? [p.from, p.until] : null; };
  it.each([
    ['je pars au ski samedi pour une semaine', '2026-11-21', '2026-11-27'], ['je pars une semaine au ski samedi', '2026-11-21', '2026-11-27'], ['off to london on friday for 3 days', '2026-11-20', '2026-11-22'], ['going to spain for a week on saturday', '2026-11-21', '2026-11-27'],
    ['je pars en vacances samedi pour 10 jours', '2026-11-21', '2026-11-30'], ['je pars au ski demain pour 4 jours', '2026-11-17', '2026-11-20'], ["je pars à lyon vendredi soir jusqu'à dimanche", '2026-11-20', '2026-11-22'], ['leaving friday for 2 nights', '2026-11-20', '2026-11-22'],
  ])('%s', (text, from, until) => { expect(days(text)).toEqual([from, until]); });
  it.each(['je pars au ski samedi', 'going to the gym on monday for 2 weeks', 'going to study on saturday for 3 days', 'my sister is going to spain on monday for a week', 'going to work on monday for 5 days'])('%s: no trip', (text) => { expect(days(text)).toBeNull(); });
});
