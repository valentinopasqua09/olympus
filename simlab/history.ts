// What each whole lab measured, one short line per run: the trend of the report. Written by scripts/sim-report.ts.
import type { Score } from './compare.ts';

export interface Run { name: string; date: string; /** Averages over the groups of this run. */ fair: number; exams: number; work: number; right: number; none: number; equal: number; deadline: number; absurd: number; broken: number; falseSlips: number; reading: number }
const mean = (l: readonly number[]): number => Math.round((1000 * l.reduce((s, x) => s + x, 0)) / Math.max(1, l.length)) / 1000;
export function runOf(name: string, date: string, scores: readonly Score[], read: { f1: number; falseSlips: number }): Run {
  const of = (f: (s: Score) => number): number => mean(scores.map(f));
  return { name, date, fair: of((s) => s.fair), exams: of((s) => s.exams.inside), work: of((s) => s.work.error), right: of((s) => s.right.same), none: of((s) => s.versus.none?.mean ?? 0), equal: of((s) => s.versus.equal?.mean ?? 0), deadline: of((s) => s.versus.deadline?.mean ?? 0), absurd: scores.reduce((n, s) => n + s.faults.length, 0), broken: scores.reduce((n, s) => n + s.broken.length, 0), falseSlips: read.falseSlips, reading: mean([read.f1]) };
}
/** The same name twice is the same run, written again. */
export const add = (old: readonly Run[], run: Run): Run[] => [...old.filter((r) => r.name !== run.name), run].slice(-60);
/** More than luck: `luck` is what two runs of the same code can differ by. `up`: a bigger number is better. */
const ROWS: { what: string; key: Exclude<keyof Run, 'name' | 'date'>; up: boolean; luck: number; percent?: boolean }[] = [
  { what: 'Fair grade', key: 'fair', up: true, luck: 0.01 }, { what: 'Exam range holds the grade', key: 'exams', up: true, luck: 0.03, percent: true }, { what: 'Work time, error', key: 'work', up: false, luck: 0.02, percent: true }, { what: 'Right subject', key: 'right', up: true, luck: 0.025, percent: true },
  { what: 'Gain on no app', key: 'none', up: true, luck: 0.04 }, { what: 'Gain on equal time', key: 'equal', up: true, luck: 0.04 }, { what: 'Gain on nearest deadline', key: 'deadline', up: true, luck: 0.04 },
  { what: 'Reading', key: 'reading', up: true, luck: 0.005, percent: true }, { what: 'Absurd advice', key: 'absurd', up: false, luck: 0 }, { what: 'Orders not followed', key: 'broken', up: false, luck: 0 }, { what: 'False bad habits', key: 'falseSlips', up: false, luck: 0 },
];
export function trend(all: readonly Run[]): string {
  const now = all.at(-1), before = all.at(-2); if (!now) return ''; if (!before) return 'First run: nothing to compare with yet.';
  const show = (r: (typeof ROWS)[number], x: number): string => (r.percent ? `${(100 * x).toFixed(1)}%` : r.luck ? x.toFixed(2) : String(x));
  const word = (r: (typeof ROWS)[number]): string => { const d = (now[r.key] - before[r.key]) * (r.up ? 1 : -1); return Math.abs(d) <= r.luck ? 'same' : d > 0 ? '🟢 better' : '🔴 worse'; };
  return `| | ${before.name} | ${now.name} | |\n|---|---|---|---|\n${ROWS.map((r) => `| ${r.what} | ${show(r, before[r.key])} | ${show(r, now[r.key])} | ${word(r)} |`).join('\n')}\n\n"Same" means: not more than what luck alone changes.`;
}
