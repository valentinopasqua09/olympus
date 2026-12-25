// The state of my body, from what I told: load, fatigue of each muscle, strength, endurance.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import { minutesOf, type Block, type World } from '../world.ts';
import { clamp, median, slope } from '../stats.ts';
import { readLifts } from '../../core/model/lifts.ts';
import { EXERCISES, MUSCLES, SESSIONS, SPORTS, type Map12, type Muscle, type Quality } from './sports.ts';

/** Estimated best single lift. Only honest up to 12 repetitions. */
export const oneRepMax = (kg: number, reps: number): number | null => (reps >= 1 && reps <= 12 && kg > 0 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : null);
/** Time I should need on another distance. */
export const raceTime = (time: number, distance: number, wanted: number): number => time * (wanted / distance) ** 1.06;

export interface Done { exercise: string; kg: number; reps: number; sets: number; max: number | null }
export interface Session { day: Day; block: Block; sport: string; minutes: number; effort: number; load: number; muscles: Map12; qualities: Partial<Record<Quality, number>>; /** The main exercise. */ lift: Done | null; /** Every exercise with a weight, the main one first. */ lifts: Done[]; km: number | null }
const num = (x: string | undefined): number | null => { if (x === undefined) return null; const n = Number(x.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
/** Which muscles a session really worked: the exercise, or the kind of session, or the sport. */
export function musclesOf(sport: string | null, details: Record<string, string> = {}): Map12 {
  const base = SPORTS[sport ?? '']?.muscles, zero = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Map12;
  const named = [...readLifts(details).map((l) => EXERCISES[l.exercise]), SESSIONS[details.session ?? '']].filter((x) => x !== undefined);
  const said = (details.muscles ?? details.muscle ?? '').split(/,\s*/).filter((m): m is Muscle => (MUSCLES as readonly string[]).includes(m));
  if (!named.length && !said.length) return base ? { ...base } : zero;
  for (const n of named) for (const [m, v] of Object.entries(n)) zero[m as Muscle] = Math.max(zero[m as Muscle], v);
  for (const m of said) zero[m] = 1;
  return zero;
}
export function sessionOf(b: Block): Session | null {
  if (b.activity !== 'sport') return null;
  const s = SPORTS[b.sport ?? ''], minutes = minutesOf(b), effort = b.effort ?? s?.effort ?? 6, d = b.details;
  const lifts = readLifts(d).flatMap((l): Done[] => (l.kg && l.reps ? [{ exercise: l.exercise || 'lift', kg: l.kg, reps: l.reps, sets: l.sets ?? 1, max: oneRepMax(l.kg, l.reps) }] : []));
  return { day: b.day, block: b, sport: b.sport ?? 'sport', minutes, effort, load: effort * minutes, muscles: musclesOf(b.sport, d), qualities: s?.qualities ?? {}, lift: lifts[0] ?? null, lifts, km: num(d.km) };
}

export interface BodyState {
  sessions: Session[]; /** Average daily load over 42 and 7 days. */ fitness: number; fatigue: number; /** The same two, day after day. */ curve: { day: Day; fitness: number; fatigue: number }[];
  /** 0-100: ready for something hard? */ readiness: number; /** This week compared with my usual week. 1 = as usual. */ jump: number; weekLoad: number; usualWeek: number;
  /** 0 = destroyed, 1 = fresh. */ fresh: Map12; /** Work of each muscle over 7 days, in hours of hard work. */ week: Map12; /** Hard sets per muscle over 7 days. */ sets: Map12; /** Days since each muscle really worked. */ since: Map12;
  cardioMinutes: number; count7: number; lastHard: number; /** Days with real training among the last 6. */ days6: number;
}
const RECOVERY_HOURS = 34;
export function bodyOf(world: World): BodyState {
  return world.once('hercules/body', () => {
    const sessions = world.days.filter((d) => d.day < world.today || d.told).flatMap((d) => d.blocks.map(sessionOf).filter((s) => s !== null)), zero = () => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Map12;
    const first = world.days.find((d) => d.told)?.day ?? world.today, n = daysBetween(first, world.today), byDay = new Map<Day, number>();
    for (const s of sessions) byDay.set(s.day, (byDay.get(s.day) ?? 0) + s.load);
    // A day I did not tell counts as an average one: silence is not rest.
    const toldDays = world.days.filter((d) => d.told), usual = toldDays.length ? sessions.reduce((a, s) => a + s.load, 0) / toldDays.length : 0;
    let fitness = usual, fatigue = usual; const curve: BodyState['curve'] = [];
    for (let i = Math.max(0, n - 120); i < n; i++) { const day = addDays(first, i), load = world.day(day)?.told ? byDay.get(day) ?? 0 : usual; fitness += (load - fitness) / 42; fatigue += (load - fatigue) / 7; curve.push({ day, fitness: Math.round(fitness), fatigue: Math.round(fatigue) }); }
    const loadOf = (from: number, to: number) => { let sum = 0; for (let i = from; i <= to; i++) { const day = addDays(world.today, -i); sum += world.day(day)?.told ? byDay.get(day) ?? 0 : i <= n ? usual : 0; } return sum; };
    const weekLoad = loadOf(1, 7), weeks = clamp(n / 7, 1, 4), /** Two full weeks are needed to compare one with the other. Before that, with my average day: four days are not a week. */ usualWeek = Math.max(300, (n >= 14 ? loadOf(8, 28) / (weeks - 1) : usual * 7) || weekLoad);
    let heard = 0; for (let i = 1; i <= 7; i++) heard += byDay.get(addDays(world.today, -i)) ?? 0;
    const nights = [0, 1, 2].map((i) => world.sleep(addDays(world.today, -i))).filter((h) => h !== null), sleep = nights.length ? nights.reduce((a, h) => a + h, 0) / nights.length : 7.5;
    const fresh = zero(), week = zero(), sets = zero(), since = zero(); let cardioMinutes = 0, count7 = 0, lastHard = 99;
    for (const m of MUSCLES) { fresh[m] = 0; since[m] = 99; }
    for (const s of sessions) {
      const ago = daysBetween(s.day, world.today), dose = (s.minutes / 60) * (s.effort / 7);
      if (ago > 28) continue;
      if (ago <= 7) { count7 += Number(s.sport !== 'stretching' && s.sport !== 'walking'); cardioMinutes += s.minutes * (s.qualities.cardio ?? 0); }
      if (s.load >= 300) lastHard = Math.min(lastHard, ago);
      for (const m of MUSCLES) {
        const w = s.muscles[m];
        fresh[m] += w * dose * Math.exp((-Math.max(0.5, ago) * 24) / RECOVERY_HOURS);
        if (ago <= 7) { week[m] += w * dose; for (const l of s.lifts) { const x = s.lifts.length > 1 ? EXERCISES[l.exercise]?.[m] ?? 0 : w; sets[m] += x >= 0.6 ? l.sets : x >= 0.3 ? l.sets / 2 : 0; } }
        if (w * dose >= 0.25) since[m] = Math.min(since[m], ago);
      }
    }
    for (const m of MUSCLES) fresh[m] = clamp(1 - fresh[m]);
    const form = fitness > 0 ? (fitness - fatigue) / Math.max(fitness, 60) : 0;
    return { sessions, fitness, fatigue, curve, readiness: Math.round(100 * clamp(0.68 + 0.55 * form + 0.06 * clamp(sleep - 7.5, -3, 1))), /** A week I told almost nothing about cannot be 'too much'. */ jump: heard >= weekLoad / 2 ? weekLoad / usualWeek : Math.min(1, weekLoad / usualWeek), weekLoad, usualWeek, fresh, week, sets, since, cardioMinutes, count7, lastHard, days6: new Set(sessions.filter((s) => s.load >= 180 && s.day < world.today && daysBetween(s.day, world.today) <= 6).map((s) => s.day)).size };
  });
}

/** The usual distance of each sport, in km: a speed is always brought back to it. Nobody swims 5 km. */
export const USUAL_KM: Record<string, number> = { running: 5, trail: 5, cycling: 20, rowing: 2, swimming: 1 };
/** One number per performance, comparable in time: best lift per exercise, speed brought back to one distance. */
export function performances(world: World): Map<string, { day: Day; value: number }[]> {
  const out = new Map<string, { day: Day; value: number }[]>(), add = (k: string, day: Day, value: number) => { const l = out.get(k); if (l) l.push({ day, value }); else out.set(k, [{ day, value }]); };
  for (const s of bodyOf(world).sessions) {
    for (const l of s.lifts) if (l.max) add(l.exercise, s.day, l.max);
    const far = USUAL_KM[s.sport]; if (far && s.km && s.minutes >= 8) add(`${s.sport} speed`, s.day, far / (raceTime(s.minutes, s.km, far) / 60));
  }
  return out;
}
/** Percent per month, from the median slope between all pairs of sessions. */
export function progress(points: readonly { day: Day; value: number }[], until: Day, window = 60): number | null {
  const l = points.filter((p) => p.day <= until && daysBetween(p.day, until) <= window);
  if (l.length < 4) return null;
  const rate = slope(l.map((p) => [daysBetween(l[0]!.day, p.day), p.value])), middle = median(l.map((p) => p.value));
  return Number.isFinite(rate) && middle > 0 ? (3000 * rate) / middle : null;
}
/** How good a session was, out of 100. */
export function quality(world: World, s: Session): number {
  const same = bodyOf(world).sessions.filter((x) => x.sport === s.sport && x.day < s.day), usual = same.length >= 3 ? median(same.slice(-8).map((x) => x.minutes)) : SPORTS[s.sport]?.minutes ?? 45;
  const tired = Math.max(0, ...bodyOf(world).sessions.filter((x) => x.day < s.day && daysBetween(x.day, s.day) <= 2).map((x) => MUSCLES.reduce((a, m) => a + Math.min(x.muscles[m], s.muscles[m]), 0) / Math.max(0.5, MUSCLES.reduce((a, m) => a + s.muscles[m], 0)) * (daysBetween(x.day, s.day) === 1 ? 1 : 0.4)));
  const best = s.lift?.max ? same.filter((x) => daysBetween(x.day, s.day) <= 42).flatMap((x) => x.lifts.filter((l) => l.exercise === s.lift!.exercise).map((l) => l.max ?? 0)) : [];
  const form = best.length && s.lift?.max ? clamp((s.lift.max / Math.max(...best) - 0.8) / 0.22) : 0.7, night = world.sleep(s.day) ?? 7.5;
  return Math.round(100 * (0.3 * clamp(s.minutes / usual) + 0.2 * clamp(1 - Math.abs(s.effort - 7) / 7) + 0.25 * (1 - 0.8 * clamp(tired)) + 0.15 * form + 0.1 * clamp((night - 4) / 4)));
}
