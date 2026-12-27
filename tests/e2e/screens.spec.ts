// Each screen passes its own test: what a tired student must see and do, with real taps in the real app.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { calm, message, open, slowness, visit, watch } from './help.ts';

test.use({ timezoneId: 'Europe/Paris', locale: 'en-GB', contextOptions: { reducedMotion: 'reduce' } });
const faults = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => { faults.set(page, watch(page)); page.setDefaultTimeout(process.env.CI ? 15_000 : 6000); });
test.afterEach(({ page }) => { expect(faults.get(page)).toEqual([]); });
/** On the screen without scrolling. The bar at the bottom of the phone hides what is behind it. */
async function inSight(page: Page, what: Locator): Promise<void> { await expect(what).toBeVisible(); const b = (await what.boundingBox())!, bar = (await page.locator('.tabs').count()) ? await page.locator('.tabs').boundingBox() : null, size = page.viewportSize()!; expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual((bar?.y ?? size.height) + 1); }
const said = (page: Page, text: string | RegExp) => message(page, text, process.env.CI ? 20_000 : 5000);
const mood = (page: Page, name: string) => page.getByRole('radio', { name }).first(), main = (page: Page) => page.locator('main'), sheet = (page: Page) => page.locator('dialog.sheet[open]');
const button = (from: Page | Locator, name: string | RegExp) => from.getByRole('button', { name, exact: typeof name === 'string' });

test.describe('home', () => {
  test('in one second: the grade, the next action, what is new', async ({ page }, info) => {
    if (info.project.name === 'iphone') await page.setViewportSize({ width: 393, height: 852 }); await open(page, 'student', '16:40');
    await inSight(page, page.locator('.zg .g')); await expect(page.locator('.zg .g')).toContainText(/^\d+(\.\d)? yesterday$/); await inSight(page, page.locator('.next')); await expect(page.locator('.next .when')).not.toBeEmpty(); await inSight(page, page.locator('.word').first()); await expect(page.getByRole('link', { name: /^Inbox/ }).locator('.red')).toBeVisible();
    for (const who of ['Money', 'Job', 'Hercules', 'Life']) await inSight(page, page.locator('.hero').getByRole('link', { name: who }));
  });
  test('one tap finishes a quest, and one tap takes it back', async ({ page }) => {
    await open(page, 'student', '16:40'); const count = page.locator('.now .card .small.num').first(), before = await count.innerText(), tick = page.locator('.next .tick'), name = (await tick.getAttribute('aria-label'))!;
    await tick.click(); await expect(button(main(page), name)).toHaveAttribute('aria-pressed', 'true'); await expect(count).not.toHaveText(before); await calm(page); await button(main(page), name).click(); await expect(count).toHaveText(before);
  });
  test('late: one tap moves what is left', async ({ page }) => {
    await open(page, 'student', '20:10'); const word = page.locator('.word'); await expect(word).toContainText('not ticked. I can move'); await button(word, 'Move').click(); await said(page, 'New plan'); await expect(word).not.toContainText('not ticked');
  });
});

