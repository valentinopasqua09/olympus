// Disasters in the real app, in real browsers. Nothing lost, no crash, a clear message. The whole list: tests/unit/disasters.test.ts.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { calm, lastDay, open, visit, watch } from './help.ts';
import { file } from './lives.ts';
import { FakeServer } from './server.ts';

test.use({ timezoneId: 'Europe/Paris', locale: 'en-GB', serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
const servers = new WeakMap<Page, FakeServer>(), faults = new WeakMap<Page, string[]>(), main = (page: Page) => page.locator('main'), button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
test.beforeEach(async ({ page, context }) => { const server = new FakeServer(); servers.set(page, server); await server.join(context); faults.set(page, watch(page)); page.setDefaultTimeout(process.env.CI ? 15_000 : 8000); });
test.afterEach(({ page }) => { expect(faults.get(page)).toEqual([]); });
type Entry = { id: string; type: string; payload: { key: string; fields: Record<string, unknown> } };
type Copy = { events: Entry[] };
const copyOf = async (page: Page): Promise<Copy> => { await visit(page, '#/settings/copy'); const [f] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a copy').click()]); return JSON.parse(readFileSync(await f.path(), 'utf8')) as Copy; };
const give = (page: Page, text: string) => page.locator('input[type=file]').setInputFiles({ name: 'olympus.json', mimeType: 'application/json', buffer: Buffer.from(text) });
const PLACES = ['#/', '#/plan', '#/tell', '#/job', '#/money', '#/hercules', '#/life', '#/reports/day', '#/reports/week', '#/reports/month', '#/inbox', '#/settings/care'];
const walk = async (page: Page): Promise<void> => { for (const p of PLACES) { await visit(page, p); await calm(page); await expect(main(page)).not.toContainText('Something went wrong'); } };

test('a copy that was cut, or damaged inside: a clear message, my life does not move, what is still good comes back', async ({ page }) => {
  await open(page, 'student', '16:40'); const before = (await copyOf(page)).events.length, whole = readFileSync(file('founder'), 'utf8');
  const less = JSON.parse(whole) as Copy; less.events.length -= 9;
  for (const [bad, why] of [[whole.slice(0, whole.length / 2), 'damaged'], ['', 'damaged'], ['\u0000\u0001\u0002', 'damaged'], ['[]', 'not an Olympus backup'], [JSON.stringify(less), 'Part of this backup is missing']] as const) { const said = page.locator('.toast.bad'); await give(page, bad); await expect(said).toContainText(why); await expect(said).toContainText('Nothing was changed'); await said.click(); await expect(said).toHaveCount(0); }
  expect((await copyOf(page)).events.length).toBeLessThanOrEqual(before + 2);
  // Three entries are broken in an older copy of the same life: the others are kept, and the message counts what is lost.
  const copy = JSON.parse(readFileSync(file('student'), 'utf8')) as Copy; for (const i of [5, 50, 500]) (copy.events[i] as unknown as { clock: number }).clock = 12;
  const other = await page.context().browser()!.newContext({ timezoneId: 'Europe/Paris', locale: 'en-GB', serviceWorkers: 'block', baseURL: 'http://localhost:4173/olympus/' }), two = await other.newPage(); await two.goto('#/settings/copy'); await give(two, JSON.stringify(copy)); await expect(two.locator('.toast')).toContainText(/\d+ things are back\. 3 were damaged/, { timeout: 20_000 }); await other.close();
});

test('the permission to call is removed: a red dot, a clear message, and the Inbox still receives everything', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('olympus/calls', JSON.stringify({ endpoint: 'https://push.example/1', space: 'x' })); Object.defineProperty(window, 'Notification', { configurable: true, value: { permission: 'denied', requestPermission: () => Promise.resolve('denied') } }); Object.defineProperty(navigator, 'standalone', { configurable: true, value: true }); if (!('serviceWorker' in navigator)) Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: null, ready: new Promise(() => {}), addEventListener() {}, getRegistration: () => Promise.resolve(undefined), register: () => Promise.reject(new Error('none')) } }); });
  await open(page, 'student', '16:40', '#/settings/care'); await expect(main(page)).toContainText('I cannot call you any more'); await expect(main(page)).toContainText('Everything still waits in your Inbox');
  await visit(page, '#/inbox'); await expect(page.locator('.notice').first()).toBeVisible(); await visit(page, '#/settings/calls'); await expect(main(page)).toContainText(/This device says no/);
});

test('ten days away, then the clock of the device jumps back and forth: every screen opens, nothing is lost', async ({ page }) => {
  test.slow(); await open(page, 'student', '10:15'); const copy = await copyOf(page), ids = new Set(copy.events.map((e) => e.id)), day = Date.parse(`${lastDay('student')}T09:15:00Z`);
  for (const jump of [10, 8, -3, 11]) { await page.clock.setSystemTime(day + jump * 86_400_000); await page.reload(); await expect(main(page).locator('h1').first()).toBeVisible({ timeout: 15_000 }); await calm(page); await walk(page); }
  await visit(page, '#/tell'); await page.getByLabel('My day').fill('maths from 9 to 10'); await button(page, 'Send').click(); await expect(page.locator('.tt .tb').first()).toBeVisible();
  const after = new Set((await copyOf(page)).events.map((e) => e.id)); expect([...ids].filter((id) => !after.has(id))).toEqual([]);
});

