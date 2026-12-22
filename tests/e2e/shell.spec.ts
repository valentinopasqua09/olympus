import { expect, test } from '@playwright/test';

// These tests never touch the real server.
test.beforeEach(({ context }) => context.route(/supabase\.co/, (r) => r.fulfill({ json: null, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })));

test('installs completely, then reopens with the network off', async ({ page, context, browserName }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('');
  await expect(page.locator('.row', { hasText: 'Works offline' })).toHaveAttribute('data-state', 'ok');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    return { names, count: (await (await caches.open(names[0]!)).keys()).length };
  });
  expect(cached.names.every((n) => n.startsWith('olympus-'))).toBe(true);
  expect(cached.count).toBeGreaterThan(5);
  // Playwright's WebKit cannot reload a service-worker page while "offline": real Safari covers it in CI.
  if (browserName !== 'webkit') {
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Olympus' })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('the security policy blocks every other server', async ({ page }) => {
  await page.goto('');
  const blocked = await page.evaluate(() => fetch('https://example.com/').then(() => false, () => true));
  expect(blocked).toBe(true);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /default-src 'none'/);
});
