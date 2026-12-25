// Looks at a screen like a strict designer: contrast measured in the real pixels, room for a finger, nothing cut, nothing sideways, readable by a screen reader.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
type Text = { text: string; color: [number, number, number, number]; big: boolean; box: [number, number, number, number] };

/** `inside` limits the check to one part, such as an open sheet. */
export async function audit(page: Page, where: string, { inside = 'body', finger = 44 }: { inside?: string; finger?: number } = {}): Promise<string[]> {
  const faults: string[] = [], say = (s: string) => faults.push(`${where}: ${s}`), sheet = inside !== 'body';
  // Everything stands still, and the bar at the bottom steps aside: it is checked alone. The buttons and the price that follow my scroll go back to their own place in the page, and are checked there.
  await page.evaluate(() => { if (document.getElementById('quiet')) return; const s = document.createElement('style'); s.id = 'quiet'; s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important} .bare *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important} .bare *::placeholder{color:transparent!important} .bare svg text{fill:transparent!important;stroke:transparent!important} .aside .tabs,.aside .toasts{visibility:hidden!important} .aside .foot,.aside .cost{position:static!important}'; document.head.append(s); });
  for (const f of await page.evaluate(({ inside, finger }) => {
    const out: string[] = [], root = document.querySelector(inside)!, shown = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('.hide'), name = (e: Element) => `<${e.tagName.toLowerCase()} class="${e.getAttribute('class') ?? ''}"> ${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}`;
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`goes sideways: ${document.documentElement.scrollWidth} for ${innerWidth}. ${[...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && shown(e)).slice(-2).map(name).join(' ; ')}`);
    for (const e of root.querySelectorAll('button, a[href], input:not([type=file]), select, textarea, summary')) {
      if (!shown(e) || e.closest('.hide')) continue; const target = e.matches('input[type=checkbox], input[type=radio]') ? e.closest('label') ?? e : e; target.scrollIntoView({ block: 'center', inline: 'nearest' }); const r = target.getBoundingClientRect(); if (r.width < 1) continue;
      // The place that answers can be larger than what is drawn.
      const x = r.left + r.width / 2, y = r.top + r.height / 2, answers = (dx: number, dy: number) => { const hit = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(1, x + dx)), y + dy); return hit !== null && (target.contains(hit) || hit.closest('label') === target); };
      // Counted in pixels that really answer, from the middle outwards: it may reach further on the side that is free.
      const far = (dx: number, dy: number) => { let n = 0; while (n < finger && answers(dx * (n + 1), dy * (n + 1))) n++; return n; }, wide = r.width >= finger - 1 || far(-1, 0) + far(1, 0) + 1 >= finger - 1, tall = r.height >= finger - 1 || far(0, -1) + far(0, 1) + 1 >= finger - 1; if (!wide || !tall) out.push(`too small to touch, ${Math.round(r.width)} x ${Math.round(r.height)}: ${name(e)}`);
    }
    for (const e of root.querySelectorAll('*')) { if (!(e instanceof HTMLElement) || !shown(e) || e.closest('.cut, textarea, input, .tb, .sheet > *') || !e.textContent?.trim()) continue; const s = getComputedStyle(e); if ((s.overflowX === 'hidden' || s.overflowX === 'clip') && e.scrollWidth > e.clientWidth + 2) out.push(`text is cut: ${name(e)}`); }
    // "−13.5" on two lines reads as "−13" and "5". Each number stays whole; a sentence may still go to the next line between two words.
    for (const e of root.querySelectorAll('*')) { if (!(e instanceof HTMLElement) || !shown(e)) continue; for (const n of e.childNodes) if (n.nodeType === 3) for (const m of (n.textContent ?? '').matchAll(/[−-]?€?\d[\d.,:/%]*\d%?/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set([...r.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top))).size > 1) out.push(`number broken in two: ${m[0]} in ${name(e)}`); } }
    // In a drawing, two words never stand on each other, and what is zero has no bar as long as the biggest.
    for (const svg of root.querySelectorAll('svg')) { const words = [...svg.querySelectorAll('text')].filter((t) => shown(t) && t.textContent?.trim()).map((t) => { const r = t.getBoundingClientRect(); return { t: t.textContent!, l: r.left, r: r.right, u: r.top + r.height * 0.2, d: r.bottom - r.height * 0.2 }; }); words.forEach((a, i) => words.slice(i + 1).forEach((b) => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.d, b.d) - Math.max(a.u, b.u) > 1) out.push(`words on each other in a drawing: "${a.t}" and "${b.t}"`); })); }
    for (const li of root.querySelectorAll('.twin li')) if (/^(0 min|none|€0)$/.test(li.querySelector('.num b')?.textContent?.trim() ?? '')) { const bar = li.querySelector('i:not(.old)')?.getBoundingClientRect(); if (bar && bar.width > 6) out.push(`a long bar for nothing: ${li.textContent}`); }
    for (const li of root.querySelectorAll('.twin li')) if (/was 0 min/.test(li.textContent ?? '') && li.querySelector('i.old')) out.push(`a grey bar for nothing: ${li.textContent}`);
    scrollTo(0, 0); return out;
  }, { inside, finger })) say(f);

  // A long sheet is measured whole, on a taller screen.
  const size = page.viewportSize()!; if (sheet) { await page.setViewportSize({ width: size.width, height: 2600 }); await page.evaluate((sel) => document.querySelectorAll(`${sel} *`).forEach((e) => { e.scrollTop = 0; }), inside); }
  await page.evaluate(axe);
  type Found = { violations: { id: string; help: string; nodes: { html: string; failureSummary?: string }[] }[] };
  const found = await page.evaluate((sel) => (window as unknown as { axe: { run: (e: Element, o: object) => Promise<unknown> } }).axe.run(document.querySelector(sel)!, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], rules: { 'color-contrast': { enabled: false }, 'target-size': { enabled: false }, region: { enabled: false } } }), inside) as Found;
  for (const v of found.violations) say(`${v.id} (${v.help}): ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 140)).join(' ; ')}`);

  // Contrast: one picture without the letters gives the true background of each letter.
  // On a slow machine a page can still settle between the measure and the picture: the letters are measured before and after, and must be at the same place. A page that never settles is a fault.
  const measure = () => page.evaluate(({ inside }) => {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!, rgb = (color: string) => { c.clearRect(0, 0, 1, 1); c.fillStyle = color; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255] as [number, number, number, number]; };
    const out: { text: string; color: [number, number, number, number]; big: boolean; box: [number, number, number, number] }[] = [], walk = document.createTreeWalker(document.querySelector(inside)!, NodeFilter.SHOW_TEXT); document.documentElement.classList.remove('bare'); document.documentElement.classList.add('aside');
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement!; if (!n.textContent?.trim() || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.hide, :disabled, [aria-disabled=true], option, script, style, title')) continue;
      const s = getComputedStyle(e), color = rgb(e instanceof SVGElement ? s.fill : s.color); for (let p: Element | null = e; p; p = p.parentElement) color[3] *= Number(getComputedStyle(p).opacity);
      const size = parseFloat(s.fontSize), range = document.createRange(); range.selectNodeContents(n); const clip = e.closest('.cut')?.getBoundingClientRect(), /* A third line cut away by its own box is seen by nobody: only lines wholly outside it are left out. */ own = s.overflowY === 'hidden' || s.overflowY === 'clip' ? e.getBoundingClientRect() : null;
      for (const r of range.getClientRects()) { if (own && own.height > 2 && (r.top >= own.bottom - 1 || r.bottom <= own.top + 1)) continue; const right = Math.min(r.right, clip?.right ?? r.right); if (right - r.left > 2 && r.height > 2) out.push({ text: n.textContent.trim().slice(0, 40), color, big: size >= 24 || (size >= 18.6 && Number(s.fontWeight) >= 700), box: [r.left + scrollX, r.top + scrollY, right - r.left, r.height] }); }
    }
    document.documentElement.classList.add('bare'); return out;
  }, { inside }) as Promise<Text[]>;
  let texts: Text[] = [], shot = '', still = false; const places = (l: Text[]) => JSON.stringify(l.map((t) => [t.text, t.color, t.box]));
  for (let k = 0; k < 6 && !still; k++) { if (k) await page.waitForTimeout(150 * k); texts = await measure(); shot = (await page.screenshot({ fullPage: !sheet, scale: 'css' })).toString('base64'); still = places(await measure()) === places(texts); }
  if (!still) say('the page never stands still');
  for (const f of await page.evaluate(async ({ shot, texts, sheet }) => {
    document.documentElement.classList.remove('bare', 'aside');
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob()), c = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(img, 0, 0);
    const line = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }, light = (r: number, g: number, b: number) => 0.2126 * line(r) + 0.7152 * line(g) + 0.0722 * line(b), out: string[] = [], dx = sheet ? scrollX : 0, dy = sheet ? scrollY : 0;
    for (const t of texts) {
      const [x, y, w, h] = [t.box[0] - dx, t.box[1] - dy, t.box[2], t.box[3]]; if (x < 0 || y < 0 || x + w > img.width + 1 || y + h > img.height + 1) continue; const d = c.getImageData(Math.round(x), Math.round(y + h * 0.15), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h * 0.7))).data, all: number[] = [];
      for (let i = 0; i < d.length; i += 4 * Math.max(1, Math.floor(d.length / 4 / 400))) { const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!], a = t.color[3], mix = (over: number, under: number) => over * a + under * (1 - a), one = light(r, g, b), two = light(mix(t.color[0], r), mix(t.color[1], g), mix(t.color[2], b)); all.push((Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05)); }
      all.sort((p, q) => p - q); const worst = all[Math.floor(all.length * 0.1)]!, need = t.big ? 3 : 4.5; if (worst < need - 0.05) out.push(`contrast ${worst.toFixed(1)}, needs ${need}: "${t.text}"`);
    }
    return [...new Set(out)];
  }, { shot, texts, sheet })) say(f);
  if (sheet) await page.setViewportSize(size);
  return faults;
}
