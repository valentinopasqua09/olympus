// The way from the server to this device. The server only knows an address to knock at; the words stay locked.
import { dropPushSub, savePushSub, vapidPublicKey } from '../core/backend.ts';
import { fromBase64Url, toBase64Url } from '../core/crypto.ts';
import type { Membership } from '../core/keystore.ts';

export type CallState = 'yes' | 'no' | 'ask' | 'install' | 'never';
const KEEP = 'olympus/calls';
const read = (): { endpoint: string; space: string } | null => { try { return JSON.parse(localStorage.getItem(KEEP) ?? 'null') as { endpoint: string; space: string } | null; } catch { return null; } };
const write = (v: { endpoint: string; space: string } | null): void => { try { if (v) localStorage.setItem(KEEP, JSON.stringify(v)); else localStorage.removeItem(KEEP); } catch { /* asked again next time */ } };
/** What this device can do about calls. An iPhone only allows them for an app on the Home Screen. */
export function callState(): CallState {
  const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (iphone && !installed) return 'install'; if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) return 'never'; return ({ granted: 'yes', denied: 'no', default: 'ask' } as const)[Notification.permission];
}
/** I had said yes on this device. */
export const wasOn = (): boolean => read() !== null;
/** Only after a tap: the browser refuses otherwise. */
export async function askCalls(): Promise<CallState> { try { await Notification.requestPermission(); } catch { /* old browser */ } return callState(); }
/** Keeps the address on the server right. An iPhone can change it, or forget it, without a word. */
export async function keepCalls(space: Membership): Promise<void> {
  const old = read(), state = callState();
  if (state !== 'yes') { if (old && old.space === space.spaceId && old.endpoint) { await dropPushSub(space); write({ endpoint: '', space: space.spaceId }); /* remembered: I had said yes */ } return; }
  if (!('PushManager' in window)) return;
  const reg = await navigator.serviceWorker.ready, key = await vapidPublicKey(); if (!key) return;
  let sub = await reg.pushManager.getSubscription();
  // Another key: made for a server that no longer exists.
  if (sub?.options.applicationServerKey && toBase64Url(new Uint8Array(sub.options.applicationServerKey)) !== key) { await sub.unsubscribe(); sub = null; }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(key) });
  if (old?.endpoint === sub.endpoint && old.space === space.spaceId) return;
  const { keys } = sub.toJSON(); if (!keys?.p256dh || !keys.auth) return;
  await savePushSub(space, { endpoint: sub.endpoint, p256dh: keys.p256dh, auth: keys.auth }); write({ endpoint: sub.endpoint, space: space.spaceId });
}
export const forgetCalls = (): void => write(null);
