// What this device already exchanged. It lives next to the log, never inside: losing it only means sending the same things again, which changes nothing.
const DB_NAME = 'olympus-sync';
export interface Meta { /** The space these marks are about. */ space: string; /** Goes up after each exchange: another tab with an older number reads its marks again. */ turn: number; cursor: number; /** Days written on two devices, to read again as one. */ touched: string[]; /** The last time everything was exchanged. */ last: number | null; /** What is planned to ring, as the server knows it. */ queue: { mark: string; count: number; until: number } | null }
export const FRESH = (space: string): Meta => ({ space, turn: 0, cursor: 0, touched: [], last: null, queue: null });
export interface Marks { /** The number of the last exchange. */ peek(): Promise<number>; load(): Promise<{ meta: Meta; sent: Set<string> }>; sent(ids: readonly string[]): Promise<void>; meta(m: Meta): Promise<void>; clear(m: Meta): Promise<void> }

export class MarkStore implements Marks {
  readonly #db: IDBDatabase;
  private constructor(db: IDBDatabase) { this.#db = db; }
  static open(): Promise<MarkStore> {
    return new Promise((ok, no) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('sent'); r.result.createObjectStore('meta'); };
      r.onerror = () => no(r.error); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(new MarkStore(r.result)); };
    });
  }
  #write(work: (t: IDBTransaction) => void): Promise<void> { return new Promise((ok, no) => { const t = this.#db.transaction(['sent', 'meta'], 'readwrite'); t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error); work(t); }); }
  load(): Promise<{ meta: Meta; sent: Set<string> }> {
    return new Promise((ok, no) => { const t = this.#db.transaction(['sent', 'meta']), ids = t.objectStore('sent').getAllKeys(), meta = t.objectStore('meta').get('meta'); t.onerror = t.onabort = () => no(t.error); t.oncomplete = () => ok({ meta: { ...FRESH(''), ...(meta.result as Meta | undefined) }, sent: new Set(ids.result as string[]) }); });
  }
  peek(): Promise<number> { return new Promise((ok, no) => { const r = this.#db.transaction('meta').objectStore('meta').get('meta'); r.onerror = () => no(r.error); r.onsuccess = () => ok((r.result as Meta | undefined)?.turn ?? 0); }); }
  sent(ids: readonly string[]): Promise<void> { return this.#write((t) => { const s = t.objectStore('sent'); for (const id of ids) s.put(1, id); }); }
  meta(m: Meta): Promise<void> { return this.#write((t) => { t.objectStore('meta').put(m, 'meta'); }); }
  clear(m: Meta): Promise<void> { return this.#write((t) => { t.objectStore('sent').clear(); t.objectStore('meta').put(m, 'meta'); }); }
}
/** For the tests, and for a browser that refuses the real one. */
export class MarkBox implements Marks {
  #meta = FRESH(''); #sent = new Set<string>();
  async load(): Promise<{ meta: Meta; sent: Set<string> }> { return { meta: { ...this.#meta }, sent: new Set(this.#sent) }; }
  async peek(): Promise<number> { return this.#meta.turn; }
  async sent(ids: readonly string[]): Promise<void> { for (const id of ids) this.#sent.add(id); }
  async meta(m: Meta): Promise<void> { this.#meta = { ...m }; }
  async clear(m: Meta): Promise<void> { this.#sent.clear(); this.#meta = { ...m }; }
}
