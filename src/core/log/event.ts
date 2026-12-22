// The append-only log. Editing or deleting adds an event; nothing is ever removed.
import { isClock, nextClock, type Clock } from './clock.ts';

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export interface LogEvent {
  id: string;
  /** Kind of thing it is about: 'task', 'session', 'dayText'... */
  type: string;
  schemaVersion: number;
  payload: { key: string; fields: Record<string, Json> };
  /** Real moment (ms) and time zone of the device. */
  at: number;
  tz: string;
  deviceId: string;
  clock: Clock;
}

export interface Origin { id: string; now: number; tz: string; deviceId: string; seen: Clock | null }

export function createEvent(
  origin: Origin, type: string, schemaVersion: number, key: string, fields: Record<string, Json>,
): LogEvent {
  return {
    id: origin.id, type, schemaVersion, payload: { key, fields },
    at: origin.now, tz: origin.tz, deviceId: origin.deviceId,
    clock: nextClock(origin.seen, origin.now, origin.deviceId),
  };
}

/** Deleting is an edit like any other, so it can be undone and it merges. */
export const DELETED = 'deleted';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;

function isJson(v: unknown, depth = 0): v is Json {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (depth > 20) return false;
  if (Array.isArray(v)) return v.every((x) => isJson(x, depth + 1));
  return isObject(v) && Object.values(v).every((x) => isJson(x, depth + 1));
}

/** Checks anything that comes from outside: sync, backup file, old storage. Returns null if it is not a real event. */
export function parseEvent(value: unknown): LogEvent | null {
  if (!isObject(value) || !isObject(value.payload)) return null;
  const { id, type, schemaVersion, payload, at, tz, deviceId, clock } = value;
  if (!isText(id, 64) || !isText(type, 40) || !isText(tz, 64) || !isText(deviceId, 64)) return null;
  if (!Number.isInteger(schemaVersion) || (schemaVersion as number) < 1) return null;
  if (typeof at !== 'number' || !Number.isFinite(at) || !isClock(clock)) return null;
  if (!isText(payload.key, 200) || !isObject(payload.fields) || !isJson(payload.fields)) return null;
  return {
    id, type, schemaVersion: schemaVersion as number, at, tz, deviceId, clock,
    payload: { key: payload.key, fields: payload.fields as Record<string, Json> },
  };
}
