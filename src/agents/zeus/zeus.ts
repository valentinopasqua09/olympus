// Zeus, the boss. What he does each morning, in order.
import type { Day } from '../../core/day.ts';
import { change, type Change } from '../../core/model/read.ts';
import { studyOf } from '../job/study.ts';
import type { World } from '../world.ts';

/** The morning of an exam: the prediction is written down, so it can be compared with the real grade later. */
export function frozen(world: World, day: Day, seed: string): Change[] {
  const round = (x: number) => Math.round(x * 10) / 10;
  return world.exams.filter((e) => e.day === day && e.grade === null && e.predicted === null).map((e) => { const f = studyOf(world).forecast(e, seed, 0); return change('exam', e.key, { predicted: round(f.grade), predictedLow: round(f.low), predictedHigh: round(f.high) }) as Change; });
}
