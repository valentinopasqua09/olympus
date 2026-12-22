// One readable file with the whole log. Restoring adds what is missing and never deletes anything.
import { parseEvent, type LogEvent } from './event.ts';

const APP = 'olympus-backup';
const FORMAT = 1;

export class BackupError extends Error {
  readonly reason: 'unreadable' | 'not-olympus' | 'newer-app' | 'incomplete';
  constructor(reason: BackupError['reason'], message: string) { super(message); this.name = 'BackupError'; this.reason = reason; }
}

export function writeBackup(events: Iterable<LogEvent>, now: number): string {
  const list = [...events].sort((a, b) => (a.id < b.id ? -1 : 1));
  return JSON.stringify({ app: APP, format: FORMAT, createdAt: now, count: list.length, events: list });
}

export function readBackup(text: string): { events: LogEvent[]; damaged: number; createdAt: number } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new BackupError('unreadable', 'This file is damaged. Nothing was changed.'); }
  const file = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  if (file.app !== APP || !Array.isArray(file.events)) throw new BackupError('not-olympus', 'This is not an Olympus backup. Nothing was changed.');
  if (typeof file.format !== 'number' || file.format > FORMAT) throw new BackupError('newer-app', 'This backup comes from a newer Olympus. Update the app first.');
  if (file.count !== file.events.length) throw new BackupError('incomplete', 'Part of this backup is missing. Nothing was changed.');
  const events = file.events.map(parseEvent).filter((e) => e !== null);
  return { events, damaged: file.events.length - events.length, createdAt: typeof file.createdAt === 'number' ? file.createdAt : 0 };
}
