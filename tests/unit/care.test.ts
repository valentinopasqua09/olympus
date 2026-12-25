// The self-check: each rule, the file for the repairs, and the evening alarm.
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { alarmFile } from '../../src/app/alarm.ts';
import { checksOf, type Facts } from '../../src/app/care.ts';
import { Core, type Disk } from '../../src/app/core.ts';
import { clean, faults, note, reportFile } from '../../src/app/report.ts';
import type { SyncState } from '../../src/app/sync.ts';
import type { HealthView } from '../../src/app/views/health.ts';
import { readCode } from '../../src/app/link.ts';
import { momentOf } from '../../src/core/day.ts';
import { createEvent, type LogEvent } from '../../src/core/log/event.ts';
import { change, problems, rows, type Change } from '../../src/core/model/read.ts';

const NOW = Date.UTC(2026, 10, 12, 12), DAY = 86_400_000;
const health: HealthView = { today: '2026-11-12', size: 500, told: 20, strange: [], lastBackup: '2026-11-10', bed: 1380, known: true, kinds: [['block', 40]], accuracy: [] };
const sync: SyncState = { link: { code: 'AAAAA-BBBBB', online: true }, busy: false, waiting: 0, last: NOW - 3_600_000, trouble: null, queue: { mark: 'x', count: 20, until: NOW + 6 * DAY }, taken: 0 };
const facts = (f: Partial<Facts> = {}): Facts => ({ health, damaged: 0, most: 500, sync, now: NOW, call: 'yes', wasOn: true, newer: false, back: false, ...f });
const at = (id: string, f: Partial<Facts>) => checksOf(facts(f)).find((c) => c.id === id)!;

describe('the self-check', () => {
  it('all is well: six lines, nothing red, no button', () => { const l = checksOf(facts()); expect(l.map((c) => c.id)).toEqual(['data', 'values', 'sync', 'copy', 'calls', 'version']); expect(l.every((c) => c.state === 'fine' && !c.fix)).toBe(true); });
  it.each<[string, Partial<Facts>, string, string, string | undefined]>([
    ['data', { damaged: 1 }, 'bad', '1 entry cannot be read', 'again'], ['data', { most: 512 }, 'bad', '12 entries disappeared', 'again'], ['values', { health: { ...health, strange: [{ kind: 'block', field: 'start', what: 'invalid' }] } }, 'bad', 'One value is impossible', 'repair'],
    ['sync', { sync: { ...sync, link: null, queue: null } }, 'note', 'This device is alone', 'words'], ['sync', { sync: { ...sync, trouble: 'offline' } }, 'note', 'No internet for now', 'retry'], ['sync', { sync: { ...sync, trouble: 'offline', last: NOW - 7 * DAY, waiting: 40 } }, 'bad', 'Last exchange 7 days ago', 'retry'],
    ['sync', { sync: { ...sync, trouble: 'server', last: null } }, 'bad', 'Your devices never met', 'retry'], ['sync', { sync: { ...sync, trouble: 'words' } }, 'bad', 'The link no longer opens', 'join'], ['sync', { sync: { ...sync, trouble: 'spaces' } }, 'bad', 'No room on the server', 'retry'], ['sync', { sync: { ...sync, trouble: 'full' } }, 'bad', 'This device is full', 'retry'], ['sync', { sync: { ...sync, trouble: 'newer' } }, 'bad', 'Your other device is newer', 'update'],
    ['copy', { sync: { ...sync, link: null }, health: { ...health, lastBackup: null } }, 'bad', 'No copy of your life', 'copy'], ['copy', { sync: { ...sync, link: null }, health: { ...health, lastBackup: '2026-10-01' } }, 'bad', 'Your copy is 42 days old', 'copy'], ['copy', { sync: { ...sync, link: null }, health: { ...health, lastBackup: null, told: 3 } }, 'fine', 'No copy needed yet', undefined], ['copy', { health: { ...health, lastBackup: null } }, 'fine', 'Your life exists twice', undefined],
    ['calls', { call: 'no' }, 'bad', 'I cannot call you any more', 'calls'], ['calls', { call: 'ask', wasOn: false }, 'note', 'Calls are off', 'calls'], ['calls', { sync: { ...sync, link: null } }, 'note', 'Calls need your secret words', 'words'],
    ['version', { newer: true }, 'note', 'A new version is ready', 'update'], ['version', { back: true }, 'note', 'You use the version before', 'update'],
  ])('%s: %j', (id, f, state, title, fix) => { const c = at(id, f); expect([c.state, c.title, c.fix?.do]).toEqual([state, title, fix]); expect(c.text.length).toBeGreaterThan(10); });
  it('entries first, values after: a repair never writes over what is about to come back', () => {
    const strange = { ...health, strange: [{ kind: 'block' as const, field: 'start', what: 'invalid' }] };
    for (const f of [{ damaged: 2, health: strange }, { most: strange.size + 7, health: strange }]) { expect(at('values', f)).toMatchObject({ state: 'note' }); expect(at('values', f).fix).toBeUndefined(); expect(at('data', f).fix?.do).toBe('again'); }
    expect(at('values', { health: strange }).fix?.do).toBe('repair');
  });
  it('everything red has a button', () => fc.assert(fc.property(fc.record({ damaged: fc.nat(3), most: fc.nat(900), call: fc.constantFrom('yes', 'no', 'ask', 'install', 'never'), wasOn: fc.boolean(), newer: fc.boolean(), back: fc.boolean(), trouble: fc.constantFrom(null, 'offline', 'server', 'words', 'spaces', 'full', 'newer', 'broken'), last: fc.option(fc.nat(20)), linked: fc.boolean() }), (r) => { for (const c of checksOf(facts({ ...r, sync: { ...sync, link: r.linked ? sync.link : null, trouble: r.trouble, last: r.last === null ? null : NOW - r.last * DAY } } as Partial<Facts>))) if (c.state === 'bad') expect(c.fix, c.title).toBeDefined(); })));
});

