// Two devices and one server, in the real app: linked, offline, both writing, the server away for a week, wrong words.
import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { calm, lastDay, open, visit, watch, type Life } from './help.ts';
import { FakeServer } from './server.ts';

const WORDS = 'river table seven clouds happy piano', button = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
type Given = Record<string, unknown>;
const base: BrowserContextOptions = { timezoneId: 'Europe/Paris', locale: 'en-GB', reducedMotion: 'reduce', /* A page behind its service worker escapes the played server, in WebKit: it once reached the real one. */ serviceWorkers: 'block', baseURL: 'http://localhost:4173/olympus/' };
async function device(browser: Browser, options: Given, server: FakeServer, life: Life): Promise<{ page: Page; faults: string[] }> {
  const context = await browser.newContext({ ...options, ...base }), page = await context.newPage(), faults = watch(page); await server.join(context); await open(page, life, '16:40', '#/', lastDay('student')); return { page, faults };
}
const lock = async (page: Page): Promise<string> => { await visit(page, '#/start/safe/one'); await page.getByLabel('Secret words').fill(WORDS); await page.getByLabel('Once more').fill(WORDS); await button(page, 'Lock my days').click(); const code = page.locator('.code b'); await expect(code).toBeVisible({ timeout: 20_000 }); return code.innerText(); };
const state = async (page: Page, text: string | RegExp) => { await visit(page, '#/settings/devices'); await expect(page.locator('main')).toContainText(text, { timeout: 20_000 }); };
const exchange = async (page: Page) => { await visit(page, '#/settings/devices'); await button(page, 'Exchange now').click(); await expect(page.locator('.toast')).toContainText(/Everything is exchanged|Still not/, { timeout: 20_000 }); };
/** Every entry of this device, as its own copy gives it. */
const life = async (page: Page): Promise<string[]> => { await visit(page, '#/settings/copy'); const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a copy').click()]); return (JSON.parse(readFileSync(await file.path(), 'utf8')) as { events: { id: string }[] }).events.map((e) => e.id).sort(); };
const tell = async (page: Page, text: string) => { await visit(page, '#/tell'); await page.getByLabel('My day').fill(text); await button(page, 'Send').click(); await expect(page.locator('.tt .tb').first()).toBeVisible(); };

test('two devices: linked with a code and my words, both write offline, both end with the same life', async ({ browser, contextOptions }, info) => {
  test.slow(); const server = new FakeServer(), a = await device(browser, { ...contextOptions, ...info.project.use }, server, 'student'), code = await lock(a.page); expect(code).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  await state(a.page, 'Everything is exchanged'); expect(await server.spaces()).toHaveLength(1);
  // The new device: "I already use Olympus".
  const b = await device(browser, { ...contextOptions, ...info.project.use }, server, 'nobody'); await expect(button(b.page, 'I already use Olympus')).toBeVisible(); await button(b.page, 'I already use Olympus').click();
  await b.page.getByLabel('Code of your space').fill(code.toLowerCase().replace('-', ' ')); await b.page.getByLabel('Your secret words').fill(`  ${WORDS.toUpperCase()} `); await button(b.page, 'Link this device').click();
  await expect(b.page.locator('.hero')).toBeVisible({ timeout: 30_000 }); await calm(b.page); await expect(b.page.locator('main')).toContainText('Last 7 days');
  // Both without internet. Each one writes something else about the same day.
  server.mood = 'down'; await tell(a.page, 'maths from 14:00 to 15:00'); await tell(b.page, 'gym from 15:10 to 16:00'); await state(a.page, /waiting/); server.mood = 'up';
  for (const p of [a.page, b.page, a.page, b.page]) await exchange(p);
  for (const p of [a.page, b.page]) { await visit(p, '#/tell'); await expect(p.locator('.tt .real .tb, .tt .tb').filter({ hasText: 'Maths' }).first()).toBeVisible(); await expect(p.locator('.tt .tb').filter({ hasText: /Gym|Weights|Strength/ }).first()).toBeVisible(); }
  await life(a.page); await life(b.page); for (const p of [a.page, b.page, a.page, b.page]) await exchange(p); // a copy writes its own date
  const [one, two] = [await life(a.page), await life(b.page)]; expect(one.filter((x) => !two.includes(x)).length).toBeLessThanOrEqual(1); expect(two.filter((x) => !one.includes(x)).length).toBeLessThanOrEqual(1);
  // The server only holds things nobody can read.
  const held = JSON.stringify((await server.spaces()).map((s) => ({ m: s.messages.map((m) => m.body), q: s.queue }))); /* Three letters like "gym" can appear by luck in a locked text; a whole word with a space cannot. */ expect(held).not.toMatch(/maths from|gym from|dayText|Physics,|payload/); for (const m of (await server.spaces())[0]!.messages) expect(m.body).toMatch(/^v2\.[\w-]{16}\.[\w-]+$/); for (const q of (await server.spaces())[0]!.queue) expect(q.body).toMatch(/^v1\.[\w-]{16}\.[\w-]+$/);
  const { queue } = (await server.spaces())[0]!; expect(queue.length).toBeGreaterThan(5); expect(queue.length).toBeLessThanOrEqual(28); const per = new Map<string, number>(); for (const q of queue) { const d = new Date(Date.parse(q.send_at) - 3 * 3_600_000).toISOString().slice(0, 10); per.set(d, (per.get(d) ?? 0) + 1); } expect(Math.max(...per.values())).toBeLessThanOrEqual(4);
  expect([...a.faults, ...b.faults].filter((f) => !/Failed to load resource|ERR_INTERNET|network connection|access control/i.test(f))).toEqual([]);
});

const join = async (page: Page, code: string, words: string) => { await page.getByLabel('Code of your space').fill(code); await page.getByLabel('Your secret words').fill(words); await button(page, 'Link this device').click(); };
test('a slow server: once my days are here I can write at once, and nothing takes me away from it', async ({ browser, contextOptions }, info) => {
  test.slow(); const server = new FakeServer(), a = await device(browser, { ...contextOptions, ...info.project.use }, server, 'student'), code = await lock(a.page); await state(a.page, 'Everything is exchanged');
  const { page, faults } = await device(browser, { ...contextOptions, ...info.project.use }, server, 'nobody'); await button(page, 'I already use Olympus').click(); server.wait = 1500; await join(page, code, WORDS);
  await expect(page.locator('.hero')).toBeVisible({ timeout: 60_000 }); await visit(page, '#/tell'); await page.getByLabel('My day').fill('gym from 15:10'); await expect(page.locator('.toast')).toContainText('Your devices are linked', { timeout: 60_000 }); await page.waitForTimeout(500);
  expect(new URL(page.url()).hash).toBe('#/tell'); await expect(page.getByLabel('My day')).toHaveValue('gym from 15:10'); expect(faults).toEqual([]);
});
test('a wrong code, wrong words, no server: a clear message each time, and nothing changes here', async ({ browser, contextOptions }, info) => {
  const server = new FakeServer(), a = await device(browser, { ...contextOptions, ...info.project.use }, server, 'student'), code = await lock(a.page); await state(a.page, 'Everything is exchanged');
  const b = await device(browser, { ...contextOptions, ...info.project.use }, server, 'founder'), before = await life(b.page), said = b.page.getByRole('alert'); await visit(b.page, '#/settings/devices'); await button(b.page, 'I have a code').click();
  await join(b.page, 'ABC', WORDS); await expect(said).toContainText('10 letters'); await join(b.page, 'ABCDE-FGHJK', WORDS); await expect(said).toContainText('No space has this code');
  await join(b.page, code, 'river table seven clouds happy violin'); await expect(said).toContainText('do not open this space', { timeout: 15_000 });
  for (const [mood, text] of [['down', 'No internet'], ['hotel', 'No internet'], ['error', 'does not answer']] as const) { server.mood = mood; await join(b.page, code, WORDS); await expect(said).toContainText(text, { timeout: 15_000 }); }
  server.mood = 'up'; await b.page.keyboard.press('Escape'); await expect(button(b.page, 'I have a code')).toBeVisible(); const after = await life(b.page); expect(before.every((x) => after.includes(x))).toBe(true); expect(after.length - before.length).toBeLessThanOrEqual(2);
});
test('no internet on the first day: the words are chosen, the link is made later, and an answer that gets lost makes no second space', async ({ browser, contextOptions }, info) => {
  const server = new FakeServer(); server.mood = 'down'; const a = await device(browser, { ...contextOptions, ...info.project.use }, server, 'student'); await lock(a.page); await state(a.page, 'No internet for now'); expect(await server.spaces()).toHaveLength(0);
  server.mood = 'deaf'; await exchange(a.page); expect(await server.spaces()).toHaveLength(1); server.mood = 'hotel'; await exchange(a.page); server.mood = 'up'; await exchange(a.page); await state(a.page, 'Everything is exchanged'); expect(await server.spaces()).toHaveLength(1);
});
test('the server is away for a week: everything goes on, the red dot says it, then all of it leaves', async ({ browser, contextOptions }, info) => {
  const server = new FakeServer(), a = await device(browser, { ...contextOptions, ...info.project.use }, server, 'student'); await lock(a.page); await state(a.page, 'Everything is exchanged'); const held = (await server.spaces())[0]!.messages.length; server.mood = 'error';
  const now = await a.page.evaluate(() => Date.now()); await a.page.clock.setSystemTime(now + 7 * 86_400_000); await tell(a.page, 'physics from 14:00 to 15:00'); await visit(a.page, '#/settings/care'); await expect(a.page.locator('.checks').first()).toContainText('Last exchange 7 days ago', { timeout: 15_000 }); await expect(a.page.locator('.checks').first()).toContainText(/\d+ entries wait here, safe/);
  server.mood = 'up'; await a.page.locator('.checks').first().locator('li').filter({ hasText: 'Last exchange' }).getByRole('button').click(); await expect(a.page.locator('.checks').first()).toContainText('Your devices are linked', { timeout: 15_000 }); expect((await server.spaces())[0]!.messages.length).toBeGreaterThan(held);
});
test('unlink, and erase the server copy: my days stay here', async ({ browser, contextOptions }, info) => {
  const server = new FakeServer(), a = await device(browser, { ...contextOptions, ...info.project.use }, server, 'student'), code = await lock(a.page); await state(a.page, 'Everything is exchanged'); const n = (await life(a.page)).length;
  await visit(a.page, '#/settings/devices'); await button(a.page, /^Unlink this device/).click(); await button(a.page, 'Unlink').click(); await expect(button(a.page, 'I have a code')).toBeVisible(); expect(await server.spaces()).toHaveLength(1);
  await button(a.page, 'I have a code').click(); await join(a.page, code, WORDS); await expect(a.page.locator('.code b')).toBeVisible({ timeout: 20_000 }); await state(a.page, 'Everything is exchanged');
  server.mood = 'down'; await button(a.page, /^Erase the server copy/).click(); await button(a.page, 'Erase it').click(); await expect(a.page.locator('.toast')).toContainText('Nothing was changed'); server.mood = 'up'; await button(a.page, 'Erase it').click(); await expect(button(a.page, 'I have a code')).toBeVisible(); expect(await server.spaces()).toHaveLength(0); expect((await life(a.page)).length).toBeGreaterThanOrEqual(n);
});
