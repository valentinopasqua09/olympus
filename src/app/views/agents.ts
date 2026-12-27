// The four agents' screens: first the verdict and one advice, then everything behind it.
import { bodyOf, performances, quality, sessionOf, USUAL_KM } from '../../agents/hercules/body.ts';
import { bodyMap, health, hercules, mySports, nextLift, painful } from '../../agents/hercules/hercules.ts';
import { hormoneIndex, WARNING } from '../../agents/hercules/index.ts';
import { MUSCLES, SESSIONS, SPORTS, type Muscle } from '../../agents/hercules/sports.ts';
import { job, lesson, openTasks, sayVerdict, verdict } from '../../agents/job/job.ts';
import { accuracy, acquainted, studyOf } from '../../agents/job/study.ts';
import { speedOf, taskMinutes } from '../../agents/job/work.ts';
import { birthday, dreams, fun, life, LINK, links, memories, mood, nextStep } from '../../agents/life/life.ts';
import { account, doubts, forecast, overview, totals } from '../../agents/money/books.ts';
import { bestAction, idleCash, money, newIdeas, nextPart, PRINCIPLES, stopSignal, whatWorks } from '../../agents/money/money.ts';
import type { AgentReport, Learned } from '../../agents/types.ts';
import { minutesOf, type World } from '../../agents/world.ts';
import { duration, SUBJECT_NAME, workHours } from '../../agents/words.ts';
import { say } from '../../agents/zeus/voice.ts';
import { addDays, daysBetween, weekday, type Day } from '../../core/day.ts';
import { PARTS, type Agent, type Subject } from '../../core/model/kinds.ts';
import { row, type Change } from '../../core/model/read.ts';
import { SEED, type At, type Olympus } from '../olympus.ts';
import { lastDays, monthName, rankFor, sayDay, shortDate, type Rank } from './common.ts';
import { plannedLines, type Line } from './day.ts';

const MINDS = { job, money, hercules, life };
/** The top of every agent's page. */
export interface Head { agent: Agent; rank: Rank; report: AgentReport; learned: Learned[]; forgotAt: Day | null; /** Zeus's orders to this agent today. */ orders: string[]; today: Line[]; /** Why this is the advice of today, with its number. */ why: string }
function headOf(world: World, agent: Agent): Head {
  const mind = MINDS[agent], plan = world.plans.get(world.today), advice = plan?.advice.find((a) => a.agent === agent), since = world.learnFrom(agent);
  return {
    agent, rank: rankFor(world, agent), report: mind.assess(world, { from: addDays(world.today, -7), until: addDays(world.today, -1) }, SEED), learned: mind.learn(world), forgotAt: since === '0000-00-00' ? null : since,
    orders: [...new Set((plan?.conditions ?? []).filter((c) => c.agent === agent).map((c) => String(c.data.why ?? '')))].filter(Boolean), today: plannedLines(world, plan).filter((l) => l.tone === agent), why: advice ? say(advice.code, advice.data, world.today) : '',
  };
}
export interface Point { day: Day; value: number }

