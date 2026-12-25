// From the raw log to typed things, and back.
import { DELETED, type Json } from '../log/event.ts';
import type { Entity, LogState } from '../log/state.ts';
import { KINDS, type FieldsOf, type Kind, type RowOf } from './kinds.ts';
import type { Field } from './schema.ts';

const shapeOf = (kind: Kind) => KINDS[kind] as Record<string, Field<Json>>;

function toRow<K extends Kind>(kind: K, entity: Entity): RowOf<K> | null {
  const row: Record<string, Json> = { key: entity.key };
  for (const [name, f] of Object.entries(shapeOf(kind))) {
    const value = entity.fields.get(name)?.value;
    if (value !== undefined && f.ok(value)) row[name] = value;
    else if (f.fallback === undefined) return null;
    else row[name] = structuredClone(f.fallback);
  }
  return row as RowOf<K>;
}
// A row is built once and read by everybody until its thing changes. Frozen, so nobody can change what the others read.
const built = new WeakMap<Entity, { stamp: number; row: RowOf<Kind> | null }>(), lists = new WeakMap<LogState, Map<Kind, { stamp: number; list: RowOf<Kind>[] }>>();
function rowOf<K extends Kind>(kind: K, entity: Entity): RowOf<K> | null {
  const old = built.get(entity); if (old?.stamp === entity.stamp) return old.row as RowOf<K> | null;
  const row = toRow(kind, entity); if (row) Object.freeze(row); built.set(entity, { stamp: entity.stamp, row: row as RowOf<Kind> | null }); return row;
}

/** What a field is worth when nobody wrote it. */
export const usualValue = (kind: Kind, field: string): Json | undefined => structuredClone(shapeOf(kind)[field]?.fallback);

/** A thing as new: every field at its usual value. */
export const blank = (kind: Kind): Record<string, Json> => Object.fromEntries(Object.entries(shapeOf(kind)).flatMap(([name, f]) => (f.fallback === undefined ? [] : [[name, structuredClone(f.fallback)]])));

/** Things that miss something essential are left out here and reported by `problems`. */
export function rows<K extends Kind>(state: LogState, kind: K): RowOf<K>[] {
  let mine = lists.get(state); if (!mine) lists.set(state, mine = new Map());
  let old = mine.get(kind); const stamp = state.stamp(kind);
  if (old?.stamp !== stamp) mine.set(kind, old = { stamp, list: state.all(kind).map((e) => rowOf(kind, e)).filter((r) => r !== null) as RowOf<Kind>[] });
  return old!.list.slice() as RowOf<K>[];
}

export function row<K extends Kind>(state: LogState, kind: K, key: string): RowOf<K> | undefined {
  const entity = state.get(kind, key);
  return (entity && rowOf(kind, entity)) ?? undefined;
}

export interface Problem { kind: Kind; key: string; field: string; what: 'missing' | 'invalid' }

/** Used before saving a form and by the self-check at launch. */
export function checkFields(kind: Kind, fields: Record<string, Json>, partial: boolean, key = ''): Problem[] {
  const found: Problem[] = [];
  const shape = shapeOf(kind);
  for (const [field, f] of Object.entries(shape)) {
    if (!Object.hasOwn(fields, field)) { if (!partial && f.fallback === undefined) found.push({ kind, key, field, what: 'missing' }); }
    else if (!f.ok(fields[field]!)) found.push({ kind, key, field, what: 'invalid' });
  }
  return found;
}

export function problems(state: LogState): Problem[] {
  return (Object.keys(KINDS) as Kind[]).flatMap((kind) => state.all(kind).flatMap((e) =>
    checkFields(kind, Object.fromEntries([...e.fields].map(([k, c]) => [k, c.value])), false, e.key)));
}

/** What a writer hands over: a kind, a key, and only the fields that change. */
export interface Change<K extends Kind = Kind> { kind: K; key: string; fields: Partial<FieldsOf<K>> }
export const change = <K extends Kind>(kind: K, key: string, fields: Partial<FieldsOf<K>>): Change<K> => ({ kind, key, fields });
export const remove = (kind: Kind, key: string): Change => ({ kind, key, fields: { [DELETED]: true } as never });
