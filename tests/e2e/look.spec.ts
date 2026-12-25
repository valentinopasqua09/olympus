// Every screen, light and dark, phone and Mac: is it readable, touchable, complete?
import { expect, test } from '@playwright/test';
import { STEPS } from '../../src/app/setup.ts';
import { audit } from './audit.ts';
import { calm, open, ready, visit, watch } from './help.ts';

test.use({ bypassCSP: true, contextOptions: { reducedMotion: 'reduce' }, timezoneId: 'Europe/Paris', locale: 'en-GB' });
const PLACES = ['', 'tell', 'plan', 'job', 'job/maths', 'money', 'hercules', 'life', 'reports/day', 'reports/week', 'reports/month', 'inbox', 'settings', 'settings/me', 'settings/week', 'settings/subjects', 'settings/sports', 'settings/habits', 'settings/weights', 'settings/ideas', 'settings/words', 'settings/copy', 'settings/look', 'settings/tour', 'settings/devices', 'settings/calls', 'settings/care', ...STEPS.map((s) => `start/${s.id}`)];

for (const colorScheme of ['light', 'dark'] as const) test.describe(colorScheme, () => {
  test.use({ colorScheme });
  for (const life of ['founder', 'newcomer', 'nobody'] as const) test(`${life}: every screen is readable and touchable`, async ({ page }, info) => {
    test.setTimeout(240_000); const faults = watch(page), finger = info.project.name === 'iphone' ? 44 : 24; await open(page, life);
    for (const p of PLACES) { await visit(page, `#/${p}`); await page.waitForTimeout(250); await calm(page); faults.push(...await audit(page, `#/${p}`, { finger })); }
    expect(faults.join('\n')).toBe('');
  });
  for (const p of ['', 'plan', 'job', 'job/maths', 'money', 'hercules', 'life', 'settings/week', 'settings/habits']) test(`every sheet of #/${p}`, async ({ page }, info) => {
    page.setDefaultTimeout(process.env.CI ? 20_000 : 4000); const faults = watch(page), finger = info.project.name === 'iphone' ? 44 : 24, seen = new Set<string>(), buttons = page.locator('main button:visible:not(.hide *)'); await open(page, 'founder', '16:40', `#/${p}`); await page.waitForTimeout(250);
    const names = await buttons.evaluateAll((l) => l.map((b) => (b as HTMLButtonElement).disabled || b.hasAttribute('aria-pressed') ? '' : (b.getAttribute('aria-label') ?? (b as HTMLElement).innerText).replace(/\s+/g, ' ')));
    for (const [i, what] of names.entries()) {
      // Three of a kind are enough: rows of the same list open the same sheet.
      const kind = what.replace(/[\d:,.%€]+/g, '#').slice(0, 14); if (!what || /^Delete|^Forget|^Clear|^Replan|^Not for me/.test(what) || [...seen].filter((s) => s.startsWith(kind)).length >= 2) continue; seen.add(`${kind}${i}`);
      await buttons.nth(i).click(); await page.waitForTimeout(120); await calm(page); const sheet = page.locator('dialog.sheet[open]');
      if (await sheet.count()) { faults.push(...await audit(page, `#/${p} > ${await sheet.locator('h2').first().innerText()}`, { inside: 'dialog.sheet[open]', finger })); await page.keyboard.press('Escape'); await expect(sheet).toHaveCount(0); seen.add(`sheet ${what}`); }
      if (new URL(page.url()).hash !== `#/${p}`) { await visit(page, `#/${p}`); await page.waitForTimeout(150); }
      if ((await buttons.count()) !== names.length) { await page.reload(); await ready(page); await page.waitForTimeout(250); if ((await buttons.count()) !== names.length) break; }
    }
    expect([...seen].filter((s) => s.startsWith('sheet')).length).toBeGreaterThan(0); expect(faults.join('\n')).toBe('');
  });
});
test('very large letters on a phone, a page made twice as big on a Mac: nothing goes sideways, nothing is cut', async ({ page }, info) => {
  test.setTimeout(120_000); const faults = watch(page), phone = info.project.name === 'iphone'; if (!phone) await page.setViewportSize({ width: 640, height: 450 }); await open(page, 'founder'); if (phone) await page.evaluate(() => { document.documentElement.style.fontSize = '28px'; });
  for (const p of PLACES) { await visit(page, `#/${p}`); await page.waitForTimeout(200); await calm(page); faults.push(...(await audit(page, `#/${p}`, { finger: 24 })).filter((f) => /sideways|cut/.test(f))); }
  expect(faults.join('\n')).toBe('');
});
// Found by playing three days: a dream with a long name made the grade screen wider than the phone.
test('very long names everywhere: no screen goes sideways', async ({ page }) => {
  test.setTimeout(120_000); const faults = watch(page); await open(page, 'founder', '21:30'); let long = 0;
  for (const p of PLACES) {
    await visit(page, `#/${p}`); await page.waitForTimeout(200); await calm(page);
    long += await page.evaluate(() => { const l = [...document.querySelectorAll('main b, main .cut, main li > span, main q')].filter((e) => !e.children.length && !e.closest('.num') && /[a-z]{3}/i.test(e.textContent ?? '')); for (const e of l) e.textContent = 'See the northern lights with my brother and my cousins: find out what it really costs this winter'; return l.length; });
    faults.push(...(await audit(page, `#/${p}`, { finger: 24 })).filter((f) => /sideways/.test(f)));
  }
  expect(long).toBeGreaterThan(60); expect(faults.join('\n')).toBe('');
});
test('the inspector itself: it sees faults planted on purpose', async ({ page }) => {
  await open(page, 'nobody'); expect(await audit(page, 'before', { finger: 24 })).toEqual([]);
  await page.evaluate(() => { document.querySelector('main')!.insertAdjacentHTML('beforeend', '<div class="card" style="background:#fff"><svg width="80" height="30"><text x="4" y="20">20</text><text x="10" y="20">19.3</text></svg><ul class="twin"><li><span class="num"><b>0 min</b><small> was 0 min</small></span><i style="width:90px"></i><i class="old" style="width:90px"></i></li></ul><p style="color:#a9a9b5">too pale</p><button style="width:14px;height:14px"></button><p style="width:90px;height:2.4em;line-height:1.2;overflow:hidden;color:#a9a9b5;background:#fff">pale lines seen, and one more that is cut away below them</p><p style="width:80px;overflow:hidden;white-space:nowrap">a long line that does not fit</p><p style="width:22px;overflow-wrap:anywhere">1234567.5</p><div style="width:3000px">wide</div></div>'); });
  const seen = (await audit(page, 'after', { finger: 24 })).join('\n'); for (const fault of ['contrast', 'too small to touch', 'text is cut', 'goes sideways', 'button-name', 'number broken in two', 'words on each other', 'a long bar for nothing', 'a grey bar for nothing']) expect(seen).toContain(fault);
  expect(seen, 'the visible lines of a cut text are still measured').toMatch(/contrast [\d.]+, needs 4.5: "pale lines seen/);
});