// --- Job ---
export interface SubjectView {
  subject: Subject; name: string; status: 'on-track' | 'work-more' | 'switch' | 'no-exam' | 'new'; line: string; target: number; coefficient: number; forecast: { grade: number; low: number; high: number; chance: number; left: string } | null; need: number; usual: number;
  exam: { key: string; day: Day; days: number; title: string } | null; exams: { key: string; title: string; day: Day; start: number | null; concepts: string[]; when: string; past: boolean; grade: number | null; predicted: number | null; low: number | null; high: number | null; coefficient: number; lesson: string }[];
  tasks: { key: string; title: string; due: Day | null; when: string; late: boolean; done: boolean; minutes: number; low: number; high: number }[]; concepts: { key: string; title: string; importance: number; difficulty: number; hours: number | null; known: number; seen: boolean; prerequisites: string[] }[]; known: number;
  cards: { days: { day: Day; reviewed: number; fresh: number }[]; reviewed: number; fresh: number; minutes: number; correct: number | null }; documents: { key: string; title: string; size: number }[]; minutes: Point[]; /** My speed against the average. Null until three timed homeworks tell it. */ speed: number | null; focus: string[];
}
const WHY: Record<string, string> = { 'as-expected': 'As expected.', better: 'Better than expected. Your work pays more than I thought.', 'less-work': 'Lower than expected: less work than planned before it.', 'days-not-told': 'Lower than expected. Many days before it were not told, so I could not see them.', harder: 'Lower than expected. This exam was harder than your last ones.' };
export interface JobView { head: Head; subjects: SubjectView[]; triage: string[] | null; next: Subject | null; need: number; usual: number; accuracy: { count: number; error: number; inside: number }; empty: boolean; today: Day }
export function jobView(app: Olympus, at: At): JobView {
  const world = app.world(at), v = verdict(world, SEED), study = studyOf(world), speeds = speedOf(world), week = lastDays(world.today, 28);
  const subjects = world.subjects.map((subject): SubjectView => {
    const x = v.subjects.find((s) => s.subject === subject), f = x?.forecast ?? null, target = world.target(subject), coming = world.comingExams(subject)[0], anki = world.all('anki').filter((a) => a.subject === subject && a.day > addDays(world.today, -28)), known = study.now;
    const concepts = [...world.concepts.values()].filter((c) => c.subject === subject), weight = concepts.reduce((s, c) => s + c.importance, 0), right = anki.filter((a) => a.correct !== null && a.reviewed > 0);
    return {
      subject, name: SUBJECT_NAME[subject], status: x?.status ?? 'no-exam', line: x ? sayVerdict(x) : `${SUBJECT_NAME[subject]}: no exam in sight.`, target: target.target, coefficient: target.coefficient, forecast: f ? { grade: f.grade, low: f.low, high: f.high, chance: f.chance, left: workHours(f.left) } : null, need: x?.need ?? 0, usual: Math.round(study.usual[subject] ?? x?.usual ?? 0),
      exam: coming ? { key: coming.key, day: coming.day, days: daysBetween(world.today, coming.day), title: coming.title } : null,
      exams: world.exams.filter((e) => e.subject === subject).map((e) => { const said = acquainted(world, e.subject, e.day), l = said && e.grade !== null ? lesson(world, e) : null; return { key: e.key, title: e.title, day: e.day, start: e.start, concepts: e.concepts, when: sayDay(e.day, world.today), past: e.day <= world.today, grade: e.grade, predicted: said ? e.predicted : null, low: said ? e.predictedLow : null, high: said ? e.predictedHigh : null, coefficient: e.coefficient, lesson: l ? WHY[l.code] ?? '' : '' }; }),
      tasks: [...openTasks(world), ...world.all('studyTask').filter((t) => !t.done && t.due !== null && t.due < world.today), ...world.all('studyTask').filter((t) => t.done && t.doneOn !== null && t.doneOn >= addDays(world.today, -7))].filter((t) => t.subject === subject).map((t) => { const m = taskMinutes(world, t); return { key: t.key, title: t.title, due: t.due, when: t.due ? sayDay(t.due, world.today) : '', late: !t.done && t.due !== null && t.due < world.today, done: t.done, minutes: Math.round(m.minutes / 5) * 5, low: Math.round(m.low / 5) * 5, high: Math.round(m.high / 5) * 5 }; }),
      concepts: concepts.map((c) => ({ key: c.key, title: c.title, importance: c.importance, difficulty: c.difficulty, hours: c.hours, known: known(c.key), seen: c.since === null || c.since <= world.today, prerequisites: c.prerequisites })).sort((a, b) => b.importance * (1 - b.known) - a.importance * (1 - a.known)), known: weight ? concepts.reduce((s, c) => s + c.importance * known(c.key), 0) / weight : 0,
      cards: { days: lastDays(world.today, 14).map((day) => ({ day, reviewed: anki.filter((a) => a.day === day).reduce((s, a) => s + a.reviewed, 0), fresh: anki.filter((a) => a.day === day).reduce((s, a) => s + a.fresh, 0) })), reviewed: anki.reduce((s, a) => s + a.reviewed, 0), fresh: anki.reduce((s, a) => s + a.fresh, 0), minutes: anki.reduce((s, a) => s + a.minutes, 0), correct: right.length ? right.reduce((s, a) => s + a.correct! * a.reviewed, 0) / right.reduce((s, a) => s + a.reviewed, 0) : null },
      documents: world.all('document').filter((d) => d.subject === subject).map((d) => ({ key: d.key, title: d.title, size: d.size })), minutes: week.map((day) => ({ day, value: (world.day(day)?.blocks ?? []).filter((b) => b.subject === subject && (b.activity === 'study' || b.activity === 'anki')).reduce((s, b) => s + minutesOf(b), 0) })), speed: world.all('studyTask').filter((t) => t.subject === subject && t.spent).length >= 3 ? speeds.subject[subject] ?? 1 : null, focus: study.focus(subject, 3).filter((t) => !t.id.startsWith('all/')).map((t) => t.title),
    };
  });
  const past = accuracy(world);
  return { head: headOf(world, 'job'), subjects, triage: v.triage?.map((s) => SUBJECT_NAME[s]) ?? null, next: v.next, need: Math.round(v.needPerDay), usual: Math.round(v.usualPerDay), accuracy: past.count ? past : { count: 0, error: 0, inside: 0 }, empty: !world.concepts.size && !world.exams.length && !world.all('studyTask').length, today: world.today };
}