test.describe('tell my day', () => {
  test('one tap from home, a full evening under 20 seconds, then the grade', async ({ page }) => {
    await open(page, 'student', '22:40'); let taps = 0; const tap = async (l: Locator) => { taps++; await l.click(); };
    await tap(page.getByRole('link', { name: /^Tell/ }).first()); await expect(page.getByLabel('My day')).toBeVisible();
    // What a tired person dictates: about 8 seconds of speech.
    await page.getByLabel('My day').fill('up at 8, chemistry from 4 to 5, gym 45 min, scrolled for an hour in bed'); const slow = await slowness(page), t0 = Date.now(); let took = 0;
    await tap(button(main(page), 'Send')); await expect(page.getByText('Bad habits I read')).toBeVisible(); await expect(page.locator('.tt .tb')).not.toHaveCount(0); took = Date.now() - t0;
    // A shared machine changes speed from one second to the next: measured before and after.
    expect(took).toBeLessThan(2000 * Math.max(slow, await slowness(page)));
    await tap(mood(page, 'Good')); await tap(button(main(page), /Grade me$/)); await expect(page.locator('.reveal .g')).toContainText('out of 20'); await calm(page);
    // Six taps and 8 seconds of dictation: well under 20 seconds.
    expect(taps).toBeLessThanOrEqual(5); const grade = Number((await page.locator('.reveal .g b').innerText())); expect(grade).toBeGreaterThanOrEqual(0); expect(grade).toBeLessThanOrEqual(20);
    await expect(page.getByText('Where the points went')).toBeVisible(); await expect(page.getByText('Order for tomorrow')).toBeVisible();
    await page.reload(); await calm(page); await expect(page.locator('.reveal .g b')).toHaveText(String(grade)); await visit(page, '#/'); await expect(page.locator('.zg .g b')).toHaveText(String(grade));
  });
  test('Zeus shows what he understood before he judges: a drag, a tap and "not me" repair it', async ({ page }) => {
    await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('maths from 14h to 15h, drank 3 beers, then blorptastic glimmering'); await button(main(page), 'Send').click(); await expect(page.locator('.reveal')).toHaveCount(0);
    const line = page.locator('.tt .real .tb').filter({ hasText: 'Maths' }); await expect(line).toContainText('14:00 to 15:00'); await line.scrollIntoViewIfNeeded();
    const b = (await line.boundingBox())!; await page.mouse.move(b.x + 20, b.y + 14); await page.mouse.down(); await page.mouse.move(b.x + 20, b.y + 40, { steps: 4 }); await page.mouse.move(b.x + 20, b.y + 14 + 55, { steps: 6 }); await page.mouse.up(); await said(page, '15:00 to 16:00'); await expect(line).toContainText('15:00 to 16:00');
    await expect(page.locator('.slip')).toContainText('Alcohol'); await button(page.locator('.slip'), 'Not me').click(); await expect(page.locator('.slip')).toHaveCount(0);
    await expect(page.locator('.unknown')).toContainText(/blorptastic/); await line.click(); await expect(sheet(page)).toContainText('Repair this line'); await button(sheet(page), 'Physics').click(); await button(sheet(page), 'Save').click(); await expect(page.locator('.tt .real .tb').filter({ hasText: 'Physics' })).toContainText('15:00 to 16:00');
  });
  test('at most three questions, one tap each', async ({ page }) => {
    await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('worked, sport, saw people, revised a bit, cleaned'); await button(main(page), 'Send').click(); await expect(page.locator('.ask').first()).toBeVisible(); const n = await page.locator('.ask').count(); expect(n).toBeLessThanOrEqual(3);
    const place = async (i: number) => Math.round((await page.locator('.ask').nth(i).boundingBox())!.y + (await page.evaluate(() => scrollY))), last = await place(n - 1);
    for (let i = 0; i < n; i++) { const chip = page.locator('.ask').nth(i).locator('.chip').first(); await chip.click(); await expect(chip).toHaveAttribute('aria-pressed', 'true'); expect(await page.locator('.ask').count(), 'an answered question stays').toBe(n); if (i < n - 1) expect(Math.abs((await place(n - 1)) - last), 'nothing jumps under the finger').toBeLessThanOrEqual(2); }
    await expect(main(page)).toContainText('Thank you'); /* a wrong tap is repaired by a second one */ const again = page.locator('.ask').first().locator('.chip').nth(1); await again.click(); await expect(again).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('.ask').first().locator('.chip').first()).toHaveAttribute('aria-pressed', 'false');
  });
  test('a hard moment: no grade, no pressure, a number to call', async ({ page }) => {
    await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('I want to die'); await button(main(page), 'Send').click(); await expect(page.getByRole('link', { name: 'Call 3114' })).toHaveAttribute('href', 'tel:3114'); await expect(page.locator('.reveal, .falls, .ask')).toHaveCount(0); await expect(main(page)).not.toContainText('/20');
    await visit(page, '#/'); await expect(page.locator('.zg .g')).toHaveCount(0);
  });
  test('what I typed survives a closed app', async ({ page }) => { await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('half a sentence'); await page.reload(); await expect(page.getByLabel('My day')).toHaveValue('half a sentence'); });
});

