// The real parser, plugged into SimLab through the window: it gets only what the app would get.
import { createEvent, type Json } from '../src/core/log/event.ts';
import { LogState } from '../src/core/log/state.ts';
import { dayStart } from '../src/core/day.ts';
import { contextOf } from '../src/parser/context.ts';
import type { Understood } from '../src/parser/types.ts';
import { change, rows } from '../src/core/model/read.ts';
import { lessonFrom, understand } from '../src/parser/understand.ts';
import type { AppUnderTest, Fix, Line, Message } from './window.ts';

export class Reader implements AppUnderTest {
  readonly state = new LogState();
  readonly read = new Map<string, Understood>();
  milliseconds = 0;
  receive(m: Message): void {
    for (const f of m.fixes) this.#learn(m, f);
    for (const c of m.changes) this.state.apply(createEvent({ id: `sim-${this.state.size}`, now: m.now, tz: m.tz, deviceId: 'sim', seen: this.state.seen }, c.kind, 1, c.key, c.fields as Record<string, Json>));
    if (m.text === null) return;
    const writtenAt = Math.round((m.now - dayStart(m.day, m.tz)) / 60_000) + 240;
    const start = performance.now();
    this.read.set(m.day, understand([{ text: m.text, writtenAt, late: writtenAt >= 28 * 60 }], contextOf(this.state, m.day)));
    this.milliseconds += performance.now() - start;
  }
  guide(): { items: [] } { return { items: [] }; }
  timetable(day: string): Line[] { return (this.read.get(day)?.blocks ?? []).map(({ start, activity, subject, sport }) => ({ start, activity, subject, sport })); }
  #learn(m: Message, { line, ...right }: Fix): void {
    const block = this.read.get(m.day)!.blocks[line]!, past = rows(this.state, 'learnedWord').find((l) => l.word === block.words && l.activity === right.activity);
    const lesson = lessonFrom(block, right, past?.times ?? 0);
    if (lesson) { const c = change('learnedWord', block.words, lesson); this.state.apply(createEvent({ id: `sim-${this.state.size}`, now: m.now, tz: m.tz, deviceId: 'sim', seen: this.state.seen }, c.kind, 1, c.key, c.fields as Record<string, Json>)); }
  }
}
