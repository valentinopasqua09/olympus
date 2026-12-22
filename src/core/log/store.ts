// The log on the device. A batch is saved completely or not at all, and "saved" means written to disk.
import { parseEvent, type LogEvent } from './event.ts';

const DB_NAME = 'olympus-log';
const EVENTS = 'events';

export class StorageFullError extends Error {
  constructor() { super('This device has no space left. Your last entry is not saved yet.'); this.name = 'StorageFullError'; }
}

const isFull = (e: unknown) => e instanceof DOMException && e.name === 'QuotaExceededError';

export class EventStore {
  readonly #db: IDBDatabase;
  private constructor(db: IDBDatabase) { this.#db = db; }

  static open(): Promise<EventStore> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => { request.result.createObjectStore(EVENTS, { keyPath: 'id' }); };
      request.onerror = () => reject(isFull(request.error) ? new StorageFullError() : request.error);
      request.onsuccess = () => {
        // Another tab with a newer version must never be blocked by this one.
        request.result.onversionchange = () => request.result.close();
        resolve(new EventStore(request.result));
      };
    });
  }

  /** Resolves only once the whole batch is on disk. Saving the same event twice changes nothing. */
  append(events: readonly LogEvent[]): Promise<void> {
    if (!events.length) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const tx = this.#db.transaction(EVENTS, 'readwrite', { durability: 'strict' });
      const store = tx.objectStore(EVENTS);
      let failure: unknown = null;
      tx.oncomplete = () => resolve();
      tx.onabort = () => { const e = failure ?? tx.error; reject(isFull(e) ? new StorageFullError() : e); };
      try {
        for (const e of events) store.put(e).onerror = (x) => { failure ??= (x.target as IDBRequest).error; };
      } catch (e) { failure = e; tx.abort(); }
    });
  }

  /** `damaged` = entries that could not be understood. They are counted, left in place and never silently dropped. */
  load(): Promise<{ events: LogEvent[]; damaged: number }> {
    return new Promise((resolve, reject) => {
      const request = this.#db.transaction(EVENTS).objectStore(EVENTS).getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const events = (request.result as unknown[]).map(parseEvent).filter((e) => e !== null);
        resolve({ events, damaged: request.result.length - events.length });
      };
    });
  }

  close(): void { this.#db.close(); }
}

/** Asks the browser not to clear the data by itself. */
export const keepForever = async (): Promise<boolean> =>
  (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
