import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { deriveKeys, fromBase64Url, open, seal, toBase64Url, WrongPassphraseError, type SpaceKeys } from '../../src/core/crypto.ts';

const salt = new Uint8Array(16).fill(7);
let a: SpaceKeys;
let wrong: SpaceKeys;
beforeAll(async () => { [a, wrong] = await Promise.all([deriveKeys('olive sky été', salt), deriveKeys('olive sky ete', salt)]); });

describe('encryption', () => {
  it('gives the same keys on two devices, whatever the accent encoding', async () => {
    const b = await deriveKeys('olive sky été'.normalize('NFD'), salt);
    expect(b.authToken).toBe(a.authToken);
    expect(await open(b.dataKey, await seal(a.dataKey, { x: 1 }, 'c'), 'c')).toEqual({ x: 1 });
  });
  it('round-trips any value', () => fc.assert(fc.asyncProperty(fc.jsonValue(), fc.string(), async (value, context) => {
    const expected = JSON.parse(JSON.stringify(value));
    expect(await open(a.dataKey, await seal(a.dataKey, value, context), context)).toEqual(expected);
  }), { numRuns: 200 }));
  it('refuses a wrong passphrase, a moved message and a changed message', async () => {
    const s = await seal(a.dataKey, 'secret', 'space/1');
    await expect(open(wrong.dataKey, s, 'space/1')).rejects.toBeInstanceOf(WrongPassphraseError);
    await expect(open(a.dataKey, s, 'space/2')).rejects.toBeInstanceOf(WrongPassphraseError);
    const [v, iv, data] = s.split('.') as [string, string, string];
    const bytes = fromBase64Url(data); bytes[0]! ^= 1;
    await expect(open(a.dataKey, `${v}.${iv}.${toBase64Url(bytes)}`, 'space/1')).rejects.toBeInstanceOf(WrongPassphraseError);
  });
  it('never reuses an IV and never exposes the key', async () => {
    const all = await Promise.all(Array.from({ length: 500 }, () => seal(a.dataKey, 1, '')));
    expect(new Set(all.map((s) => s.split('.')[1])).size).toBe(500);
    expect(a.dataKey.extractable).toBe(false);
    expect(wrong.authToken).not.toBe(a.authToken);
  });
});
