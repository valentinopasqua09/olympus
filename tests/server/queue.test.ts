// A call of Zeus, from the app to the phone: locked on my device, kept by the database, sent at its minute by the real sender program, opened by the phone.
// Played here: the clock that wakes the sender, and the push service of Apple or Google.
import { beforeAll, expect, it, vi } from 'vitest';
import { server } from './play.ts';
import { unb64u } from '../../supabase/functions/send-push/webpush.ts';
import * as backend from '../../src/core/backend.ts';
import { deriveKeys, importNoteKey, seal, toBase64Url } from '../../src/core/crypto.ts';
import { readNote } from '../../src/core/note.ts';

const SECRET = 'service-key-of-this-machine', enc = new TextEncoder(), curve = { name: 'ECDH', namedCurve: 'P-256' };
interface Phone { deviceId: string; endpoint: string; keys: CryptoKeyPair; auth: Uint8Array<ArrayBuffer>; /** What the push service answers. */ answer: number; got: unknown[] }
const phones: Phone[] = []; let run: (request: Request) => Promise<Response>, me: { spaceId: string; authToken: string }, noteKey: Uint8Array<ArrayBuffer>;

/** What the phone's own system does with a push (RFC 8291). */
async function unlock(p: Phone, body: Uint8Array<ArrayBuffer>): Promise<unknown> {
  const salt = body.slice(0, 16), n = body[20]!, theirs = body.slice(21, 21 + n), mine = new Uint8Array(await crypto.subtle.exportKey('raw', p.keys.publicKey));
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, curve, false, []) }, p.keys.privateKey, 256);
  const hkdf = async (ikm: ArrayBuffer | Uint8Array<ArrayBuffer>, s: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, bits: number) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bits);
  const root = await hkdf(shared, p.auth, new Uint8Array([...enc.encode('WebPush: info\0'), ...mine, ...theirs]), 256), key = await hkdf(root, salt, enc.encode('Content-Encoding: aes128gcm\0'), 128), iv = await hkdf(root, salt, enc.encode('Content-Encoding: nonce\0'), 96);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']), body.slice(21 + n)));
  return JSON.parse(new TextDecoder().decode(plain.slice(0, plain.lastIndexOf(2))));
}
async function phone(): Promise<Phone> {
  const p: Phone = { deviceId: crypto.randomUUID(), endpoint: `https://web.push.apple.com/${crypto.randomUUID()}`, keys: await crypto.subtle.generateKey(curve, true, ['deriveBits']) as CryptoKeyPair, auth: crypto.getRandomValues(new Uint8Array(16)), answer: 201, got: [] };
  phones.push(p); await backend.savePushSub({ ...me, deviceId: p.deviceId }, { endpoint: p.endpoint, p256dh: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', p.keys.publicKey))), auth: toBase64Url(p.auth) }); return p;
}
/** `minutes`: from now. */
async function call(minutes: number, title: string): Promise<backend.QueueItem> { const id = crypto.randomUUID(); return { id, send_at: new Date(Date.now() + minutes * 60_000).toISOString(), body: await seal(await importNoteKey(noteKey), { title, body: 'Maths, 45 min. The exam is in 6 days.', to: '#/plan' }, `${me.spaceId}/${id}`) }; }
const wake = async (secret?: string) => run(new Request('https://x.test/send-push', { method: 'POST', headers: { 'x-olympus-cron': secret ?? (await server.rows<{ s: string }>("select value #>> '{}' as s from private.settings where key = 'cron_secret'"))[0]!.s } }));
const titles = async (p: Phone) => Promise.all(p.got.map(async (x) => (await readNote(x, [['box', async () => ({ spaceId: me.spaceId, noteKey })]])).note?.title ?? 'not opened'));

beforeAll(async () => {
  await server.db.exec("delete from private.spaces; insert into private.settings values ('app_url', '\"https://example.test/olympus/\"')");
  const salt = crypto.getRandomValues(new Uint8Array(16)), keys = await deriveKeys('river table seven clouds happy piano', salt); noteKey = keys.noteKey; me = { spaceId: await backend.createSpace('ABCDEFGH23', toBase64Url(salt), keys.authToken), authToken: keys.authToken };
  const app = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input), p = phones.find((x) => x.endpoint === url); if (!url.startsWith('https://web.push.apple.com/')) return app(input, init); if (!p) return new Response('', { status: 404 });
    if (p.answer < 300) p.got.push(await unlock(p, new Uint8Array(await new Response(init!.body).arrayBuffer()))); return new Response('', { status: p.answer });
  }) as typeof fetch;
  const env: Record<string, string> = { SUPABASE_URL: 'https://server.test', SUPABASE_SECRET_KEYS: JSON.stringify({ default: SECRET }) }; server.serviceKey = SECRET;
  vi.stubGlobal('Deno', { env: { get: (k: string) => env[k] }, serve: (f: typeof run) => { run = f; } }); /* Written for the server's own runtime, so its types are not checked here. */ await import(/* @vite-ignore */ new URL('../../supabase/functions/send-push/index.ts', import.meta.url).pathname);
}, 60_000);