test('the page is busy when a message arrives: the message waits until I can see it', async ({ page }) => {
  await page.goto('#/settings/copy'); await expect(main(page).locator('h1').first()).toBeVisible({ timeout: 15_000 });
  // The page does nothing else for 4.5 seconds from the moment the message is there, like a slow phone that draws a whole life.
  await page.evaluate(() => { const box = document.querySelector('.toasts')!, w = window as unknown as { seen: number }; new MutationObserver((_, o) => { if (!box.firstElementChild) return; o.disconnect(); const t = performance.now(); while (performance.now() - t < 4500); setTimeout(() => { w.seen = box.querySelectorAll('.toast').length; }, 1200); }).observe(box, { childList: true }); });
  await give(page, readFileSync(file('student'), 'utf8')); await expect.poll(() => page.evaluate(() => (window as unknown as { seen?: number }).seen), { timeout: 20_000 }).toBe(1);
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 15_000 });
});

test('300 words without a comma: a timetable at once, my words kept', async ({ page }) => {
  await open(page, 'student', '22:10', '#/tell'); const part = 'woke up at 7 then maths from 9 to 11 with my friend then lunch until 1 and i scrolled for 40 minutes after that physics from 2 to 4 it was hard so i went running from 5 to 6 and dinner at 8 then i read from 9 to 10 ', text = part.repeat(8).trim().split(' ').slice(0, 300).join(' ');
  await page.getByLabel('My day').fill(text); const t = Date.now(); await button(page, 'Send').click(); await expect(page.locator('.tt .tb').filter({ hasText: 'Maths' }).first()).toBeVisible(); expect(Date.now() - t).toBeLessThan(6000);
  expect((await copyOf(page)).events.some((e) => e.type === 'dayText' && e.payload.fields.text === text)).toBe(true);
});

const WORDS = 'river table seven clouds happy piano';
/** Breaks entries on the disk itself, as a failing disk would. */
const hurt = (page: Page, how: 'break' | 'lose', n: number) => page.evaluate(([what, count]) => new Promise<number>((ok, no) => {
  const r = indexedDB.open('olympus-log'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('events', 'readwrite'), s = t.objectStore('events'), all = s.getAll(); all.onsuccess = () => { const l = all.result as { id: string; clock: unknown }[]; for (const e of l.slice(20, 20 + count)) if (what === 'lose') s.delete(e.id); else s.put({ ...e, clock: 12 }); }; t.oncomplete = () => { r.result.close(); ok(all.result.length); }; };
}), [how, n] as const);
// Seen on a slow machine on 24 December: the repair was asked while an ordinary exchange was running, waited for that one, and said that nothing had come back.
test('lost entries, asked back while an ordinary exchange is still running: they all come back', async ({ page }) => {
  await open(page, 'student', '16:40'); await visit(page, '#/start/safe/one'); await page.getByLabel('Secret words').fill(WORDS); await page.getByLabel('Once more').fill(WORDS); await button(page, 'Lock my days').click(); await expect(page.locator('.code b')).toBeVisible({ timeout: 20_000 });
  await visit(page, '#/settings/devices'); await expect(main(page)).toContainText('Everything is exchanged', { timeout: 20_000 }); await visit(page, '#/settings/care'); await expect(main(page)).toContainText('Your data is whole', { timeout: 15_000 });
  await hurt(page, 'lose', 7); await page.reload(); await visit(page, '#/settings/care'); const again = main(page).getByRole('button', { name: 'Look for them' }); await expect(again).toBeVisible({ timeout: 20_000 });
  const server = servers.get(page)!; server.wait = 1200; await visit(page, '#/settings/devices'); await button(page, 'Exchange now').click(); await visit(page, '#/settings/care'); await again.click(); await page.waitForTimeout(600); server.wait = 0;
  await expect(page.locator('.toast').filter({ hasText: /back/ })).toContainText('Everything is back', { timeout: 20_000 });
});
for (const how of ['break', 'lose'] as const) test(`${how === 'break' ? 'damaged' : 'lost'} entries: a red dot, a clear message, and one tap brings them back from the locked copy on the server`, async ({ page }) => {
  await open(page, 'student', '16:40'); await visit(page, '#/start/safe/one'); await page.getByLabel('Secret words').fill(WORDS); await page.getByLabel('Once more').fill(WORDS); await button(page, 'Lock my days').click(); await expect(page.locator('.code b')).toBeVisible({ timeout: 20_000 });
  await visit(page, '#/settings/devices'); await expect(main(page)).toContainText('Everything is exchanged', { timeout: 20_000 }); await visit(page, '#/settings/care'); await expect(main(page)).toContainText('Your data is whole', { timeout: 15_000 }); const whole = Number(/(\d+) entries, /.exec(await main(page).innerText())![1]);
  await hurt(page, how, 7); await page.reload(); await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 }); await calm(page); await visit(page, '#/'); const card = page.locator('.alarmed'); /* In the menu on a Mac, next to the gear of Home on an iPhone. */ await expect(page.locator('a[href="#/settings"] .red, .gear .red').filter({ visible: true })).toHaveCount(1, { timeout: 20_000 }); await expect(card).toContainText(how === 'break' ? '7 entries cannot be read' : /\d+ entries disappeared/, { timeout: 20_000 }); await card.getByRole('link', { name: 'Look' }).or(card.getByRole('button', { name: 'Look' })).click(); await main(page).getByRole('button', { name: /Repair|Look for them/ }).click();
  await expect(page.locator('.toast')).toContainText('Everything is back', { timeout: 20_000 }); await page.waitForTimeout(how === 'break' ? 2500 : 0); await visit(page, '#/settings/care'); await expect(main(page)).toContainText('Your data is whole', { timeout: 20_000 }); expect(Number(/(\d+) entries, /.exec(await main(page).innerText())![1])).toBeGreaterThanOrEqual(whole);
});