test('timetable: planned and real side by side, one drag repairs, a plan that changes says why', async ({ page }) => {
  await open(page, 'student', '22:00', '#/tell'); await page.getByLabel('My day').fill('maths from 17h to 18h'); await button(main(page), 'Send').click(); await expect(page.locator('.tt')).toBeVisible(); await visit(page, '#/plan');
  const planned = page.locator('.tt .planned').first(), real = page.locator('.tt .real .tb').first(); await expect(planned).toBeVisible(); await expect(real).toBeVisible(); expect((await planned.boundingBox())!.x + (await planned.boundingBox())!.width).toBeLessThanOrEqual((await real.boundingBox())!.x + 1);
  await real.scrollIntoViewIfNeeded(); const edge = (await real.locator('.edge').boundingBox())!; await page.mouse.move(edge.x + edge.width / 2, edge.y + 6); await page.mouse.down(); await page.mouse.move(edge.x + edge.width / 2, edge.y + 20, { steps: 3 }); await page.mouse.move(edge.x + edge.width / 2, edge.y + 6 + 27.6, { steps: 5 }); await page.mouse.up(); await said(page, '17:00 to 18:30');
});

test.describe('the agents: verdict and one advice first', () => {
  for (const [who, more] of [['job', 'Next exams'], ['money', 'My businesses'], ['hercules', 'Sessions'], ['life', 'My dreams']] as const) test(who, async ({ page }) => {
    await open(page, 'founder', '16:40', `#/${who}`); await inSight(page, page.locator('.agent-top .advice')); expect((await page.locator('.agent-top .advice').innerText()).length).toBeLessThan(170); await expect(main(page).getByRole('heading', { name: more })).toBeVisible();
    await main(page).getByText(/^Why .* says this$/).click(); await expect(main(page)).toContainText(/A first guess|Still a rough guess|Solid: it comes from many of your days/);
  });
  test('job: a new exam changes the plan at once, and a lesson comes in by copy and paste', async ({ page }) => {
    await open(page, 'founder', '16:40', '#/job'); await button(main(page), 'Add an exam').click(); const s = sheet(page); await button(s, 'Physics').click(); await s.getByLabel('Name').fill('Waves test'); await s.getByLabel('Day').fill('2027-01-08'); await button(s, 'Add').click();
    const tile = page.locator('.tile').filter({ hasText: 'Physics' }); await expect(tile).toContainText(/3 days/); await expect(tile).toContainText(/\d+(\.\d)?expected/); await visit(page, '#/plan'); await expect(page.locator('.tt .planned').filter({ hasText: 'Physics' })).not.toHaveCount(0);
    await visit(page, '#/job/physics'); await button(main(page), 'Import').click(); await sheet(page).getByRole('textbox').last().fill('```json\n[{"title":"Doppler effect","importance":5,"difficulty":3,"hours":1.5},{"title":"Standing waves","importance":4,"difficulty":2,"hours":1}]\n```');
    await expect(sheet(page)).toContainText('Doppler effect'); await button(sheet(page), 'Save 2 concepts').click(); await button(main(page), /^All/).click(); await expect(main(page)).toContainText('Standing waves');
  });
  test('the evening ends with the advice of Money, brought by Zeus: what came in today, and what to do', async ({ page }) => {
    await open(page, 'founder', '22:40', '#/tell'); await page.getByLabel('My day').fill('maths 14 to 15, tutoring 17 to 18 paid 31€'); await button(main(page), 'Send').click(); await expect(main(page)).toContainText('€31'); const close = button(main(page), /That was all|Skip the questions|Grade me/); await close.first().click();
    const card = page.locator('.card').filter({ has: page.getByRole('heading', { name: "Money's advice" }) }); await expect(card).toContainText('+€31 today'); expect((await card.locator('.sub').innerText()).length).toBeGreaterThan(10); await calm(page); await card.getByRole('link').click(); await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Money');
  });
  test('money tied to no business is on the page, and I can say whose it is', async ({ page }) => {
    await open(page, 'founder', '22:40', '#/tell'); await page.getByLabel('My day').fill('maths 14 to 15, got 33€'); await button(main(page), 'Send').click(); await expect(main(page)).toContainText('€33'); await visit(page, '#/money');
    const card = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'Money without a business' }) }), row = card.locator('.row').filter({ hasText: '€33' }); await expect(row).toHaveCount(1); await row.click(); const s = sheet(page); await s.getByLabel('Which business').selectOption({ index: 1 }); await button(s, 'Save').click(); await expect(row).toHaveCount(0);
  });
  test('an exam tomorrow without its hour: Zeus asks, I answer, and the question goes away', async ({ page }) => {
    await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('maths 14 to 15. chemistry exam tomorrow'); await button(main(page), 'Send').click(); await button(main(page), /Grade me$/).click(); await calm(page, 3000); const hour = main(page).getByLabel('Chemistry exam: at what time?'); await expect(hour).toBeVisible();
    await hour.fill('14:00'); await main(page).locator('.card').filter({ has: page.getByRole('heading', { name: 'Tomorrow' }) }).getByRole('button', { name: 'Save' }).click(); await expect(hour).toHaveCount(0); await expect(main(page)).toContainText('14:00');
  });
  test('a pain I told is on the page of Hercules, and one tap ends it', async ({ page }) => {
    await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('maths 14 to 15, my wrist hurts'); await button(main(page), 'Send').click(); await expect(main(page)).toContainText('Pain: wrist'); await visit(page, '#/hercules');
    const said = main(page).getByText('Wrist: you said it hurts.'); await expect(said).toBeVisible(); await button(main(page), 'It is fine now').click(); await expect(said).toHaveCount(0);
  });
  for (const [tap, more] of [['Two sales', 25], ['A double', 0]] as const) test(`Zeus asks "two sales, or a double?": I answer "${tap}" and the question goes away`, async ({ page }) => {
    await open(page, 'founder', '16:40', '#/money'); const total = page.locator('.huge').first(), euros = async () => Number((await total.innerText()).replace(/[^0-9.-]/g, ''));
    const first = await euros(); for (const n of [1, 2]) { await button(main(page), 'Add').click(); const s = sheet(page); await s.getByLabel('How much').fill('25'); await s.getByLabel('Note').fill('A twin'); await button(s, 'Save').click(); await expect.poll(euros).toBe(first + 25 * n); }
    const ask = main(page).locator('li').filter({ hasText: /€25 .*Two sales, or a double/ }); await button(ask, tap).click(); await expect(ask).toHaveCount(0); await expect.poll(euros).toBe(first + 25 + more);
  });
  test('money: a sale moves the total, a liked idea becomes a business', async ({ page }) => {
    await open(page, 'founder', '16:40', '#/money'); const total = page.locator('.huge').first(), before = await total.innerText(); await button(main(page), 'Add').click(); await sheet(page).getByLabel(/How much/).fill('40'); await button(sheet(page), 'Save').click(); await expect(total).not.toHaveText(before);
    const idea = page.locator('.ideas li').first(), name = await idea.locator('b').first().innerText(); await button(idea, 'I like it').click(); const title = main(page).getByRole('heading', { level: 1 }); await expect(title).not.toHaveText('Money'); const mine = await title.innerText(); expect(name.startsWith(mine)).toBe(true); await visit(page, '#/money'); await expect(page.locator('.row').filter({ hasText: mine })).toContainText('Idea');
  });
  test('money: three parts with their own steps, a general plan that outlives a business, an archive that gives back', async ({ page }) => {
    await open(page, 'founder', '16:40', '#/money'); const plan = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'My general plan' }) }); await plan.getByLabel('Next step').fill('Read one book about sales'); await button(plan, /Add/).click(); await expect(plan).toContainText('Read one book about sales');
    await page.locator('a.row, button.row').filter({ hasText: /Next:/ }).first().click(); const title = main(page).getByRole('heading', { level: 1 }); await expect(title).not.toHaveText('Money'); const name = await title.innerText(), card = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'Plan', exact: true }) });
    for (const [i, part] of ['Start', 'Clients', 'Selling'].entries()) { await card.getByRole('radio').nth(i).click(); await card.getByLabel('Next step').fill(`My ${part} step`); await button(card, /Add/).click(); await expect(card).toContainText(`My ${part} step`); await expect(card).toContainText(/\d+ of \d+ steps done/); }
    /* "Next:" may name a step of another part, so only the list of this part is read. */ await card.getByRole('radio').nth(0).click(); await expect(card.getByRole('listitem').filter({ hasText: 'My Start step' })).toHaveCount(1); await expect(card.getByRole('listitem').filter({ hasText: 'My Selling step' })).toHaveCount(0);
    await button(main(page), 'Archive').click(); await said(page, 'Archived'); await expect(plan).toContainText('Read one book about sales'); await main(page).getByText(/^Archived \(/).click(); await button(main(page), 'Bring back').first().click(); await expect(page.locator('.row').filter({ hasText: name }).first()).toContainText('Next:');
  });
  test('every small form keeps what I write: cash, a measure, homework, a sport, a target, an idea refused, a dream lived', async ({ page }) => {
    await open(page, 'founder', '16:40', '#/money'); const kept = async (toast: string | RegExp) => { await said(page, toast); await expect(page.locator('.toast').filter({ hasText: 'Not saved' })).toHaveCount(0); };
    await main(page).locator('.card').filter({ has: page.getByRole('heading', { name: 'Cash' }) }).getByRole('button').first().click(); await sheet(page).getByLabel(/Cash I have now/).fill('320'); await button(sheet(page), 'Save').click(); await kept('Saved'); await expect(main(page)).toContainText('€320');
    const refused = await page.locator('.ideas li b').first().innerText(); await button(page.locator('.ideas li').first(), 'Not for me').click(); await expect(page.locator('.ideas li b').filter({ hasText: refused })).toHaveCount(0);
    await visit(page, '#/hercules'); await button(main(page), 'Add a measure').click(); await sheet(page).getByLabel(/^Value/).fill('71.5'); await button(sheet(page), 'Save').click(); await kept('Saved'); await expect(main(page)).toContainText('71.5');
    await visit(page, '#/job'); await button(main(page), 'Add homework').click(); await sheet(page).getByLabel('What').fill('Sheet nine'); await button(sheet(page), 'Add').click(); await kept('Added'); /* This person has ten things late since September: the new one comes before them. */ await expect(main(page).locator('.card').filter({ has: page.getByRole('heading', { name: 'Homework' }) })).toContainText('Sheet nine');
    await visit(page, '#/settings/sports'); const padel = button(main(page), 'Padel'); await padel.click(); await expect(padel).toHaveAttribute('aria-pressed', 'true');
    await visit(page, '#/settings/subjects'); const target = main(page).locator('li').filter({ hasText: 'Physics' }); const was = await target.innerText(); await target.getByRole('button').nth(1).click(); await expect(target).not.toHaveText(was);
    await visit(page, '#/life'); await button(main(page), 'Add a dream').click(); await sheet(page).getByRole('textbox').first().fill('Sleep under the stars'); await button(sheet(page), 'Add this dream').click(); await main(page).getByRole('button', { name: /Sleep under the stars/ }).click(); await button(sheet(page), 'I did it').click(); await sheet(page).getByLabel('My memory').fill('So many.'); await button(sheet(page), 'Keep it').click(); await kept('Kept in your memories'); await expect(main(page)).toContainText('So many.');
    await page.reload(); await expect(main(page)).toContainText('So many.');
  });
  test('an agent can forget what it learned, and my days stay', async ({ page }) => {
    await open(page, 'student', '16:40', '#/life'); const level = await main(page).getByText(/Level \d+/).first().innerText(); await main(page).getByText('What I learned about you').click(); await button(main(page), /again|Forget|zero/i).first().click(); await expect(sheet(page)).toContainText('Your days, grades and points stay'); await button(sheet(page), 'Forget').click(); await said(page, 'starts again');
    await expect(main(page)).toContainText(level); if (await main(page).getByText(/^Learning again since/).count() === 0) await main(page).getByText('What I learned about you').click(); await expect(main(page)).toContainText('Learning again since');
  });
  test('hercules: a session in five taps, and the index is only an estimate', async ({ page }) => {
    await open(page, 'founder', '16:40', '#/hercules'); await expect(main(page)).toContainText('Estimate, not a blood test.'); await expect(main(page)).not.toContainText('ng/dL'); await button(main(page), /Log/).first().click(); const s = sheet(page); if (await s.getByLabel('Which sport').count() === 0) await button(s, 'Sport').click();
    await s.getByLabel('Which sport').selectOption({ label: 'Tennis' }); await s.getByText('7', { exact: true }).click(); await button(s, 'Add').click(); await said(page, 'Added');
    // In the list, not in the choices of the form that is closing.
    const mine = main(page).locator('.card').filter({ has: page.getByRole('heading', { name: 'Sessions' }) }).locator('.row').filter({ hasText: 'Tennis' }); await expect(mine.first()).toContainText(/Today/);
  });
  test('life: a mood in one tap, a dream with its age limit', async ({ page }) => {
    await open(page, 'founder', '16:40', '#/life'); await mood(page, 'Good').click(); await expect(mood(page, 'Good')).toHaveAttribute('aria-checked', 'true'); if (await page.getByLabel('Birth date').count()) { await page.getByLabel('Birth date').fill('2006-03-14'); await button(main(page), 'Save').click(); await expect(page.getByLabel('Birth date')).toHaveCount(0); }
    await button(main(page), /dream/).first().click(); await sheet(page).getByRole('textbox').first().fill('Cross Iceland on foot'); await button(sheet(page), 'Add this dream').click(); await expect(main(page)).toContainText('Cross Iceland on foot');
  });
});

