// What the first screen shows. One glance must be enough.
import { clock, duration, plural, SUBJECT_NAME } from '../../agents/words.ts';
import { mainOf } from '../../agents/zeus/plan.ts';
import { say } from '../../agents/zeus/voice.ts';
import { addDays, daysBetween, type Day } from '../../core/day.ts';
import { AGENTS, type Agent } from '../../core/model/kinds.ts';
import { row } from '../../core/model/read.ts';
import { gradeDay } from '../../agents/zeus/grade.ts';
import { RATE, streak } from '../game.ts';
import { sideQuest, type SideQuest } from '../setup.ts';
import type { At, Olympus } from '../olympus.ts';
import { lastDays, longDate, rankFor, type Rank } from './common.ts';
import { dayView, type Line } from './day.ts';
import { barOf, type GradeBar } from './reports.ts';

export type Face = 'calm' | 'proud' | 'worried' | 'speaking';
/** One line of the plan, with what it brings. */ export interface Quest extends Line { index: number; xp: number }
export interface HomeView {
  day: Day; date: string; minute: number; hello: string; ready: boolean;
  grade: { value: number; label: string; /** Where each point went. */ to: string } | null; face: Face; done: number; asked: number;
  next: { line: Quest; index: number; when: string; now: boolean } | null; quests: Quest[]; /** Once today is graded, only tomorrow is interesting. */ after: { day: Day; lines: Line[]; bed: number | null; exams: { start: number | null; title: string }[] } | null; bed: number | null; bedWhy: string; changed: string; light: boolean; /** A dark evening. */ calm: boolean; told: boolean; sealed: boolean;
  /** The last hour before bed, or later: no more work today. */ night: boolean;
  /** One word from Zeus: what is new, or what matters now. */ word: { text: string; to: string | null; button: string }; unread: number; questions: number; /** Something I skipped at the start. One a day, never in a hard or late moment. */ side: SideQuest | null;
  agents: { agent: Agent; rank: Rank; face: Face; busy: boolean }[]; zeus: Rank; streak: { days: number; today: boolean; best: number };
  /** The grades of the last 7 days, today included. Empty before the first one. */ week: GradeBar[];
}
export function homeView(app: Olympus, at: At): HomeView {
  const world = app.world(at), day = world.today, d = dayView(app, at), eve = addDays(day, -1), ready = Boolean(row(app.state, 'profile', 'me')), /** A dark evening: no list, no circles, no numbers. */ quests = (d.calm ? [] : d.planned).map((q, index): Quest => ({ ...q, index, xp: q.rest ? 0 : Math.round((q.end - q.start) * (RATE[q.tone as Agent] ?? 0)) })), real = quests.filter((q) => !q.rest), open = quests.map((line, index) => ({ line, index })).filter((x) => !x.line.rest && x.line.done < 0.95);
  const minute = world.minute, now = open.find((x) => x.line.start <= minute + 5 && x.line.end > minute), /** The last hour before bed: only one thing counts, telling the day. What I missed stays in the list, not in my face. */ closing = !d.told && minute >= Math.min(d.bed ?? world.me.bed, world.me.bed) - 60, next = now ?? open.find((x) => x.line.start > minute) ?? (closing ? null : open[0]) ?? null, late = next && !now && next.line.end <= minute;
  /** Work of today whose hour is over and that nobody ticked. */ const forgotten = d.told || closing ? [] : open.filter((x) => x.line.end <= minute - 15 && x.line.end > minute - 240 && x.line.tone !== 'life'), lines = world.plans.get(day)?.blocks ?? [], top = mainOf(world, day, forgotten.flatMap((x) => lines[x.index] ?? [])), main = forgotten.find((x) => lines[x.index] === top) ?? forgotten[0], news = (at.now - (world.plans.get(day)?.madeAt ?? 0)) < 2 * 3600e3, asked = d.plan?.changed === 'you asked';
  const yesterday = gradeDay(world, eve), lastPlan = world.plans.get(eve), missing = Boolean(lastPlan && !world.day(eve)?.told && world.days.some((x) => x.day < eve || x.day === eve)), notices = world.all('notice').filter((n) => !n.read).sort((a, b) => b.at - a.at), waiting = d.questions.filter((q) => q.answered === null).length;
  const grade = d.grade ? { value: d.grade.value, label: d.grade.soFar ? 'so far' : 'today', to: d.told ? '#/tell' : `#/plan/${day}` } : !d.told && yesterday.grade ? { value: yesterday.grade.shown, label: 'yesterday', to: `#/reports/day/${eve}` } : null, all = real.length > 0 && real.every((q) => q.done >= 0.95);
  // A morning message is old news in the afternoon: it stays in the inbox only.
  // A reminder of something done, or of a bedtime that is over, is old news too.
  const old = (n: (typeof notices)[number]): boolean => (n.code === 'bed' ? minute >= (d.bed ?? world.me.bed) : n.code === 'task' ? !open.some((x) => Math.abs(x.line.start - 5 - (minute - (at.now - n.at) / 60e3)) <= 2) : false);
  const fresh = notices.find((n) => at.now - n.at < (n.code === 'week' || n.code === 'month' ? 24 : 2) * 3600e3 && !old(n));
  const word = ((): HomeView['word'] => {
    if (d.calm) return { text: d.calm[0]!, to: '#/tell', button: 'Read' };
    if (!ready) return { text: 'I am Zeus. Tell me who you are, and I will organise your days.', to: '#/start', button: 'Start' };
    if (!world.days.some((x) => x.told) && !world.all('concept').length && !world.all('exam').length) return { text: quests.length ? 'Your first plan is ready. Add your exams and lessons: it gets much better.' : closing ? 'Your first plan will be ready when you wake up. Add your exams and lessons: it gets much better.' : 'Add your exams and lessons: your plan gets much better.', to: '#/job', button: 'Add' };
    if (d.told && !d.sealed) return { text: waiting ? `${plural(waiting, 'quick question')}, then your grade is final.` : 'I read your day. Is it right?', to: '#/tell', button: 'Look' };
    if (d.told && d.report) return { text: d.report.order, to: '#/tell', button: 'My day' };
    const exam = d.told ? undefined : world.sittings(day).find((e) => (e.sure ? e.start : 720) > minute);
    if (exam && !exam.sure) return { text: `${SUBJECT_NAME[exam.subject]} exam today. At what time?`, to: '#/job', button: 'Say when' };
    if (exam) return { text: say('morning/exam', { subject: SUBJECT_NAME[exam.subject], time: clock(exam.start) }, day), to: null, button: '' };
    if (missing) return { text: 'Yesterday is not told yet. One minute is enough.', to: `#/tell/${eve}`, button: 'Tell' };
    // Back after some days: no reproach, no list of what was missed.
    const last = world.days.findLast((x) => x.told && x.day < day)?.day;
    if (last && daysBetween(last, day) >= 4 && !d.told && !closing && quests.length && !quests.some((q) => q.done > 0)) return { text: next ? `Good to see you again. Start with ${next.line.title}.` : 'Good to see you again. Today starts from zero.', to: null, button: '' };
    if (closing && !now) return { text: all ? say('win/all', {}, day) : 'The day is closing. Tell me how it went.', to: '#/tell', button: 'Tell my day' };
    if (d.plan?.light) return { text: d.plan.orders[0]?.why || 'A light day. Rest comes first.', to: null, button: '' };
    if (d.plan?.changed && news && !asked) return { text: `New plan: ${d.plan.changed}.`, to: '#/plan', button: 'See it' };
    if ((forgotten.length || late) && !(asked && news)) return { text: forgotten.length > 1 ? `${main!.line.title} and ${plural(forgotten.length - 1, 'other thing')}: not ticked. I can move them.` : `${(main ?? next!).line.title}: not ticked. I can move it.`, to: 'replan', button: 'Move' };
    if (fresh) return { text: `${fresh.title}. ${fresh.body}`, to: '#/inbox', button: 'Open' };
    if (all) return { text: say('win/all', {}, day), to: '#/tell', button: 'Tell my day' };
    return next?.line.why ? { text: next.line.why, to: null, button: '' } : { text: now ? 'This first. The rest can wait.' : next && !late ? `Free until ${clock(next.line.start)}. Enjoy it.` : next ? 'Start when you are ready. The rest can wait.' : 'Nothing is planned now. Enjoy it.', to: null, button: '' };
  })();
  const week = lastDays(day, 7).map((x) => barOf(world, x));
  const face: Face = d.calm || d.sick ? 'worried' : d.told && d.grade ? (d.grade.value >= 13 ? 'proud' : d.grade.value < 7 ? 'worried' : 'calm') : all ? 'proud' : 'calm';
  return {
    day, date: longDate(day), minute, hello: minute < 720 ? 'Good morning' : minute < 1080 ? 'Good afternoon' : 'Good evening', ready, grade, face, done: real.filter((q) => q.done >= 0.95).length, asked: real.length,
    next: next && !d.told ? { ...next, now: Boolean(now), when: now ? `Now, until ${clock(next.line.end)}` : late ? `Was at ${clock(next.line.start)}` : next.line.start - minute < 60 ? `In ${duration(Math.max(5, Math.round((next.line.start - minute) / 5) * 5))}` : `At ${clock(next.line.start)}` } : null,
    quests, after: d.sealed && d.told && !d.calm && (d.tomorrow?.lines.length || d.tomorrow?.exams.length) ? d.tomorrow : null, bed: d.bed, bedWhy: d.bedWhy, changed: d.plan?.changed ?? '', light: d.plan?.light ?? false, told: d.told, sealed: d.sealed, night: closing, word, unread: notices.length, questions: waiting, side: d.calm || d.sick || closing || d.told ? null : sideQuest(world),
    agents: AGENTS.map((agent) => { const mine = real.filter((q) => q.tone === agent), good = mine.length > 0 && mine.every((q) => q.done >= 0.95); return { agent, rank: rankFor(world, agent), face: good ? 'proud' : d.told && mine.length > 0 && mine.every((q) => q.done < 0.2) ? 'worried' : 'calm', busy: mine.some((q) => q.done < 0.95) }; }),
    zeus: rankFor(world, 'zeus'), streak: streak(world), week: !d.calm && week.some((b) => b.grade !== null) ? week : [], calm: Boolean(d.calm),
  };
}
