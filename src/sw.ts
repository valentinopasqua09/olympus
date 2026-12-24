// Service worker: the whole app offline, notifications opened on the device, and updates that ask first and can be taken back.
import { noteFromBox, noteFromCache } from './core/keystore.ts';
import { readNote } from './core/note.ts';

declare const self: ServiceWorkerGlobalScope;
declare const __FILES__: string[];
declare const __VERSION__: string;

// Another app shares this web origin: only ever touch caches with our own prefix.
const PREFIX = 'olympus-app-', CACHE = PREFIX + __VERSION__, KEEP = 'olympus-keep', PLACE = 'versions';
/** `back`: I went back to the version before. */
interface Versions { current: string; previous: string | null; back: boolean }
const readVersions = async (): Promise<Versions | null> => { const hit = await (await caches.open(KEEP)).match(PLACE); return hit ? await hit.json() as Versions : null; };
const writeVersions = async (v: Versions): Promise<void> => { known = Promise.resolve(v); await (await caches.open(KEEP)).put(PLACE, new Response(JSON.stringify(v))); };
let known: Promise<Versions | null> = readVersions().catch(() => null);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await (await caches.open(CACHE)).addAll(__FILES__.map((f) => new Request(f, { cache: 'reload' })));
    // The first test page never asked anything: it is replaced at once. From then on, a new version waits for my yes.
    if (!await readVersions()) await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = await readVersions(), now: Versions = old?.current === __VERSION__ ? old : { current: __VERSION__, previous: (old?.back ? old.previous : old?.current) ?? null, back: false };
    await writeVersions(now);
    // The version before stays complete, so that going back also works without internet.
    for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== PREFIX + now.current && name !== PREFIX + now.previous) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (event) => {
  const reply = event.ports[0], say = (x: unknown): void => reply?.postMessage(x);
  if (event.data === 'update-now') event.waitUntil(self.skipWaiting());
  else if (event.data === 'versions') event.waitUntil(known.then((v) => say(v)));
  else if (event.data === 'go-back' || event.data === 'go-on') event.waitUntil((async () => {
    const v = await known, back = event.data === 'go-back'; if (!v || (back && !(v.previous && await caches.has(PREFIX + v.previous)))) { say(null); return; }
    const next = { ...v, back }; await writeVersions(next); say(next);
  })());
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const v = await known, cache = await caches.open(v?.back && v.previous ? PREFIX + v.previous : CACHE);
    const hit = await cache.match(request.mode === 'navigate' ? self.registration.scope : request, { ignoreSearch: true, ignoreVary: true });
    return hit ?? fetch(request);
  })());
});

async function show(event: PushEvent): Promise<void> {
  let data: unknown = null;
  try { data = event.data?.json(); } catch { /* unreadable push: the fallback text is shown */ }
  const { note } = await readNote(data, [['box', noteFromBox], ['cache', noteFromCache]]), id = (data as { id?: string } | null)?.id;
  // iPhone removes the permission if a push shows nothing, so there is always something to show.
  await self.registration.showNotification(note?.title ?? 'Zeus', {
    body: note?.body ?? 'Something new is waiting for you.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { to: note?.to ?? '#/inbox' },
    // Sent twice by the server: shown once.
    ...(id ? { tag: id } : {}),
  });
}
self.addEventListener('push', (event) => { event.waitUntil(show(event)); });
self.addEventListener('notificationclick', (event) => {
  event.notification.close(); const { to } = (event.notification.data ?? {}) as { to?: string }, place = typeof to === 'string' && /^#\/[a-z/-]*$/.test(to) ? to : '#/inbox';
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), ours = windows.find((w) => w.url.startsWith(self.registration.scope));
    if (ours) { ours.postMessage({ go: place }); await ours.focus(); } else await self.clients.openWindow(self.registration.scope + place);
  })());
});
