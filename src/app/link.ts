// The link between my devices. The secret words stay here: only keys made from them are kept, and the server never sees either.
import { createSpace, deleteSpace, dropPushSub, findSpace, pullMessages, BackendError } from '../core/backend.ts';
import { deriveKeys, fromBase64Url, toBase64Url } from '../core/crypto.ts';
import { deviceId } from '../core/device.ts';
import { tidy } from '../core/secret.ts';
import { clearMembership, loadMembership, loadNote, saveMembership, type Membership } from '../core/keystore.ts';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => LETTERS[b % 32]).join('');
/** What I typed, as the server knows it. */
export const readCode = (typed: string): string | null => { const c = typed.toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z2-9]{10}$/.test(c) && !/[IO]/.test(c) ? c : null; };
export interface Link { /** What a second device asks for, with the secret words. */ code: string; /** The server knows this space. False: it is created as soon as there is internet. */ online: boolean }
const seen = (m: Membership): Link => ({ code: `${m.code.slice(0, 5)}-${m.code.slice(5)}`, online: m.spaceId !== '' });
/** The first test page of December 2026 left a key without any secret words behind it: no other device could ever join it. */
const mine = (m: Membership | undefined): m is Membership => Boolean(m && m.app === 1);
export async function membership(): Promise<Membership | null> { const m = await loadMembership(); return mine(m) ? m : null; }
export async function linkOf(): Promise<Link | null> { const m = await membership(); return m ? seen(m) : null; }
/** Works without internet: the keys are ready, the space is created later. A link that exists is never replaced. */
export async function prepareLink(secret: string): Promise<Link> {
  const old = await membership(); if (old) return seen(old);
  const salt = crypto.getRandomValues(new Uint8Array(16)), keys = await deriveKeys(tidy(secret), salt), m: Membership = { app: 1, spaceId: '', salt: toBase64Url(salt), code: newCode(), deviceId: deviceId(), authToken: keys.authToken, dataKey: keys.dataKey };
  await saveMembership(m, keys.noteKey); return seen(m);
}
/** Creates the space on the server if it is still missing. If the answer was lost the first time, the same space is found again. */
export async function finishLink(m: Membership): Promise<Membership> {
  if (m.spaceId) return m; const salt = m.salt ?? '', note = await loadNote(); if (!note) throw new Error('The key of the notifications cannot be read.');
  let spaceId: string;
  try { spaceId = await createSpace(m.code, salt, m.authToken); } catch (e) { if (!(e instanceof BackendError) || e.kind !== 'server') throw e; const there = await findSpace(m.code); if (!there || there.salt !== salt) throw e; spaceId = there.id; }
  const done = { ...m, spaceId }; await saveMembership(done, note.noteKey); return done;
}
export type JoinError = 'code' | 'unknown' | 'words' | 'offline' | 'server';
/** My other device: the code, then the secret words. Nothing is changed here until both are right. */
export async function joinLink(code: string, secret: string): Promise<{ ok: true; member: Membership } | { ok: false; why: JoinError }> {
  const c = readCode(code); if (!c) return { ok: false, why: 'code' };
  try {
    const space = await findSpace(c); if (!space) return { ok: false, why: 'unknown' };
    const keys = await deriveKeys(tidy(secret), fromBase64Url(space.salt)), member: Membership = { app: 1, spaceId: space.id, salt: space.salt, code: c, deviceId: deviceId(), authToken: keys.authToken, dataKey: keys.dataKey };
    await pullMessages(member, Number.MAX_SAFE_INTEGER); // asks for nothing: only checks the words
    await saveMembership(member, keys.noteKey); return { ok: true, member };
  } catch (e) { if (e instanceof BackendError) return { ok: false, why: e.kind === 'wrong_passphrase' ? 'words' : e.kind === 'offline' ? 'offline' : 'server' }; throw e; }
}
/** This device stops. My days stay here, and on the other devices. */
export async function leaveLink(): Promise<void> { const m = await membership(); if (m?.spaceId) await dropPushSub(m).catch(() => undefined); await clearMembership(); }
/** Erases what the server holds. My days stay on my devices. */
export async function eraseLink(): Promise<void> { const m = await membership(); if (m?.spaceId) await deleteSpace(m); await clearMembership(); }
