// Small IndexedDB box shared by the app and the service worker. Keys inside are non-extractable.
export interface Membership {
  spaceId: string;
  code: string;
  deviceId: string;
  authToken: string;
  dataKey: CryptoKey;
}

const DB_NAME = 'olympus-keys';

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

export const loadMembership = (): Promise<Membership | undefined> =>
  run('readonly', (s) => s.get('space') as IDBRequest<Membership | undefined>);
export const saveMembership = (m: Membership): Promise<unknown> => run('readwrite', (s) => s.put(m, 'space'));
export const clearMembership = (): Promise<unknown> => run('readwrite', (s) => s.delete('space'));
