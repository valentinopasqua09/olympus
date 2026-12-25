// Gate 6: a beginner who only reads the screen finishes the tour alone, and leaves with a good first plan.
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { calm, nervousTime, open, visit, watch } from './help.ts';
import { file } from './lives.ts';
import { FakeServer } from './server.ts';

// The tour links my devices: the server is played here, and the page must not hide behind its service worker (WebKit).
test.use({ timezoneId: 'Europe/Paris', locale: 'en-GB', serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
const faults = new WeakMap<Page, string[]>();
const servers = new WeakMap<Page, FakeServer>();
test.beforeEach(async ({ page, context }) => { const server = new FakeServer(); servers.set(page, server); await server.join(context); faults.set(page, watch(page)); page.setDefaultTimeout(process.env.CI ? 15_000 : 6000); });
test.afterEach(({ page }) => { expect(faults.get(page)).toEqual([]); });
const main = (page: Page) => page.locator('main'), button = (from: Page | Locator, name: string | RegExp) => from.getByRole('button', { name, exact: typeof name === 'string' }), go = (page: Page) => page.locator('.foot .btn.primary'), title = (page: Page) => main(page).locator('h1').first();
/** On the next screen, whatever it is. */
async function onwards(page: Page, act: () => Promise<void>): Promise<void> { const before = await title(page).innerText(); await act(); await expect(title(page)).not.toHaveText(before); }

/** What a person knows about themselves. The beginner matches it with what is written on the screen, never with the inside of the app. */
interface Beginner { fields: [label: RegExp, answer: string][]; taps: RegExp[]; choices: RegExp[]; week: Record<string, string[]> }
const COMMON: [RegExp, string][] = [[/^Birth date/, '2006-03-14'], [/^Secret words/, 'my cat loves blue cheese'], [/^Once more/, 'my cat loves blue cheese']];
const PEOPLE: Record<string, Beginner & { at: string }> = {
  student: { at: '19:40', fields: [...COMMON, [/^I get up at/, '07:15'], [/^Lights out at/, '23:15'], [/^Maths exam/, '2026-11-20'], [/^Physics exam/, '2026-12-03'], [/^Maths starts at/, '09:00'], [/^Maths$/, 'Limits, derivatives'], [/^Physics$/, 'Waves'], [/^Height/, '1m78'], [/^Weight/, '72,5 kg'], [/^My dream/, 'See the northern lights'], [/^My day/, 'up at 8, maths from 10 to noon, lunch, scrolled for an hour'], [/^My next step/, 'Put 100 euros aside']], taps: [/^Studies/, /^Body/, /^Joy/, /^Money/, /^Climbing$/, /^Teaching$/], choices: [/^Good$/, /^Not yet$/], week: { Maths: ['Monday 08:00', 'Monday 09:00', 'Thursday 10:00'], Physics: ['Tuesday 14:00', 'Tuesday 15:00'] } },
  founder: { at: '08:10', fields: [...COMMON, [/^I get up at/, '06:30'], [/^Lights out at/, '22:45'], [/^CS exam/, '2026-11-17'], [/^CS$/, 'Sorting, graphs'], [/^Height/, '165'], [/^Weight/, '130 lb'], [/^Its name/, 'Maths tutoring'], [/^Budget/, '50'], [/^My dream/, 'Live by the sea'], [/^My day/, 'Up at 6h30, emails until 8'], [/^My next step/, 'Find five clients']], taps: [/^Money/, /^Studies/, /^Joy/, /^Body/, /^Boxing$/, /^Coding$/, /^Selling$/], choices: [/^Great$/, /^Yes$/, /^I sell my time$/], week: { CS: ['Wednesday 09:00', 'Wednesday 10:00'] } },
  night: { at: '01:40', fields: [...COMMON, [/^Chemistry exam/, '2026-11-26'], [/^Chemistry$/, 'Acids\u00a0and bases'], [/^Height/, '180'], [/^Weight/, '80'], [/^My dream/, 'Learn to surf'], [/^My day/, 'gym 1h then netflix'], [/^My next step/, 'Spend less']], taps: [/^Joy/, /^Body/, /^Studies/, /^Money/, /^Gym$/, /^Music$/], choices: [/^Low$/, /^Not yet$/], week: { Chemistry: ['Friday 13:00'] } },
};
interface Trip { screens: string[]; taps: number; seconds: number; skipped: string[] }
/** Reads one screen, answers what it knows, goes on. A tired student: 200 words a minute, 1.2 seconds for a tap, 3 letters a second. */
async function screen(page: Page, who: Beginner, trip: Trip): Promise<void> {
  const name = await title(page).innerText(), tap = async (l: Locator) => { trip.taps++; trip.seconds += 1.2; await l.click(); }; trip.screens.push(name); trip.seconds += (await main(page).innerText()).split(/\s+/).length / 3.3;
  const week = page.getByRole('group', { name: 'My week' });
  if (await week.count()) for (const [subject, hours] of Object.entries(who.week)) { await tap(button(main(page), subject)); for (const h of hours) { await tap(week.getByRole('button', { name: new RegExp(`^${h}`) })); await expect(week.getByRole('button', { name: new RegExp(`^${h}: `) })).toHaveAttribute('aria-pressed', 'true'); } }
  for (const c of who.choices) { const r = main(page).getByRole('radio', { name: c }); if (await r.count()) { trip.taps++; trip.seconds += 1.2; await r.first().click(); } }
  if (!(await week.count())) for (const t of who.taps) { const b = main(page).getByRole('button', { name: t, pressed: false }); if (await b.count()) await tap(b.first()); }
  // A field may appear after another one is filled: two looks are enough.
  const done = new Set<string>(); for (let look = 0; look < 2; look++) for (const f of await main(page).locator('input:visible:not([readonly]), textarea:visible').all()) {
    const label = await f.evaluate((e) => ((e as HTMLInputElement).labels?.[0]?.textContent ?? e.getAttribute('aria-label') ?? '').trim()), known = who.fields.find(([l]) => l.test(label)); if (!known || done.has(label)) continue; done.add(label); await f.fill(known[1]); trip.taps++; trip.seconds += 1.2 + known[1].length / 3;
  }
  const send = button(main(page), 'Send'); if (await send.count() && await send.isEnabled()) { await tap(send); await expect(page.locator('.tt .tb').first()).toBeVisible(); }
  if ((await go(page).innerText()) === 'Lock my days') { trip.taps++; await onwards(page, () => go(page).click()); trip.screens.push(await title(page).innerText()); }
  /* The last screen thinks for a moment, and has nothing to skip. */ if (!(await button(main(page), 'Later').count())) await expect(go(page)).toBeEnabled();
  if (/^Yes, call/.test(await go(page).innerText()) || !(await go(page).isEnabled())) { trip.skipped.push(name); await onwards(page, () => tap(button(main(page), 'Later'))); return; }
  const last = /Start my first day/.test(await go(page).innerText()); if (last) { await tap(go(page)); await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible(); return; }
  await onwards(page, () => tap(go(page)));
}
for (const [name, who] of Object.entries(PEOPLE)) test(`a beginner (${name}) finishes the tour alone`, async ({ page }, info) => {
  test.setTimeout(150_000); await open(page, 'nobody', who.at); await expect(main(page)).toContainText('I am Zeus'); await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0); const trip: Trip = { screens: [], taps: 0, seconds: 0, skipped: [] };
  while (!(await page.getByRole('navigation', { name: 'Main' }).count())) { expect(trip.screens.length, trip.screens.join(' > ')).toBeLessThan(24); await screen(page, who, trip); }
  info.annotations.push({ type: 'tour', description: `${trip.screens.length} screens, ${trip.taps} taps, ${(trip.seconds / 60).toFixed(1)} min` }); console.log(`${name}: ${trip.screens.length} screens, ${trip.taps} taps, about ${(trip.seconds / 60).toFixed(1)} min. Left for later: ${trip.skipped.join(', ') || 'nothing'}`);
  expect(trip.seconds / 60, 'about ten minutes').toBeLessThan(10); expect(trip.skipped.filter((s) => s !== 'May I call you?')).toEqual([]);
  // The secret words really made a space, and only locked things went there.
  const server = servers.get(page)!; expect(await server.spaces()).toHaveLength(1); await expect.poll(async () => (await server.spaces())[0]!.messages.length, { timeout: 15_000 }).toBeGreaterThan(0);
  // A real first plan, today or tomorrow, and nothing lies over it.
  await expect(page.locator('.toast')).toHaveCount(0); await expect(main(page)).not.toContainText('Tell me who you are');
  if (who.at < '05') { await expect(main(page)).toContainText('Time to sleep'); await expect(main(page)).not.toContainText('Free day'); await expect(page.locator('.next')).toHaveCount(0); } else await expect(page.locator('.next, .now .quest').first()).toBeVisible();
  await visit(page, `#/plan/${/* at 01:40 the day before is not over */ who.at < '05' ? '2026-11-12' : '2026-11-13'}`); await expect(page.locator('.tt .plan .tb, .tt .tb').first()).toBeVisible();
  // Everything typed is really there.
  await visit(page, '#/settings/me'); await expect(page.getByLabel('Birth date')).toHaveValue('2006-03-14'); await expect(page.getByLabel(/^Height/)).toHaveValue(String({ student: 178, founder: 165, night: 180 }[name])); const up = who.fields.find(([l]) => l.test('I get up at'))?.[1]; if (up) await expect(page.getByLabel('I get up at')).toHaveValue(up);
  await visit(page, '#/settings/week'); for (const s of Object.keys(who.week)) await expect(main(page)).toContainText(s); await visit(page, '#/life'); await expect(main(page)).toContainText(who.fields.find(([l]) => l.test('My dream'))![1]);
  await visit(page, '#/settings/tour'); await expect(main(page)).toContainText('1 thing is still open'); await page.reload(); await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});
test('someone who skips everything still gets a plan, and the rest comes back one by one', async ({ page }) => {
  test.setTimeout(90_000); await open(page, 'nobody', '18:10'); await onwards(page, () => go(page).click());
  for (let i = 0; i < 18; i++) { const later = button(main(page), 'Later'); if (await later.count()) await onwards(page, () => later.click()); else if ((await go(page).innerText()) === 'Continue') await onwards(page, () => go(page).click()); }
  await expect(go(page)).toHaveText('Start my first day'); await go(page).click(); await expect(page.locator('.next')).toBeVisible(); await expect(page.locator('.side-quest')).toHaveCount(0);
  // The day after, one small quest. Done, it leaves.
  await page.clock.setFixedTime(new Date('2026-11-13T10:00:00+01:00')); await page.reload(); await calm(page); const side = page.locator('.side-quest'); await expect(side).toContainText('Give Job your exam dates'); await side.getByRole('link', { name: 'Do it' }).click();
  await page.getByLabel('Maths exam').fill('2026-11-20'); await go(page).click(); await expect(page.locator('.toast')).toContainText('The plan follows'); await expect(side).toHaveCount(0); await visit(page, '#/job'); await expect(main(page)).toContainText('Maths exam');
});
test('mistakes are caught kindly, and nothing impossible goes through', async ({ page }) => {
  await open(page, 'nobody', '18:10'); await onwards(page, () => go(page).click()); const bad = page.locator('.note.bad, .hint.bad');
  await page.getByLabel('Birth date').fill('2026-03-14'); await expect(bad).toContainText('Check the year'); await expect(go(page)).toBeDisabled(); await page.getByLabel('Birth date').fill('2006-03-14'); await expect(bad).toHaveCount(0); await expect(main(page)).toContainText('20 years old'); await onwards(page, () => go(page).click());
  await page.getByLabel('Lights out at').fill('05:00'); await expect(bad).toBeVisible(); await expect(go(page)).toBeDisabled(); await page.getByLabel('Lights out at').fill('00:30'); await expect(bad).toHaveCount(0); await expect(main(page)).toContainText('7 h 30 in bed'); await onwards(page, () => go(page).click());
  await visit(page, '#/start/exams'); await page.getByLabel('Physics exam').fill('2026-11-02'); await expect(bad).toContainText('already here or over'); await expect(go(page)).toBeDisabled(); await page.getByLabel('Physics exam').fill('2062-11-20'); await expect(bad).toContainText('Check the year'); await page.getByLabel('Physics exam').fill('2026-11-13'); await expect(main(page)).toContainText('Physics comes first, tomorrow');
  await visit(page, '#/start/body'); await page.getByLabel('Height').fill('17'); await page.getByLabel('Weight').fill('160'); await page.getByLabel('Weight').blur(); await expect(bad.first()).toContainText('Is that all?'); await expect(bad.last()).toContainText('140 kg, or 140 lb'); await expect(go(page)).toBeDisabled(); await page.getByLabel('Height').fill("5'10"); await page.getByLabel('Weight').fill('160 lb'); await expect(main(page)).toContainText('72.6 kg. Right?'); await expect(go(page)).toBeEnabled();
  await visit(page, '#/start/dreams'); await page.getByLabel('My dream').fill('Fly'); for (let i = 0; i < 8; i++) await button(main(page), /^Less|Age.*(less|down|minus)/i).first().click(); await expect(bad).toContainText('Choose a later age'); await expect(go(page)).toBeDisabled();
  await visit(page, '#/start/safe'); await page.getByLabel('Secret words').fill('short'); await expect(bad).toContainText('12 letters'); await page.getByLabel('Secret words').fill('my cat loves blue cheese'); await page.getByLabel('Once more').fill('my dog'); await expect(bad).toContainText('different'); await expect(go(page)).toBeDisabled();
});
test('closed in the middle: it goes on from the same place, and nothing is lost', async ({ page }) => {
  await open(page, 'nobody', '18:10'); await onwards(page, () => go(page).click()); await page.getByLabel('Birth date').fill('2006-03-14'); await onwards(page, () => go(page).click()); await page.getByLabel('I get up at').fill('06:45'); await onwards(page, () => go(page).click()); await expect(title(page)).toHaveText('Your classes');
  await button(page, 'Stop for now').click(); const side = page.locator('.side-quest'); await expect(side).toContainText('Finish the tour with Zeus'); await expect(side).toContainText('3 of 20 done'); await page.reload(); await calm(page); await side.getByRole('link', { name: 'Go on' }).click(); await expect(title(page)).toHaveText('Your classes');
  await page.getByRole('link', { name: 'Back' }).click(); await expect(page.getByLabel('I get up at')).toHaveValue('06:45');
});
test('played again from the settings: my answers are still there, and "Later" erases nothing', async ({ page }) => {
  await open(page, 'founder', '16:40', '#/settings/tour'); await button(main(page), 'Play it again').click(); await expect(main(page)).toContainText('I am Zeus'); await onwards(page, () => go(page).click()); const before = await page.getByLabel('Birth date').inputValue(); await onwards(page, () => button(main(page), 'Later').click()); await page.getByRole('link', { name: 'Back' }).click(); await expect(page.getByLabel('Birth date')).toHaveValue(before);
  await visit(page, '#/start/sports'); await expect(main(page).locator('.chip[aria-pressed=true]').first()).toBeVisible(); await visit(page, '#/start/classes'); await expect(page.locator('.wgrid button[aria-pressed=true]').first()).toBeVisible(); await button(page, 'Stop for now').click(); await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});
test('I already use Olympus: my copy brings everything back', async ({ page }) => {
  await open(page, 'nobody', '18:10'); await button(main(page), 'I already use Olympus').click(); await page.locator('dialog.sheet[open] input[type=file]').setInputFiles({ name: 'olympus.json', mimeType: 'application/json', buffer: readFileSync(file('student')) }); await expect(page.locator('.toast')).toContainText('Welcome back', { timeout: 20_000 }); await calm(page); await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});
test('look around first: the app opens, and the tour waits', async ({ page }) => {
  await open(page, 'nobody', '14:00'); await button(main(page), 'Look around first').click(); await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible(); await expect(page.locator('.side-quest')).toContainText('Finish the tour with Zeus'); await visit(page, '#/plan'); await visit(page, '#/tell');
});
test('the robot stays nervous on a slow machine: a double tap handed over late is still one double tap', async ({ page }) => {
  const taps = async (fixed: boolean): Promise<number> => {
    if (fixed) await page.addInitScript(nervousTime); await page.goto('/olympus/'); await expect(main(page)).toContainText('I am Zeus');
    await page.evaluate(() => { const b = document.createElement('button'); b.id = 'slow'; b.style.cssText = 'position:fixed;inset:0;z-index:99'; document.body.append(b); b.addEventListener('click', () => { b.dataset.n = String(Number(b.dataset.n ?? 0) + 1); const t = Date.now(), end = performance.now() + 600; while (performance.now() < end && t); }); });
    await page.locator('#slow').evaluate(() => undefined); const box = { x: 100, y: 300 }; await page.mouse.dblclick(box.x, box.y, { delay: 20 }); await page.waitForTimeout(200); return Number(await page.locator('#slow').getAttribute('data-n'));
  };
  expect(await taps(false)).toBe(2); expect(await taps(true)).toBe(1);
});
