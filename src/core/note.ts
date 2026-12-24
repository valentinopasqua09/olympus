// Opens an encrypted notification, even when part of the device storage cannot be read.
import { importNoteKey, open } from './crypto.ts';
import type { NoteAccess } from './keystore.ts';

export interface Note { title: string; body: string; /** The screen it opens. */ to?: string }
export type Source = [name: string, read: () => Promise<NoteAccess | undefined>];

/** A locked phone may leave a read hanging for ever. A push must never wait for it. */
export function limit<T>(work: () => Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new DOMException('Too slow', 'Timeout')), ms);
    Promise.resolve().then(work).then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export const errorName = (e: unknown): string => (e instanceof Error || e instanceof DOMException ? e.name : 'unknown');

/** Tries every source at once and keeps the first that opens the message. `trace` says how each one went. */
export async function readNote(data: unknown, sources: Source[], ms = 4_000): Promise<{ note: Note | null; trace: string[] }> {
  const push = (data ?? {}) as { id?: string; space?: string; body?: string };
  const tries = await Promise.all(sources.map(async ([name, read]) => {
    try {
      const access = await limit(read, ms);
      if (!access) return { trace: `${name} empty` };
      if (access.spaceId !== push.space) return { trace: `${name} other-space` };
      const note = await open(await importNoteKey(access.noteKey), push.body ?? '', `${push.space}/${push.id}`) as Note;
      return { trace: `${name} ok`, note };
    } catch (e) {
      return { trace: `${name} ${errorName(e)}` };
    }
  }));
  return { note: tries.find((t) => t.note)?.note ?? null, trace: tries.map((t) => t.trace) };
}
