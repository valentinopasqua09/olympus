// Web Push by hand: payload encryption (RFC 8291) and VAPID signature (RFC 8292). WebCrypto only.
type Bytes = Uint8Array<ArrayBuffer>;
const enc = new TextEncoder();

export interface Subscription { endpoint: string; p256dh: string; auth: string }
export interface Vapid { publicKey: string; privateJwk: JsonWebKey }

export const b64u = (b: Uint8Array): string => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const unb64u = (t: string): Bytes =>
  Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** `fixed` exists only so tests can replay the official RFC 8291 example. */
export async function encryptPayload(
  sub: Subscription, payload: Bytes, fixed?: { salt: Bytes; keys: CryptoKeyPair },
): Promise<Bytes> {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const keys = fixed?.keys ?? await crypto.subtle.generateKey(curve, true, ['deriveBits']) as CryptoKeyPair;
  const clientPublic = unb64u(sub.p256dh);
  const serverPublic = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey) as ArrayBuffer);
  const clientKey = await crypto.subtle.importKey('raw', clientPublic, curve, false, []);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: clientKey }, keys.privateKey, 256));
  const ikm = await hkdf(unb64u(sub.auth), shared,
    concat(enc.encode('WebPush: info\0'), clientPublic, serverPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce }, aes, concat(payload, new Uint8Array([2]))));
  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096);
  return concat(salt, recordSize, new Uint8Array([serverPublic.length]), serverPublic, body);
}

export async function createVapid(): Promise<Vapid> {
  const keys = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const raw = await crypto.subtle.exportKey('raw', keys.publicKey) as ArrayBuffer;
  return {
    publicKey: b64u(new Uint8Array(raw)),
    privateJwk: await crypto.subtle.exportKey('jwk', keys.privateKey) as JsonWebKey,
  };
}

/** `subject` is the public address of the app, never an email. */
export async function vapidHeader(
  endpoint: string, vapid: Vapid, subject: string, nowMs: number,
): Promise<string> {
  const part = (o: unknown) => b64u(enc.encode(JSON.stringify(o)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin, exp: Math.floor(nowMs / 1000) + 12 * 3600, sub: subject,
  })}`;
  const key = await crypto.subtle.importKey(
    'jwk', vapid.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned));
  return `vapid t=${unsigned}.${b64u(new Uint8Array(signature))}, k=${vapid.publicKey}`;
}

/** Only real push services may be contacted: a fake subscription must not turn this into a proxy. */
export function isPushService(endpoint: string): boolean {
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  if (url.protocol !== 'https:' || url.port !== '') return false;
  return url.hostname === 'fcm.googleapis.com'
    || url.hostname === 'updates.push.services.mozilla.com'
    || url.hostname.endsWith('.push.apple.com');
}