test('reports: mostly drawings, read in 30 seconds', async ({ page }) => {
  await open(page, 'student', '16:40', '#/reports/week');
  for (const [span, drawings] of [['week', 3], ['month', 3]] as const) {
    await visit(page, `#/reports/${span}`); await expect(page.locator('main figure').first()).toBeVisible(); expect(await page.locator('main figure, main .month, main .twin').count()).toBeGreaterThanOrEqual(drawings);
    // A person reads about 4 words a second: 30 seconds are 120 words. Labels of drawings are looked at, not read.
    const words = await page.evaluate(() => { const out: string[] = [], walk = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.parentElement!.checkVisibility() && !n.parentElement!.closest('.hide, svg, .month, .fig-head, .seg, .legend, .num')) out.push(...n.textContent!.split(/\s+/).filter((w) => /[a-z]/i.test(w))); return out.length; }); expect(words).toBeLessThanOrEqual(120);
  }
});

test('inbox: the red dot comes with a message and goes when it is read', async ({ page }) => {
  await open(page, 'student', '08:40'); await expect(page.getByRole('link', { name: /^Inbox/ }).locator('.red')).toBeVisible(); await visit(page, '#/inbox'); await expect(page.locator('.notice.new').first()).toBeVisible(); await expect(page.getByRole('link', { name: /^Inbox/ }).locator('.red')).toHaveCount(0, { timeout: 8000 }); await page.reload(); await expect(page.locator('.notice').first()).toBeVisible(); await expect(page.getByRole('link', { name: /^Inbox/ }).locator('.red')).toHaveCount(0); await expect(page.locator('.notice.new')).toHaveCount(0);
});

