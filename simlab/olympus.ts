// The real engines, plugged into SimLab through the window. Only glue: no decision is taken here.
import { World } from '../src/agents/world.ts';
import { questionsFor } from '../src/agents/zeus/ask.ts';
import { usualLength } from '../src/agents/zeus/habits.ts';
import { answer, confirm, fix, settle } from '../src/agents/zeus/timetable.ts';
import { dayStart } from '../src/core/day.ts';
import { createEvent, type Json } from '../src/core/log/event.ts';
import { LogState } from '../src/core/log/state.ts';
import { change, rows, type Change } from '../src/core/model/read.ts';
import { contextOf } from '../src/parser/context.ts';
import type { Question, Understood } from '../src/parser/types.ts';
import { lessonFrom, understand } from '../src/parser/understand.ts';
import { planDay, type DayPlan } from '../src/agents/zeus/plan.ts';
import { frozen } from '../src/agents/zeus/zeus.ts';
import type { Guidance, GuidanceItem } from './life.ts';
import type { AppUnderTest, Line, Message } from './window.ts';

const SEED = 'olympus';
/** What the person reads on the screen, as the simulator needs it. */
export function asked(plan: DayPlan['fields']): Guidance {
  const items = plan.blocks.map((b): GuidanceItem => ({ activity: b.activity, minutes: b.end - b.start, start: b.start, priority: plan.advice.find((a) => a.title === b.title)?.priority ?? 2, ...(b.subject ? { subject: b.subject } : {}), ...(b.sport ? { sport: b.sport } : {}), ...(b.part ? { part: b.part } : {}), ...(b.action ? { action: b.action } : {}), ...(b.concepts.length ? { concepts: b.concepts } : {}) }));
  return { items, ...(plan.bed === null ? {} : { bed: plan.bed }) };
}
export class Olympus implements AppUnderTest {
  readonly state = new LogState();
  readonly read = new Map<string, Understood>();
  readonly open = new Map<string, Question[]>();
  receive(m: Message): void {
    this.save(m.changes, m);
    if (m.text !== null) this.read.set(m.day, understand([{ text: m.text, writtenAt: Math.round((m.now - dayStart(m.day, m.tz)) / 60_000) + 240 }], contextOf(this.state, m.day)));
    let u = this.read.get(m.day);
    if (!u || (m.text === null && !m.fixes.length && !m.answers.length)) return;
    if (m.text !== null) u = settle(u, this.world(m.now, m.tz, m.day).plans.get(m.day)?.blocks ?? [], usualLength(this.world(m.now, m.tz, m.day)));
    const asked = this.open.get(m.day) ?? [];
    for (const { line, ...right } of m.fixes) {
      const block = u.blocks[line]!, past = rows(this.state, 'learnedWord').find((l) => l.word === block.words && l.activity === right.activity), lesson = lessonFrom(block, right, past?.times ?? 0);
      if (lesson) this.save([change('learnedWord', block.words, lesson) as Change], m);
      u = fix(u, line, right);
    }
    for (const a of m.answers) u = answer(u, asked[a.question]!, a.value);
    this.read.set(m.day, u);
    // The questions are chosen once, when I tell my day. Answering never brings new ones.
    if (m.text !== null) this.open.set(m.day, questionsFor(this.world(m.now, m.tz, m.day), m.day, u));
    this.save(confirm(this.state, m.day, u), m);
  }
  save(changes: readonly Change[], { now, tz }: { now: number; tz: string }): void {
    for (const c of changes) this.state.apply(createEvent({ id: `sim-${this.state.size}`, now, tz, deviceId: 'sim', seen: this.state.seen }, c.kind, 1, c.key, c.fields as Record<string, Json>));
  }
  /** Every morning: freeze the predictions of today's exams, make the plan, keep it. The person sees the plan. */
  guide(now: number, tz: string, day: string): Guidance {
    const world = this.world(now, tz, day), plan = this.plan(world, day), at = { now, tz };
    this.save([...frozen(world, day, SEED), change('plan', day, plan.fields as never) as Change], at);
    this.today = plan;
    return asked(plan.fields);
  }
  today: DayPlan | null = null;
  plan(world: World, day: string): DayPlan { return planDay(world, day, SEED); }
  world(now: number, tz: string, day: string): World { return new World(this.state, now, tz, day); }
  timetable(day: string): Line[] { return (this.read.get(day)?.blocks ?? []).map(({ start, activity, subject, sport }) => ({ start, activity, subject, sport })); }
  questions(day: string): Question[] { return this.open.get(day) ?? []; }
}
