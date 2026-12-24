import { describe, expect, it } from 'vitest';
import { echo, type Tap } from '../../src/ui/tap.ts';

const tap = (at: number, x = 100, y = 100, what: unknown = 'a'): Tap => ({ at, spot: { x, y }, what }), key = (at: number, what: unknown): Tap => ({ at, spot: null, what });
describe('a nervous finger', () => {
  it('two taps on one spot count once', () => {
    expect(echo(null, tap(0))).toBe(false); expect(echo(tap(1000), tap(1120))).toBe(true); expect(echo(tap(1000), tap(1120, 110, 95))).toBe(true);
    // Something else has just appeared under the finger: the second tap was not for it.
    expect(echo(tap(1000), tap(1120, 100, 100, 'b'))).toBe(true);
  });
  it('two real taps are two taps', () => {
    expect(echo(tap(1000), tap(1400))).toBe(false); expect(echo(tap(1000), tap(1100, 160))).toBe(false); expect(echo(tap(1000), tap(1100, 100, 140))).toBe(false);
  });
  it('from the keyboard, only the same button counts', () => {
    expect(echo(key(1000, 'a'), key(1100, 'a'))).toBe(true); expect(echo(key(1000, 'a'), key(1100, 'b'))).toBe(false); expect(echo(key(1000, null), key(1100, null))).toBe(false); expect(echo(tap(1000), key(1100, 'a'))).toBe(true);
  });
});