// --- Money ---
export interface StepView { key: string; title: string; done: boolean; part: string | null; order: number }
export interface BusinessView {
  key: string; title: string; type: 'service' | 'product'; status: 'idea' | 'active' | 'paused' | 'stopped'; budget: number; budgetLeft: number; revenue: number; cost: number; investment: number; profit: number; roi: number | null; perHour: number | null; minutes: number; even: string | null; /** Not paid back yet: about when it will be, at the pace of the forecast. */ evenSoon: string | null; stop: string | null; next: string;
  parts: { part: (typeof PARTS)[number]; done: number; steps: number; minutes: number }[]; steps: StepView[]; entries: { key: string; type: 'investment' | 'cost' | 'revenue'; cents: number; day: Day; when: string; note: string }[]; work: { key: string; when: string; minutes: number; action: string; part: string }[]; forecast: { low: number; middle: number; high: number } | null; points: number;
}
export interface MoneyView {
  head: Head; totals: { revenue: number; cost: number; investment: number; profit: number }; cash: number | null; monthsLeft: number | null; investable: number; idle: { days: number; lines: string[] } | null; months: { label: string; day: Day; in: number; out: number }[]; businesses: BusinessView[]; /** Money of mine that belongs to no business, or to one that is gone. */ loose: BusinessView['entries']; archived: { key: string; title: string }[]; general: StepView[]; ideas: { id: string; name: string; how: string; title: string; why: string; start: number; wait: number; rate: number; type: string; score: number }[];
  doubts: { code: string; key: string; text: string }[]; works: { action: string; chance: number; tried: number; worked: number }[]; forecast: { low: number; middle: number; high: number } | null; points: number; principles: readonly string[]; done: { when: string; text: string }[]; today: Day;
}
export function moneyView(app: Olympus, at: At): MoneyView {
  const world = app.world(at), o = overview(world), f = (id: string | null) => { const x = forecast(world, id, SEED); return x.ready ? { forecast: { low: x.low, middle: x.middle, high: x.high }, points: x.points } : { forecast: null, points: x.points }; }, steps = (id: string | null): StepView[] => world.all('planStep').filter((s) => s.business === id).sort((a, b) => a.order - b.order || (a.key < b.key ? -1 : 1)).map((s) => ({ key: s.key, title: s.title, done: s.done, part: s.part, order: s.order }));
  const entries = world.all('moneyEntry'), whole = totals(entries), months = Array.from({ length: 6 }, (_, i) => { const [y, m] = [Number(world.today.slice(0, 4)), Number(world.today.slice(5, 7)) - 1 - (5 - i)], d = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7), mine = entries.filter((e) => e.day.startsWith(d)); return { label: d, day: `${d}-01`, in: mine.reduce((s, e) => s + (e.type === 'revenue' ? e.cents : 0), 0), out: mine.reduce((s, e) => s + (e.type === 'revenue' ? 0 : e.cents), 0) }; });
  const listed = (of: (e: (typeof entries)[number]) => boolean): BusinessView['entries'] => entries.filter(of).sort((x, y) => (x.day < y.day ? 1 : -1)).map((e) => ({ key: e.key, type: e.type, cents: e.cents, day: e.day, when: sayDay(e.day, world.today), note: e.note })), known = new Set(world.all('business').map((b) => b.key));
  const businesses = world.businesses.map((b): BusinessView => {
    const a = account(world, b), ahead = f(b.key), wait = a.profit < 0 && ahead.forecast && ahead.forecast.middle > 0 ? Math.ceil((-a.profit / ahead.forecast.middle) * 30) : null, best = bestAction(world, SEED, b.key), part = nextPart(world, b), step = steps(b.key).find((s) => !s.done);
    return {
      key: b.key, title: b.title, type: b.type, status: b.status, budget: b.budget, budgetLeft: a.budgetLeft, revenue: a.revenue, cost: a.cost, investment: a.investment, profit: a.profit, roi: a.roi, perHour: a.perHour, minutes: a.minutes, even: a.even ? shortDate(a.even, world.today) : null, evenSoon: wait !== null && wait <= 730 ? monthName(addDays(world.today, wait)) : null, stop: stopSignal(world, b), next: step ? step.title : part === 'initialisation' ? 'Prepare the first version' : `Try: ${best.action}`,
      parts: PARTS.map((p) => ({ part: p, ...a.parts[p] })), steps: steps(b.key), entries: listed((e) => e.business === b.key),
      work: world.days.flatMap((d) => d.blocks).filter((x) => x.activity === 'business' && x.business === b.key).slice(-30).reverse().map((x) => ({ key: x.key, when: sayDay(x.day, world.today), minutes: minutesOf(x), action: x.action || (x.title === b.title ? '' : x.title), part: x.part ?? '' })), ...ahead,
    };
  });
  const idle = idleCash(world), history = [...entries.map((e) => ({ day: e.day, text: `${e.type === 'revenue' ? '+' : '−'}${(e.cents / 100).toFixed(2).replace(/\.00$/, '')} €  ${e.note || (e.type === 'revenue' ? 'Sale' : e.type)}` })), ...world.all('planStep').filter((s) => s.done && s.doneOn).map((s) => ({ day: s.doneOn!, text: `Done: ${s.title}` }))].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 40).map((x) => ({ when: sayDay(x.day, world.today), text: x.text }));
  return {
    head: headOf(world, 'money'), totals: whole, cash: o.cash, monthsLeft: o.monthsLeft, investable: o.investable, idle: idle ? { days: idle.days, lines: idle.lines } : null, months, businesses, archived: world.all('business').filter((b) => b.archived).map((b) => ({ key: b.key, title: b.title })), general: steps(null),
    ideas: newIdeas(world, 3, SEED).map((i) => ({ id: i.id, name: i.pattern.title, how: i.channel, title: i.title, why: i.why.text, start: i.pattern.start * 100, wait: i.pattern.wait, rate: i.pattern.rate, type: i.pattern.type, score: Math.round(i.score) })), loose: listed((e) => !e.business || !known.has(e.business)), doubts: doubts(world), works: whatWorks(world).map((a) => ({ action: a.action, chance: a.chance, tried: a.tried, worked: a.worked })), ...f(null), principles: PRINCIPLES, done: history, today: world.today,
  };
}

