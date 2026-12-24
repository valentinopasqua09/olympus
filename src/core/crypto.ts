// End-to-end encryption for sync. The server only ever sees the output of `seal`.
const PBKDF2_ITERATIONS = 600_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export type Bytes = Uint8Array<ArrayBuffer>;

export interface SpaceKeys {
  /** AES-GCM 256, non-extractable: it can be stored in IndexedDB but never read out. */
  dataKey: CryptoKey;
  /** Opens notifications only, never synced data. Raw bytes on purpose: see D13. */
  noteKey: Bytes;
  /** Proves to the server that this device belongs to the space. Reveals nothing about dataKey. */
  authToken: string;
}

export class WrongPassphraseError extends Error {
  constructor() {
    super('This data cannot be opened with this passphrase.');
    this.name = 'WrongPassphraseError';
  }
}

export function toBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Bytes {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function deriveKeys(passphrase: string, salt: Bytes): Promise<SpaceKeys> {
  // NFKC: the same passphrase typed on Mac and iPhone must give the same bytes.
  const material = enc.encode(passphrase.normalize('NFKC'));
  const base = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveBits']);
  const master = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, base, 256);
  const root = await crypto.subtle.importKey('raw', master, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const hkdf = (info: string) => ({
    name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info),
  });
  const dataKey = await crypto.subtle.deriveKey(
    hkdf('olympus/data/v1'), root, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const [token, note] = await Promise.all([
    crypto.subtle.deriveBits(hkdf('olympus/auth/v1'), root, 256),
    crypto.subtle.deriveBits(hkdf('olympus/note/v1'), root, 256),
  ]);
  return { dataKey, noteKey: new Uint8Array(note), authToken: toBase64Url(new Uint8Array(token)) };
}

export const importNoteKey = (raw: Bytes): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

/** `context` (space id + message id) is authenticated, so the server cannot swap two messages. */
export async function seal(key: CryptoKey, value: unknown, context: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(context) }, key, enc.encode(JSON.stringify(value)));
  return `v1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(data))}`;
}

export async function open(key: CryptoKey, sealed: string, context: string): Promise<unknown> {
  const [version, iv, data] = sealed.split('.');
  if (version !== 'v1' || !iv || !data) throw new Error('Unknown encrypted format.');
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64Url(iv), additionalData: enc.encode(context) }, key, fromBase64Url(data));
  } catch {
    throw new WrongPassphraseError();
  }
  return JSON.parse(dec.decode(plain));
}

// --- a pack of entries: made small first, then locked ---
const through = async (bytes: Bytes, how: CompressionStream | DecompressionStream): Promise<Bytes> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());

/** Written by a newer Olympus: this version cannot read it, the next one will. */
export class NewerFormatError extends Error { constructor() { super('Written by a newer Olympus.'); this.name = 'NewerFormatError'; } }

export async function sealPack(key: CryptoKey, value: unknown, context: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12)), small = await through(enc.encode(JSON.stringify(value)), new CompressionStream('deflate-raw'));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(context) }, key, small);
  return `v2.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(data))}`;
}
export async function openPack(key: CryptoKey, sealed: string, context: string): Promise<unknown> {
  const [version, iv, data] = sealed.split('.');
  if (version === 'v1') return open(key, sealed, context);
  if (version !== 'v2' && /^v\d+$/.test(version ?? '')) throw new NewerFormatError();
  if (version !== 'v2' || !iv || !data) throw new Error('Unknown encrypted format.');
  let small: ArrayBuffer;
  try { small = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64Url(iv), additionalData: enc.encode(context) }, key, fromBase64Url(data)); } catch { throw new WrongPassphraseError(); }
  return JSON.parse(dec.decode(await through(new Uint8Array(small), new DecompressionStream('deflate-raw'))));
}
