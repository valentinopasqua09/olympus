// Runs against the REAL Olympus backend. Creates one temporary space and always deletes it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as backend from '../../src/core/backend.ts';
import { deriveKeys, fromBase64Url, open, seal, toBase64Url } from '../../src/core/crypto.ts';
import { BACKEND_KEY, BACKEND_URL } from '../../src/config.ts';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => LETTERS[b % 32]).join('');
const passphrase = toBase64Url(crypto.getRandomValues(new Uint8Array(12)));
type Device = { spaceId: string; authToken: string; dataKey: CryptoKey };
let mac: Device;
let phone: Device;

beforeAll(async () => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keys = await deriveKeys(passphrase, salt);
  mac = { ...keys, spaceId: await backend.createSpace(code, toBase64Url(salt), keys.authToken) };
  const found = await backend.findSpace(code);
  phone = { ...await deriveKeys(passphrase, fromBase64Url(found!.salt)), spaceId: found!.id };
}, 30_000);
afterAll(async () => { if (mac) await backend.deleteSpace(mac); });

const make = (d: Device, text: string) => async () => {
  const id = crypto.randomUUID();
  return { id, body: await seal(d.dataKey, { text }, `${d.spaceId}/${id}`) };
};
const batch = (d: Device, text: string, n: number) => Promise.all(Array.from({ length: n }, (_, i) => make(d, `${text} ${i}`)()));
async function pullAll(d: Device) {
  const all = [];
  for (let after = 0; ;) {
    const page = await backend.pullMessages(d, after);
    if (!page.length) return all;
    all.push(...page);
    after = page.at(-1)!.seq;
  }
}

describe('real encrypted sync', () => {
  it('two devices write at the same time and both end with everything', async () => {
    const batches = await Promise.all([1, 2, 3, 4].flatMap((n) => [batch(mac, `mac ${n}`, 40), batch(phone, `phone ${n}`, 40)]));
    await Promise.all(batches.map((b, i) => backend.pushMessages(i % 2 ? phone : mac, b)));
    expect(await backend.pushMessages(mac, batches[0]!)).toBe(0); // sent twice = stored once
    const [a, b] = await Promise.all([pullAll(mac), pullAll(phone)]);
    expect(a).toEqual(b);
    expect(new Set(a.map((m) => m.id))).toEqual(new Set(batches.flat().map((m) => m.id)));
    const texts = await Promise.all(a.map((m) => open(phone.dataKey, m.body, `${phone.spaceId}/${m.id}`) as Promise<{ text: string }>));
    expect(new Set(texts.map((t) => t.text)).size).toBe(320);
    expect(JSON.stringify(a)).not.toMatch(/mac \d|phone \d/);
  }, 30_000);

  it('refuses every action without the right passphrase', async () => {
    const thief = { ...mac, authToken: toBase64Url(new Uint8Array(32)), deviceId: crypto.randomUUID() };
    const tries = [
      backend.pullMessages(thief, 0), backend.pushMessages(thief, []), backend.replaceQueue(thief, []),
      backend.savePushSub(thief, { endpoint: 'https://web.push.apple.com/x', p256dh: 'x', auth: 'x' }), backend.deleteSpace(thief),
    ];
    for (const r of await Promise.allSettled(tries)) {
      expect(r).toMatchObject({ status: 'rejected', reason: { kind: 'wrong_passphrase' } });
    }
  });

  it('replaces the notification queue and refuses too many', async () => {
    const item = async (h: number) => ({ ...await make(mac, 'note')(), send_at: new Date(Date.now() + h * 3_600_000).toISOString() });
    await backend.replaceQueue(mac, [await item(5), await item(6)]);
    await backend.replaceQueue(mac, []);
    const tooMany = await Promise.all(Array.from({ length: 41 }, (_, i) => item(i + 1)));
    await expect(backend.replaceQueue(mac, tooMany)).rejects.toMatchObject({ kind: 'server' });
  });
});

describe('closed doors', () => {
  const headers = { apikey: BACKEND_KEY, 'Content-Type': 'application/json' };
  it('gives no direct access to any table', async () => {
    for (const table of ['settings', 'spaces', 'messages', 'push_subs', 'push_queue']) {
      const [plain, privateSchema] = await Promise.all([
        fetch(`${BACKEND_URL}/rest/v1/${table}`, { headers }),
        fetch(`${BACKEND_URL}/rest/v1/${table}`, { headers: { ...headers, 'Accept-Profile': 'private' } }),
      ]);
      expect(plain.status, table).toBeGreaterThanOrEqual(400);
      expect(privateSchema.status, table).toBeGreaterThanOrEqual(400);
    }
  });
  it('keeps the sender functions for the server only', async () => {
    const calls: [string, object][] = [
      ['srv_check_cron', { p_secret: 'x' }], ['srv_push_config', {}], ['srv_claim_due', {}], ['srv_init_vapid', { p_vapid: {} }],
      ['srv_mark_sent', { p_space: mac.spaceId, p_id: mac.spaceId }],
      ['srv_drop_sub', { p_space: mac.spaceId, p_device: mac.spaceId, p_endpoint: 'x' }],
    ];
    for (const [name, args] of calls) {
      const r = await fetch(`${BACKEND_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(args) });
      expect([401, 403, 404], `${name} ${r.status}`).toContain(r.status);
    }
  });
  it('refuses a stranger who calls the sender', async () => {
    const r = await fetch(`${BACKEND_URL}/functions/v1/send-push`, { method: 'POST', headers: { ...headers, 'x-olympus-cron': 'guess' } });
    expect([401, 403]).toContain(r.status);
  });
});
