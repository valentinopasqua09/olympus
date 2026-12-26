// What the screen and the worker say to each other. The screen gives the moment, so the same tap always gives the same result.
import type { Change } from '../core/model/read.ts';
import type { Day } from '../core/day.ts';
import type { Activity, FieldsOf, Subject } from '../core/model/kinds.ts';
import type { Player } from './game.ts';
import type { At } from './olympus.ts';
import type { Step } from './between.ts';

type Blocky = Partial<FieldsOf<'block'>> & Pick<FieldsOf<'block'>, 'activity' | 'start' | 'end'>;
export type Action =
  | { do: 'open' } | { do: 'tell'; day: Day; text: string; /** False: only a part of the day, whatever the hour. */ closes?: boolean } | { do: 'begin' } | { do: 'rewrite'; day: Day; key: string; text: string } | { do: 'answer'; day: Day; key: string; value: number | string | boolean }
  | { do: 'edit'; key: string; start?: number; end?: number; right?: { activity: Activity; subject: Subject | null; sport: string | null }; title?: string } | { do: 'remove'; key: string } | { do: 'not-me'; day: Day; habit: string }
  | { do: 'add'; day: Day; block: Blocky; more?: Change[] } | { do: 'tick'; day: Day; index: number; share: number } | { do: 'quick'; day: Day; tap: { /** "My wrist is fine now." */ fine?: string; wake?: number | null; bed?: number | null; mood?: number; drinks?: number | null; food?: number | null; protein?: 'low' | 'ok' | 'high' | null; sick?: boolean; habit?: { key: string; times: number } } }
  | { do: 'form'; changes: Change[] } | { do: 'replan' } | { do: 'close'; day: Day } | { do: 'seal'; day: Day } | { do: 'undo'; id: number } | { do: 'restore'; text: string } | { do: 'read-notices' } | { do: 'repair' } | /** Days written on two devices. */ { do: 'mend'; days: Day[] };
export interface LevelUp { who: Player; from: number; to: number; rank: string; points: number }
export interface Done { /** Points won, per agent. */ won: Partial<Record<Player, number>>; /** Who went up. */ levels: LevelUp[]; /** Give this back to undo. 0: nothing changed. */ undo: number; /** For a restored backup: entries added, entries damaged. */ added?: number; damaged?: number }
/** The first message: which device this is. */
export interface Hello { hello: string }
export type Ask = { id: number; at: At } & ({ view: string; args?: unknown } | { act: Action } | { backup: true; /** Only a copy: not a backup I made myself. */ quiet?: boolean } | { between: Step });
export type Answer = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string; code: 'full' | 'refused' | /** The message itself is for me. */ 'file' | 'broken' };
/** Sent without being asked: the log was read, or something came from another tab. */
export type News = { news: 'ready' | 'changed'; damaged: number; events: number };
