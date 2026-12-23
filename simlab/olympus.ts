// The real app, plugged into SimLab through the window. Only glue: no decision is taken here.
import type { World } from '../src/agents/world.ts';
import type { DayPlan } from '../src/agents/zeus/plan.ts';
import { Olympus as App, type Reading } from '../src/app/olympus.ts';
import type { LogState } from '../src/core/log/state.ts';
import type { FieldsOf } from '../src/core/model/kinds.ts';
import { row, rows, type Change } from '../src/core/model/read.ts';
import type { Question } from '../src/parser/types.ts';
import type { Guidance, GuidanceItem } from './life.ts';
import type { AppUnderTest, Line, Message } from './window.ts';

/** What the person reads on the screen, as the simulator needs it. */
export function asked(plan: DayPlan['fields']): Guidance {
  const items = plan.blocks.map((b): GuidanceItem => ({ activity: b.activity, minutes: b.end - b.start, start: b.start, priority: plan.advice.find((a) => a.title === b.title)?.priority ?? 2, ...(b.subject ? { subject: b.subject } : {}), ...(b.sport ? { sport: b.sport } : {}), ...(b.part ? { part: b.part } : {}), ...(b.action ? { action: b.action } : {}), ...(b.concepts.length ? { concepts: b.concepts } : {}) }));
  return { items, ...(plan.bed === null ? {} : { bed: plan.bed }) };
}
type Tap = Parameters<App['quick']>[1];
/** What the person taps under the text, from what SimLab writes. */
const TAP = {
  mood: (f: Record<string, never>): Tap[] => [{ mood: f.value! }],
  dayFacts: (f: Record<string, never>): Tap[] => [...('wake' in f ? [{ wake: f.wake! }] : []), ...('bed' in f ? [{ bed: f.bed! }] : []), ...Object.entries((f.tapped ?? {}) as Record<string, number>).map(([key, times]): Tap => ({ habit: { key, times } }))],
  healthDay: (f: Record<string, never>): Tap[] => [{ drinks: f.drinks!, food: f.food!, protein: f.protein! }],
};
/** One evening on the screen: the lines and the questions as they were shown first. Correcting a line never moves the others. */
interface Shown { reading: Reading; questions: { key: string; q: Question }[] }
export class Olympus implements AppUnderTest {
  readonly app = this.make();
  readonly read = new Map<string, Shown>();
  readonly started = new Set<string>();
  /** The rival with the dice changes a plan here. */
  protected make(): App { return new App(); }
  get state(): LogState { return this.app.state; }
  receive(m: Message): void {
    // Nobody types in an app that is closed: opening comes first, so the plan and the forecast of the morning are made before the news.
    const at = { now: m.now, tz: m.tz }; this.app.open(at);
    // The same doors as on the screens: a form, or a quick tap of the evening.
    const taps = m.text === null ? [] : m.changes.filter((c) => c.kind in TAP), cards = m.changes.filter((c) => c.kind === 'anki'), forms = m.changes.filter((c) => !taps.includes(c) && !cards.includes(c));
    if (forms.length) this.app.form(forms, at);
    for (const c of taps) for (const tap of TAP[c.kind as keyof typeof TAP](c.fields as Record<string, never>)) this.app.quick(String((c.fields as { day?: string }).day ?? m.day), tap, at);
    if (m.text !== null) { this.app.tell(m.day, m.text, at, true); this.read.set(m.day, { reading: this.app.reading(m.day, at), questions: this.app.questions(m.day, at) }); }
    for (const c of cards) this.#cards(c, at);
    const shown = this.read.get(m.day); if (!shown || (m.text === null && !m.fixes.length && !m.answers.length)) return;
    for (const { line, ...right } of m.fixes) { const anchor = shown.reading.anchors[line]!, block = this.app.world(at).all('block').find((b) => b.anchor === anchor); if (block) this.app.editBlock(block.key, { right }, at); }
    for (const a of m.answers) this.app.answer(m.day, shown.questions[a.question]!.key, a.value, at);
    // Nothing more to correct: the person agrees with what is on the screen.
    if (m.text === null) this.app.seal(m.day, at);
  }
  /** The form of the flash cards: its numbers, and the session itself, at the hour already told or after the last line of the day. */
  #cards(c: Change, at: { now: number; tz: string }): void {
    const x = c.fields as FieldsOf<'anki'>, day = rows(this.state, 'block').filter((b) => b.day === x.day).sort((a, b) => a.start - b.start), same = day.filter((b) => b.activity === 'anki' && b.subject === x.subject), told = same.some((b) => !b.anchor) ? undefined : same.at(-1), start = Math.min(1700, told?.start ?? day.at(-1)?.end ?? 840);
    this.app.add(x.day, { activity: 'anki', subject: x.subject, start, end: start + x.minutes }, at, [c]);
  }
  /** Every morning the person opens the app and reads the plan. After a late log, a second time. */
  guide(now: number, tz: string, day: string): Guidance { this.started.add(day); const at = { now, tz }; this.app.open(at); this.app.take(); return asked(this.world(now, tz, day).plans.get(day)!); }
  shown(now: number, tz: string, day: string): Guidance | null { return asked(this.world(now, tz, day).plans.get(day)!); }
  world(now: number, tz: string, day: string): World { return this.app.world({ now, tz }, day); }
  timetable(day: string): Line[] { return (this.read.get(day)?.reading.u.blocks ?? []).map(({ start, activity, subject, sport }) => ({ start, activity, subject, sport })); }
  questions(day: string): Question[] { return (this.read.get(day)?.questions ?? []).map((x) => x.q); }
  sealed(day: string): boolean { return row(this.state, 'dayFacts', day)?.confirmed ?? false; }
}
