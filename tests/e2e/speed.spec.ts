// Speed with three years of life inside. Local and at each gate: OLYMPUS_LONG=1 npx playwright test speed --workers=1
import { expect, test } from '@playwright/test';
import { calm, open, ready, visit } from './help.ts';

test.skip(!process.env.OLYMPUS_LONG, 'needs three years of data: OLYMPUS_LONG=1');
test.use({ timezoneId: 'Europe/Paris', locale: 'en-GB', contextOptions: { reducedMotion: 'reduce' } });
test('three years inside: everything stays quick', async ({ page, browserName }, info) => {
  test.setTimeout(180_000); page.setDefaultTimeout(20_000) /* it hung once, and nothing said where: now the step that waits is named */; await open(page, 'long', '16:40'); const times: Record<string, number> = {}, took = async (name: string, f: () => Promise<unknown>) => { const t = Date.now(); await f(); times[name] = Date.now() - t; };
  // Twice: the first one also warms the browser. The slower one counts.
  for (const n of [1, 2]) await took(`open ${n}`, async () => { await page.reload(); await ready(page); }); await calm(page);
  for (const to of ['plan', 'job', 'money', 'hercules', 'life', 'reports', 'inbox', 'settings']) { await visit(page, '#/'); await took(to, () => visit(page, `#/${to}`)); }
  await visit(page, '#/'); const tick = page.locator('.next .tick'), name = (await tick.getAttribute('aria-label'))!;
  /** From the finger to the changed drawing, measured inside the page. */
  times.tap = await page.evaluate(async (label) => { const b = document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(label)}"]`)!, t = performance.now(); b.click(); while (!document.querySelector(`[aria-label="${CSS.escape(label)}"][aria-pressed="true"]`)) { if (performance.now() - t > 5000) break; await new Promise((r) => setTimeout(r, 1)); } return performance.now() - t; }, name);
  await calm(page); await visit(page, '#/tell'); await page.getByLabel('My day').fill('up at 8, maths from 4 to 5, gym 45 min'); await took('send', async () => { await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(page.locator('.tt .tb')).not.toHaveCount(0); });
  console.log(info.project.name, browserName, JSON.stringify(times));
  expect(Math.max(times['open 1']!, times['open 2']!)).toBeLessThan(2000); expect(times.tap).toBeLessThan(100); for (const s of ['plan', 'job', 'money', 'hercules', 'life', 'reports', 'inbox', 'settings']) expect(times[s], s).toBeLessThan(500);
});
