// What the screens show, on full lives and on an empty app: always complete, never a broken number, and the same as the engines.
import { describe, expect, it } from 'vitest';
import { demo, TZ } from '../../scripts/demo-life.ts';
import { gradeDay } from '../../src/agents/zeus/grade.ts';
import type { At } from '../../src/app/olympus.ts';
import { Olympus } from '../../src/app/olympus.ts';
import { VIEWS, type ViewName, type ViewOf } from '../../src/app/views/index.ts';
import { addDays, momentOf } from '../../src/core/day.ts';
import { change, type Change } from '../../src/core/model/read.ts';
import { PEOPLE } from '../../simlab/people.ts';

const at = (day: string, minute: number): At => ({ now: momentOf(day, minute, TZ), tz: TZ });
const show = <N extends ViewName>(app: Olympus, n: N, a: At, args?: unknown): ViewOf<N> => (VIEWS[n] as (app: Olympus, at: At, args?: unknown) => ViewOf<N>)(app, a, args);
/** Every place where a screen would show something broken. */
const broken = (x: unknown, path = ''): string[] => (typeof x === 'number' && !Number.isFinite(x) ? [path] : typeof x === 'string' ? (/NaN|undefined|Infinity|\[object|null/.test(x) ? [`${path}: ${x}`] : []) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => broken(v, `${path}.${k}`)) : x === undefined || typeof x === 'function' ? [`${path} is ${typeof x}`] : []);
const SCREENS: ViewName[] = ['home', 'day', 'job', 'money', 'hercules', 'life', 'week', 'month', 'days', 'inbox', 'settings'];

describe('every screen', () => {
  it('a subject I never touched stays, with its usual target', () => { const app = new Olympus(); app.save([change('profile', 'me', { wake: 450, bed: 1380 }) as Change, change('subject', 'maths', { subject: 'maths', target: 17, coefficient: 1 }) as Change], at('2026-11-12', 600)); expect(show(app, 'job', at('2026-11-12', 601))).toMatchObject({ subjects: [{ name: 'Maths', target: 17 }, { name: 'Physics', target: 14 }, { name: 'Chemistry', target: 14 }, { name: 'CS', target: 14 }] }); });
  it('has something to show on an empty app', () => { const app = new Olympus(); for (const s of SCREENS) expect(broken(show(app, s, at('2026-11-12', 600))), s).toEqual([]); expect(show(app, 'home', at('2026-11-12', 600)).ready).toBe(false); });
  it.each(PEOPLE.map((p) => p.id))('is complete on the life of %s, at any hour', (who) => {
    const { app: sim, today } = demo(who, 30), app = sim.app;
    for (const [day, minute] of [[today, 5], [today, 480], [today, 780], [today, 1290], [addDays(today, 1), 60]] as const) { app.open(at(day, minute)); for (const s of SCREENS) expect(broken(show(app, s, at(day, minute))), `${s} at ${minute}`).toEqual([]); }
    for (let i = 1; i <= 20; i++) { const d = addDays(today, -i), v = show(app, 'day', at(today, 480), { day: d }), g = gradeDay(app.world(at(today, 480)), d).grade; expect(broken(v), d).toEqual([]); expect(v.grade?.value ?? null, d).toBe(g?.shown ?? null); if (v.grade) expect(20 + v.grade.falls.reduce((s, f) => s + f.points, 0), `the points lost explain the grade of ${d}`).toBeCloseTo(v.grade.value, 0); }
  });
});