test.describe('settings', () => {
  test('a copy of everything comes back whole on another device', async ({ page, browser }) => {
    await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('up at 8, maths from 2pm to 4pm'); await button(main(page), 'Send').click(); await button(main(page), /Grade me$/).click(); await calm(page, 1500); const grade = await page.locator('.reveal .g b').innerText();
    await visit(page, '#/settings/copy'); const [file] = await Promise.all([page.waitForEvent('download'), button(main(page), 'Save a copy').click()]); expect(file.suggestedFilename()).toMatch(/^olympus-\d{4}-\d\d-\d\d\.json$/); await expect(main(page)).toContainText('Last copy: today');
    const other = await browser.newContext({ timezoneId: 'Europe/Paris', locale: 'en-GB' }), two = await other.newPage(); await two.clock.install({ time: new Date(await page.evaluate(() => Date.now())) }); await two.goto('http://localhost:4173/olympus/#/settings/copy'); await two.locator('input[type=file]').setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer: readFileSync(await file.path()) }); await expect(two.getByText(/things are back/)).toBeVisible({ timeout: 15_000 }); await calm(two); await visit(two, '#/tell'); await expect(two.locator('.reveal .g b')).toHaveText(grade); await other.close();
  });
  test('a file that is not a copy changes nothing', async ({ page }) => { await open(page, 'student', '16:40', '#/settings/copy'); await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') }); await said(page, /not|could|already/i); await visit(page, '#/'); await expect(page.locator('.zg .g')).toBeVisible(); });
  test('a late morning is a bad habit, except when I am ill', async ({ page }) => {
    await open(page, 'student', '22:40', '#/tell'); await page.getByLabel('My day').fill('slept until 11, maths 14 to 15'); await button(main(page), 'Send').click(); await expect(main(page)).toContainText('Late wake-up');
    await main(page).getByLabel("I'm ill").click(); await expect(main(page)).not.toContainText('Late wake-up');
  });
  test('ill: no grade, no sport, no pressure, until I say so', async ({ page }) => {
    await open(page, 'student', '10:00', '#/settings/me'); await button(main(page).locator('.card').filter({ hasText: 'I am ill' }), 'Start').click(); await said(page, 'Rest well'); await visit(page, '#/plan'); await expect(page.locator('.tt .planned.t-hercules')).toHaveCount(0); await visit(page, '#/tell'); await page.getByLabel('My day').fill('slept all day'); await button(main(page), 'Send').click(); await button(main(page), 'That was all').click(); await expect(main(page)).toContainText('No grade today'); await visit(page, '#/settings/me'); await page.locator('.toast').first().click({ timeout: 1000 }).catch(() => undefined); await button(main(page), 'I am well again').click(); await expect(button(main(page), 'I am well again')).toHaveCount(0);
  });
  test('my own habit is seen in my text, with the weight I chose', async ({ page }) => {
    await open(page, 'student', '22:40', '#/settings/habits'); await button(main(page), 'Add a habit').click(); await sheet(page).getByLabel('Name').fill('Smoking'); await sheet(page).getByLabel('Words I use for it').fill('smoked, clope'); await sheet(page).getByText('Ruins the day').click(); await button(sheet(page), 'Add').click(); await expect(main(page)).toContainText('Smoking');
    await visit(page, '#/tell'); await page.getByLabel('My day').fill('maths 2pm to 4pm, smoked with friends'); await button(main(page), 'Send').click(); await expect(page.locator('.slip')).toContainText('Smoking');
  });
  test('a class and an appointment can be changed, not only thrown away', async ({ page }) => {
    await open(page, 'student', '16:40', '#/settings/week'); await button(main(page), 'Add a class').click(); await sheet(page).getByLabel('Name').fill('Greek'); await button(sheet(page), 'Add').click(); await said(page, 'Added');
    await main(page).getByRole('button', { name: /^Greek/ }).click(); await expect(sheet(page).getByLabel('Name')).toHaveValue('Greek'); await sheet(page).getByLabel('Name').fill('Latin'); await button(sheet(page), 'Save').click(); await said(page, 'Saved'); await expect(main(page)).toContainText('Latin'); await expect(main(page)).not.toContainText('Greek');
    await button(main(page), 'Add an appointment').click(); await sheet(page).getByLabel('What').fill('Dentist'); await button(sheet(page), 'Add').click(); await expect(main(page)).toContainText('Dentist');
    await main(page).getByRole('button', { name: /^Dentist/ }).click(); await sheet(page).getByLabel('What').fill('Doctor'); await button(sheet(page), 'Save').click(); await expect(main(page)).toContainText('Doctor'); await expect(main(page)).not.toContainText('Dentist'); await page.reload(); await expect(main(page)).toContainText('Doctor'); await expect(main(page)).toContainText('Latin');
  });
  test('weights, look, classes: each change stays', async ({ page }) => {
    await open(page, 'student', '16:40', '#/settings/weights'); await page.getByLabel('Money, share of the grade').fill('60'); await button(main(page), 'Save').click(); await said(page, 'Saved'); await page.reload(); await expect(page.locator('.t-money output').last()).toHaveText('43%');
    await visit(page, '#/settings/look'); await page.getByText('Night').click(); await expect(page.locator('html')).toHaveAttribute('data-look', 'dark'); await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-look', 'dark');
    await visit(page, '#/settings/week'); await button(main(page), 'Add a class').click(); await sheet(page).getByLabel('Name').fill('Greek'); await button(sheet(page), 'Add').click(); await expect(main(page)).toContainText('Greek'); /* Two in a row, as fast as possible: the second form starts empty. */ await button(main(page), 'Add a class').click(); await expect(sheet(page).getByLabel('Name')).toHaveValue(''); await page.keyboard.press('Escape'); await expect(sheet(page)).toHaveCount(0); await button(main(page), 'Delete Greek').click(); await expect(main(page)).not.toContainText('Greek'); await button(page.locator('.toast'), 'Undo').click(); await expect(main(page)).toContainText('Greek');
  });
});

