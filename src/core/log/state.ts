// Every screen is computed from this state, and this state only from the log.
// Rule: for each field, the event with the highest clock wins. Order of arrival never matters.
import { maxClock, type Clock } from './clock.ts';
import { DELETED, type Json, type LogEvent } from './event.ts';
import { upgrade, type Migrations } from './migrate.ts';

interface Cell { value: Json; clock: Clock; eventId: string }
export interface Entity { readonly key: string; readonly fields: ReadonlyMap<string, Cell>; /** Goes up each time a field changes. */ readonly stamp: number }
type MutableEntity = { key: string; fields: Map<string, Cell>; stamp: number };

export class LogState {
  readonly #kinds = new Map<string, Map<string, MutableEntity>>();
  readonly #stamps = new Map<string, number>();
  readonly #events = new Map<string, LogEvent>();
  readonly #migrations: Migrations;
  #seen: Clock | null = null;

  constructor(migrations: Migrations = {}) { this.#migrations = migrations; }

  /** Highest clock known: the next local event must be created after it. */
  get seen(): Clock | null { return this.#seen; }
  get size(): number { return this.#events.size; }
  events(): IterableIterator<LogEvent> { return this.#events.values(); }
  has(id: string): boolean { return this.#events.has(id); }

  /** Returns false if the event was already known. */
  apply(event: LogEvent): boolean {
    if (this.#events.has(event.id)) return false;
    this.#events.set(event.id, event);
    this.#seen = maxClock(this.#seen, event.clock);
    // An event from a newer version of the app is kept and synced, but not shown: this version can't read it.
    const current = upgrade(event, this.#migrations);
    if (!current) return true;
    let kind = this.#kinds.get(current.type);
    if (!kind) this.#kinds.set(current.type, kind = new Map());
    let entity = kind.get(current.payload.key);
    if (!entity) kind.set(current.payload.key, entity = { key: current.payload.key, fields: new Map(), stamp: 0 });
    entity.stamp++; this.#stamps.set(current.type, this.stamp(current.type) + 1);
    for (const [name, value] of Object.entries(current.payload.fields)) {
      const old = entity.fields.get(name);
      if (!old || event.clock > old.clock || (event.clock === old.clock && event.id > old.eventId)) {
        entity.fields.set(name, { value, clock: event.clock, eventId: event.id });
      }
    }
    return true;
  }

  applyAll(events: Iterable<LogEvent>): number {
    let added = 0;
    for (const e of events) if (this.apply(e)) added++;
    return added;
  }

  /** Goes up each time something of this kind changes: what was computed from it before is old. */
  stamp(kind: string): number { return this.#stamps.get(kind) ?? 0; }

  get(kind: string, key: string): Entity | undefined {
    const entity = this.#kinds.get(kind)?.get(key);
    return entity && entity.fields.get(DELETED)?.value !== true ? entity : undefined;
  }

  /** Known, but erased. */
  erased(kind: string, key: string): boolean { return this.#kinds.get(kind)?.get(key)?.fields.get(DELETED)?.value === true; }

  all(kind: string): Entity[] {
    return [...this.#kinds.get(kind)?.values() ?? []]
      .filter((e) => e.fields.get(DELETED)?.value !== true)
      .sort((a, b) => (a.key < b.key ? -1 : 1));
  }

  /** Same data = same text, on any device. Used to compare two devices. */
  fingerprint(): string {
    const by = <T,>(entries: Iterable<[string, T]>) => [...entries].sort(([a], [b]) => (a < b ? -1 : 1));
    return JSON.stringify(by(this.#kinds).map(([kind, entities]) =>
      [kind, by(entities).map(([key, e]) => [key, by(e.fields).map(([f, c]) => [f, c.value, c.clock])])]));
  }
}
