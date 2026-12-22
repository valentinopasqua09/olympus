// Old events are never rewritten. They are upgraded when they are read.
import type { Json, LogEvent } from './event.ts';

type Fields = Record<string, Json>;
/** steps[0] turns version 1 into version 2, and so on. The current version is steps.length + 1. */
export type Migrations = Record<string, ((fields: Fields) => Fields)[]>;

export const currentVersion = (type: string, migrations: Migrations): number =>
  (Object.hasOwn(migrations, type) ? migrations[type]!.length : 0) + 1;

/** Returns null when the event was written by a newer version of the app. */
export function upgrade(event: LogEvent, migrations: Migrations): LogEvent | null {
  const target = currentVersion(event.type, migrations);
  if (event.schemaVersion === target) return event;
  if (event.schemaVersion > target) return null;
  let fields = event.payload.fields;
  for (const step of migrations[event.type]!.slice(event.schemaVersion - 1)) fields = step(fields);
  return { ...event, schemaVersion: target, payload: { ...event.payload, fields } };
}
