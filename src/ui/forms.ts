// Writing from a form: new keys, and one way to save.
import type { FieldsOf, Kind } from '../core/model/kinds.ts';
import { change, remove, type Change } from '../core/model/read.ts';
import { act } from './hooks.ts';
export * from './names.ts';

export const newKey = (): string => crypto.randomUUID();
export const make = <K extends Kind>(kind: K, key: string, fields: Partial<FieldsOf<K>>): Change => change(kind, key, fields) as unknown as Change;
export const save = (changes: Change | Change[], said?: string) => act({ do: 'form', changes: Array.isArray(changes) ? changes : [changes] }, said);
export const erase = (kind: Kind, key: string, said = 'Deleted') => act({ do: 'form', changes: [remove(kind, key)] }, said);
export const euro = (cents: number): string => { const s = (Math.abs(cents) / 100).toFixed(Math.abs(cents) % 100 && Math.abs(cents) < 100_000 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return `${cents < 0 ? '−' : ''}€${s}`; };
/** An estimate has no cents. */
export const about = (cents: number): string => euro(Math.abs(cents) >= 1000 ? Math.round(cents / 100) * 100 : cents);
/** For big numbers to read in one second: no cents above €100. */
export const round = (cents: number): string => euro(Math.abs(cents) >= 10_000 ? Math.round(cents / 100) * 100 : cents);
export function addDay(day: string, n: number): string { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
