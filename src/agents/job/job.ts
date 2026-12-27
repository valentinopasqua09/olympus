// Job: better grades. Knows what I know, how long things take me, and which hour gains the most points.
import { addDays, daysBetween } from '../../core/day.ts';
import type { RowOf, Subject } from '../../core/model/kinds.ts';
import { minutesOf, type World } from '../world.ts';
import { clamp, robustMean, slope } from '../stats.ts';
import { duration, grade, plural, SUBJECT_NAME, workHours, days as inDays } from '../words.ts';
import { nothing, obey, type AgentMind, type AgentReport, type Condition, type Knowledge, type Learned, type Period, type Proposal, type Trend } from '../types.ts';
import { curve } from './memory.ts';
import { accuracy, acquainted, studyOf, type Forecast } from './study.ts';
import { speedOf, taskMinutes } from './work.ts';

/** Tuned on training lives only: how points become a value out of 100, and how much a far exam counts today. */
export const JOB = { scale: 0.8, near: 9, far: 0.3 };
const POINTS = [15, 30, 45, 60, 75, 90, 120];
const HARD: Record<Subject, 'high' | 'medium'> = { maths: 'high', physics: 'high', chemistry: 'medium', cs: 'high' };

const nextExam = (world: World, s: Subject) => world.comingExams(s)[0];
/** Work already done on a task: half of my latest hours in this subject probably went there. */
function left(world: World, t: RowOf<'studyTask'>): number {
  const recent = world.last(3).reduce((s, d) => s + d.blocks.filter((b) => b.subject === t.subject && b.activity === 'study').reduce((a, b) => a + minutesOf(b), 0), 0), all = taskMinutes(world, t).minutes;
  return Math.max(20, all - 0.5 * recent);
}
export const openTasks = (world: World): RowOf<'studyTask'>[] => world.all('studyTask').filter((t) => !t.done && (!t.due || t.due >= world.today)).sort((a, b) => ((a.due ?? '9') < (b.due ?? '9') ? -1 : (a.due ?? '9') > (b.due ?? '9') ? 1 : a.key < b.key ? -1 : 1));

