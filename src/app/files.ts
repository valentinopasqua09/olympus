// The PDFs I attach. They stay on this device: the log only holds their names, and they never go anywhere.
const open = (): Promise<IDBDatabase> => new Promise((ok, no) => { const r = indexedDB.open('olympus-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open(); try { return await new Promise<T>((ok, no) => { const t = db.transaction('files', mode), r = ask(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error ?? r.error); }); } finally { db.close(); }
}
interface Kept { type: string; name: string; bytes: ArrayBuffer }
export async function keepFile(key: string, file: File): Promise<void> { const kept: Kept = { type: file.type || 'application/pdf', name: file.name, bytes: await file.arrayBuffer() }; await run('readwrite', (s) => s.put(kept, key)); }
export async function getFile(key: string): Promise<File | null> { const k = (await run('readonly', (s) => s.get(key))) as Kept | undefined; return k ? new File([k.bytes], k.name, { type: k.type }) : null; }
export async function dropFile(key: string): Promise<void> { await run('readwrite', (s) => s.delete(key)); }
/** Shows a file. An installed iPhone app cannot open one in a new window, so there it goes through the share sheet, which shows it too. */
export async function showFile(file: File): Promise<void> {
  const standalone = matchMedia('(display-mode: standalone)').matches, touch = matchMedia('(pointer: coarse)').matches;
  if (standalone && touch && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => undefined); return; }
  const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
/** Gives a text file to keep somewhere else. An installed iPhone app has no downloads: the share sheet takes its place. */
export async function giveFile(name: string, text: string, type = 'application/json'): Promise<void> {
  const file = new File([text], name, { type });
  if (matchMedia('(display-mode: standalone)').matches && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; /* refused: the usual way */ }
  const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
