// The sync server for the browser tests: its real database code, run on this machine (tests/server/local.ts). It breaks when asked. Nothing leaves this machine.
import type { BrowserContext, Route } from '@playwright/test';
import { LocalServer, type Mood } from '../server/local.ts';

export interface Space { id: string; code: string; messages: { seq: number; id: string; body: string }[]; queue: { id: string; send_at: string; body: string }[]; subs: { device_id: string; endpoint: string }[] }
const HEADERS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

export class FakeServer {
  mood: Mood = 'up';
  /** Milliseconds before each answer. */
  wait = 0;
  readonly #local = LocalServer.start();
  async join(context: BrowserContext): Promise<void> { await context.route(/\/rest\/v1\/rpc\//, (r) => this.#answer(r)); }
  async #answer(route: Route): Promise<void> {
    const req = route.request(), local = await this.#local; if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: HEADERS });
    if (this.wait) await new Promise((ok) => setTimeout(ok, this.wait));
    local.mood = this.mood; const a = await local.answer(req.url(), req.postData()); if (!a) return route.abort(this.mood === 'deaf' ? 'connectionreset' : 'internetdisconnected');
    return route.fulfill({ status: a.status, headers: { ...HEADERS, ...(a.type ? { 'content-type': a.type } : {}) }, body: a.body });
  }
  /** What the server really holds. */
  async spaces(): Promise<Space[]> {
    const local = await this.#local, all = await local.rows<{ id: string; code: string }>('select id, code from private.spaces order by created_at'), out: Space[] = [];
    for (const s of all) {
      const mine = `where space_id = '${s.id}'`, messages = await local.rows<Space['messages'][number]>(`select seq, id, body from private.messages ${mine} order by seq`);
      const queue = await local.rows<{ id: string; send_at: Date; body: string }>(`select id, send_at, body from private.push_queue ${mine} order by send_at`), subs = await local.rows<Space['subs'][number]>(`select device_id, endpoint from private.push_subs ${mine}`);
      out.push({ ...s, messages, queue: queue.map((q) => ({ ...q, send_at: new Date(q.send_at).toISOString() })), subs });
    }
    return out;
  }
}
