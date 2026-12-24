// Small IndexedDB box shared by the app and the service worker.
import { fromBase64Url, toBase64Url, type Bytes } from './crypto.ts';

export interface Membership {
  /** 1: made by the app, with my secret words. Missing: left by the first test page. */
  app?: 1;
  /** Empty: chosen on this device, not created on the server yet. */
  spaceId: string;
  /** Not secret: with the secret words, it gives the keys. */
  salt?: string;
  code: string;
  deviceId: string;
  authToken: string;
  /** Non-extractable. On iPhone it can only be read while the phone is unlocked. */
  dataKey: CryptoKey;
}
export interface NoteAccess { spaceId: string; noteKey: Bytes }

const DB_NAME = 'olympus-keys';
const NOTE_CACHE = 'olympus-note';
const NOTE_URL = 'note-access';

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DB_NAME, 1);
    opening.onupgradeneeded = () => { opening.result.createObjectStore('box'); };
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction('box', mode);
      const request = work(tx.objectStore('box'));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

/** `undefined` can also mean "the iPhone is locked" (seen on a real device): never erase or recreate because of it. */
export const loadMembership = (): Promise<Membership | undefined> =>
  run('readonly', (s) => s.get('space') as IDBRequest<Membership | undefined>);

/** The notification key has its own record: a locked iPhone cannot read a record that holds a CryptoKey. */
export async function saveMembership(m: Membership, noteKey: Bytes): Promise<void> {
  await run('readwrite', (s) => s.put(m, 'space'));
  await run('readwrite', (s) => s.put({ spaceId: m.spaceId, noteKey } satisfies NoteAccess, 'note'));
  // Second copy: some iPhones wake the service worker without IndexedDB.
  const copy = JSON.stringify({ spaceId: m.spaceId, noteKey: toBase64Url(noteKey) });
  await (await caches.open(NOTE_CACHE)).put(NOTE_URL, new Response(copy));
}

export const noteFromBox = (): Promise<NoteAccess | undefined> =>
  run('readonly', (s) => s.get('note') as IDBRequest<NoteAccess | undefined>);

/** Whichever copy can be read. */
export const loadNote = async (): Promise<NoteAccess | undefined> => (await noteFromBox().catch(() => undefined)) ?? noteFromCache().catch(() => undefined);

export async function noteFromCache(): Promise<NoteAccess | undefined> {
  const hit = await (await caches.open(NOTE_CACHE)).match(NOTE_URL);
  if (!hit) return undefined;
  const { spaceId, noteKey } = await hit.json() as { spaceId: string; noteKey: string };
  return { spaceId, noteKey: fromBase64Url(noteKey) };
}

export async function clearMembership(): Promise<void> {
  await run('readwrite', (s) => s.clear());
  await caches.delete(NOTE_CACHE);
}