it('a stranger cannot wake the sender, and the app itself cannot ask who must be called', async () => {
  expect((await wake('guess')).status).toBe(403); expect((await server.fetch('https://server.test/rest/v1/rpc/srv_claim_due', { method: 'POST', body: '{}' })).status).toBe(401);
});
it('at its minute a call reaches every device, once, and only my devices can read it', async () => {
  const [mac, iphone] = [await phone(), await phone()]; await backend.replaceQueue(me, [await call(-1, 'Now'), await call(5, 'Later'), await call(-40, 'Too late')]);
  expect(await (await wake()).json()).toEqual({ due: 1, sent: 2 }); expect(await (await wake()).json()).toEqual({ due: 0, sent: 0 });
  for (const p of [mac, iphone]) expect(await titles(p)).toEqual(['Now']); expect(JSON.stringify(mac.got)).not.toMatch(/Maths|Now/); expect(unb64u(toBase64Url(mac.auth))).toEqual(mac.auth);
});
it('everything not sent yet is replaced: what became useless never rings, what already rang does not ring again', async () => {
  const before = await server.rows<{ id: string; sent: boolean }>('select id, sent_at is not null as sent from private.push_queue'), rang = before.find((q) => q.sent)!, again = { ...await call(-1, 'Now'), id: rang.id }; expect(before.length).toBe(3);
  await backend.replaceQueue(me, [again, await call(9, 'New')]); const left = await server.rows<{ id: string; sent: boolean }>('select id, sent_at is not null as sent from private.push_queue'); expect(left).toHaveLength(2); expect(left.filter((q) => q.sent).map((q) => q.id)).toEqual([rang.id]);
  expect(await (await wake()).json()).toEqual({ due: 0, sent: 0 }); await backend.replaceQueue(me, []); expect(await server.rows('select id from private.push_queue where sent_at is null')).toHaveLength(0);
});
it('a phone that no longer exists is forgotten; a push service that is ill is asked again', async () => {
  const [mac, iphone] = phones as [Phone, Phone]; iphone.answer = 410; mac.answer = 500; await backend.replaceQueue(me, [await call(-2, 'Second')]);
  expect(await (await wake()).json()).toEqual({ due: 1, sent: 0 }); expect(await server.rows('select device_id from private.push_subs')).toEqual([{ device_id: mac.deviceId }]);
  // Three minutes later.
  mac.answer = 201; await server.db.exec("update private.push_queue set retry_at = now() - interval '1 second' where sent_at is null"); expect(await (await wake()).json()).toEqual({ due: 1, sent: 1 }); expect(await titles(mac)).toEqual(['Now', 'Second']);
});
it('a device that says no is not called any more', async () => {
  const [mac] = phones as [Phone]; await backend.dropPushSub({ ...me, deviceId: mac.deviceId }); await backend.replaceQueue(me, [await call(-1, 'Third')]); expect((await (await wake()).json() as { sent: number }).sent).toBe(0); expect(mac.got).toHaveLength(2);
});
