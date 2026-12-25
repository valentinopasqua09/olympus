// What the app says about itself, and what repairs it. The rules are here, without any browser, so each one has its test.
import { daysBetween, type Day } from '../core/day.ts';
import type { CallState } from './push.ts';
import type { SyncState } from './sync.ts';
import type { HealthView } from './views/health.ts';

export type Fix = 'repair' | 'again' | 'copy' | 'calls' | 'words' | 'update' | 'retry' | 'join';
/** `fine`: nothing to do. `note`: good to know. `bad`: a red dot. */
export interface Check { id: 'data' | 'values' | 'sync' | 'copy' | 'calls' | 'version'; state: 'fine' | 'note' | 'bad'; title: string; text: string; fix?: { do: Fix; text: string } }
export interface Facts {
  health: HealthView; /** Entries on the disk that cannot be read. */ damaged: number; /** The most entries this device ever had. */ most: number;
  sync: SyncState; now: number; call: CallState; /** I had said yes to the calls on this device. */ wasOn: boolean; newer: boolean; back: boolean;
}
const DAY = 86_400_000, days = (n: number): string => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`), things = (n: number): string => `${n} ${n === 1 ? 'entry' : 'entries'}`;
export function checksOf(f: Facts): Check[] {
  const { health: h, sync: s } = f, lost = Math.max(0, f.most - h.size), since = s.last === null ? null : Math.floor((f.now - s.last) / DAY), linked = s.link !== null, safe = linked && since !== null && since < 4 && !['words', 'broken', 'spaces'].includes(s.trouble ?? ''), out: Check[] = [];
  // 1. My data is whole.
  out.push(f.damaged ? { id: 'data', state: 'bad', title: `${things(f.damaged)} cannot be read`, text: 'The rest is fine. I can look for them in the last copy and on your other devices.', fix: { do: 'again', text: 'Repair' } }
    : lost ? { id: 'data', state: 'bad', title: `${things(lost)} disappeared`, text: 'This browser may have cleaned its storage. I can look for them in the last copy and on your other devices.', fix: { do: 'again', text: 'Look for them' } }
      : { id: 'data', state: 'fine', title: 'Your data is whole', text: `${things(h.size)}, ${h.told} ${h.told === 1 ? 'day' : 'days'} told.` });
  // 2. No impossible value. With entries missing, their neighbours look impossible too: the entries come back first, and a "normal" value never replaces a real one.
  out.push(h.strange.length && (f.damaged || lost) ? { id: 'values', state: 'note', title: 'Some values wait', text: 'They belong to the missing entries. Bring those back first.' } : h.strange.length ? { id: 'values', state: 'bad', title: `${h.strange.length === 1 ? 'One value is' : `${h.strange.length} values are`} impossible`, text: 'They are hidden, so they change nothing. I can put a normal value back.', fix: { do: 'repair', text: 'Repair' } } : { id: 'values', state: 'fine', title: 'Every value makes sense', text: 'Checked one by one.' });
  // 3. My devices.
  out.push(!linked ? { id: 'sync', state: 'note', title: 'This device is alone', text: 'With secret words, your phone and your Mac show the same thing.', fix: { do: 'words', text: 'Link my devices' } }
    : s.trouble === 'words' ? { id: 'sync', state: 'bad', title: 'The link no longer opens', text: 'The space on the server was erased, or made again with other words. Your days are safe here. Link this device again.', fix: { do: 'join', text: 'Link again' } }
      : s.trouble === 'spaces' ? { id: 'sync', state: 'bad', title: 'No room on the server', text: 'All the spaces are taken. Everything stays on this device.', fix: { do: 'retry', text: 'Try again' } }
        : s.trouble === 'full' ? { id: 'sync', state: 'bad', title: 'This device is full', text: 'What comes from your other device cannot be saved. Free some space.', fix: { do: 'retry', text: 'Try again' } }
          : s.trouble === 'newer' ? { id: 'sync', state: 'bad', title: 'Your other device is newer', text: 'It writes things this version cannot read yet. Update this one: nothing is lost.', fix: { do: 'update', text: 'Update' } }
            : s.trouble && (since === null || since >= 3) ? { id: 'sync', state: 'bad', title: since === null ? 'Your devices never met' : `Last exchange ${days(since)}`, text: `${s.trouble === 'offline' ? 'There was no internet.' : 'The server does not answer.'} ${s.waiting ? `${things(s.waiting)} wait here, safe.` : 'Nothing waits.'}`, fix: { do: 'retry', text: 'Try again' } }
              : s.trouble ? { id: 'sync', state: 'note', title: s.trouble === 'offline' ? 'No internet for now' : 'The server is resting', text: s.waiting ? `${things(s.waiting)} will leave by themselves.` : 'Everything is already exchanged.', fix: { do: 'retry', text: 'Try again' } }
                : { id: 'sync', state: 'fine', title: 'Your devices are linked', text: s.waiting ? `${things(s.waiting)} on the way.` : since === null ? 'First exchange soon.' : 'Everything is exchanged.' });
  // 4. A copy somewhere else.
  const old = h.lastBackup === null ? null : daysBetween(h.lastBackup as Day, h.today);
  out.push(safe || h.told < 7 ? { id: 'copy', state: 'fine', title: safe ? 'Your life exists twice' : 'No copy needed yet', text: old === null ? (safe ? 'Here, and locked on the server.' : 'I will remind you after a week.') : `Last file: ${days(old)}.` }
    : old === null || old > 30 ? { id: 'copy', state: 'bad', title: old === null ? 'No copy of your life' : `Your copy is ${old} days old`, text: 'If this device breaks, all is lost. One tap makes a copy.', fix: { do: 'copy', text: 'Save a copy' } } : { id: 'copy', state: 'fine', title: 'You have a copy', text: `Last file: ${days(old)}.` });
  // 5. What will ring.
  const enough = s.queue !== null && s.queue.until > f.now + DAY;
  out.push(f.call === 'yes' ? !linked ? { id: 'calls', state: 'note', title: 'Calls need your secret words', text: 'They lock what I send you, so that only you can read it.', fix: { do: 'words', text: 'Choose them' } } : enough ? { id: 'calls', state: 'fine', title: `${s.queue!.count} calls are ready`, text: 'For the next 7 days, even if you do not open me.' } : s.trouble ? { id: 'calls', state: 'note', title: 'Calls wait for internet', text: 'The Inbox works without it.' } : { id: 'calls', state: 'fine', title: 'Calls are on', text: 'I prepare the next days.' }
    : f.wasOn ? { id: 'calls', state: 'bad', title: 'I cannot call you any more', text: 'The permission was removed on this device. Everything still waits in your Inbox.', fix: { do: 'calls', text: f.call === 'ask' ? 'Allow again' : 'How to allow' } }
      : { id: 'calls', state: 'note', title: 'Calls are off', text: 'Everything waits in your Inbox.', ...(f.call === 'never' ? {} : { fix: { do: 'calls' as const, text: 'Turn on' } }) });
  // 6. The version.
  out.push(f.newer ? { id: 'version', state: 'note', title: 'A new version is ready', text: 'I make a copy of everything first. You can go back.', fix: { do: 'update', text: 'Update' } } : f.back ? { id: 'version', state: 'note', title: 'You use the version before', text: 'The newest one waits.', fix: { do: 'update', text: 'Use the newest' } } : { id: 'version', state: 'fine', title: 'Olympus is up to date', text: 'I ask before I change.' });
  return out;
}
