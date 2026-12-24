// The sync server, played by the test: the same rules as supabase/migrations/0001_olympus.sql, and it can break when asked. The real one is tested in tests/real.
import type { BrowserContext, Route } from '@playwright/test';

interface Space { id: string; code: string; salt: string; token: string; messages: { seq: number; id: string; body: string }[]; queue: { id: string; send_at: string; body: string }[]; subs: Map<string, string> }
interface Asked { p_code: string; p_salt: string; p_token: string; p_space: string; p_items: never[]; p_after: number; p_device: string; p_endpoint: string }
export class FakeServer {
  spaces: Space[] = []; most = 5; /** `down`: no answer at all. `deaf`: it works, but the answer is lost. `hotel`: the login page of a network answers in its place. `error`: 500. */ mood: 'up' | 'down' | 'deaf' | 'hotel' | 'error' = 'up'; calls: string[] = []; #seq = 0; #n = 0;
  async join(context: BrowserContext): Promise<void> { await context.route(/\/rest\/v1\/rpc\//, (r) => this.#answer(r)); }
  async #answer(route: Route): Promise<void> {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }, req = route.request(); if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const name = req.url().split('/').at(-1)!; this.calls.push(name);
    if (this.mood === 'down') return route.abort('internetdisconnected'); if (this.mood === 'hotel') return route.fulfill({ status: 200, headers: { ...headers, 'content-type': 'text/html' }, body: '<html>Welcome to the hotel</html>' }); if (this.mood === 'error') return route.fulfill({ status: 503, headers, body: '{"message":"resting"}' });
    let out: unknown; try { out = this.#do(name, req.postDataJSON() as Asked); } catch (e) { return route.fulfill({ status: 400, headers, body: JSON.stringify({ message: (e as Error).message }) }); }
    if (this.mood === 'deaf') return route.abort('connectionreset');
    return route.fulfill({ status: 200, headers, body: out === undefined ? '' : JSON.stringify(out) });
  }
  #do(name: string, a: Asked): unknown {
    if (name === 'vapid_public_key') return null;
    if (name === 'create_space') { if (this.spaces.length >= this.most) throw new Error('spaces_full'); if (this.spaces.some((s) => s.code === a.p_code) || !/^[A-Z2-9]{10}$/.test(a.p_code)) throw new Error('duplicate key'); const id = `00000000-0000-4000-8000-${String(++this.#n).padStart(12, '0')}`; this.spaces.push({ id, code: a.p_code, salt: a.p_salt, token: a.p_token, messages: [], queue: [], subs: new Map() }); return id; }
    if (name === 'find_space') return this.spaces.filter((s) => s.code === a.p_code).map(({ id, salt }) => ({ id, salt }));
    const s = this.spaces.find((x) => x.id === a.p_space && x.token === a.p_token); if (!s) throw new Error('wrong_passphrase');
    if (name === 'push_messages') { for (const i of a.p_items as { id: string; body: string }[]) { if (i.body.length > 262_144) throw new Error('too big'); if (!s.messages.some((m) => m.id === i.id)) s.messages.push({ ...i, seq: ++this.#seq }); } return a.p_items.length; }
    if (name === 'pull_messages') return s.messages.filter((m) => m.seq > a.p_after).slice(0, 500);
    if (name === 'replace_queue') { if (a.p_items.length > 40) throw new Error('too_many_items'); for (const i of a.p_items as { body: string }[]) if (i.body.length > 2500) throw new Error('too big'); s.queue = a.p_items; return undefined; }
    if (name === 'save_push_sub') { s.subs.set(a.p_device, a.p_endpoint); return undefined; } if (name === 'delete_push_sub') { s.subs.delete(a.p_device); return undefined; }
    if (name === 'delete_space') { this.spaces = this.spaces.filter((x) => x !== s); return undefined; } throw new Error(`unknown ${name}`);
  }
}
