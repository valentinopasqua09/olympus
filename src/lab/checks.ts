// Step 1 technical checks: one real encrypted sync and one real push.
import { createSpace, deleteSpace, findSpace, pullMessages, pushMessages, replaceQueue, savePushSub, vapidPublicKey } from '../core/backend.ts';
import { deriveKeys, fromBase64Url, importNoteKey, open, seal, toBase64Url } from '../core/crypto.ts';
import { clearMembership, loadMembership, noteFromBox, saveMembership, type Membership, type NoteAccess } from '../core/keystore.ts';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => LETTERS[b % 32]).join('');

async function testSpace(): Promise<{ member: Membership; note: NoteAccess }> {
  const known = await loadMembership();
  const knownNote = await noteFromBox();
  if (known && knownNote) return { member: known, note: knownNote };
  if (known) { await deleteSpace(known); await clearMembership(); } // left by the first version of this test
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const passphrase = toBase64Url(crypto.getRandomValues(new Uint8Array(18)));
  const keys = await deriveKeys(passphrase, salt);
  const code = randomCode();
  const spaceId = await createSpace(code, toBase64Url(salt), keys.authToken);
  // Second device: only the code and the passphrase are known.
  const found = await findSpace(code);
  if (found?.id !== spaceId) throw new Error('The space was not found again.');
  const again = await deriveKeys(passphrase, fromBase64Url(found.salt));
  const member: Membership = {
    spaceId, code, deviceId: crypto.randomUUID(), authToken: again.authToken, dataKey: again.dataKey,
  };
  await saveMembership(member, again.noteKey);
  return { member, note: { spaceId, noteKey: again.noteKey } };
}

export async function checkSync(): Promise<void> {
  const { member } = await testSpace();
  const id = crypto.randomUUID();
  const secret = { hello: id };
  const body = await seal(member.dataKey, secret, `${member.spaceId}/${id}`);
  if (body.includes(id)) throw new Error('The message left the device unencrypted.');
  await pushMessages(member, [{ id, body }]);
  let after = 0;
  for (;;) {
    const page = await pullMessages(member, after);
    const mine = page.find((m) => m.id === id);
    if (mine) {
      const back = await open(member.dataKey, mine.body, `${member.spaceId}/${id}`);
      if (JSON.stringify(back) !== JSON.stringify(secret)) throw new Error('The message came back different.');
      return;
    }
    const last = page.at(-1);
    if (!last) throw new Error('The message did not come back.');
    after = last.seq;
  }
}

let vapid: string | null = null;
export async function preparePush(): Promise<void> { vapid = await vapidPublicKey(); }

/** Must be called directly from a tap. */
export async function schedulePush(): Promise<Date> {
  if (!('Notification' in window) || !('PushManager' in window)) {
    throw new Error('Notifications need the Home Screen app.');
  }
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications were refused.');
  vapid ??= await vapidPublicKey();
  if (!vapid) throw new Error('The sender is not ready yet. Try again in 1 minute.');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true, applicationServerKey: fromBase64Url(vapid),
  });
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('The browser gave an incomplete subscription.');
  const { member, note: access } = await testSpace();
  await savePushSub(member, { endpoint, p256dh: keys.p256dh, auth: keys.auth });
  const at = new Date(Date.now() + 60_000);
  const id = crypto.randomUUID();
  const note = { title: 'Zeus', body: 'I can reach you. The test worked.' };
  await replaceQueue(member, [{ id, send_at: at.toISOString(), body: await seal(await importNoteKey(access.noteKey), note, `${member.spaceId}/${id}`) }]);
  return at;
}
