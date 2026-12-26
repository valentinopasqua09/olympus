// Life: the things I want to live, my fun time, my mood. The only agent that defends free time.
import type { FieldsOf } from '../../core/model/kinds.ts';
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import type { Activity, RowOf } from '../../core/model/kinds.ts';
import { minutesOf, type World } from '../world.ts';
import { clamp, mean, slope, spread } from '../stats.ts';
import { concave } from '../job/job.ts';
import { overview } from '../money/books.ts';
import { nothing, obey, type AgentMind, type AgentReport, type Condition, type Knowledge, type Learned, type Period, type Proposal, type Trend } from '../types.ts';
import { days as inDays, duration, euros } from '../words.ts';

/** Tuned on training lives only. */
export const LIFE = { scale: 1.15, week: 420, dream: 62, plenty: 2, sad: 3 };
export const FUN: readonly Activity[] = ['hobby', 'social', 'family'];
export const LINK = 'Link, not proof.';
type Dream = RowOf<'dream'>;

/** The day I turn that age. */
export function birthday(birth: Day, age: number): Day {
  const [y, m, d] = birth.split('-').map(Number) as [number, number, number], year = y + Math.floor(age), extra = Math.round((age % 1) * 365), leap = m === 2 && d === 29 && !(year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0));
  return addDays(`${String(year).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(leap ? 28 : d).padStart(2, '0')}`, extra);
}
export interface Ranked { dream: Dream; priority: number; urgency: number; feasibility: number; /** Days left before I must start preparing. null: my birth date is unknown. */ slack: number | null; deadline: Day | null; /** What blocks it now. */ blockedBy: 'nothing' | 'before' | 'money' | 'season'; /** First day of the next good month. */ from: Day }
/** Which dream comes first. */
export function dreams(world: World): Ranked[] {
  return world.once('life/dreams', () => {
    const all = world.all('dream'), done = new Set(all.filter((d) => d.doneOn).map((d) => d.key)), known = new Set(all.map((d) => d.key)), cash = overview(world).cash;
    return all.filter((d) => !d.doneOn).map((d): Ranked => {
      const deadline = world.me.birthDate ? birthday(world.me.birthDate, d.deadlineAge) : null, slack = deadline ? daysBetween(world.today, deadline) - d.prepDays : null;
      const urgency = slack === null ? Math.exp(-1) : slack <= 0 ? 1 : Math.exp(-slack / 365);
      const missing = d.prerequisites.filter((p) => known.has(p) && !done.has(p)).length, cost = d.cost ?? 0;
      // Months: count from the day the preparation could be over.
      const ready = addDays(world.today, d.prepDays); let from = ready, wait = 0;
      if (d.months.length) for (wait = 0; wait < 12; wait++) { const m = ((Number(ready.slice(5, 7)) - 1 + wait) % 12) + 1; if (d.months.includes(m)) break; }
      if (wait > 0 && wait < 12) { const m = Number(ready.slice(5, 7)) - 1 + wait, y = Number(ready.slice(0, 4)) + Math.floor(m / 12); from = `${y}-${String((m % 12) + 1).padStart(2, '0')}-01`; }
      const pay = cost === 0 ? 1 : cash === null ? 0.6 : clamp(cash / cost), season = 1 - 0.5 * clamp(wait / 11), before = missing ? 0.3 / missing : 1;
      const feasibility = clamp(pay * season * before);
      return { dream: d, priority: 100 * (d.importance / 5) * (0.65 * urgency + 0.35 * feasibility), urgency, feasibility, slack, deadline, blockedBy: missing ? 'before' : pay < 0.5 && cash !== null ? 'money' : wait > 0 ? 'season' : 'nothing', from };
    }).sort((a, b) => b.priority - a.priority || (a.dream.key < b.dream.key ? -1 : 1));
  });
}
const STEPS = ['Find out what it takes', 'Choose a date and tell someone', 'Do the first small part of it'] as const;
/** The step a line of the plan speaks of, when it can be finished. "Put 20 euros aside each week" never is. */
export const stepIn = (d: FieldsOf<'dream'>, title: string): string | null => { const step = title.startsWith(`${d.title}: `) ? title.slice(d.title.length + 2) : ''; return step && (step === d.step || (STEPS as readonly string[]).includes(step)) ? step : null; };
/** What to do now for a dream: my own next step, or the first thing that blocks it. */
export function nextStep(world: World, r: Ranked): string {
  const d = r.dream;
  if (r.blockedBy === 'before') { const first = world.all('dream').find((x) => d.prerequisites.includes(x.key) && !x.doneOn); if (first) return `First: ${first.title}`; }
  const open = (step: string): boolean => !d.did.some((x) => x.step === step);
  if (d.step && open(d.step)) return d.step;
  if (r.blockedBy === 'money') return `Put ${euros(d.cost ?? 0)} aside, a little each week`;
  if (r.blockedBy === 'season') return `Choose a date in ${MONTHS[Number(r.from.slice(5, 7)) - 1]}`;
  return [...(d.cost === null ? [STEPS[0]] : []), STEPS[1], STEPS[2]].find(open) ?? 'Write your next step in Life';
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Fun of the last days, only on days I told. `week`: at this pace, for the engines. `real`: the minutes I really had, the only number I am shown. */
export function fun(world: World): { week: number; real: number; days: number; /** Told days since the last real fun. */ since: number; needed: number } {
  const last = world.last(7), minutes = last.reduce((s, d) => s + d.blocks.filter((b) => FUN.includes(b.activity)).reduce((a, b) => a + minutesOf(b), 0), 0);
  let since = 0; for (const d of [...world.days].reverse()) { if (!d.told || d.day >= world.today) continue; if (d.blocks.some((b) => FUN.includes(b.activity) && minutesOf(b) >= 20)) break; since++; }
  return { real: minutes, week: last.length ? Math.round((7 * minutes) / last.length) : 0, days: last.length, since, needed: world.me.minFunMinutesWeek };
}
/** My mood of the last days, compared with my usual. */
export function mood(world: World): { last: number | null; usual: number | null; low: number } {
  const all = world.all('mood').filter((m) => m.day <= world.today).sort((a, b) => (a.day < b.day ? -1 : 1)), recent = all.filter((m) => daysBetween(m.day, world.today) <= 5), usual = all.slice(-60);
  let low = 0; for (const m of [...all].reverse()) { if (m.value > 2) break; low++; }
  return { last: recent.length ? mean(recent.map((m) => m.value)) : null, usual: usual.length >= 7 ? mean(usual.map((m) => m.value)) : null, low };
}
export interface Link { what: string; /** Mood points (1-5) on days with it, compared with days without. */ change: number; days: number; label: typeof LINK }
/** After 21 days of mood: what goes with better or worse days. Only what is clearly more than chance. */
export function links(world: World): Link[] {
  const moods = new Map(world.all('mood').map((m) => [m.day, m.value])), rated = world.days.filter((d) => d.told && moods.has(d.day)); if (rated.length < 21) return [];
  const out: Link[] = [], test = (what: string, has: (d: (typeof rated)[number]) => boolean | null) => {
    const yes: number[] = [], no: number[] = []; for (const d of rated) { const h = has(d); if (h !== null) (h ? yes : no).push(moods.get(d.day)!); }
    if (yes.length < 7 || no.length < 7) return;
    const change = mean(yes) - mean(no), error = Math.sqrt(Math.max(0.15, spread(yes)) ** 2 / yes.length + Math.max(0.15, spread(no)) ** 2 / no.length);
    // Several things are tested at once, so the bar is higher than usual.
    if (Math.abs(change) >= 0.3 && Math.abs(change) > 2.9 * error) out.push({ what, change: Math.round(change * 10) / 10, days: yes.length, label: LINK });
  };
  const did = (...a: Activity[]) => (d: (typeof rated)[number]) => d.blocks.filter((b) => a.includes(b.activity)).reduce((s, b) => s + minutesOf(b), 0) >= 20;
  test('sport', did('sport')); test('friends or family', did('social', 'family')); test('your hobby', did('hobby')); test('business', did('business'));
  test('scrolling', (d) => (d.slips.scrolling ?? 0) > 0); test('video games', (d) => (d.slips['video-games'] ?? 0) > 0); test('alcohol', (d) => (d.slips.alcohol ?? 0) > 0);
  test('3 h of study or more', (d) => d.blocks.filter((b) => b.activity === 'study').reduce((s, b) => s + minutesOf(b), 0) >= 180);
  test('7 h 30 of sleep or more', (d) => { const h = world.sleep(d.day); return h === null ? null : h >= 7.5; });
  return out.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}
export interface MemoryCard { title: string; day: Day; mood: number | null; sentence: string }
/** What stays of a dream that came true. */
export const memories = (world: World): MemoryCard[] => world.all('dream').filter((d) => d.doneOn).map((d) => ({ title: d.title, day: d.doneOn!, mood: world.all('mood').find((m) => m.day === d.doneOn)?.value ?? null, sentence: d.memory })).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.title < b.title ? -1 : 1));

