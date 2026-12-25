// The three things a screen does: show data, change something, go somewhere.
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { AppError, client } from '../app/client.ts';
import type { Action, Done, LevelUp } from '../app/protocol.ts';
import type { ArgsOf, ViewName, ViewOf } from '../app/views/index.ts';

// --- small shared state, without any library ---
export class Signal<T> { #v: T; readonly #l = new Set<() => void>(); constructor(v: T) { this.#v = v; } get value(): T { return this.#v; } set value(v: T) { if (v === this.#v) return; this.#v = v; for (const f of this.#l) f(); } listen(f: () => void): () => void { this.#l.add(f); return () => this.#l.delete(f); } }
export function useSignal<T>(s: Signal<T>): T { const [, go] = useState(0); useEffect(() => s.listen(() => go((n) => n + 1)), [s]); return s.value; }

// --- where I am ---
const read = (): string[] => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/').filter(Boolean);
export const route = new Signal<string>(location.hash); addEventListener('hashchange', () => { route.value = location.hash; });
export const useRoute = (): string[] => { useSignal(route); return read(); };
export const go = (to: string): void => { if (location.hash !== to) location.hash = to; };

// --- data ---
export interface Got<T> { data: T | null; error: AppError | null; again: () => void }
const last = new Map<string, unknown>(), beat = new Signal(0);
setInterval(() => { if (!document.hidden) beat.value++; }, 20_000); document.addEventListener('visibilitychange', () => { if (!document.hidden) beat.value++; });
/** The data of a screen. It keeps the last one while a new one is calculated, so nothing blinks. */
export function useView<N extends ViewName>(name: N, args?: ArgsOf<N>): Got<ViewOf<N>> {
  const key = `${name}/${JSON.stringify(args ?? null)}`, [state, set] = useState<{ key: string; data: ViewOf<N> | null; error: AppError | null }>({ key, data: (last.get(key) as ViewOf<N>) ?? null, error: null }), now = useRef(key), order = useRef(0); now.current = key;
  const ask = useCallback(() => { const n = ++order.current; client.view(name, args).then((data) => { last.set(key, data); if (now.current === key && n === order.current) set({ key, data, error: null }); }, (error: AppError) => { if (now.current === key && n === order.current) set((s) => ({ key, data: s.key === key ? s.data : null, error })); }); }, [key]);
  useEffect(() => { ask(); const a = client.listen(ask), b = beat.listen(ask); return () => { a(); b(); }; }, [ask]);
  const mine = state.key === key; return { data: mine ? state.data : ((last.get(key) as ViewOf<N>) ?? null), error: mine ? state.error : null, again: ask };
}

// --- changes ---
export interface Told { id: number; text: string; undo?: number; bad?: boolean; button?: { text: string; run: () => void } }
export const toasts = new Signal<Told[]>([]), levels = new Signal<LevelUp[]>([]); let n = 0;
export function toast(text: string, more: Partial<Told> = {}): void { const t: Told = { id: ++n, text, ...more }; toasts.value = [...toasts.value.slice(more.bad ? -1 : 0, 1).filter((x) => x.bad), t]; }
/** How long a message stays, counted from the moment it is really on the screen: a slow phone, or a phone in my pocket, must not eat it. */
export const stays = (t: Told): number => (t.bad ? 9000 : t.undo ? 6500 : 3500);
export const close = (id: number): void => { toasts.value = toasts.value.filter((t) => t.id !== id); };
const SORRY: Record<Exclude<AppError['code'], 'file'>, string> = { full: 'Not saved: this device is full. Free some space, then try again.', refused: 'Not saved: something in it is not possible.', broken: 'Not saved. Try again.' };
/** Does something and says it. `null` when it failed: what I typed must then stay on the screen. */
export async function act(action: Action, said?: string): Promise<Done | null> {
  try { const done = await client.act(action); if (done.levels.length) levels.value = [...levels.value, ...done.levels]; if (said) toast(said, done.undo ? { undo: done.undo } : {}); return done; }
  catch (e) { const code = e instanceof AppError ? e.code : 'broken'; if (code === 'file') { toast((e as AppError).message, { bad: true }); return null; } toast(SORRY[code], { bad: true, button: { text: 'Retry', run: () => void act(action, said) } }); return null; }
}
/** A small tap in the fingers, on phones that allow it. */
export const buzz = (ms = 8): void => { try { navigator.vibrate?.(ms); } catch { /* not allowed here */ } };
export function useWide(): boolean { const q = matchMedia('(min-width: 900px)'), [w, set] = useState(q.matches); useEffect(() => { const f = () => set(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []); return w; }
export function useOnline(): boolean { const [on, set] = useState(navigator.onLine); useEffect(() => { const f = () => set(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []); return on; }
export const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A number that climbs to its value: once, when it changes. */
export function useClimb(to: number | null, ms = 900): number | null {
  const [v, set] = useState(to), from = useRef<number | null>(null);
  useEffect(() => { if (to === null || still()) { set(to); from.current = to; return; } const a = from.current ?? 0, t0 = performance.now(); let f = 0; if (Math.abs(a - to) < 0.05) { set(to); return; } const step = (t: number) => { const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3; set(a + (to - a) * e); if (p < 1) f = requestAnimationFrame(step); else from.current = to; }; f = requestAnimationFrame(step); return () => { cancelAnimationFrame(f); from.current = to; }; }, [to]);
  return v;
}
