// Hercules: muscle, heart, performance and health. Hard work, but never without recovery.
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { World } from '../world.ts';
import { clamp, mean, median } from '../stats.ts';
import { nothing, obey, type AgentMind, type AgentReport, type Condition, type Knowledge, type Learned, type Period, type Proposal, type Trend } from '../types.ts';
import { concave } from '../job/job.ts';
import { habitName, plural } from '../words.ts';
import { bodyOf, performances, progress, quality, USUAL_KM } from './body.ts';
import { hormoneIndex } from './index.ts';
import { MUSCLES, PAIN, SESSIONS, SPORTS, type Map12, type Muscle } from './sports.ts';

/** Tuned on training lives only. Weekly goals: hours of hard work per muscle, minutes of heart work, sessions. */
export const HERCULES = { muscleWeek: 1.6, /** Middle of the WHO range, 150 to 300 minutes. */ cardioWeek: 225, sessions: 5, scale: 4, more: 1.25, heart: 2.4, /** Worth of the shortest useful session, and of a longer one than ideal. */ short: 0.86, long: 1.12, /** The shortest session worth proposing, as a share of the best length. */ least: 0.85 };
/** A sport I do often, or that I chose. */
export function mySports(world: World): string[] {
  const chosen = world.all('mySport').filter((s) => s.active && SPORTS[s.sport]).map((s) => s.sport);
  if (chosen.length) return [...new Set(chosen)].sort();
  const done = new Map<string, number>(); for (const s of bodyOf(world).sessions) if (SPORTS[s.sport]) done.set(s.sport, (done.get(s.sport) ?? 0) + 1);
  const often = [...done].filter(([, n]) => n >= 2).map(([s]) => s).sort();
  return often.length ? often : ['calisthenics', 'running'];
}
export interface Option { sport: string; session: string | null; name: string; muscles: Partial<Map12>; cardio: number; effort: number; usual: number; gain: number; /** The heart gains more than the muscles. */ heart: boolean; fresh: number; targets: Muscle[] }
const weighted = (muscles: Partial<Map12>, f: (m: Muscle) => number): number => { let s = 0, w = 0; for (const m of MUSCLES) { const x = muscles[m] ?? 0; s += x * f(m); w += x; } return w ? s / w : 0; };

/** Every session possible today, the most useful first. */
export function options(world: World): Option[] {
  const body = bodyOf(world), sessions = body.sessions, out: Option[] = [];
  const need = (m: Muscle) => 0.15 + clamp(1 - body.week[m] / HERCULES.muscleWeek), heart = 0.15 + clamp(1 - body.cardioMinutes / HERCULES.cardioWeek);
  for (const sport of mySports(world)) {
    const s = SPORTS[sport]!, past = sessions.filter((x) => x.sport === sport && !x.block.guessed).slice(-10), usual = past.length >= 3 ? median(past.map((x) => x.minutes)) : s.minutes * 0.8;
    const kinds: [string | null, Partial<Map12>][] = sport === 'gym' || sport === 'dumbbells' ? (['push', 'pull', 'legs', 'full body'] as const).map((k) => [k, SESSIONS[k]!]) : [[null, s.muscles]];
    for (const [session, muscles] of kinds) {
      const fresh = weighted(muscles, (m) => body.fresh[m]), size = MUSCLES.reduce((a, m) => a + (muscles[m] ?? 0), 0) / 4, cardio = s.qualities.cardio;
      const build = weighted(muscles, need) * Math.min(1, size) * Math.max(0.2, s.qualities.strength), gain = (0.9 * build + HERCULES.heart * heart * cardio) * (0.25 + 0.75 * fresh);
      out.push({ heart: HERCULES.heart * heart * cardio > 0.9 * build, sport, session, name: session && sport === 'gym' ? `Gym, ${session}` : session ? `${s.name}, ${session}` : s.name, muscles, cardio, effort: s.effort, usual, gain, fresh, targets: [...MUSCLES].filter((m) => (muscles[m] ?? 0) >= 0.55).sort((a, b) => (muscles[b] ?? 0) * need(b) - (muscles[a] ?? 0) * need(a)).slice(0, 3) });
    }
  }
  return out.sort((a, b) => b.gain - a.gain || (a.name < b.name ? -1 : 1));
}
/** The same gym session as yesterday, even a short one: another one is better. */
const repeated = (o: Option, world: World): boolean => o.session !== null && bodyOf(world).sessions.some((s) => s.sport === o.sport && s.block.details.session === o.session && s.day >= addDays(world.today, -1) && s.day <= world.today);
/** Yesterday is not told yet, but Zeus asked for a session: I probably did it. Not the same one again, and no heavy legs after heavy legs. */
const asked = (o: Option, world: World): boolean => {
  const day = addDays(world.today, -1); if (o.session === null || world.day(day)?.told) return false;
  return (world.plans.get(day)?.blocks ?? []).some((b) => b.activity === 'sport' && !b.rest && (b.sport === 'gym' || b.sport === 'dumbbells') && (b.action === o.session || ((SESSIONS[b.action]?.thighs ?? 0) >= 0.6 && (o.muscles.thighs ?? 0) >= 0.6)));
};
/** Yesterday, told only now, was the same gym session, or heavy legs before heavy legs: what I planned without knowing it no longer holds. */
export const twiceInARow = (world: World, sport: string | null, session: string): boolean => (sport === 'gym' || sport === 'dumbbells') && session !== '' && (world.day(addDays(world.today, -1))?.blocks ?? []).some((b) => b.activity === 'sport' && b.sport === sport && typeof b.details.session === 'string' && (b.details.session === session || ((SESSIONS[b.details.session]?.thighs ?? 0) >= 0.8 && (SESSIONS[session]?.thighs ?? 0) >= 0.8)));
/** Hard work on these muscles yesterday or today: they rest. */
const tooSoon = (o: Option, fresh: Map12): boolean => MUSCLES.some((m) => (o.muscles[m] ?? 0) >= 0.6 && fresh[m] < 0.55);

