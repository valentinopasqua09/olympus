// Olympus with a critic behind the shoulder: everything Zeus shows, morning and evening, is checked by simlab/absurd.ts,
// and his orders to the agents are checked by an independent reading of the plan.
import type { Plan, World } from '../src/agents/world.ts';
import { noticesOf, prepare, useful } from '../src/agents/zeus/notices.ts';
import { dayReport, monthReport, weekReport } from '../src/agents/zeus/report.ts';
import { say } from '../src/agents/zeus/voice.ts';
import { addDays, weekday } from '../src/core/day.ts';
import { SPORTS } from './body.ts';
import { Critic } from './absurd.ts';
import type { Guidance, Life } from './life.ts';
import { Olympus } from './olympus.ts';
import type { Person } from './people.ts';
import type { Message } from './window.ts';

export class Watched extends Olympus {
  readonly critic: Critic; /** Orders of Zeus that a plan did not follow. */ readonly broken: string[] = []; orders = 0; notices = 0; life: Life | null = null;
  constructor(person: Person) { super(); this.critic = new Critic(person); }
  override guide(now: number, tz: string, day: string): Guidance {
    const guidance = super.guide(now, tz, day), world = this.world(now, tz, day), plan = world.plans.get(day)!;
    this.critic.morning(day, this.state, plan, plan.advice.map((a) => ({ code: a.code, about: a.title, text: say(a.code, a.data, day) })), this.life?.history ?? []);
    this.obeyed(day, plan);
    // The queue of the next days is checked twice a week: it is the same code every day.
    if (weekday(day) === 1 || weekday(day) === 5) { const list = prepare(world, 'olympus'); this.notices += list.length; this.critic.alerts(day, this.state, list, plan); }
    if (weekday(day) === 1) { const week = weekReport(world, addDays(day, -1), 'olympus'); for (const text of [...week.lines, ...Object.values(week.verdicts).map((v) => v.advice)]) this.critic.text(day, text); }
    if (day.endsWith('-01')) { const month = monthReport(world, addDays(day, -1), 'olympus'); for (const text of [month.decision.text, ...month.records, ...Object.values(month.progress)]) this.critic.text(day, text); }
    return guidance;
  }
  /** A plan changed during the day is checked like the first one. */
  override shown(now: number, tz: string, day: string): Guidance | null {
    const world = this.world(now, tz, day), plan = world.plans.get(day)!;
    if (plan.changed) { this.critic.morning(day, this.state, plan, plan.advice.map((a) => ({ code: a.code, about: a.title, text: say(a.code, a.data, day) })), this.life?.history ?? []); this.obeyed(day, plan); }
    return super.shown(now, tz, day);
  }
  /** Maximum minutes, forbidden muscles, rest, blocked hours, minimum minutes: read again from the saved plan. */
  obeyed(day: string, plan: Plan): void {
    const minutes = (agent: string, tag?: unknown) => plan.blocks.filter((b) => b.agent === agent && !b.rest && (!tag || b.business === tag)).reduce((s, b) => s + b.end - b.start, 0);
    for (const c of plan.conditions) {
      this.orders++; const d = c.data, no = (why: string) => void this.broken.push(`${day} ${c.agent} ${c.kind} ${c.code}: ${why}`), mine = plan.blocks.filter((b) => b.agent === c.agent);
      if (day < c.from || day > c.until) no('not in force'); if (!d.why) no('no reason');
      if (c.kind === 'maxMinutes' && minutes(c.agent, d.tag) > Number(d.minutes)) no(`${minutes(c.agent, d.tag)} > ${d.minutes}`);
      if (c.kind === 'requireRest' && mine.some((b) => !b.rest)) no('work planned'); if (c.kind === 'blockedWindow' && mine.some((b) => b.start < Number(d.end) && b.end > Number(d.start))) no('inside the window');
      if (c.kind === 'minMinutes' && minutes(c.agent) < Number(d.minutes) - 15 && plan.bed! - 1110 > 240) no(`${minutes(c.agent)} < ${d.minutes}`);
      if (c.kind === 'forbidTag') { const muscle = String(d.tag).replace('muscle:', ''); for (const b of mine) { const s = SPORTS[b.sport ?? ''], work = (s?.sessions?.[b.action] ?? s?.work ?? {}) as Record<string, number>; if ((work[muscle] ?? 0) >= 0.6) no(`${b.title} works the ${muscle}`); } }
    }
  }
  /** Lines without an hour of mine, before the hour I got up. An hour I wrote or corrected myself is mine. */
  woke(m: Message, world: World): { early?: string[] } {
    const d = world.day(m.day), { u, anchors } = this.app.reading(m.day, { now: m.now, tz: m.tz }); if (d?.wake == null) return {}; const up = d.wake;
    return { early: d.blocks.filter((b) => { const line = u.blocks[anchors.indexOf(b.anchor)]; return b.start < up && (/\/a\d+$/.test(b.key) || (/\/t\d+$/.test(b.key) && b.guessed) || (line !== undefined && line.said.start === null && line.said.end === null)); }).map((b) => `${b.title} ${b.start} < ${up}`) };
  }
  override receive(m: Message): void {
    super.receive(m);
    // Read again after the quick answers: the report comes once the day is confirmed.
    if (!this.life || !this.read.has(m.day) || (m.text === null && !m.answers.length && !m.fixes.length)) return;
    // The evening: grade, one win, one problem, one order for tomorrow.
    const world = this.world(m.now, m.tz, m.day), next = addDays(m.day, 1), late = this.started.has(next), r = dayReport(world, m.day, late ? null : world.plans.get(next) ?? null), truth = this.life.history.find((d) => d.day === m.day);
    if (!truth) return;
    this.critic.evening(m.day, { grade: r.result.grade?.shown ?? null, why: r.result.why, win: r.win, problem: r.problem, order: late ? '' : r.order, ...this.woke(m, world) }, truth, true);
    // What is still waiting for today must not be about something already done.
    const plan = world.plans.get(m.day); if (plan) for (const n of noticesOf(world, m.day, plan).filter((x) => x.about && useful(world, x))) this.critic.useless(m.day, n, this.state);
  }
}
