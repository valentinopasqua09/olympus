import { beforeAll, describe, expect, it } from 'vitest';
import { deriveKeys, importNoteKey, open, seal, type SpaceKeys } from '../../src/core/crypto.ts';
import { readNote, type Source } from '../../src/core/note.ts';

const space = 'space-1';
const wanted = { title: 'Zeus', body: 'Physics, 45 min: exam in 4 days.' };
let keys: SpaceKeys;
let data: { id: string; space: string; body: string };
let good: Source;
beforeAll(async () => {
  keys = await deriveKeys('a passphrase', new Uint8Array(16));
  data = { id: 'n1', space, body: await seal(await importNoteKey(keys.noteKey), wanted, `${space}/n1`) };
  good = ['good', async () => ({ spaceId: space, noteKey: keys.noteKey })];
});
const locked: Source = ['locked', () => Promise.reject(new DOMException('locked', 'DataCloneError'))];
const hanging: Source = ['hanging', () => new Promise(() => undefined)];
const crashing: Source = ['crashing', () => { throw new ReferenceError('indexedDB is not defined'); }];

describe('notification on a locked phone', () => {
  it('is readable as long as one copy of the key is readable', async () => {
    for (const broken of [locked, hanging, crashing]) {
      expect((await readNote(data, [broken, good], 50)).note).toEqual(wanted);
      expect((await readNote(data, [good, broken], 50)).note).toEqual(wanted);
    }
  });
  it('never crashes or hangs, and says what went wrong', async () => {
    expect(await readNote(data, [locked, hanging, crashing, ['none', async () => undefined]], 50))
      .toEqual({ note: null, trace: ['locked DataCloneError', 'hanging Timeout', 'crashing ReferenceError', 'none empty'] });
    for (const bad of [null, undefined, 'text', {}, { ...data, id: 'n2' }, { ...data, body: 'v1.x' }, { ...data, space: 'other' }]) {
      expect((await readNote(bad, [good], 50)).note).toBeNull();
    }
  });
  it('uses a key that cannot open synced data', async () => {
    const synced = await seal(keys.dataKey, 'my day', 'c');
    await expect(open(await importNoteKey(keys.noteKey), synced, 'c')).rejects.toThrow();
  });
});
