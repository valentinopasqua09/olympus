// A new version never comes by surprise: it waits, a copy of everything is made, and one tap brings the old one back.
import { client } from './client.ts';

export interface Versions { current: string; previous: string | null; back: boolean }
export interface UpdateState { /** A new version is here, complete, and waits. */ ready: boolean; versions: Versions | null; /** Just updated: the way back is shown for a while. */ fresh: boolean }
const HOUR = 3_600_000, KEEP = 'olympus-keep', COPY = 'copy-before-update', SEEN = 'olympus/version';
const remember = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* only for now */ } }, recall = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const ask = <T>(what: string): Promise<T | null> => new Promise((ok) => { const to = navigator.serviceWorker?.controller; if (!to) return ok(null); const c = new MessageChannel(), t = setTimeout(() => ok(null), 3000); c.port1.onmessage = (m) => { clearTimeout(t); ok(m.data as T); }; to.postMessage(what, [c.port2]); });

class Updates {
  state: UpdateState = { ready: false, versions: null, fresh: false }; readonly #l = new Set<() => void>(); #reg: ServiceWorkerRegistration | null = null; #moving = false; #last = 0;
  listen(f: () => void): () => void { this.#l.add(f); return () => this.#l.delete(f); }
  #set(s: Partial<UpdateState>): void { this.state = { ...this.state, ...s }; for (const f of this.#l) f(); }
  async start(url: string, scope: string): Promise<void> {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (this.#moving) location.reload(); else void this.#read(); });
    navigator.serviceWorker.addEventListener('message', (m: MessageEvent<{ go?: string }>) => { if (typeof m.data?.go === 'string' && m.data.go.startsWith('#/')) location.hash = m.data.go; });
    const reg = this.#reg = await navigator.serviceWorker.register(url, { scope, updateViaCache: 'none' }); this.#last = Date.now();
    const look = (): void => { if (reg.waiting && navigator.serviceWorker.controller) this.#set({ ready: true }); };
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') look(); }); }); look();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - this.#last > HOUR) void this.check(); }); await this.#read();
  }
  async #read(): Promise<void> {
    const v = await ask<Versions>('versions'); if (!v) return; const here = v.back ? v.previous! : v.current, seen = recall(SEEN);
    this.#set({ versions: v, fresh: Boolean(seen && seen !== here && !v.back && v.previous) }); remember(SEEN, here);
  }
  /** Asks now if there is something newer. */
  async check(): Promise<void> { this.#last = Date.now(); await this.#reg?.update().catch(() => undefined); }
  /** My yes. The copy comes first: if it cannot be made, nothing moves. */
  async now(): Promise<void> { const w = this.#reg?.waiting; if (!w) return; await this.#copy(); this.#moving = true; w.postMessage('update-now'); }
  async #copy(): Promise<void> { const text = await client.safety(); await (await caches.open(KEEP)).put(COPY, new Response(text, { headers: { 'Content-Type': 'application/json' } })); }
  /** The copy made before the last update. */
  async copy(): Promise<string | null> { return (await (await caches.open(KEEP)).match(COPY))?.text() ?? null; }
  async goBack(): Promise<boolean> { await this.#copy(); const v = await ask<Versions>('go-back'); if (!v) return false; location.reload(); return true; }
  async goOn(): Promise<boolean> { await this.#copy(); const v = await ask<Versions>('go-on'); if (!v) return false; location.reload(); return true; }
}
export const updates = new Updates();
