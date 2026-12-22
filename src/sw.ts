// Service worker: the whole app offline, and notifications decrypted on the device.
import { open } from './core/crypto.ts';
import { loadMembership } from './core/keystore.ts';

declare const self: ServiceWorkerGlobalScope;
declare const __FILES__: string[];
declare const __VERSION__: string;

// Another app shares this web origin: only ever touch caches with our own prefix.
const PREFIX = 'olympus-app-';
const CACHE = PREFIX + __VERSION__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(__FILES__.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'update-now') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request.mode === 'navigate' ? self.registration.scope : request, { ignoreSearch: true, ignoreVary: true });
    return hit ?? fetch(request);
  })());
});

interface Note { title: string; body: string }

async function readNote(event: PushEvent): Promise<Note> {
  // iPhone removes the permission if a push shows nothing, so there is always something to show.
  const fallback = { title: 'Zeus', body: 'Something new is waiting for you.' };
  try {
    const { id, space, body } = event.data!.json() as { id: string; space: string; body: string };
    const member = await loadMembership();
    if (!member || member.spaceId !== space) return fallback;
    return await open(member.dataKey, body, `${space}/${id}`) as Note;
  } catch {
    return fallback;
  }
}

self.addEventListener('push', (event) => {
  event.waitUntil(readNote(event).then((n) => self.registration.showNotification(n.title, {
    body: n.body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
  })));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const ours = windows.find((w) => w.url.startsWith(self.registration.scope));
    await (ours ? ours.focus() : self.clients.openWindow(self.registration.scope));
  })());
});
