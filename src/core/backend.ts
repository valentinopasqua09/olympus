// The only file allowed to use the network.
import { BACKEND_KEY, BACKEND_URL } from '../config.ts';

export class BackendError extends Error {
  readonly kind: 'offline' | 'wrong_passphrase' | 'spaces_full' | 'server';
  constructor(kind: BackendError['kind'], message: string) {
    super(message);
    this.name = 'BackendError';
    this.kind = kind;
  }
}

export interface QueueItem { id: string; send_at: string; body: string }
export interface SealedMessage { id: string; body: string }
interface Access { spaceId: string; authToken: string }

async function rpc<T>(name: string, args: Record<string, unknown> = {}, ms = 15_000): Promise<T> {
  let response: Response, text: string;
  try {
    response = await fetch(`${BACKEND_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: BACKEND_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(ms),
      cache: 'no-store',
    });
    text = await response.text(); // the connection can also stop in the middle of the answer
  } catch {
    throw new BackendError('offline', 'The sync server cannot be reached.');
  }
  if (response.ok) {
    // The login page of a station or a hotel also answers "OK".
    try { return (text ? JSON.parse(text) : undefined) as T; } catch { throw new BackendError('offline', 'Something else answered in the place of the sync server.'); }
  }
  if (text.includes('wrong_passphrase')) throw new BackendError('wrong_passphrase', 'Wrong passphrase.');
  if (text.includes('spaces_full')) throw new BackendError('spaces_full', 'No free sync space.');
  throw new BackendError('server', `Sync server error ${response.status}.`);
}

const access = (a: Access) => ({ p_space: a.spaceId, p_token: a.authToken });

export const createSpace = (code: string, salt: string, token: string) =>
  rpc<string>('create_space', { p_code: code, p_salt: salt, p_token: token });
export const findSpace = async (code: string) =>
  (await rpc<{ id: string; salt: string }[]>('find_space', { p_code: code }))[0];
export const deleteSpace = (a: Access) => rpc<void>('delete_space', access(a));
export const pushMessages = (a: Access, items: SealedMessage[]) =>
  rpc<number>('push_messages', { ...access(a), p_items: items }, 60_000);
export const pullMessages = (a: Access, after: number) =>
  rpc<(SealedMessage & { seq: number })[]>('pull_messages', { ...access(a), p_after: after }, 60_000);
export const vapidPublicKey = () => rpc<string | null>('vapid_public_key');
export const replaceQueue = (a: Access, items: QueueItem[]) =>
  rpc<void>('replace_queue', { ...access(a), p_items: items });
export const savePushSub = (a: Access & { deviceId: string }, s: { endpoint: string; p256dh: string; auth: string }) =>
  rpc<void>('save_push_sub', { ...access(a), p_device: a.deviceId, p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth });
export const dropPushSub = (a: Access & { deviceId: string }) =>
  rpc<void>('delete_push_sub', { ...access(a), p_device: a.deviceId });