function propose(world: World, conditions: readonly Condition[], _seed: string): Proposal[] {
  const study = studyOf(world), out: Proposal[] = [], tasks = openTasks(world);
  const known: Knowledge = study.past.filter((p) => p.exam.grade !== null).length >= 4 ? 3 : world.last(30).length >= 7 ? 2 : 1;
  const eve = world.subjects.some((s) => { const e = nextExam(world, s); return e !== undefined && daysBetween(world.today, e.day) === 1; });
  // No exam yet counts like an exam far away, so announcing one can only bring its subject forward. As long as one subject has no exam, the most urgent one counts fully.
  const soon = (s: Subject): number => { const e = nextExam(world, s); return JOB.far + (e ? (1 - JOB.far) * Math.exp(-Math.max(0, daysBetween(world.today, e.day) - 1) / JOB.near) : 0); }, full = world.subjects.every((s) => nextExam(world, s)) ? 1 : Math.max(...world.subjects.map(soon));
  for (const s of world.subjects) {
    const name = SUBJECT_NAME[s], exam = nextExam(world, s), days = exam ? daysBetween(world.today, exam.day) : 99, urgency = soon(s) / full;
    // The eve of an exam belongs to that exam. The other subjects wait.
    const care = !eve || days === 1 ? 1 : 0.35;
    const worth = (minutes: number) => care * eveValue(days, minutes,  100 * (1 - Math.exp((-study.gain(s, minutes) * urgency) / JOB.scale)));
    const focus = study.focus(s, 2), f = exam ? study.forecast(exam, 'plan') : null;
    const value = concave(POINTS.map((m) => [m, worth(m)]));
    // The best length: until a quarter brings much less than the first one.
    const first = value[0]![1] / 15, ideal = [...value].reverse().find(([m, v], i, l) => { const before = l[i + 1] ?? [0, 0]; return (v - before[1]) / (m - before[0]) >= 0.45 * first; })?.[0] ?? 45;
    // The eve of an exam, a subject with homework for the days after gets only its homework.
    const busy = eve && days !== 1 && tasks.some((t) => t.subject === s && t.due && t.due > world.today && daysBetween(world.today, t.due) <= 2);
    if (first > 0 && !busy) out.push({
      id: `job/${s}`, agent: 'job', title: focus.length && !focus[0]!.id.startsWith('all/') ? `${name}: ${focus.map((t) => t.title).join(', ')}` : name, tags: ['study', s, exam ? 'exam' : 'programme'], minutes: { min: eve && days === 1 ? 45 : 25, ideal: eve && days !== 1 ? 30 : clamp(ideal, 45 * Number(eve && days === 1), 90), max: eve && days !== 1 ? 30 : 120 },
      value, energy: HARD[s], confidence: known / 3, ...(exam ? { deadline: exam.day } : {}),
      reason: exam && f ? { code: !acquainted(world, s) ? 'job/exam-new' : (study.usual[s] ?? 0) < 4 ? 'job/exam-start' : f.grade >= world.target(s).target ? 'job/exam-on' : 'job/exam', data: { subject: name, left: workHours(f.left), days: inDays(days), usual: duration(study.usual[s] ?? 0), grade: grade(f.grade), target: grade(world.target(s).target) } } : { code: (study.usual[s] ?? 0) < 4 ? (world.knowsWeek ? 'job/again' : 'job/start') : 'job/programme', data: { subject: name, usual: duration(study.usual[s] ?? 0) } },
      what: { ...nothing, activity: 'study', subject: s, concepts: focus.map((t) => t.id).filter((id) => !id.startsWith('all/')) },
    });
    const near = tasks.find((t) => t.subject === s && t.due && t.due > world.today && daysBetween(world.today, t.due) <= 6), task = near ?? /* No day: still to do, as if it were for the end of the week. */ tasks.find((t) => t.subject === s && !t.due), dueIn = near?.due ? daysBetween(world.today, near.due) : task ? 5 : 99;
    if (task && dueIn <= 6 && !(eve && days !== 1 && dueIn > 2)) {
      const minutes = Math.round(left(world, task) / 5) * 5, today = clamp(Math.ceil(minutes / Math.max(1, dueIn - 0) / 5) * 5, 25, 120), wait = eve && dueIn > 1 && days !== 1, top = (38 + 52 * Math.exp(-(dueIn - 1) / 1.6)) * (wait ? 0.4 : 1);
      out.push({
        id: `job/${near ? 'task' : 'someday'}/${task.key}`, agent: 'job', title: `${name}: ${task.title}`, tags: ['study', s, 'task'], minutes: { min: Math.min(25, today), ideal: dueIn === 1 ? clamp(minutes, 25, 120) : today, max: wait ? Math.max(30, Math.min(25, today)) : clamp(minutes, 25, 150) },
        value: concave([[Math.min(25, today), top * 0.55], [Math.max(30, clamp(minutes, 26, 150)), top]]), energy: 'medium', confidence: 0.8, ...(task.due ? { deadline: task.due } : {}),
        reason: near ? { code: 'job/task', data: { subject: name, task: task.title, left: duration(minutes), days: inDays(dueIn) } } : { code: 'job/someday', data: { subject: name, task: task.title, left: duration(minutes) } }, what: { ...nothing, activity: 'study', subject: s, concepts: [] },
      });
    }
    // Flash cards: what I learned and start to forget.
    const horizon = daysBetween(world.days[0]?.day ?? world.today, world.today) + Math.min(days, 14), learned = [...study.topics.values()].filter((t) => t.subject === s && t.known > 0.35);
    const fading = learned.reduce((a, t) => a + (t.importance / 3) * (1 - curve(horizon - t.last, t.stability)), 0) / Math.max(1, learned.length);
    if (learned.length >= 3 && fading > 0.12) out.push({
      id: `job/anki/${s}`, agent: 'job', title: `${name} flash cards`, tags: ['study', s, 'anki'], minutes: { min: 10, ideal: 15, max: 25 }, value: [[10, 60 * clamp(fading)], [15, 78 * clamp(fading)], [25, 95 * clamp(fading)]], energy: 'low', confidence: known / 3,
      reason: { code: 'job/anki', data: { subject: name, forgotten: `${Math.round(100 * clamp(fading))}%` } }, what: { ...nothing, activity: 'anki', subject: s },
    });
  }
  return obey(nearFirst(out, world), conditions, 'job', world.today);
}
/** An exam in two or three days: no other subject takes longer than this one. (Its first minutes bring so much that its best length came out short.) */
function nearFirst(all: Proposal[], world: World): Proposal[] {
  const far = (p: Proposal): number => (p.tags.includes('exam') && p.deadline ? daysBetween(world.today, p.deadline) : 99), close = all.filter((p) => far(p) === 2 || far(p) === 3).sort((a, b) => far(a) - far(b))[0]; if (!close || all.some((p) => far(p) === 1)) return all;
  const others = all.filter((p) => p !== close && (p.tags.includes('exam') || p.tags.includes('programme')) && far(p) > 3), ideal = Math.max(close.minutes.ideal, 60, ...others.map((p) => p.minutes.ideal));
  return all.map((p) => (p === close ? { ...p, minutes: { ...p.minutes, min: Math.max(p.minutes.min, 45), ideal }, value: concave(lasting(p.value)) } : others.includes(p) ? { ...p, minutes: { ...p.minutes, ideal: Math.min(p.minutes.ideal, 45), max: 45 } } : p));
}
/** Up to 75 minutes, a quarter more still brings half of what the first ones brought. */
const lasting = (value: Proposal['value']): [number, number][] => { const at45 = value.find(([m]) => m >= 45), rate = at45 ? 0.5 * at45[1] / at45[0] : 0; return value.map(([m, v]) => [m, at45 && m > at45[0] ? Math.max(v, at45[1] + rate * (Math.min(m, 75) - at45[0])) : v]); };
/** Even when everything is known, the last evening is worth a calm review. */
const eveValue = (days: number, minutes: number, value: number): number => (days === 1 ? Math.max(value, 62 * (1 - Math.exp(-minutes / 55))) : value);
/** Makes a list of points concave and never decreasing. */
export function concave(points: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  let m0 = 0, v0 = 0, last = Infinity;
  for (const [m, v] of points) { if (m <= m0) continue; const rate = clamp((v - v0) / (m - m0), 0, last); v0 += rate * (m - m0); m0 = m; last = rate; out.push([m, v0]); }
  return out;
}