function propose(world: World, conditions: readonly Condition[], _seed: string): Proposal[] {
  const body = bodyOf(world), out: Proposal[] = [], told = world.last(28).length, known: Knowledge = told >= 20 ? 3 : told >= 7 ? 2 : 1;
  // Never "28 days without work" when I only know the last four.
  const met = world.days.find((d) => d.told)?.day, span = met ? Math.min(28, daysBetween(met, world.today)) : 0;
  // Pain: the condition forbids muscles; a sport that works them a lot carries their tags.
  const tagsOf = (o: Option) => ['sport', o.sport, `sport:${o.sport}`, ...MUSCLES.filter((m) => (o.muscles[m] ?? 0) >= 0.3).map((m) => `muscle:${m}`), ...(o.effort * o.usual >= 300 ? ['hard'] : [])];
  // This week should not explode compared with a usual one.
  const room = Math.max(120, 1.35 * body.usualWeek - body.weekLoad), rested = (body.lastHard >= 2 || body.readiness >= 55) && body.days6 < 5, often = clamp((body.count7 - HERCULES.sessions + 1) / 3);
  for (const o of options(world).filter((x) => !tooSoon(x, body.fresh) && !repeated(x, world) && !asked(x, world)).slice(0, 4)) {
    const most = clamp(room / o.effort, 0, Math.max(o.usual * 1.25, SPORTS[o.sport]!.minutes * 0.8)), ideal = Math.round(Math.min(o.usual * (body.readiness >= 60 ? HERCULES.more : body.readiness >= 45 ? 1 : 0.75), most) / 5) * 5;
    if (ideal < 20 || !rested) continue;
    // Much shorter than my usual session is not worth getting changed for.
    const least = Math.max(20, Math.round((HERCULES.least * ideal) / 5) * 5);
    const top = 100 * (1 - Math.exp(-HERCULES.scale * o.gain * (0.5 + body.readiness / 140) * (1 - 0.6 * often)));
    out.push({
      id: `hercules/${o.sport}${o.session ? `/${o.session}` : ''}`, agent: 'hercules', title: o.name, tags: tagsOf(o), minutes: { min: least, ideal, max: Math.round(Math.max(ideal, most) / 5) * 5 },
      value: concave([[least, top * HERCULES.short], [ideal, top], [Math.max(ideal + 5, most), top * HERCULES.long]]), energy: o.effort >= 6 ? 'high' : 'medium', confidence: known / 3,
      reason: { code: body.count7 === 0 ? (world.knowsWeek ? 'hercules/none' : 'hercules/start') : o.targets.length && !o.heart ? 'hercules/muscles' : 'hercules/heart', data: { sport: o.name, muscles: o.targets.join(', ') || 'heart', days: plural(Math.max(1, Math.min(span, Math.max(...o.targets.map((m) => body.since[m])))), 'day'), sessions: body.count7, readiness: body.readiness } },
      what: { ...nothing, activity: 'sport', sport: o.sport, action: o.session ?? '' },
    });
  }
  const tired = !rested || body.readiness < 35, why = conditions.some((c) => c.agent === 'hercules' && c.kind === 'requireRest');
  if (tired || why || !out.length) out.push({
    id: 'hercules/recovery', agent: 'hercules', title: 'Recovery: stretch and breathe', tags: ['recovery'], minutes: { min: 10, ideal: 15, max: 30 }, value: [[10, 26], [15, 34], [30, 40]], energy: 'low', confidence: known / 3,
    reason: { code: 'hercules/recovery', data: { readiness: body.readiness, sessions: body.count7 } }, what: { ...nothing, activity: 'rest', rest: true },
  });
  return obey(out, conditions, 'hercules', world.today);
}