class Memory implements Disk { events: LogEvent[] = []; append(l: readonly LogEvent[]) { this.events.push(...l); return Promise.resolve(); } load() { return Promise.resolve({ events: this.events, damaged: 0 }); } }
it('the repair: an impossible value gets its usual one back, an entry that means nothing goes, the rest is untouched, and "Undo" works', async () => {
  const disk = new Memory(), origin = (id: string) => ({ id, now: NOW, tz: 'Europe/Paris', deviceId: 'old', seen: null });
  disk.events.push(createEvent(origin('a'), 'profile', 1, 'me', { wake: 'early', heightCm: 180 }), createEvent(origin('b'), 'exam', 1, 'x', { day: 'someday', subject: 'maths', title: 'Lost' }), createEvent(origin('c'), 'exam', 1, 'y', { day: '2026-11-20', subject: 'maths', title: 'Good' }));
  let n = 0; const core = await Core.open(disk, () => `n${n++}`, 'mac'), when = { now: NOW, tz: 'Europe/Paris' }; expect(problems(core.app.state)).toHaveLength(2);
  const done = await core.act({ do: 'repair' }, when); expect(problems(core.app.state)).toEqual([]); expect(rows(core.app.state, 'exam').map((e) => e.title)).toEqual(['Good']); expect(rows(core.app.state, 'profile')[0]!.heightCm).toBe(180); await core.act({ do: 'undo', id: done.undo }, when); expect(disk.events.length).toBeGreaterThan(3);
});
it('how right the agents were: planned next to done, only for days told and planned', async () => {
  let n = 0; const core = await Core.open(new Memory(), () => `n${n++}`, 'mac'), tz = 'Europe/Paris', when = (day: string, m: number) => ({ now: momentOf(day, m, tz), tz });
  await core.act({ do: 'form', changes: [change('profile', 'me', { wake: 420, bed: 1380 }) as Change, change('exam', 'e', { day: '2026-11-30', subject: 'physics', title: 'Test' }) as Change] }, when('2026-11-12', 430));
  for (const day of ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']) { await core.act({ do: 'open' }, when(day, 440)); const plan = core.app.world(when(day, 440)).plans.get(day)!; for (const b of plan.blocks.filter((x) => x.activity === 'study')) await core.act({ do: 'add', day, block: { activity: 'study', subject: b.subject, start: b.start, end: b.end + 10 } }, when(day, 1290)); await core.act({ do: 'close', day }, when(day, 1300)); }
  const { accuracy } = core.view('health', when('2026-11-15', 1310)) as HealthView, job = accuracy.find((a) => a.agent === 'job')!; expect(job.count).toBeGreaterThanOrEqual(3); expect(job.error).toBeGreaterThanOrEqual(5); expect(job.error).toBeLessThanOrEqual(15); expect(job.done).toBeGreaterThan(job.planned);
});

describe('the file for the repairs', () => {
  it('never repeats what I wrote, even inside an error', () => {
    for (const [from, to] of [['Refused by the log: block.title (invalid): "Alma at 3"', 'Refused by the log…'], ['Cannot read “Kyoto trip” now', 'Cannot read … now'], ['Bad value {"text":"hello"}', 'Bad value …'], ["No entry 'dream/abc' 1700000000000", 'No entry … …'], ['été à Paris', 't  Paris']] as const) expect(clean(from)).toBe(to);
    return fc.assert(fc.property(fc.string({ minLength: 4, maxLength: 40 }).filter((s) => /^[a-zA-Z ]{4,}$/.test(s)), fc.constantFrom('"', '“', "'", ': ', '{', '('), (secret, open) => { expect(clean(`Fault ${open}${secret}`)).not.toContain(secret); }));
  });
  it('an error is kept without my words, and only the last thirty', () => {
    const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
    try { for (let i = 0; i < 40; i++) note('screen', new Error(`Cannot save "dinner with Alma ${i}"`), NOW + i); note('promise', 'my secret evening', NOW + 41); const l = faults(); expect(l).toHaveLength(30); expect(l.at(-2)).toEqual({ at: NOW + 39, where: 'screen', name: 'Error', text: 'Cannot save …' }); expect(JSON.stringify([...kept])).not.toMatch(/Alma|dinner|secret/); }
    finally { vi.unstubAllGlobals(); }
  });
  it('holds numbers and names of parts only', () => {
    const text = reportFile({ health, checks: checksOf(facts()), sync, damaged: 0, now: NOW, faults: [{ at: NOW - 3_600_000, where: 'screen', name: 'TypeError', text: clean('x is undefined') }], device: { version: 'abc', agent: 'Test', screen: '390x844@3', look: 'light', installed: true, online: true, tz: -60, room: 1 } }), all = JSON.parse(text) as { sync: object; checks: object };
    expect(text).not.toContain(sync.link!.code); expect(text).not.toContain('AAAAA'); expect(all.sync).toMatchObject({ linked: true, hoursSinceLast: 1 }); expect(Object.keys(all.checks)).toHaveLength(6);
  });
});
it('the evening alarm: every line as calendars want it, the hour on my own clock', () => {
  const t = alarmFile('2026-12-24', 1335, Date.UTC(2026, 11, 24, 17, 5, 9)); expect(t).toContain('DTSTART:20261224T221500\r\n'); expect(t).toContain('RRULE:FREQ=DAILY'); expect(t).toContain('DTSTAMP:20261224T170509Z'); expect(t.split('\r\n').every((l) => l.length <= 75 && !l.includes('\n'))).toBe(true); expect(t.match(/BEGIN:/g)!.length).toBe(t.match(/END:/g)!.length); expect(alarmFile('2026-12-24', 1470, 0)).toContain('T003000');
});
it('a code is understood however I type it', () => { for (const c of ['abcde-23456', ' ABCDE 23456 ', 'abcde23456']) expect(readCode(c)).toBe('ABCDE23456'); for (const c of ['', 'ABC', 'ABCDE-2345O', 'ABCDE-23451', 'ABCDE-234567']) expect(readCode(c)).toBeNull(); });
