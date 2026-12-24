// The link between my devices. The secret words stay here: only keys made from them are kept, and the server never sees either.
import { deriveKeys, toBase64Url } from '../core/crypto.ts';
import { deviceId } from '../core/device.ts';
import { tidy } from '../core/secret.ts';
import { loadMembership, saveMembership, type Membership } from '../core/keystore.ts';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => LETTERS[b % 32]).join('');
export interface Link { /** What a second device asks for, with the secret words. */ code: string; /** The server knows this space. False: it is created as soon as there is internet. */ online: boolean }
const seen = (m: Membership): Link => ({ code: `${m.code.slice(0, 5)}-${m.code.slice(5)}`, online: m.spaceId !== '' });
export async function linkOf(): Promise<Link | null> { const m = await loadMembership(); return m ? seen(m) : null; }
/** Works without internet: the keys are ready, the space is created later. A link that exists is never replaced. */
export async function prepareLink(secret: string): Promise<Link> {
  const old = await loadMembership(); if (old) return seen(old);
  const salt = crypto.getRandomValues(new Uint8Array(16)), keys = await deriveKeys(tidy(secret), salt), m: Membership = { spaceId: '', salt: toBase64Url(salt), code: newCode(), deviceId: deviceId(), authToken: keys.authToken, dataKey: keys.dataKey };
  await saveMembership(m, keys.noteKey); return seen(m);
}
