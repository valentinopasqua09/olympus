// "Something is wrong": a file that helps to repair the app, and says nothing about me. Only numbers, names of parts, and the shape of the errors.
import type { Check } from './care.ts';
import type { SyncState } from './sync.ts';
import type { HealthView } from './views/health.ts';

export interface Fault { at: number; where: string; name: string; text: string }
const KEEP = 'olympus/faults', MOST = 30;
/** An error can repeat what I wrote. Everything between quotes, after a colon, in brackets, and every number longer than a year is cut. */
export const clean = (text: string): string => text.replace(/["“'‘`][\s\S]*?(["”'’`]|$)/g, '…').replace(/[:{[(][\s\S]*$/, '…').replace(/\d{5,}/g, '…').replace(/[^\x20-\x7e…]/g, '').trim().slice(0, 90);
export const faults = (): Fault[] => { try { return JSON.parse(localStorage.getItem(KEEP) ?? '[]') as Fault[]; } catch { return []; } };
export function note(where: string, e: unknown, now: number): void { const f: Fault = { at: now, where, name: e instanceof Error ? e.name.slice(0, 40) : typeof e, text: e instanceof Error ? clean(e.message) : '' }; try { localStorage.setItem(KEEP, JSON.stringify([...faults(), f].slice(-MOST))); } catch { /* the file will simply be shorter */ } }
export interface Device { version: string; agent: string; screen: string; look: string; installed: boolean; online: boolean; tz: number; room: number | null }
export function reportFile(p: { health: HealthView; checks: Check[]; sync: SyncState; faults: Fault[]; device: Device; damaged: number; now: number }): string {
  const { health: h, sync: s } = p, ago = (t: number | null) => (t === null ? null : Math.round((p.now - t) / 3_600_000));
  return JSON.stringify({ app: 'olympus-diagnostic', format: 1, made: new Date(p.now).toISOString().slice(0, 16), device: p.device, data: { entries: h.size, damaged: p.damaged, daysTold: h.told, kinds: Object.fromEntries(h.kinds), impossible: h.strange.slice(0, 50) }, checks: Object.fromEntries(p.checks.map((c) => [c.id, c.state])),
    sync: { linked: s.link !== null, onServer: s.link?.online ?? false, waiting: s.waiting, hoursSinceLast: ago(s.last), trouble: s.trouble, callsReady: s.queue?.count ?? 0 }, accuracy: h.accuracy, faults: p.faults.map((f) => ({ hoursAgo: ago(f.at), where: f.where, name: f.name, text: f.text })) }, null, 1);
}
