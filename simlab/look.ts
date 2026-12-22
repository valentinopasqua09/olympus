// Numbers that describe a life, used to judge if it looks believable.
import { daysBetween } from '../src/core/day.ts';
import type { Activity } from '../src/core/model/kinds.ts';
import type { TrueDay } from './life.ts';
import type { Run } from './window.ts';

export const avg = (l: readonly number[]): number => l.reduce((s, x) => s + x, 0) / l.length;
export const spread = (l: readonly number[]): number => { const m = avg(l); return Math.sqrt(avg(l.map((x) => (x - m) ** 2))); };
export const hours = (d: TrueDay, ...a: Activity[]): number => d.blocks.filter((b) => a.includes(b.activity)).reduce((s, b) => s + b.end - b.start, 0) / 60;

export function describeLife(runs: Run[]) {
  const days = runs.flatMap((r) => r.life.history);
  const perWeek = (list: TrueDay[], ...a: Activity[]) => 7 * avg(list.map((d) => hours(d, ...a)));
  const said = runs.flatMap((r) => r.days);
  const late = runs.flatMap((r) => r.life.year.exams.filter((e) => e.title !== 'Final exam').flatMap((e) => {
    const work = r.life.history.filter((d) => d.day < e.day && daysBetween(d.day, e.day) <= 14).map((d) => [daysBetween(d.day, e.day), d.blocks.filter((b) => b.activity === 'study' && b.subject === e.subject).reduce((s, b) => s + b.end - b.start, 0)] as const);
    const total = work.reduce((s, [, m]) => s + m, 0);
    return total ? [work.filter(([left]) => left <= 3).reduce((s, [, m]) => s + m, 0) / total] : [];
  }));
  return {
    sleep: avg(days.map((d) => d.sleepHours)), bed: avg(days.map((d) => d.bed)), studyWeek: perWeek(days.filter((d) => d.school), 'study', 'anki'), studyHoliday: perWeek(days.filter((d) => !d.school), 'study', 'anki'),
    lastMinute: avg(late), grade: avg(runs.flatMap((r) => r.life.results.map((x) => x.grade))), gradeSpread: spread(runs.flatMap((r) => r.life.results.map((x) => x.grade))),
    sportWeek: 7 * avg(days.map((d) => d.blocks.filter((b) => b.activity === 'sport').length)), businessWeek: perWeek(days, 'business'), screensDay: avg(days.map((d) => hours(d, 'scrolling', 'video-games'))), socialWeek: perWeek(days, 'social', 'family'),
    mood: avg(days.map((d) => d.mood)), stress: avg(days.map((d) => d.stress)), sick: avg(days.map((d) => Number(d.sick))), logs: avg(said.map((d) => Number(d.said !== null))),
  };
}