// --- Hercules ---
export interface HerculesView {
  head: Head; ready: number; /** Bedtime is near: advice is for tomorrow. */ late: boolean; ill: boolean; sleep: number | null; fitness: number; fatigue: number; strength: number | null; slips: number; first: { code: string; text: string }; jump: number; body: Record<Muscle, { state: 'tired' | 'trained' | 'low' | 'neglected'; hours: number; since: number | null; sets: number }>; pain: { words: string[]; muscles: Muscle[] };
  sessions: { key: string; day: Day; when: string; sport: string; title: string; minutes: number; effort: number; quality: number; muscles: string[]; detail: string }[]; week: Point[]; form: { day: Day; fitness: number; fatigue: number }[]; /** The same, in one word each: a bare number has no scale. */ trend: { fitness: string; fatigue: string }; index: { value: number; change: number | null; confidence: number; parts: Partial<Record<string, number>>; weakest: string | null; series: Point[] } | null; warning: string;
  lifts: { name: string; unit: string; /** The distance a speed is brought back to, in km. */ over: number | null; best: number; points: Point[]; next: string | null }[]; measures: { metric: string; unit: string; last: number; day: Day; points: Point[] }[]; sports: { id: string; name: string; active: boolean }[]; heightCm: number | null; today: Day; empty: boolean;
}
export const FIELDS = (sport: string) => SPORTS[sport]?.fields ?? [];
/** Fitness against a month ago; fatigue against my own fitness. */
export function trendOf(curve: readonly { fitness: number; fatigue: number }[]): { fitness: string; fatigue: string } {
  const now = curve.at(-1), then = curve.at(-29); if (!now) return { fitness: 'Same', fatigue: 'Low' };
  const moved = then && then.fitness > 0 ? now.fitness / then.fitness : null, load = now.fatigue / Math.max(1, now.fitness);
  return { fitness: moved === null ? 'New' : moved > 1.05 ? 'Up' : moved < 0.95 ? 'Down' : 'Same', fatigue: load > 1.2 ? 'High' : load > 0.8 ? 'Medium' : 'Low' };
}
export function herculesView(app: Olympus, at: At): HerculesView {
  const world = app.world(at), b = bodyOf(world), h = health(world), map = bodyMap(world), i = hormoneIndex(world), days = lastDays(world.today, 14);
  const measures = new Map<string, { unit: string; points: Point[] }>(); for (const m of [...world.all('measure')].sort((x, y) => (x.day < y.day ? -1 : 1))) { const o = measures.get(m.metric) ?? { unit: m.unit, points: [] }; o.unit = m.unit || o.unit; o.points.push({ day: m.day, value: m.value }); measures.set(m.metric, o); }
  // What I add today is seen at once, even if my day is not told yet. Hercules counts it for the plan once it is.
  const seen = new Set(b.sessions.map((s) => s.block.key)), all = [...b.sessions, ...(world.day(world.today)?.blocks ?? []).filter((x) => !seen.has(x.key)).map(sessionOf).filter((s) => s !== null)];
  return {
    head: headOf(world, 'hercules'), ready: Math.round(b.readiness), late: world.winding, ill: world.day(world.today)?.sick === true || !!world.period(world.today, 'sick'), sleep: h.sleep, fitness: h.fitness, fatigue: h.fatigue, strength: h.strength, slips: Math.round(h.slipsPerWeek * 10) / 10, first: h.first, jump: h.jump, pain: painful(world),
    body: Object.fromEntries(MUSCLES.map((m) => [m, { state: map[m], hours: Math.round(b.week[m] * 10) / 10, since: b.since[m] > 200 ? null : Math.round(b.since[m]), sets: Math.round(b.sets[m]) }])) as HerculesView['body'],
    sessions: all.slice(-20).reverse().map((s) => ({ key: s.block.key, day: s.day, when: sayDay(s.day, world.today), sport: s.sport, title: `${SPORTS[s.sport]?.name ?? 'Sport'}${s.block.details.session ? `, ${s.block.details.session}` : ''}`, minutes: s.minutes, effort: s.effort, quality: Math.round(quality(world, s)), muscles: MUSCLES.filter((m) => s.muscles[m] >= 0.5).slice(0, 4), detail: s.lifts.length ? s.lifts.slice(0, 3).map((l) => `${l.exercise} ${l.sets}×${l.reps} ${l.kg} kg`).join(', ') : s.km ? `${s.km} km` : '' })),
    week: days.map((day) => ({ day, value: all.filter((s) => s.day === day).reduce((s, x) => s + x.minutes, 0) })), form: b.curve.slice(-56), trend: trendOf(b.curve),
    index: i ? { value: i.value, change: i.change, confidence: i.confidence, parts: i.parts, weakest: i.weakest, series: Array.from({ length: 12 }, (_, k) => addDays(world.today, -1 - 7 * (11 - k))).flatMap((d) => { const x = hormoneIndex(world, d); return x ? [{ day: d, value: x.value }] : []; }) } : null, warning: WARNING,
    lifts: [...performances(world)].filter(([, p]) => p.length).map(([name, p]) => { const next = name.endsWith('speed') ? null : nextLift(world, name); return { name, unit: name.endsWith('speed') ? 'km/h' : 'kg', over: name.endsWith('speed') ? USUAL_KM[name.split(' ')[0]!] ?? 5 : null, best: Math.round(Math.max(...p.map((x) => x.value)) * 10) / 10, points: p.slice(-24).map((x) => ({ day: x.day, value: Math.round(x.value * 10) / 10 })), next: next ? `${next.sets}×${next.reps} at ${next.kg} kg` : null }; }).sort((x, y) => y.points.length - x.points.length),
    measures: [...measures].map(([metric, o]) => ({ metric, unit: o.unit, last: o.points.at(-1)!.value, day: o.points.at(-1)!.day, points: o.points.slice(-60) })), sports: Object.values(SPORTS).map((s) => ({ id: s.id, name: s.name, active: mySports(world).includes(s.id) })), heightCm: world.me.heightCm, today: world.today, empty: all.length === 0,
  };
}
export const sessionsOf = (sport: string): string[] => (sport === 'gym' ? Object.keys(SESSIONS) : []);

