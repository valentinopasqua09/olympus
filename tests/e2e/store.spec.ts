// The real storage code in real browsers, served by the development server.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { slowness } from './help.ts';

const PAGE = 'http://localhost:4174/olympus/tests/e2e/blank.html';
type Store = typeof import('../../src/core/log/store.ts');

/** `n` batches of 20 events. Each batch must be saved completely or not at all. */
const save = (page: Page, from: number, n: number, size = 10) => page.evaluate(async ([first, count, length]) => {
  const url = '/olympus/src/core/log/store.ts';
  const { EventStore } = await import(url) as Store;
  const store = await EventStore.open();
  const saved: number[] = [];
  // Random text: repeated letters would be compressed and never fill the disk.
  const noise = () => Array.from(crypto.getRandomValues(new Uint8Array(length)), (x) => String.fromCharCode(33 + (x % 90))).join('');
  for (let b = first; b < first + count; b++) {
    const events = Array.from({ length: 20 }, (_, i) => ({
      id: `b${b}-${i}`, type: 'task', schemaVersion: 1, payload: { key: `k${i}`, fields: { batch: b, text: noise() } },
      at: b, tz: 'UTC', deviceId: 'mac', clock: `${b.toString(36).padStart(9, '0')}-${i.toString(36).padStart(4, '0')}-mac`,
    }));
    try { await store.append(events); } catch (e) { store.close(); return { saved, error: (e as Error).name, message: (e as Error).message }; }
    saved.push(b);
    console.log(`saved ${b}`);
  }
  store.close();
  return { saved, error: '', message: '' };
}, [from, n, size] as const);

const load = (page: Page) => page.evaluate(async () => {
  const url = '/olympus/src/core/log/store.ts';
  const { EventStore } = await import(url) as Store;
  const store = await EventStore.open();
  const start = performance.now();
  const { events, damaged } = await store.load();
  store.close();
  const batches: Record<string, number> = {};
  for (const e of events) { const b = String(e.payload.fields.batch); batches[b] = (batches[b] ?? 0) + 1; }
  return { batches, total: events.length, damaged, ms: performance.now() - start };
});

test('saves, saves twice, reloads 10,000 events quickly', async ({ page }) => {
  await page.goto(PAGE);
  expect((await save(page, 0, 500)).error).toBe('');
  await save(page, 0, 3);
  await page.reload(); const slow = await slowness(page);
  const { total, damaged, ms } = await load(page);
  expect([total, damaged]).toEqual([10_000, 0]);
  expect(ms).toBeLessThan(1500 * slow);
});

test('the page is closed in the middle of saving: no half batch, nothing confirmed is lost', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(PAGE);
  const confirmed: string[] = [];
  page.on('console', (m) => { if (m.text().startsWith('saved')) confirmed.push(m.text().slice(6)); });
  const saving = save(page, 0, 5000).catch(() => null);
  await expect.poll(() => confirmed.length).toBeGreaterThan(15);
  await page.close();
  await saving;
  const again = await context.newPage();
  await again.goto(PAGE);
  const { batches } = await load(again);
  expect(Object.values(batches).every((n) => n === 20)).toBe(true);
  for (const b of confirmed) expect(batches[b]).toBe(20);
});

test.describe('Chromium only: its tools can crash the browser and fill the disk', () => {
  test.skip(({ browserName }) => browserName !== 'chromium');

  test('the whole app is killed in the middle of saving, three times', async ({ playwright }) => {
    const profile = mkdtempSync(join(tmpdir(), 'olympus-crash-'));
    const confirmed: string[] = [];
    try {
      for (let round = 0; round < 3; round++) {
        const context = await playwright.chromium.launchPersistentContext(profile);
        const page = await context.newPage();
        await page.goto(PAGE);
        const before = confirmed.length;
        page.on('console', (m) => { if (m.text().startsWith('saved')) confirmed.push(m.text().slice(6)); });
        const saving = save(page, round * 10_000, 9000).catch(() => null);
        await expect.poll(() => confirmed.length - before).toBeGreaterThan(15);
        const cdp = await context.newCDPSession(page);
        await cdp.send('Browser.crash').catch(() => null);
        await saving;
        await context.close().catch(() => null);
      }
      const context = await playwright.chromium.launchPersistentContext(profile);
      const page = await context.newPage();
      await page.goto(PAGE);
      const { batches, damaged } = await load(page);
      expect(damaged).toBe(0);
      expect(Object.values(batches).every((n) => n === 20)).toBe(true);
      expect(confirmed.filter((b) => batches[b] !== 20)).toEqual([]);
      await context.close();
    } finally { rmSync(profile, { recursive: true, force: true }); }
  });

  test('storage full: clear message, old data intact, works again when space is back', async ({ page, context }) => {
    await page.goto(PAGE);
    const cdp = await context.newCDPSession(page);
    // Before the first save: Chrome remembers the free space for a while.
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: 'http://localhost:4174', quotaSize: 3_000_000 });
    expect((await save(page, 0, 3)).error).toBe('');
    const full = await save(page, 10, 50, 50_000);
    expect(full.error).toBe('StorageFullError');
    expect(full.message).toContain('not saved yet');
    const { batches } = await load(page);
    expect(Object.values(batches).every((n) => n === 20)).toBe(true);
    expect([batches['0'], batches['1'], batches['2']]).toEqual([20, 20, 20]);
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: 'http://localhost:4174' });
    expect((await save(page, 100, 1)).error).toBe('');
  });
});