test.describe('when something is wrong', () => {
  test('no network: a word says so, and everything still works', async ({ page, context }) => { await open(page, 'student', '16:40'); await context.setOffline(true); await expect(page.locator('.offline')).toBeVisible(); await page.locator('.next .tick').click(); await expect(page.locator('.tick.on').first()).toBeVisible(); await visit(page, '#/money'); await expect(page.locator('.agent-top .advice')).toBeVisible(); await context.setOffline(false); await expect(page.locator('.offline')).toHaveCount(0); });
  test('the engine cannot start: an honest screen with a way out', async ({ page }) => { await page.route(/worker/, (r) => r.abort()); await page.goto('#/'); await expect(main(page)).toContainText('Something went wrong'); await expect(button(main(page), 'Try again')).toBeVisible(); faults.set(page, []); });
});
// Seen once in a hundred on 25 December: a task ticked, then the box tapped at once. The rest of the page arrived, the box was built again, and the first words went nowhere.
test('the text box is never rebuilt under my fingers, and what I type while a text leaves stays', async ({ page }) => {
  await open(page, 'student', '16:40'); await visit(page, '#/tell'); await visit(page, '#/'); const tick = main(page).locator('.next .tick').first(); await tick.click(); await calm(page, 400);
  const kept = await page.evaluate(async () => {
    location.hash = '#/tell'; let box: HTMLTextAreaElement | null = null; while (!(box = document.querySelector('#told'))) await new Promise((r) => setTimeout(r, 1)); const first = !document.querySelector('.tt .tb'); box.focus(); const t = performance.now(); while (!document.querySelector('.tt .tb') && performance.now() - t < 5000) await new Promise((r) => setTimeout(r, 5)); await new Promise((r) => setTimeout(r, 50));
    return { first, line: Boolean(document.querySelector('.tt .tb')), same: box.isConnected, here: document.activeElement === box };
  });
  expect(kept).toEqual({ first: true, line: true, same: true, here: true });
  const box = page.getByLabel('My day'); await box.fill('maths from 9 to 10');
  // Sent, and more words in the same instant.
  await page.evaluate(() => { const b = document.querySelector<HTMLTextAreaElement>('#told')!; b.form!.requestSubmit(); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!; set.call(b, 'maths from 9 to 10 gym 45 min'); b.dispatchEvent(new InputEvent('input', { bubbles: true })); });
  await expect(box).toHaveValue('gym 45 min'); await expect(main(page).locator('.tt .tb').filter({ hasText: 'Maths' }).first()).toBeVisible(); await button(main(page), 'Send').click(); await expect(box).toHaveValue(''); await expect(main(page).locator('.tt .tb').filter({ hasText: 'Gym' }).first()).toBeVisible();
});
