// The sixteen disasters Olympus must survive, and the tests that prove each one. A test that is renamed, skipped or erased turns this red.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const SERVER = 'tests/server/disasters.test.ts', DISASTER = 'tests/e2e/disaster.spec.ts', STORE = 'tests/e2e/store.spec.ts', LINK = 'tests/e2e/link.spec.ts', SYNC = 'tests/unit/sync.test.ts';
const LIST: Record<string, [file: string, title: string][]> = {
  'the app is killed in the middle of a save': [[STORE, 'the whole app is killed in the middle of saving, three times'], [STORE, 'the page is closed in the middle of saving: no half batch, nothing confirmed is lost'], [SERVER, 'the app is killed at any step of an exchange: the next one finishes the work']],
  'the storage is full': [[STORE, 'storage full: clear message, old data intact, works again when space is back'], [SYNC, 'this device is full while it receives: nothing is lost, and it goes on later'], ['tests/e2e/update.spec.ts', 'the copy cannot be made: the update does not happen']],
  '10 days without opening': [[SERVER, '10 days without opening: no crash, no reproach, a plan for today, and the old days are still there'], [DISASTER, 'ten days away, then the clock of the device jumps back and forth: every screen opens, nothing is lost']],
  'the clock goes back': [[SERVER, 'the clock goes back two days, then right again: what I wrote stays, the last edit wins, no day is judged twice'], [DISASTER, 'ten days away, then the clock of the device jumps back and forth: every screen opens, nothing is lost'], ['tests/unit/log.test.ts', 'always moves forward and sorts as text, whatever the device clock does']],
  'another time zone': [[SERVER, 'a flight to New York, then to Tokyo: my hours are kept as I lived them, no day is told or asked twice'], ['tests/sim/life.test.ts', 'the traveller changes time zone']],
  'summer and winter time': [[SERVER, 'summer time begins (a day of 23 hours)'], [SERVER, 'winter time begins (a day of 25 hours)'], ['tests/unit/day.test.ts', 'summer and winter time: 23 and 25 hour days']],
  '29 February': [[SERVER, '29 February'], ['tests/sim/life.test.ts', 'lives through 29 February']],
  'the same line corrected on both devices without internet': [[SERVER, 'two devices edit the same thing offline: both edits arrive, the last word wins, the same on both'], [LINK, 'two devices: linked with a code and my words, both write offline, both end with the same life']],
  'a week without the server': [[SERVER, 'the server is down for a week, in three different ways: both devices go on, then everything meets'], [LINK, 'the server is away for a week: everything goes on, the red dot says it, then all of it leaves']],
  'wrong secret words': [[SERVER, 'wrong secret words: refused, nothing arrives, nothing is touched'], [LINK, 'a wrong code, wrong words, no server: a clear message each time, and nothing changes here']],
  'the permission to call is removed': [[DISASTER, 'the permission to call is removed: a red dot, a clear message, and the Inbox still receives everything']],
  'a damaged import': [[DISASTER, 'a copy that was cut, or damaged inside: a clear message, my life does not move, what is still good comes back'], ['tests/unit/backup.test.ts', 'counts damaged entries and keeps the good ones']],
  '300 words without punctuation': [[SERVER, '300 words without a single comma: my text is kept, a timetable comes out, three questions at most'], [DISASTER, '300 words without a comma: a timetable at once, my words kept']],
  '10,000 events': [[STORE, 'saves, saves twice, reloads 10,000 events quickly'], [SERVER, '10,000 entries: everything travels, in few packs, and nothing is read twice']],
  'an update from an old version with old data': [['tests/e2e/update.spec.ts', 'a new version asks first, copies everything, keeps my life, and the old one comes back in one tap'], ['tests/unit/log.test.ts', 'upgrades every older version, keeps the original event']],
  'a double tap everywhere': [['tests/unit/tap.test.ts', 'two taps on one spot count once'], [SERVER, 'the same text sent twice by a nervous finger: one day, not two']],
};
it('each of the sixteen disasters has its tests, and none of them is skipped', () => {
  expect(Object.keys(LIST)).toHaveLength(16);
  for (const [name, tests] of Object.entries(LIST)) for (const [file, title] of tests) {
    const lines = readFileSync(file, 'utf8').split('\n').filter((l) => l.includes(title)); expect(lines.length, `${name}: "${title}" is not in ${file}`).toBeGreaterThan(0);
    expect(lines.filter((l) => /\b(it|test|describe)\.(skip|todo|fixme|fails)\(/.test(l)), `${name}: skipped in ${file}`).toEqual([]);
  }
  // Every tap of every screen test, doubled: on GitHub at each change, and at each gate.
  expect(readFileSync('.github/workflows/ci.yml', 'utf8')).toMatch(/NERVOUS=1 npx playwright test screens start link/);
});
