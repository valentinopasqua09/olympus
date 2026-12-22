// Service worker: the whole app offline, and notifications decrypted on the device.
import { loadMembership, noteFromBox, noteFromCache } from './core/keystore.ts';
import { errorName, limit, readNote } from './core/note.ts';

declare const self: ServiceWorkerGlobalScope;
declare const __FILES__: string[];
declare const __VERSION__: string;

// Another app shares this web origin: only ever touch caches with our own prefix.
const PREFIX = 'olympus-app-';
const CACHE = PREFIX + __VERSION__;

self.addEventListener('install', (event) => {
  // Step 1 only: the test page may update itself at once. The real app will ask first.
  void self.skipWaiting();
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

async function show(event: PushEvent): Promise<void> {
  let data: unknown = null;
  try { data = event.data?.json(); } catch { /* unreadable push: the fallback text is shown */ }
  const [{ note, trace }, key] = await Promise.all([
    readNote(data, [['box', noteFromBox], ['cache', noteFromCache]]),
    // Step 1 only: proves whether a locked iPhone can read a protected key.
    limit(loadMembership, 4_000).then((m) => (m ? 'ok' : 'empty'), errorName),
  ]);
  const report = [...trace, `key ${key}`].join(' · ');
  // iPhone removes the permission if a push shows nothing, so there is always something to show.
  await self.registration.showNotification(note?.title ?? 'Zeus', {
    body: `${note?.body ?? 'Something new is waiting for you.'}\n(${report})`,
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
  });
}

self.addEventListener('push', (event) => { event.waitUntil(show(event)); });

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const ours = windows.find((w) => w.url.startsWith(self.registration.scope));
    await (ours ? ours.focus() : self.clients.openWindow(self.registration.scope));
  })());
});
