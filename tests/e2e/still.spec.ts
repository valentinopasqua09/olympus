// A screen nobody touches must cost nothing: the battery, and the first tap on a slow phone, depend on it.
import { expect, test, type Page } from '@playwright/test';
import { message, open, visit } from './help.ts';

test.use({ timezoneId: 'Europe/Paris', locale: 'en-GB', contextOptions: { reducedMotion: 'no-preference' } });
/** What never stops moving. A part inside a drawing makes the phone draw the whole picture again each time, so only whole pictures may move. */
const moving = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations === Infinity).map((a) => { const e = (a.effect as KeyframeEffect).target!; return { name: (a as CSSAnimation).animationName, inside: e instanceof SVGElement && e.ownerSVGElement !== null }; }));
const drawings = (page: Page) => page.evaluate(() => (window as unknown as { drawn: number }).drawn);
const count = (page: Page) => page.addInitScript(() => { const w = window as unknown as { drawn: number }, p = CanvasRenderingContext2D.prototype, old = p.clearRect; w.drawn = 0; p.clearRect = function (...a) { w.drawn++; old.apply(this, a); }; });
const during = async (page: Page, ms = 700) => { const a = await drawings(page); await page.waitForTimeout(ms); return await drawings(page) - a; };

for (const look of ['light', 'dark'] as const) test(`${look}: a still screen is really still`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: look }); await open(page, 'student', '16:40');
  for (const p of ['plan', 'tell', 'job', 'money', 'hercules', 'life', 'reports', 'inbox', 'settings']) { await visit(page, `#/${p}`); expect(await moving(page), p).toEqual([]); }
  await visit(page, '#/'); const home = await moving(page); expect(home.filter((x) => x.inside)).toEqual([]); expect(home.length).toBeLessThanOrEqual(4);
});
test('a test waits for the new screen, even when it comes late', async ({ page }) => {
  await page.addInitScript(() => { let late = false; addEventListener('hashchange', (e) => { if (late) return; e.stopImmediatePropagation(); setTimeout(() => { late = true; dispatchEvent(new HashChangeEvent('hashchange')); late = false; }, 900); }, true); });
  await open(page, 'nobody'); await visit(page, '#/plan'); expect(await page.locator('main').getAttribute('class')).toContain('p-plan');
});
test('the robot hears a message even when it wakes late, never one that did not come, nor one from before its last tap', async ({ page }) => {
  await open(page, 'student', '16:40', '#/settings/me'); await page.getByRole('button', { name: 'I am ill' }).or(page.locator('main .card').filter({ hasText: 'I am ill' }).getByRole('button', { name: 'Start', exact: true })).first().click();
  await page.waitForTimeout(5000); await expect(page.locator('.toast')).toHaveCount(0); const words = await page.evaluate(() => { const h = (window as unknown as { heard: { said: string[]; from: number } }).heard; return h.said.slice(h.from); }); expect(words.length).toBeGreaterThan(0);
  await message(page, words[0]!, 500); await expect(message(page, 'never said', 500)).rejects.toThrow(/Messages drawn since the last tap/);
  await page.locator('main h1').click(); await expect(message(page, words[0]!, 500)).rejects.toThrow(/Messages drawn since the last tap/);
});
test('the storm of Zeus plays, rests, and wakes when I touch', async ({ page }) => {
  await count(page); await open(page, 'student', '16:40'); expect(await during(page)).toBeGreaterThan(2);
  await page.clock.fastForward(13_000); /* A slow machine needs a moment to see the new time. Far less than the 12 seconds of a storm that would start again. */ await expect.poll(() => during(page), { timeout: 5000 }).toBe(0);
  await page.locator('main h1').first().click(); expect(await during(page)).toBeGreaterThan(2);
});
test('on a phone too slow for the storm, it stops by itself and stays quiet', async ({ page }) => {
  await count(page); await open(page, 'student', '16:40'); expect(await during(page)).toBeGreaterThan(2);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000)); for (let i = 0; i < 6; i++) await page.clock.fastForward(300); await page.clock.resume(); await page.waitForTimeout(100);
  expect(await during(page)).toBe(0); await page.locator('main h1').first().click(); expect(await during(page)).toBe(0);
});
