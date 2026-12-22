// One real push, end to end, in the real Chrome with a throwaway profile. Run: node scripts/real-push.ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'https://valentinopasqua09.github.io/olympus/';
const profile = mkdtempSync(join(tmpdir(), 'olympus-push-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chrome', headless: false, ignoreDefaultArgs: ['--disable-background-networking'],
});
try {
  await context.grantPermissions(['notifications'], { origin: new URL(url).origin });
  await context.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q.includes('standalone') ? { ...real(q), matches: true } as MediaQueryList : real(q));
  });
  const page = await context.newPage();
  await page.goto(url);
  await page.locator('.row.ok', { hasText: 'Works offline' }).waitFor();
  await page.getByRole('button', { name: 'Start the test' }).click();
  const states = () => page.locator('.row').evaluateAll((rows) => rows.map((r) => `${r.getAttribute('data-state')} ${r.textContent}`));
  for (let i = 0; i < 30 && !(await states()).slice(2).every((t) => /^(ok|bad)/.test(t)); i++) await page.waitForTimeout(1_000);
  console.log((await states()).join('\n'));
  // Like a locked iPhone: the record with the protected key cannot be read when the push arrives.
  const removed = await page.evaluate(() => new Promise<Record<string, string>>((resolve, reject) => {
    const o = indexedDB.open('olympus-keys');
    o.onsuccess = () => {
      const s = o.result.transaction('box', 'readwrite').objectStore('box');
      const g = s.get('space');
      g.onsuccess = () => { s.delete('space').onsuccess = () => { o.result.close(); resolve({ p_space: g.result.spaceId, p_token: g.result.authToken }); }; };
      g.onerror = () => reject(g.error);
    };
  }));
  const start = Date.now();
  let notes: { title: string; body: string }[] = [];
  while (!notes.length && Date.now() - start < 130_000) {
    await page.waitForTimeout(2_000);
    notes = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications())
      .map((n) => ({ title: n.title, body: n.body })));
  }
  console.log('received:', JSON.stringify(notes), `after ${Math.round((Date.now() - start) / 1000)} s`);
  // Give the temporary space back.
  if (removed) {
    const r = await fetch(`${process.env.VITE_BACKEND_URL}/rest/v1/rpc/delete_space`, {
      method: 'POST', headers: { apikey: process.env.VITE_BACKEND_KEY!, 'Content-Type': 'application/json' }, body: JSON.stringify(removed),
    });
    console.log('space deleted:', r.ok);
  }
  if (!notes.some((n) => n.body.includes('I can reach you'))) process.exitCode = 1;
} finally {
  await context.close();
  rmSync(profile, { recursive: true, force: true });
}
