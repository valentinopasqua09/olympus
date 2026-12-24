// The app as a thing on the phone: complete without network, closed to every other server, asked to keep its data.
import { expect, test, type Page } from '@playwright/test';
import { calm, open, ready, slowness, visit, watch } from './help.ts';
import { AGAIN, FIRST, type Step } from '../../scripts/ios-steps.ts';

test.use({ timezoneId: 'Europe/Paris', locale: 'en-GB', contextOptions: { reducedMotion: 'reduce' } });
const cacheOf = (page: Page) => page.evaluate(async () => { const names = await caches.keys(); return { names, count: names.length ? (await (await caches.open(names.find((n) => n.startsWith('olympus-app-'))!)).keys()).length : 0 }; });

test('installs completely, then reopens with the network off, with my life inside', async ({ page, context, browserName }) => {
  const faults = watch(page); await open(page, 'student', '22:40'); await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cached = await cacheOf(page); expect(cached.names.every((n) => n.startsWith('olympus-'))).toBe(true); expect(cached.names.filter((n) => n.startsWith('olympus-app-'))).toHaveLength(1); expect(cached.count).toBeGreaterThan(5);
  // Playwright's WebKit cannot reload a service-worker page while "offline": real Safari covers it in the iPhone job.
  if (browserName !== 'webkit') {
    const slow = await slowness(page); await context.setOffline(true); const t0 = Date.now(); await page.reload(); await ready(page); expect(Date.now() - t0, 'opens in less than 2 seconds').toBeLessThan(2000 * slow); await calm(page);
    // At 22:40 one thing counts, telling the day; and my last days are there.
    await expect(page.locator('main')).toContainText('Last 7 days'); await expect(page.locator('main').getByText('Tell my day', { exact: true })).toBeVisible();
    for (const to of ['#/plan', '#/job', '#/money', '#/hercules', '#/life', '#/reports', '#/settings']) await visit(page, to);
    // A whole evening without network, then the app closed and opened again.
    await visit(page, '#/tell'); await page.getByLabel('My day').fill('up at 8, maths from 4 to 5'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await page.getByRole('button', { name: /Grade me$/ }).click(); await calm(page); const grade = await page.locator('.reveal .g b').innerText();
    await page.reload(); await ready(page); await calm(page); await expect(page.locator('.reveal .g b')).toHaveText(grade);
  }
  expect(faults).toEqual([]);
});
// The real iPhone runs once a gate. Its steps run here every time, so they always match the app.
test('the steps of the real iPhone test work, one after the other', async ({ page }) => {
  test.setTimeout(150_000); await open(page, 'nobody', '10:00');
  const run = async (l: Step[]) => { for (const x of l) await expect.poll(() => page.evaluate(`(() => { ${x.js} })()`), { message: x.what, timeout: x.seconds * 1000, intervals: [100, 250, 400] }).toBe(true); };
  await run(FIRST); const home = page.url().split('#')[0]!; await page.goto('about:blank'); await page.goto(home); await run(AGAIN);
});
test('the security policy blocks every other server', async ({ page }) => {
  await page.goto(''); expect(await page.evaluate(() => fetch('https://example.com/').then(() => false, () => true))).toBe(true);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /default-src 'none'/);
});
test('nothing leaves the device: not one request to another server, on any screen', async ({ page }) => {
  const away: string[] = []; page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.host !== 'localhost:4173') away.push(r.url()); });
  await open(page, 'student', '22:40'); for (const to of ['#/tell', '#/plan', '#/job', '#/money', '#/hercules', '#/life', '#/reports', '#/inbox', '#/settings']) await visit(page, to); expect(away).toEqual([]);
});
test('once my life is inside, the browser is asked never to clean it', async ({ page }) => {
  await page.addInitScript(() => { const w = window as unknown as { asked: number }; w.asked = 0; Object.defineProperty(navigator, 'storage', { value: { estimate: async () => ({ usage: 1 }), persisted: async () => false, persist: async () => { w.asked++; return true; } } }); });
  await page.goto(''); await ready(page); const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked); expect(await asked()).toBe(0);
  await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('maths from 4 to 5'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(page.locator('.tt .tb')).not.toHaveCount(0); expect(await asked()).toBe(1);
});
test('a browser that is too old says so in one clear sentence, and nothing else is broken', async ({ page }) => {
  await page.addInitScript(() => { const real = CSS.supports.bind(CSS); CSS.supports = ((a: string, b?: string) => !`${a}${b ?? ''}`.includes('light-dark') && (b === undefined ? real(a) : real(a, b))) as typeof CSS.supports; });
  await page.goto(''); await expect(page.getByRole('heading', { name: 'This device needs an update' })).toBeVisible(); await expect(page.getByText('iOS 17.5')).toBeVisible(); await expect(page.locator('nav')).toHaveCount(0); if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
});