export interface Verdict { subject: Subject; status: 'on-track' | 'work-more' | 'switch' | 'no-exam' | 'new'; /** Lessons I know in this subject. */ lessons: number; /** Minutes a day to reach my target. */ need: number; usual: number; forecast: Forecast | null; days: number | null; /** Where the next hour gains more. */ to: Subject | null; points: number }
export interface JobVerdict { subjects: Verdict[]; /** Where the next hour gains the most points. */ next: Subject | null; /** Not enough time for everything: the order that saves the most points. */ triage: Subject[] | null; needPerDay: number; usualPerDay: number }
/** No exam in sight: is what I do enough? My last grades tell, never the minutes alone. */
export function quiet(world: World, usual: number | null): string {
  const low = world.subjects.flatMap((s) => { const last = world.exams.filter((e) => e.subject === s && e.grade !== null).at(-1), target = world.target(s).target; return last && last.grade! < target ? [{ s, grade: last.grade!, target }] : []; }).sort((a, b) => b.target - b.grade - (a.target - a.grade))[0];
  if (low) return `No exam in sight: time to catch up. Last grade in ${SUBJECT_NAME[low.s]}: ${low.grade}/20, you want ${low.target}.${usual === null || usual < 5 ? '' : ` ${duration(Math.round(usual / 5) * 5)} a day is not enough.`}`;
  if (usual === null || usual < 30) return 'No exam in sight. Half an hour a day keeps it easy.';
  return `No exam in sight. ${duration(usual)} a day${world.exams.some((e) => e.grade !== null) ? ', and your grades hold' : ''}. Keep it.`;
}
/** After each log: on track, work more, or change subject. */
export function verdict(world: World, seed: string): JobVerdict {
  const study = studyOf(world), gain = (s: Subject) => study.gain(s, 60);
  const withExam = world.subjects.filter((s) => nextExam(world, s)), next = [...withExam].sort((a, b) => gain(b) - gain(a))[0] ?? null;
  const subjects = world.subjects.map((s): Verdict => {
    const exam = nextExam(world, s), usual = Math.round(study.usual[s] ?? 0), lessons = [...world.concepts.values()].filter((c) => c.subject === s).length;
    if (!exam) return { subject: s, lessons, status: 'no-exam', need: 0, usual, forecast: null, days: null, to: null, points: gain(s) };
    const days = daysBetween(world.today, exam.day); if (!acquainted(world, s)) return { subject: s, lessons, status: 'new', need: 0, usual, forecast: null, days, to: null, points: gain(s) };
    const forecast = study.forecast(exam, seed);
    let need = 0;
    if (forecast.chance < 0.5) { let low = 0, high = 300; while (high - low > 5) { const mid = (low + high) / 2; if (study.forecast(exam, seed, mid).chance >= 0.5) high = mid; else low = mid; } need = Math.round(high / 5) * 5; }
    const better = next && next !== s && gain(next) > 1.35 * gain(s) ? next : null;
    return { subject: s, lessons, status: forecast.chance >= 0.5 ? (better && forecast.chance >= 0.75 ? 'switch' : 'on-track') : better ? 'switch' : 'work-more', need, usual, forecast, days, to: better, points: gain(s) };
  });
  const needPerDay = subjects.reduce((s, v) => s + Math.max(v.need, 0), 0), usualPerDay = subjects.reduce((s, v) => s + v.usual, 0);
  const short = needPerDay > Math.max(240, 1.5 * usualPerDay + 60);
  return { subjects, next, triage: short ? [...withExam].sort((a, b) => gain(b) - gain(a)) : null, needPerDay, usualPerDay };
}
/** The verdict in one line. */
export function sayVerdict(v: Verdict): string {
  const name = SUBJECT_NAME[v.subject];
  if (v.status === 'new') return v.lessons ? `${name} exam ${v.days === 1 ? 'tomorrow' : `in ${v.days} days`}. Tell me a week, and I can say what grade to expect.` : `${name} exam ${v.days === 1 ? 'tomorrow' : `in ${v.days} days`}. Give me the lessons, and I will say what to work on.`;
  if (v.status === 'no-exam' || !v.forecast) return `${name}: no exam in sight.`;
  const range = `${grade(v.forecast.low)}-${grade(v.forecast.high)}`;
  if (v.status === 'on-track') return `${name}: on track. Expected ${grade(v.forecast.grade)} (${range}).`;
  if (v.status === 'switch' && v.to) return `${name}: enough. The next hour gains more in ${SUBJECT_NAME[v.to]}.`;
  return v.need >= 300 ? `${name}: the target is out of reach. Expected ${grade(v.forecast.grade)}.` : `${name}: ${duration(v.need)} a day until the exam, you do ${duration(v.usual)}.`;
}
/** After a real grade: what I predicted, and the most likely reason of the gap. */
export function lesson(world: World, exam: RowOf<'exam'>): { predicted: number; real: number; gap: number; code: 'as-expected' | 'better' | 'less-work' | 'days-not-told' | 'harder' } | null {
  if (exam.grade === null || exam.predicted === null) return null;
  const gap = exam.grade - exam.predicted, before = world.days.filter((d) => d.day < exam.day && daysBetween(d.day, exam.day) <= 14);
  const minutes = before.reduce((s, d) => s + d.blocks.filter((b) => b.subject === exam.subject && b.activity === 'study').reduce((a, b) => a + minutesOf(b), 0), 0);
  const code = exam.grade >= (exam.predictedLow ?? 0) && exam.grade <= (exam.predictedHigh ?? 20) && Math.abs(gap) < 2 ? 'as-expected' : gap > 0 ? 'better' : before.filter((d) => d.told).length < 8 ? 'days-not-told' : minutes < 120 ? 'less-work' : 'harder';
  return { predicted: exam.predicted, real: exam.grade, gap, code };
}

