import { describe, expect, it } from 'vitest';
import { BackupError, readBackup, writeBackup } from '../../src/core/log/backup.ts';
import { createEvent, type LogEvent } from '../../src/core/log/event.ts';
import { LogState } from '../../src/core/log/state.ts';

const log = new LogState();
for (let i = 0; i < 200; i++) log.apply(createEvent({ id: `e${i}`, now: i, tz: 'UTC', deviceId: 'mac', seen: log.seen }, 'task', 1, `t${i % 30}`, { [`f${i % 7}`]: i, note: 'été 🌿 "quote"' }));
const text = writeBackup(log.events(), 123);
const reason = (t: string) => { try { readBackup(t); return 'accepted'; } catch (e) { return (e as BackupError).reason; } };

describe('backup file', () => {
  it('restores exactly the same data on an empty device', () => {
    const fresh = new LogState();
    const { events, damaged, createdAt } = readBackup(text);
    fresh.applyAll(events);
    expect([fresh.fingerprint(), damaged, createdAt]).toEqual([log.fingerprint(), 0, 123]);
  });
  it('restoring an old backup never removes newer entries', () => {
    const now = new LogState();
    now.applyAll(log.events());
    now.apply(createEvent({ id: 'new', now: 999, tz: 'UTC', deviceId: 'mac', seen: now.seen }, 'task', 1, 't1', { f1: 'newest' }));
    const before = now.fingerprint();
    expect(now.applyAll(readBackup(text).events)).toBe(0);
    expect(now.fingerprint()).toBe(before);
  });
  it('refuses wrong files with a clear reason, wherever the file is cut', () => {
    for (let cut = 0; cut < text.length; cut += 997) expect(reason(text.slice(0, cut))).toBe('unreadable');
    const file = JSON.parse(text) as { events: LogEvent[] };
    expect(['{}', 'null', '[]', '{"app":"other","events":[]}'].map(reason)).toEqual(Array(4).fill('not-olympus'));
    expect(reason(JSON.stringify({ ...file, format: 2 }))).toBe('newer-app');
    expect(reason(JSON.stringify({ ...file, events: file.events.slice(1) }))).toBe('incomplete');
  });
  it('counts damaged entries and keeps the good ones', () => {
    const file = JSON.parse(text) as { events: unknown[] };
    file.events[3] = { id: 'broken' };
    const { events, damaged } = readBackup(JSON.stringify(file));
    expect([events.length, damaged]).toEqual([199, 1]);
  });
});