/** What I like to do: my hobby, my friends, from my own days. */
function favourite(world: World): { activity: 'hobby' | 'social'; title: string; minutes: number }[] {
  const seen = world.last(60).flatMap((d) => d.blocks), of = (a: Activity) => seen.filter((b) => b.activity === a), names = new Map<string, number>();
  for (const b of of('hobby')) if (b.title && b.title.length <= 24 && /* nobody loses points for a missed series */ !/^(watching|screens?|tv)$/i.test(b.title)) names.set(b.title, (names.get(b.title) ?? 0) + 1);
  const best = [...names].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0], usual = (a: Activity, first: number) => { const l = of(a).map(minutesOf); return l.length >= 3 ? clamp(mean(l), 30, 120) : first; };
  return [{ activity: 'hobby', title: best ? best[0]!.toUpperCase() + best.slice(1) : 'Something you love', minutes: usual('hobby', 50) }, { activity: 'social', title: 'See a friend', minutes: usual('social', 75) }];
}
function propose(world: World, conditions: readonly Condition[], _seed: string): Proposal[] {
  const f = fun(world), m = mood(world), out: Proposal[] = [], told = world.last(28).length, known: Knowledge = told >= 20 ? 3 : told >= 7 ? 2 : 1, least = conditions.some((c) => c.agent === 'life' && c.kind === 'minMinutes');
  const missing = clamp(1 - f.week / Math.max(LIFE.week, f.needed)), sad = m.last === null ? 0.3 : clamp((3.4 - m.last) / 2), want = clamp(0.25 + 0.55 * missing + 0.3 * sad + 0.06 * Math.min(7, f.since) + (least ? 0.35 : 0), 0.15, 1.25);
  // Plenty of fun already and a good mood: free time stays free, nobody has to plan it.
  const plenty = f.days >= 4 && f.week >= LIFE.plenty * Math.max(f.needed, 60) && !(m.last !== null && m.last < LIFE.sad) && f.since < 3 && !least;
  const friends = world.last(14).filter((d) => d.blocks.some((b) => b.activity === 'social')).length;
  // The day after an illness, nobody is invited.
  const ill = world.last(2).some((d) => d.sick);
  if (!plenty) for (const x of favourite(world)) {
    if (ill && x.activity === 'social') continue;
    const top = 100 * (1 - Math.exp(-LIFE.scale * want * (x.activity === 'social' ? (friends === 0 ? 1.1 : 0.75) : 1))), ideal = Math.round(x.minutes / 5) * 5;
    out.push({
      id: `life/${x.activity}`, agent: 'life', title: x.title, tags: ['fun', x.activity], minutes: { min: 25, ideal, max: Math.max(120, ideal) }, value: concave([[25, top * 0.5], [45, top * 0.78], [Math.max(60, ideal), top], [Math.max(120, ideal + 30), top * 1.18]]), energy: 'low', confidence: known / 3,
      reason: f.since >= 5 ? { code: 'life/none', data: { days: f.since } } : m.last !== null && m.last <= 2.4 ? { code: 'life/mood', data: { mood: Math.round(m.last * 10) / 10 } } : { code: f.days < 2 ? 'life/start' : f.week >= Math.max(f.needed, 60) ? 'life/keep' : 'life/week', data: { done: duration(f.real), wanted: duration(Math.max(f.needed, 60)) } }, what: { ...nothing, activity: x.activity },
    });
  }
  const best = dreams(world).find((d) => d.blockedBy !== 'season' || d.dream.step) ?? dreams(world)[0];
  if (best) {
    const top = clamp(best.priority / 100) * LIFE.dream, recent = world.last(7).some((d) => d.blocks.some((b) => b.title.toLowerCase().includes(best.dream.title.toLowerCase())));
    out.push({
      id: `life/dream/${best.dream.key}`, agent: 'life', title: `${best.dream.title}: ${nextStep(world, best)}`, tags: ['dream'], minutes: { min: 15, ideal: 25, max: 45 }, value: concave([[15, top * (recent ? 0.3 : 0.8)], [25, top * (recent ? 0.35 : 1)], [45, top * (recent ? 0.4 : 1.15)]]), energy: 'low', confidence: best.slack === null ? 1 / 3 : 1,
      ...(best.deadline && best.slack !== null && best.slack >= 0 ? { deadline: best.deadline } : {}), reason: { code: best.slack === null ? 'life/dream' : best.slack <= 0 ? 'life/dream-now' : 'life/dream-when', data: { dream: best.dream.title, step: nextStep(world, best), age: best.dream.deadlineAge, left: best.slack === null ? '' : best.slack < 60 ? inDays(best.slack) : best.slack < 700 ? `${Math.round(best.slack / 30)} months` : `${Math.round(best.slack / 365)} years`, priority: Math.round(best.priority) } }, what: { ...nothing, activity: 'hobby' },
    });
  }
  return obey(out, conditions, 'life', world.today);
}
function assess(world: World, period: Period, _seed: string): AgentReport {
  const inside = world.days.filter((d) => d.told && d.day >= period.from && d.day <= period.until), minutes = inside.reduce((s, d) => s + d.blocks.filter((b) => FUN.includes(b.activity)).reduce((a, b) => a + minutesOf(b), 0), 0), perWeek = inside.length ? (7 * minutes) / inside.length : 0;
  const moods = world.all('mood').filter((m) => m.day >= addDays(period.until, -27) && m.day <= period.until).sort((a, b) => (a.day < b.day ? -1 : 1)), rate = slope(moods.map((m) => [daysBetween(period.from, m.day), m.value])), now = moods.filter((m) => m.day >= period.from).map((m) => m.value), lately = moods.filter((m) => m.day >= addDays(period.until, -13)).map((m) => m.value);
  const trend: Trend = moods.length < 7 ? 'unknown' : rate > 0.02 ? 'up' : rate < -0.02 ? 'down' : 'flat', f = fun(world), first = dreams(world)[0], link = links(world)[0], known: Knowledge = moods.length >= 21 ? 3 : moods.length >= 7 ? 2 : 1, needed = Math.max(60, f.needed);
  return {
    score: Math.round(100 * (0.5 * clamp(perWeek / needed) + 0.5 * (now.length ? clamp((mean(now) - 1) / 4) : 0.5))), trend, confidence: known / 3, knowledge: known,
    evidence: [{ label: 'Fun a week', value: Math.round(perWeek), unit: 'min' }, ...(now.length ? [{ label: 'Mood', value: Math.round(mean(now) * 10) / 10, unit: '/5' }] : []), ...(link ? [{ label: `Mood with ${link.what} (link, not proof)`, value: link.change, unit: 'points' }] : [])],
    // Two weeks of low days are more important than any dream or any hour of fun.
    advice: lately.length >= 6 && mean(lately) <= 2.4 ? ['Two hard weeks. Tell someone you trust how you feel.', 'Your mood has been low for two weeks. You do not have to carry it alone: talk to someone.', 'Low days, two weeks long. See one person who does you good this week.'][Math.floor(daysBetween('2020-01-06', period.until) / 7) % 3]! : f.since >= 7 ? `${f.since} days without fun. Take one evening.` : perWeek < needed && inside.length >= 5 ? `${duration(perWeek)} of fun, you wanted ${duration(needed)}. Protect one evening.` : first ? `Next dream: ${first.dream.title}. ${nextStep(world, first)}.` : ['Write 3 things you want to live before 25.', 'Your list of dreams is empty. One line is enough.', 'What would you regret not doing? Write it down.'][Math.floor(daysBetween('2020-01-06', period.until) / 7) % 3]!,
  };
}
function learn(world: World): Learned[] {
  const n = world.last(60).length, level = (x: number): Knowledge => (x >= 40 ? 3 : x >= 21 ? 2 : 1), f = fun(world);
  return [...(f.days >= 5 ? [{ label: 'Your usual fun a week', value: f.week, unit: 'min', knowledge: level(n) }] : []), ...links(world).map((l): Learned => ({ label: `Mood on days with ${l.what}. ${LINK}`, value: l.change, unit: 'points', knowledge: level(l.days * 2) }))];
}
export const life: AgentMind = { propose, assess, learn };