function assess(world: World, period: Period, seed: string): AgentReport {
  const v = verdict(world, seed), rated = v.subjects.filter((s) => s.forecast), fresh = v.subjects.filter((s) => s.status === 'new').sort((a, b) => a.days! - b.days!)[0], inside = world.days.filter((d) => d.told && d.day >= period.from && d.day <= period.until);
  const minutes = inside.map((d) => d.blocks.filter((b) => b.activity === 'study' || b.activity === 'anki').reduce((s, b) => s + minutesOf(b), 0));
  const grades = world.exams.filter((e) => e.grade !== null && e.day >= addDays(period.until, -90) && e.day <= period.until), rate = slope(grades.map((e) => [daysBetween(period.from, e.day), e.grade!]));
  const trend: Trend = grades.length < 4 ? 'unknown' : rate > 0.02 ? 'up' : rate < -0.02 ? 'down' : 'flat';
  const chance = rated.length ? rated.reduce((s, x) => s + x.forecast!.chance * world.target(x.subject).coefficient, 0) / rated.reduce((s, x) => s + world.target(x.subject).coefficient, 0) : 0.5;
  const most = [...rated].sort((a, b) => b.points - a.points)[0], a = accuracy(world), known: Knowledge = grades.length >= 4 ? 3 : inside.length >= 7 ? 2 : 1;
  return {
    score: Math.round(100 * chance), trend, confidence: known / 3, knowledge: known,
    evidence: [
      { label: 'Study per day', value: minutes.length ? Math.round(minutes.reduce((s, x) => s + x, 0) / minutes.length) : 0, unit: 'min' },
      ...rated.map((x) => ({ label: `${SUBJECT_NAME[x.subject]} expected`, value: Math.round(x.forecast!.grade * 10) / 10, unit: '/20' })),
      ...(a.count ? [{ label: 'Usual prediction error', value: Math.round(a.error * 10) / 10, unit: 'points' }] : []),
    ],
    advice: v.triage ? `Not enough time for everything. First ${v.triage.slice(0, 3).map((s) => SUBJECT_NAME[s]).join(', then ')}.` : most ? sayVerdict(most) : fresh ? sayVerdict(fresh) : world.exams.length ? quiet(world, inside.length ? robustMean(minutes) : null) : 'Add your exams, and I will tell you where to work.',
  };
}
function learn(world: World): Learned[] {
  const speed = speedOf(world), study = studyOf(world), a = accuracy(world), graded = study.past.filter((p) => p.exam.grade !== null).length, level = (n: number): Knowledge => (n >= 8 ? 3 : n >= 3 ? 2 : 1);
  return [
    ...world.subjects.map((s): Learned => ({ label: `Time ${SUBJECT_NAME[s]} takes you`, value: Math.round(100 * (speed.subject[s] ?? 1)), unit: '% of average', knowledge: level(world.all('studyTask').filter((t) => t.subject === s && t.spent).length) })),
    ...world.subjects.map((s): Learned => ({ label: `What an hour of ${SUBJECT_NAME[s]} brings you`, value: Math.round(100 * study.yield[s]!), unit: '% of average', knowledge: level(graded) })),
    ...(a.count ? [{ label: `Prediction error over ${plural(a.count, 'exam')}`, value: Math.round(a.error * 10) / 10, unit: 'points', knowledge: level(a.count) }] : []),
  ];
}
export const job: AgentMind = { propose, assess, learn };
