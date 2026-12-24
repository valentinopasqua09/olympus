// A new version of the app: it asks, makes a copy, changes, and can be taken back. Served by a small server of this test, so that two versions really exist.
import { createReadStream, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { calm, ready, visit } from './help.ts';
import { file } from './lives.ts';

const TYPE: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
/** The app as it is built, with another version number and a mark on the page. */
function version(name: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'olympus-')); cpSync('dist', dir, { recursive: true });
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8'), old = /olympus-app-[`"'+ ]*([0-9a-f]{12})/.exec(sw)?.[1] ?? /[`"']([0-9a-f]{12})[`"']/.exec(sw)?.[1]; expect(old, 'the version number in sw.js').toBeTruthy();
  writeFileSync(join(dir, 'sw.js'), sw.replaceAll(old!, name)); writeFileSync(join(dir, 'index.html'), readFileSync(join(dir, 'index.html'), 'utf8').replace('<html', `<html data-version="${name}"`)); return dir;
}
const A = 'aaaaaaaaaaaa', B = 'bbbbbbbbbbbb', C = 'cccccccccccc';
class Host {
  dir = ''; readonly #dirs: string[] = []; #server: Server; url = '';
  constructor() { this.#server = createServer((q, s) => { const path = decodeURIComponent(new URL(q.url!, 'http://x').pathname).replace(/^\/olympus\//, ''), f = join(this.dir, path || 'index.html'); if (!this.dir || !existsSync(f) || !statSync(f).isFile()) { s.writeHead(404).end(); return; } s.writeHead(200, { 'Content-Type': TYPE[extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' /* like GitHub Pages */ }); createReadStream(f).pipe(s); }); }
  async start(name: string): Promise<void> { this.serve(name); await new Promise<void>((ok) => this.#server.listen(0, '127.0.0.1', ok)); this.url = `http://localhost:${(this.#server.address() as AddressInfo).port}/olympus/`; }
  serve(name: string): void { this.dir = version(name); this.#dirs.push(this.dir); }
  stop(): void { this.#server.closeAllConnections(); this.#server.close(); for (const d of this.#dirs) rmSync(d, { recursive: true, force: true }); }
}
const shown = (page: Page) => page.evaluate(() => document.documentElement.dataset.version);
const events = async (page: Page): Promise<number> => { await visit(page, '#/settings/copy'); await expect(page.locator('main')).toContainText(/\d\d+ things kept/, { timeout: 15_000 }); return Number(/(\d+) things kept/.exec(await page.locator('main').innerText())?.[1] ?? 0); };
const check = (page: Page) => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r!.update(); });
test.use({ timezoneId: 'Europe/Paris', locale: 'en-GB', contextOptions: { reducedMotion: 'reduce' } });

test('a new version asks first, copies everything, keeps my life, and the old one comes back in one tap', async ({ page }) => {
  test.slow(); const host = new Host(); await host.start(A);
  try {
    await page.goto(host.url); await ready(page); await page.waitForFunction(() => navigator.serviceWorker.controller !== null); await page.goto(`${host.url}#/settings/copy`); await page.locator('input[type=file]').setInputFiles(file('student')); await expect(page.getByText(/things are back/)).toBeVisible({ timeout: 20_000 }); await calm(page);
    const had = await events(page); expect(had).toBeGreaterThan(100); await page.reload(); await ready(page); expect(await shown(page)).toBe(A);
    // Nothing changes by itself.
    host.serve(B); await check(page); await visit(page, '#/'); const card = page.locator('[role=status]').filter({ hasText: 'A new Olympus is ready' }); await expect(card).toBeVisible({ timeout: 20_000 }); await page.reload(); await ready(page); expect(await shown(page)).toBe(A); await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole('button', { name: 'Update' }).click(); await page.waitForFunction((b) => document.documentElement.dataset.version === b, B, { timeout: 30_000 }); await ready(page); await calm(page); expect(await events(page)).toBeGreaterThanOrEqual(had);
    // The copy made just before is complete.
    expect(await page.evaluate(async () => { const t = await (await (await caches.open('olympus-keep')).match('copy-before-update'))!.text(); return (JSON.parse(t) as { count: number }).count; })).toBeGreaterThanOrEqual(had);
    // Something written with the new version, then back to the old one: nothing is lost.
    await visit(page, '#/tell'); await page.getByLabel('My day').fill('maths from 4 to 5'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(page.locator('.tt .tb').first()).toBeVisible(); const more = await events(page);
    await visit(page, '#/'); const back = page.locator('[role=status]').filter({ hasText: 'Olympus is up to date' }); await expect(back).toBeVisible({ timeout: 10_000 }); await back.getByRole('button', { name: 'Go back' }).click(); await page.waitForFunction((a) => document.documentElement.dataset.version === a, A, { timeout: 30_000 }); await ready(page); expect(await events(page)).toBeGreaterThanOrEqual(more);
    await page.reload(); await ready(page); expect(await shown(page)).toBe(A); // it stays the old one until I say so
    await visit(page, '#/settings/care'); await page.getByRole('button', { name: 'Use the newest' }).click(); await page.waitForFunction((b) => document.documentElement.dataset.version === b, B, { timeout: 30_000 });
    // A third version: only the two last ones stay on the device.
    host.serve(C); await ready(page); await check(page); await visit(page, '#/'); await page.locator('[role=status]').filter({ hasText: 'A new Olympus is ready' }).getByRole('button', { name: 'Update' }).click({ timeout: 20_000 }); await page.waitForFunction((c) => document.documentElement.dataset.version === c, C, { timeout: 30_000 }); await ready(page);
    expect((await page.evaluate(() => caches.keys())).filter((k) => k.startsWith('olympus-app-')).sort()).toEqual([`olympus-app-${B}`, `olympus-app-${C}`]);
  } finally { host.stop(); }
});
test('the copy cannot be made: the update does not happen', async ({ page }) => {
  const host = new Host(); await host.start(A);
  try {
    await page.goto(host.url); await ready(page); await page.waitForFunction(() => navigator.serviceWorker.controller !== null); await page.getByRole('button', { name: 'Look around first' }).click(); await expect(page.locator('.hero')).toBeVisible();
    host.serve(B); await check(page); const card = page.locator('[role=status]').filter({ hasText: 'A new Olympus is ready' }); await expect(card).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => { Cache.prototype.put = () => Promise.reject(new DOMException('full', 'QuotaExceededError')); }); await card.getByRole('button', { name: 'Update' }).click(); await expect(page.locator('.toast')).toContainText('nothing changed'); expect(await shown(page)).toBe(A);
  } finally { host.stop(); }
});
