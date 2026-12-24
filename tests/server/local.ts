// The real sync server's own database code (supabase/migrations), run by a real Postgres on this machine. Nothing leaves it.
// Only two things are played: the clock that starts the push sender, and the door in front of the database (names, rights and errors as PostgREST gives them).
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const MIGRATION = new URL('../../supabase/migrations/0001_olympus.sql', import.meta.url);
const BEFORE = `create role anon nologin; create role authenticated nologin; create role service_role nologin; grant usage on schema public to anon, service_role;
create schema cron; create function cron.schedule(text, text, text) returns bigint language sql as 'select 1::bigint';`;
const FUNCTIONS = "select proname as name, proargnames as args, proretset as many from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'";
export type Mood = 'up' | 'down' | 'deaf' | 'hotel' | 'error';
export interface Answer { status: number; body: string; type: string }
const json = (status: number, x: unknown): Answer => ({ status, body: x === undefined ? '' : JSON.stringify(x), type: 'application/json' });
/** Postgres error code to HTTP status, as PostgREST does. */
const statusOf = (code: string): number => (code === '42501' ? 401 : code.startsWith('28') ? 403 : code.startsWith('5') ? 500 : 400);

export class LocalServer {
  /** `down`: no answer at all. `deaf`: it works, but the answer is lost. `hotel`: the login page of a network answers in its place. `error`: 503. */
  mood: Mood = 'up';
  readonly calls: string[] = [];
  /** The key of the sender program. Without it, a request is the app's: it may do little. */
  serviceKey = '';
  readonly db: PGlite;
  readonly #names = new Map<string, { args: string[]; table: boolean }>();
  #line: Promise<unknown> = Promise.resolve();
  private constructor(db: PGlite) { this.db = db; }

  static async start(): Promise<LocalServer> {
    const db = new PGlite(), s = new LocalServer(db), sql = readFileSync(MIGRATION, 'utf8').replace(/^create extension .*$/gm, '');
    await db.exec(BEFORE); await db.exec(sql);
    for (const f of (await db.query<{ name: string; args: string[] | null; many: boolean }>(FUNCTIONS)).rows) s.#names.set(f.name, { args: (f.args ?? []).filter((a) => a.startsWith('p_')), table: f.many });
    return s;
  }
  /** One request, one after the other. null: the network is gone. */
  answer(url: string, body: string | null, key = ''): Promise<Answer | null> {
    const role = this.serviceKey && key === this.serviceKey ? 'service_role' : 'anon', next = this.#line.then(() => this.#answer(url, body, role)); this.#line = next.catch(() => {}); return next;
  }
  async #answer(url: string, body: string | null, role: string): Promise<Answer | null> {
    const [, name] = /\/rest\/v1\/rpc\/(\w+)$/.exec(url) ?? []; this.calls.push(name ?? url);
    if (this.mood === 'down') return null;
    if (this.mood === 'hotel') return { status: 200, body: '<html>Welcome to the hotel</html>', type: 'text/html' };
    if (this.mood === 'error') return json(503, { message: 'resting' });
    const f = name ? this.#names.get(name) : undefined, given = JSON.parse(body || '{}') as Record<string, unknown>, keys = Object.keys(given);
    if (!f || keys.length !== f.args.length || keys.some((k) => !f.args.includes(k))) return json(404, { code: 'PGRST202', message: 'not found' });
    const out = await this.#call(name!, f.table, keys, given, role);
    return this.mood === 'deaf' ? null : out;
  }
  async #call(name: string, table: boolean, keys: string[], given: Record<string, unknown>, role: string): Promise<Answer> {
    const call = `public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})`, sql = table ? `select * from ${call}` : `select ${call} as x`;
    const values = keys.map((k) => (typeof given[k] === 'object' && given[k] !== null ? JSON.stringify(given[k]) : given[k]));
    try {
      const rows = await this.db.transaction(async (t) => { await t.query(`set local role ${role}`); return (await t.query<Record<string, unknown>>(sql, values)).rows; });
      const one = rows[0]?.x; if (table) return json(200, rows);
      return one === '' || one === undefined ? { status: 204, body: '', type: '' } : json(200, one);
    } catch (e) { const { code = '', message } = e as { code?: string; message: string }; return json(statusOf(code), { code, message }); }
  }
  /** In the place of `fetch`. */
  readonly fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const a = await this.answer(String(input), (init?.body as string | undefined) ?? null, new Headers(init?.headers).get('apikey') ?? ''); if (!a) throw new TypeError('fetch failed');
    return new Response(a.status === 204 ? null : a.body, { status: a.status, headers: a.type ? { 'content-type': a.type } : {} });
  };
  async rows<T>(sql: string): Promise<T[]> { return (await this.db.query<T>(sql)).rows; }
}
