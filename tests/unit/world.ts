// A small workshop for tests: writes things like the app does, then gives what the agents see.
import { World } from '../../src/agents/world.ts';
import { addDays, momentOf, type Day } from '../../src/core/day.ts';
import { createEvent, type Json } from '../../src/core/log/event.ts';
import { LogState } from '../../src/core/log/state.ts';
import type { Activity, FieldsOf, Kind } from '../../src/core/model/kinds.ts';
import { change, checkFields, type Change } from '../../src/core/model/read.ts';

export const TZ = 'Europe/Paris', TODAY: Day = '2026-11-12';
export const ago = (n: number): Day => addDays(TODAY, -n);
type B = Partial<FieldsOf<'block'>> & { minutes?: number };
export class Desk {
  readonly state = new LogState(); #n = 0;
  put<K extends Kind>(kind: K, key: string, fields: Partial<FieldsOf<K>>): this {
    const bad = checkFields(kind, fields as Record<string, Json>, true); if (bad.length) throw new Error(`${kind}/${key}: ${bad.map((b) => b.field).join(', ')}`);
    this.save([change(kind, key, fields) as unknown as Change]); return this;
  }
  save(list: readonly Change[]): void { for (const c of list) this.state.apply(createEvent({ id: `t${this.#n++}`, now: momentOf(TODAY, 480, TZ), tz: TZ, deviceId: 'test', seen: this.state.seen }, c.kind, 1, c.key, c.fields as Record<string, Json>)); }
  me(fields: Partial<FieldsOf<'profile'>> = {}): this { return this.put('profile', 'me', { wake: 450, bed: 1380, lunch: 750, dinner: 1170, weightJob: 0.4, weightHercules: 0.25, weightMoney: 0.2, weightLife: 0.15, minFunMinutesWeek: 240, ...fields }); }
  block(day: Day, activity: Activity, start: number, { minutes = 60, ...more }: B = {}): this { return this.put('block', `${day}/${this.#n}`, { day, start, end: start + minutes, activity, ...more }); }
  told(day: Day, facts: Partial<FieldsOf<'dayFacts'>> = {}): this { return this.put('dayFacts', day, { day, told: true, confirmed: true, wake: 450, bed: 1380, ...facts }); }
  /** A calm ordinary student life for some days before today. */
  usual(days: number): this {
    this.me(); for (const s of ['maths', 'physics', 'chemistry', 'cs'] as const) this.put('subject', s, { subject: s, target: 14, coefficient: 1 });
    this.put('mySport', 'gym', { sport: 'gym' }).put('mySport', 'running', { sport: 'running' });
    for (let i = days; i >= 1; i--) { const d = ago(i); this.told(d); this.block(d, 'study', 1000, { minutes: 90, subject: (['maths', 'physics', 'chemistry', 'cs'] as const)[i % 4]! }); if (i % 3 === 0) this.block(d, 'sport', 1110, { sport: 'gym', details: { session: i % 2 ? 'push' : 'pull' } }); if (i % 2) this.block(d, 'hobby', 1230, { minutes: 80, title: 'Guitar' }); }
    return this;
  }
  world(minute = 480, today: Day = TODAY): World { return new World(this.state, momentOf(today, minute, TZ), TZ, today); }
}
