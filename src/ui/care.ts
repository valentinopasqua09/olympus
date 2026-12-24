// The self-check at each launch, and the repair buttons. It waits for a calm moment: opening the app is never slower because of it.
import { checksOf, type Check, type Fix } from '../app/care.ts';
import { client } from '../app/client.ts';
import { giveFile } from '../app/files.ts';
import { callState, wasOn } from '../app/push.ts';
import { faults, reportFile } from '../app/report.ts';
import { sync } from '../app/sync.ts';
import { updates } from '../app/update.ts';
import { act, go, Signal, toast } from './hooks.ts';

const MOST = 'olympus/most', KNOWN = 'olympus/known-damage';
const read = (k: string): number => { try { return Number(localStorage.getItem(k) ?? 0) || 0; } catch { return 0; } }, write = (k: string, n: number): void => { try { localStorage.setItem(k, String(n)); } catch { /* checked again next time */ } };
export const checks = new Signal<Check[] | null>(null);
const SOFT: ReadonlySet<Check['id']> = new Set(['copy', 'calls']), LATER = 'olympus/later/', WEEK = 7 * 86_400_000;
/** Can wait a week without any danger today. */ export const canWait = (c: Check): boolean => SOFT.has(c.id);
/** Only what needs me, the most serious first. "Later" gives a week of peace. */
export const alerts = (l: Check[] | null): Check[] => (l ?? []).filter((c) => c.state === 'bad' && !(canWait(c) && read(LATER + c.id) > Date.now()));
export function wait(c: Check): void { write(LATER + c.id, Date.now() + WEEK); checks.value = [...(checks.value ?? [])]; }
let timer: ReturnType<typeof setTimeout> | undefined;
export async function look(): Promise<Check[]> {
  const health = await client.view('health'), most = read(MOST), v = updates.state;
  const list = checksOf({ health, damaged: Math.max(0, client.damaged - read(KNOWN)), most, sync: sync.state, now: Date.now(), call: callState(), wasOn: wasOn(), newer: v.ready, back: v.versions?.back ?? false });
  if (health.size > most) write(MOST, health.size); checks.value = list; return list;
}
const later = (ms: number): void => { clearTimeout(timer); timer = setTimeout(() => void look().catch(() => undefined), ms); };
export function startCare(): void { later(2500); client.listen(() => later(4000)); sync.listen(() => { if (!sync.state.busy) later(1200); }); updates.listen(() => later(300)); }

/** The buttons. Each one says what it did. */
export async function mend(fix: Fix): Promise<void> {
  if (fix === 'calls') return go('#/settings/calls'); if (fix === 'words') return go('#/start/safe/one'); if (fix === 'join') return go('#/settings/devices');
  if (fix === 'update') { if (updates.state.ready) await updates.now(); else await updates.goOn(); return; }
  if (fix === 'copy') { const day = new Date().toLocaleDateString('sv-SE'); await giveFile(`olympus-${day}.json`, await client.backup()); toast('Copy ready. Keep it somewhere safe.'); }
  if (fix === 'retry') { await sync.now(); toast(sync.state.trouble ? 'Still not. I try again by myself.' : 'Everything is exchanged.'); }
  if (fix === 'repair') await act({ do: 'repair' }, 'Repaired');
  if (fix === 'again') {
    const before = (await client.view('health')).size, hurt = client.damaged, text = await updates.copy().catch(() => null); if (text) await act({ do: 'restore', text });
    if (sync.state.link) { await client.between({ step: 'again' }).catch(() => undefined); await sync.now(); }
    const { size } = await client.view('health'), back = size - before, left = Math.max(0, Math.max(read(MOST) - size, hurt - back)); write(MOST, size); write(KNOWN, left ? hurt : 0);
    toast(left ? `${back} came back, ${left} did not. If you have a copy, bring it back in Settings.` : 'Everything is back.', { bad: left > 0 }); if (hurt) setTimeout(() => location.reload(), 1500);
  }
  await look();
}
/** The file for the repairs: no name, no text, nothing I wrote. */
export async function diagnostic(): Promise<string> {
  const health = await client.view('health'), list = await look(), room = await navigator.storage?.estimate?.().then((e) => e.usage ?? null, () => null) ?? null;
  return reportFile({ health, checks: list, sync: sync.state, faults: faults(), damaged: client.damaged, now: Date.now(), device: { version: updates.state.versions?.current ?? 'none', agent: navigator.userAgent, screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, look: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', installed: matchMedia('(display-mode: standalone)').matches, online: navigator.onLine, tz: new Date().getTimezoneOffset(), room } });
}
