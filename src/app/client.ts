// The screen's side: asks the worker, waits for "saved", and tells every open screen when something changed.
import { deviceId } from '../core/device.ts';
import { keepForever } from '../core/log/store.ts';
import type { Action, Answer, Ask, Done, News } from './protocol.ts';
import type { Step } from './between.ts';
import type { At } from './olympus.ts';
import type { ArgsOf, ViewName, ViewOf } from './views/index.ts';

export class AppError extends Error { readonly code: 'full' | 'refused' | 'file' | 'broken'; constructor(message: string, code: AppError['code']) { super(message); this.name = 'AppError'; this.code = code; } }
const clock = (): At => ({ now: Date.now(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone });

class Client {
  #kept = false;
  readonly #worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); readonly #wait = new Map<number, { ok: (v: never) => void; no: (e: Error) => void }>(); #n = 0; #listeners = new Set<() => void>(); #broken: AppError | null = null;
  /** Goes up at each change: a screen with an older number asks again. */ version = 0; damaged = 0;
  constructor() {
    this.#worker.postMessage({ hello: deviceId() });
    this.#worker.addEventListener('message', (m: MessageEvent<Answer | News>) => {
      const a = m.data; if ('news' in a) { this.damaged = a.damaged; this.changed(); return; }
      const w = this.#wait.get(a.id); this.#wait.delete(a.id); if (!w) return; if (a.ok) w.ok(a.result as never); else w.no(new AppError(a.error, a.code));
    });
    // The worker itself could not start: every question gets the same honest answer.
    this.#worker.addEventListener('error', () => { this.#broken = new AppError('Olympus could not start on this device.', 'broken'); for (const w of this.#wait.values()) w.no(this.#broken); this.#wait.clear(); this.changed(); });
  }
  #ask<T>(q: Omit<Ask, 'id' | 'at'>): Promise<T> { if (this.#broken) return Promise.reject(this.#broken); return new Promise<T>((ok, no) => { const id = ++this.#n; this.#wait.set(id, { ok: ok as never, no }); this.#worker.postMessage({ ...q, id, at: clock() }); }); }
  view<N extends ViewName>(view: N, args?: ArgsOf<N>): Promise<ViewOf<N>> { return this.#ask({ view, args } as never); }
  async act(act: Action): Promise<Done> { const done = await this.#ask<Done>({ act } as never); this.changed(); if (act.do !== 'open' && !this.#kept) { this.#kept = true; /* My life is here now: the browser is asked never to clean it by itself. */ void keepForever().catch(() => false); } return done; }
  /** The same file, made before an update. It does not count as a copy of mine. */
  safety(): Promise<string> { return this.#ask<string>({ backup: true, quiet: true } as never); }
  /** The exchange between my devices, step by step. */
  between<T>(between: Step): Promise<T> { return this.#ask<T>({ between } as never); }
  async backup(): Promise<string> { const file = await this.#ask<string>({ backup: true } as never); this.changed(); return file; }
  changed(): void { this.version++; for (const f of this.#listeners) f(); }
  listen(f: () => void): () => void { this.#listeners.add(f); return () => this.#listeners.delete(f); }
}
export const client = new Client();