/** Trained, tired or neglected: the colours of the body map. */
export function bodyMap(world: World): Record<Muscle, 'tired' | 'trained' | 'low' | 'neglected'> {
  const b = bodyOf(world);
  return Object.fromEntries(MUSCLES.map((m) => [m, b.fresh[m] < 0.55 ? 'tired' : b.week[m] >= 0.5 * HERCULES.muscleWeek ? 'trained' : b.since[m] > 14 ? 'neglected' : 'low'])) as never;
}
/** The habit that came back most, with the number the week report shows under it. */
function often(world: World): string {
  const n = new Map<string, number>(); for (const d of world.last(7)) for (const [h, k] of Object.entries(d.slips)) if (!world.habitOff(h) && k > 0) n.set(h, (n.get(h) ?? 0) + k);
  const [top] = [...n].sort((a, b) => b[1] - a[1]); return top && top[1] >= 2 ? `${habitName(world, top[0])}: ${top[1]} times in 7 days. Cut one.` : 'Small bad habits add up. Cut one.';
}
export interface Health { sleep: number | null; fitness: number; fatigue: number; readiness: number; strength: number | null; jump: number; slipsPerWeek: number; /** What to fix first. */ first: { code: 'sleep' | 'load-jump' | 'fatigue' | 'training' | 'habits' | 'nothing'; text: string } }
export function health(world: World): Health {
  const b = bodyOf(world), nights = Array.from({ length: 7 }, (_, i) => world.sleep(addDays(world.today, -i))).filter((h) => h !== null), sleep = nights.length >= 2 ? mean(nights) : null, last = world.last(14);
  const slips = last.length ? (7 * last.reduce((s, d) => s + Object.entries(d.slips).filter(([h]) => !world.habitOff(h)).reduce((a, [, n]) => a + n, 0), 0)) / last.length : 0;
  const rates = [...performances(world)].filter(([k]) => !k.endsWith('speed')).map(([, p]) => progress(p, world.today)).filter((r) => r !== null), strength = rates.length ? median(rates) : null;
  const first: Health['first'] = sleep !== null && sleep < 7 ? { code: 'sleep', text: `Sleep first: ${sleep.toFixed(1)} h a night. You need 8.` } : b.jump > 1.5 && b.weekLoad > 900 ? { code: 'load-jump', text: `Too much, too fast: ${b.jump.toFixed(1)} times your usual week. Slow down.` }
    : b.readiness < 35 ? { code: 'fatigue', text: 'You are tired. Two easy days.' } : last.length >= 7 && world.knowsWeek && b.count7 < 2 ? { code: 'training', text: `${b.count7 === 0 ? 'No session' : 'Only 1 session'} in 7 days. Move ${world.winding ? 'tomorrow' : 'today'}.` } : slips >= 5 && world.knowsWeek ? { code: 'habits', text: often(world) } : { code: 'nothing', text: world.knowsWeek ? 'All good. Keep going.' : 'Give me a week. Then I will know your body.' };
  return { sleep, fitness: Math.round(b.fitness), fatigue: Math.round(b.fatigue), readiness: b.readiness, strength, jump: b.jump, slipsPerWeek: slips, first };
}
/** The pains of that day that nobody called healed since. */
export const soreOf = (world: World, d: { day: Day; pains: string[] }): string[] => d.pains.filter((p) => !world.days.some((e) => e.day > d.day && e.healed.includes(p)));
/** Muscles and pain words that must rest now, from the last 7 days. */
export function painful(world: World): { muscles: Muscle[]; words: string[] } {
  const words = [...new Set([...world.last(7), ...(world.day(world.today) ? [world.day(world.today)!] : [])].flatMap((d) => soreOf(world, d)))].sort();
  return { words, muscles: [...new Set(words.flatMap((w) => PAIN[w] ?? ((MUSCLES as readonly string[]).includes(w) ? [w as Muscle] : [])))] };
}