// --- Life ---
export interface LifeView {
  head: Head; hour: number; dreams: { key: string; title: string; age: number; importance: number; priority: number; line: string; step: string; blocked: string | null; cost: number | null; minutes: number | null; months: number[]; prepDays: number; prerequisites: string[]; urgency: number; mine: string }[]; focus: { title: string; step: string; when: string } | null; hasBirth: boolean;
  fun: { week: number; /** What I really had in the last 7 days, today included. */ real: number; needed: number; days: number; since: number; series: Point[] }; mood: { today: number | null; usual: number | null; series: (Point | { day: Day; value: null })[]; told: number }; links: { what: string; change: number; days: number }[]; label: string; linksIn: number; memories: { title: string; when: string; mood: number | null; sentence: string }[]; plan: { today: Day };
}
export function lifeView(app: Olympus, at: At): LifeView {
  const world = app.world(at), ranked = dreams(world), f = fun(world), m = mood(world), moods = new Map(world.all('mood').map((x) => [x.day, x.value])), told = moods.size, first = ranked.find((r) => r.blockedBy === 'nothing') ?? ranked[0];
  const line = (r: (typeof ranked)[number]): string => (r.slack === null ? `Before ${r.dream.deadlineAge}` : r.slack <= 0 ? 'It is now' : r.slack < 60 ? `${r.slack} days before you must start` : r.slack < 700 ? `${Math.round(r.slack / 30)} months of margin` : `${Math.round(r.slack / 365)} years of margin`), blocked = { nothing: null, before: 'Another dream comes first', money: 'Not enough money yet', season: 'Wait for the right season' } as const;
  const series = lastDays(world.today, 14).map((day) => ({ day, value: (world.day(day)?.blocks ?? []).filter((x) => ['hobby', 'social', 'family'].includes(x.activity)).reduce((k, x) => k + minutesOf(x), 0) }));
  return {
    head: headOf(world, 'life'), hour: world.minute / 60, dreams: ranked.map((r) => ({ key: r.dream.key, title: r.dream.title, age: r.dream.deadlineAge, importance: r.dream.importance, priority: Math.round(r.priority), line: line(r), step: nextStep(world, r), blocked: blocked[r.blockedBy], cost: r.dream.cost, minutes: r.dream.minutes, months: r.dream.months, prepDays: r.dream.prepDays, prerequisites: r.dream.prerequisites, urgency: r.urgency, mine: r.dream.step })),
    focus: first ? { title: first.dream.title, step: nextStep(world, first), when: first.slack !== null && first.slack <= 0 ? 'Now' : first.blockedBy === 'season' ? `From ${shortDate(first.from, world.today)}` : 'This week' } : null, hasBirth: world.me.birthDate !== null,
    fun: { ...f, real: series.slice(-7).reduce((k, x) => k + x.value, 0), series },
    mood: { today: moods.get(world.today) ?? null, usual: m.usual, series: lastDays(world.today, 28).map((day) => ({ day, value: moods.get(day) ?? null }) as Point), told }, links: links(world).map((l) => ({ what: l.what, change: Math.round(l.change * 10) / 10, days: l.days })), label: LINK, linksIn: Math.max(0, 21 - told), memories: memories(world).map((c) => ({ title: c.title, when: shortDate(c.day, world.today), mood: c.mood, sentence: c.sentence })), plan: { today: world.today },
  };
}
export { birthday, duration, weekday, row, type Change };
