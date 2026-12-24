// One real call from the real app, end to end: the real server, the real Chrome with a throwaway profile, the page closed.
// Run: node scripts/real-push.ts [address]   (by default the page online). It needs one free place on the server, and gives it back.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'https://valentinopasqua09.github.io/olympus/', WORDS = `throwaway words ${crypto.randomUUID()}`, profile = mkdtempSync(join(tmpdir(), 'olympus-push-'));
const context = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: false, ignoreDefaultArgs: ['--disable-background-networking'] });
let linked = false;
try {
  await context.grantPermissions(['notifications'], { origin: new URL(url).origin });
  const page = await context.newPage(), button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }); page.setDefaultTimeout(20_000);
  const at = async (hash: string) => { await page.goto(`${url}${hash}`); await page.locator('main h1').first().waitFor(); };
  await at('#/start/safe/one'); await page.getByLabel('Secret words').fill(WORDS); await page.getByLabel('Once more').fill(WORDS); await button('Lock my days').click();
  const code = page.locator('.code b'), said = page.locator('main'); await code.waitFor({ timeout: 25_000 });
  // The code exists before the space does: the words also work without internet. Only an exchange proves the space.
  await at('#/settings/devices'); await said.getByText('Everything is exchanged').waitFor({ timeout: 30_000 }).catch(async () => { await at('#/settings/care'); await page.waitForTimeout(3000); throw new Error(`no space on the server: ${(await said.innerText()).replace(/\s+/g, ' ').slice(0, 500)}`); }); linked = true;
  await at('#/settings/calls'); const yes = button('Yes, call me'); if (await yes.count()) await yes.click(); await button('Call me now, to try').click(); await page.locator('.toast', { hasText: 'In about a minute' }).waitFor();
  // The app is closed, like a phone in a pocket: only its service worker can receive.
  const worker = context.serviceWorkers()[0]; if (!worker) throw new Error('no service worker'); const start = Date.now(); await page.goto('about:blank');
  let notes: { title: string; body: string }[] = [];
  while (!notes.length && Date.now() - start < 180_000) { await new Promise((ok) => setTimeout(ok, 2000)); notes = await worker.evaluate(async () => (await (self as unknown as { registration: ServiceWorkerRegistration }).registration.getNotifications()).map((n) => ({ title: n.title, body: n.body }))).catch(() => []); }
  console.log('received:', JSON.stringify(notes), `after ${Math.round((Date.now() - start) / 1000)} s`); if (!notes.some((n) => /I can reach you/.test(n.body))) process.exitCode = 1;
  await at('#/settings/devices'); await button(/^Erase the server copy/).click(); await button('Erase it').click(); await button('I have a code').waitFor(); linked = false; console.log('the place is given back');
} catch (e) { console.log(String(e).slice(0, 600)); process.exitCode = 1; } finally {
  if (linked) console.log('CAREFUL: the test space is still on the server.');
  await context.close(); rmSync(profile, { recursive: true, force: true });
}