function assess(world: World, period: Period, _seed: string): AgentReport {
  const h = health(world), b = bodyOf(world), inside = b.sessions.filter((s) => s.day >= period.from && s.day <= period.until), told = world.last(28).length;
  const rates = [...performances(world).values()].map((p) => progress(p, period.until)).filter((r) => r !== null), rate = rates.length ? median(rates) : null, index = hormoneIndex(world, period.until);
  // Never a muscle that hurts, and never "forgotten" when I have known this person for three days only.
  const hurts = new Set<string>(painful(world).muscles), neglected = told < 14 ? [] : Object.entries(bodyMap(world)).filter(([m, s]) => s === 'neglected' && !hurts.has(m)).map(([m]) => m), known: Knowledge = told >= 20 ? 3 : told >= 7 ? 2 : 1;
  const trend: Trend = rate === null ? 'unknown' : rate > 0.5 ? 'up' : rate < -0.5 ? 'down' : 'flat', per7 = (7 * inside.length) / Math.max(1, world.days.filter((d) => d.told && d.day >= period.from && d.day <= period.until).length);
  return {
    score: Math.round(100 * (0.35 * clamp(((h.sleep ?? 7) - 5) / 3) + 0.35 * clamp(per7 / 3.5) + 0.2 * (h.readiness / 100) + 0.1 * clamp(1 - h.slipsPerWeek / 10))), trend, confidence: known / 3, knowledge: known,
    evidence: [{ label: 'Sessions', value: inside.length, unit: '' }, { label: 'Time', value: Math.round(inside.reduce((s, x) => s + x.minutes, 0)), unit: 'min' }, ...(h.sleep === null ? [] : [{ label: 'Sleep', value: Math.round(h.sleep * 10) / 10, unit: 'h' }]), { label: 'Ready', value: h.readiness, unit: '%' },
      ...(rate === null ? [] : [{ label: 'Progress', value: Math.round(rate * 10) / 10, unit: '% a month' }]), ...(inside.length ? [{ label: 'Session quality', value: Math.round(mean(inside.slice(-12).map((s) => quality(world, s)))), unit: '/100' }] : []), ...(index ? [{ label: 'Test estimate (not a blood test)', value: index.value, unit: '/100' }] : [])],
    advice: h.first.code === 'nothing' && neglected.length ? `Forgotten: ${neglected.slice(0, 2).join(' and ')}. Next session is for them.` : h.first.text,
  };
}
function learn(world: World): Learned[] {
  const b = bodyOf(world), told = world.last(60).length, level = (n: number): Knowledge => (n >= 20 ? 3 : n >= 7 ? 2 : 1), out: Learned[] = [{ label: 'Your usual week', value: Math.round(b.usualWeek), unit: 'effort x minutes', knowledge: level(told) }];
  for (const [name, points] of performances(world)) { const best = points.filter((p) => p.day >= addDays(world.today, -60)).map((p) => p.value); if (best.length >= 2) out.push({ label: name.endsWith('speed') ? `${name}, as if over ${USUAL_KM[name.split(' ')[0]!] ?? 5} km` : `${name}, estimated max`, value: Math.round(Math.max(...best) * 10) / 10, unit: name.endsWith('speed') ? 'km/h' : 'kg', knowledge: level(points.length * 2) }); }
  for (const s of mySports(world)) { const m = b.sessions.filter((x) => x.sport === s && !x.block.guessed).slice(-10).map((x) => x.minutes); if (m.length >= 3) out.push({ label: `Your usual ${SPORTS[s]!.name.toLowerCase()}`, value: Math.round(median(m)), unit: 'min', knowledge: level(m.length * 2) }); }
  return out;
}
/** What to lift next time: a little more than last time, never a jump. */
export function nextLift(world: World, exercise: string): { kg: number; reps: number; sets: number; last: string } | null {
  const l = bodyOf(world).sessions.flatMap((s) => s.lifts).filter((x) => x.exercise === exercise && x.max).at(-1);
  if (!l) return null;
  const more = l.reps >= 10, kg = more ? Math.min(l.kg * 1.05, l.kg + 2.5) : l.kg;
  return { kg: Math.round(kg / 1.25) * 1.25, reps: more ? 6 : l.reps + 1, sets: Math.max(3, l.sets), last: `${l.sets}x${l.reps} at ${l.kg} kg` };
}
export const hercules: AgentMind = { propose, assess, learn };
