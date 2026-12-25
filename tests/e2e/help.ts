// Opens the real app with the life of a virtual student, the way a person would: by bringing a copy back.
import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import { file, type WHO } from './lives.ts';

export type Life = keyof typeof WHO | 'nobody';
/** The last day of a life: its plan exists, nothing is told yet. */
export function lastDay(life: Life): string { if (life === 'nobody') return '2026-11-12'; const all = (JSON.parse(readFileSync(file(life), 'utf8')) as { events: { at: number }[] }).events; let at = 0; for (const e of all) at = Math.max(at, e.at); return new Date(at + 3600e3).toISOString().slice(0, 10); }
/** A finger needs a moment between two taps, a robot does not. The app takes two taps on one spot within a third of a second for one (src/ui/tap.ts), so every click of a test waits its turn. With NERVOUS=1 every click of every test is a real double tap, and nothing may change. */
/** What the drawing below takes on the owner's Mac, in milliseconds. */
const DRAWN = { chromium: 28, webkit: 50, firefox: 50 };
const PACE = 380, last = new WeakMap<Page, number>(); let paced = false;
const listening = new WeakSet<Page>();
function human(page: Page): void {
  if (!listening.has(page)) { listening.add(page); void page.addInitScript(remember); }
  if (paced) return; paced = true; const proto = Object.getPrototypeOf(page.locator('body')) as Record<'click' | 'check', (this: Locator, options?: object) => Promise<void>>;
  for (const act of ['click', 'check'] as const) { const real = proto[act]; proto[act] = async function (options) { const p = this.page(), wait = (last.get(p) ?? 0) + PACE - Date.now(); if (wait > 0) await new Promise((ok) => setTimeout(ok, wait)); await p.evaluate(() => { const h = (window as unknown as { heard?: { said: string[]; from: number } }).heard; if (h) h.from = h.said.length; }).catch(() => undefined); try { if (act === 'click' && process.env.NERVOUS) await (this.dblclick as typeof real).call(this, { ...options, delay: 20 }); else await real.call(this, options); } finally { last.set(p, Date.now()); } }; }
}
export const watch = (page: Page): string[] => { human(page); const faults: string[] = []; page.on('pageerror', (e) => faults.push(`error: ${e.message}`)); page.on('console', (m) => { if (m.type() === 'error') faults.push(`console: ${m.text()}`); }); return faults; };
export async function calm(page: Page, wait = 0): Promise<void> { const b = page.locator('.levelup[open] .btn'); if (wait) await b.waitFor({ timeout: wait }).catch(() => undefined); for (let i = 0; i < 3 && (await b.count()); i++) { await b.click(); await page.waitForTimeout(120); } }
/** The two taps of a nervous finger are 20 ms apart. On a slow machine Safari hands over the second one only after the new page is drawn, once more than a third of a second later (D251, D258): the robot was late, not the finger. The second tap keeps the time it would have on a real phone; everything else about it stays real. */
export const nervousTime = (): void => { let first = 0; addEventListener('click', (e) => { if (e.isTrusted && e.detail === 2 && e.timeStamp - first > 120) Object.defineProperty(e, 'timeStamp', { value: first + 120 }); if (e.detail === 1) first = e.timeStamp; }, true); };
export async function open(page: Page, life: Life = 'student', at = '16:40', hash = '#/', day = lastDay(life)): Promise<string> {
  human(page); if (process.env.NERVOUS) await page.addInitScript(nervousTime);
  // The system font of a real iPhone is 17 points tall. The test browser runs on a computer, where it is 13.
  // Asked once the page is there: before, the test browser does not know yet that it is a phone (it said no, and every iPhone test ran at 13 until 24 December).
  await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { if (matchMedia('(pointer: coarse)').matches) document.documentElement.style.fontSize = '17px'; }); });
  await page.clock.install({ time: new Date(`${day}T${at}:00+01:00`) });
  if (life !== 'nobody') {
    await page.goto('#/settings/copy'); await page.evaluate(remember) /* the page was already open: it starts to remember now */; await page.locator('input[type=file]').setInputFiles(file(life)); await message(page, 'things are back'); await calm(page);
  }
  await page.goto(hash); await ready(page); await calm(page); return day;
}
/** A message stays 3.5 seconds, and on a busy machine the robot itself can freeze for 4.6 (measured on 25 December: a timer of one second rang that late). So the page remembers every message that was really drawn, and the robot asks for one that came since its last tap, or is still there. */
interface Memory { said: string[]; from: number }
const remember = (): void => { const w = window as unknown as { heard?: Memory }, seen = new WeakSet<Element>(); if (w.heard) return; const heard: Memory = w.heard = { said: [], from: 0 }; const look = (): void => { for (const e of document.querySelectorAll('.toasts .toast')) if (!seen.has(e) && e.checkVisibility() && e.getBoundingClientRect().height > 0) { seen.add(e); heard.said.push(e.textContent!); } }; new MutationObserver(look).observe(document, { childList: true, subtree: true }); };
export async function message(page: Page, text: string | RegExp, wait = 20_000): Promise<void> {
  const ok = (l: readonly string[]) => l.some((x) => (typeof text === 'string' ? x.includes(text) : text.test(x))); let last: string[] = [];
  await expect.poll(async () => ok(last = await page.evaluate(() => { const { said, from } = (window as unknown as { heard: Memory }).heard; return [...said.slice(from), ...[...document.querySelectorAll('.toasts .toast')].filter((e) => e.checkVisibility()).map((e) => e.textContent!)]; })), { timeout: wait, message: `a message with ${String(text)}` }).toBe(true).catch((e: Error) => { throw new Error(`${e.message}\nMessages drawn since the last tap: ${JSON.stringify(last)}`); });
}
/** The new screen has replaced the old one. On a slow machine the old one stays a moment, and a test must not judge it by mistake. */
export async function visit(page: Page, hash: string): Promise<void> {
  // On 25 December GitHub's machine waited here for seven minutes, and nobody could say why. Now it says which of the two is stuck: the page, or only the change of address.
  const change = page.evaluate((h) => new Promise<string>((done) => { if (location.hash === h) { done(''); return; } const late = setTimeout(() => done(`the address did not change: asked ${h}, still ${location.hash}`), 60_000); addEventListener('hashchange', () => { clearTimeout(late); done(''); }, { once: true }); location.hash = h; }), hash);
  let clock: ReturnType<typeof setTimeout> | undefined; const stuck = new Promise<string>((ok) => { clock = setTimeout(() => ok(`the page is frozen on the way to ${hash}`), 90_000); });
  const why = await Promise.race([change, stuck]); clearTimeout(clock); if (why) throw new Error(why);
  await expect(page.locator(`main.p-${hash.replace(/^#\/?/, '').split('/')[0] || 'home'}`)).toBeVisible({ timeout: 15_000 }); await ready(page);
}
/** The data of the screen has arrived. */
export async function ready(page: Page): Promise<void> { await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 }); await expect(page.locator('main [aria-busy=true]')).toHaveCount(0, { timeout: 15_000 }); }
/** How much slower than a normal device this machine is right now, at counting and at drawing: 1 on the owner's Mac, more on a GitHub machine, where nothing is drawn by a graphics card. The limits in seconds are for a real device. */
export async function slowness(page: Page): Promise<number> {
  const [count, draw] = await page.evaluate(() => {
    let t = performance.now(), x = 0; for (let i = 0; i < 2e7; i++) x = (x * 31 + i) % 1000003; const count = performance.now() - t + (x < 0 ? 1 : 0);
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;visibility:hidden;width:380px;contain:strict;height:10px;overflow:hidden'; for (let i = 0; i < 1500; i++) { const p = document.createElement('p'); p.innerHTML = `A line of my day <b>number ${i}</b>, with <small>small words</small> and a <span class="chip">chip</span>`; box.append(p); }
    t = performance.now(); document.body.append(box); for (let i = 0; i < 20; i++) { box.style.width = `${300 + i * 7}px`; void box.scrollHeight; } const draw = performance.now() - t; box.remove(); return [count, draw] as const;
  });
  if (process.env.SLOWNESS) console.log(`count ${count.toFixed(0)} ms, draw ${draw.toFixed(0)} ms`); return Math.max(1, Math.min(6, Math.max(count / 120, draw / DRAWN[page.context().browser()!.browserType().name() as 'webkit']!)));
}
