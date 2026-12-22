// Small typed schema on top of the log: one definition gives the TypeScript type AND the runtime check.
import { isDay } from '../day.ts';
import type { Json } from '../log/event.ts';

export interface Field<T extends Json> {
  readonly ok: (v: Json) => boolean;
  /** Used when the field is missing or broken. `undefined` = the thing makes no sense without it. */
  readonly fallback: T | undefined;
}
export type Shape = Record<string, Field<Json>>;
export type Row<S extends Shape> = { key: string } & { -readonly [K in keyof S]: S[K] extends Field<infer T> ? T : never };

const field = <T extends Json>(ok: (v: Json) => boolean, fallback?: T): Field<T> => ({ ok, fallback });
type Num = Field<number>;

export const number = (min: number, max: number, fallback?: number): Num =>
  field<number>((v) => typeof v === 'number' && v >= min && v <= max, fallback);
export const integer = (min: number, max: number, fallback?: number): Num =>
  field<number>((v) => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max, fallback);
/** Money is always whole cents. */
export const cents = (fallback?: number): Num => integer(0, 1e12, fallback);
/** Minutes after midnight of "my day". 25:30 = 1:30 the next night. */
export const clockMinutes = (fallback?: number): Num => integer(0, 36 * 60, fallback);
export const text = (max: number, fallback?: string): Field<string> => field<string>((v) => typeof v === 'string' && v.length <= max, fallback);
export const flag = (fallback: boolean): Field<boolean> => field<boolean>((v) => typeof v === 'boolean', fallback);
export const day = (fallback?: string): Field<string> => field<string>((v) => typeof v === 'string' && isDay(v), fallback);
export const oneOf = <const T extends string>(values: readonly T[], fallback?: T): Field<T> =>
  field<T>((v) => (values as readonly Json[]).includes(v), fallback);
export const maybe = <T extends Json>(f: Field<T>): Field<T | null> => field<T | null>((v) => v === null || f.ok(v), null);
export const list = <T extends Json>(item: Field<T>, max = 1000): Field<T[]> =>
  field<T[]>((v) => Array.isArray(v) && v.length <= max && v.every(item.ok), []);
export const record = <T extends Json>(item: Field<T>): Field<Record<string, T>> =>
  field<Record<string, T>>((v) => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every(item.ok), {});
export const object = <S extends Shape>(shape: S): Field<Omit<Row<S>, 'key'> & Record<string, Json>> =>
  field((v) => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.entries(shape).every(([k, f]) => (k in v ? f.ok((v as Record<string, Json>)[k]!) : f.fallback !== undefined)));
