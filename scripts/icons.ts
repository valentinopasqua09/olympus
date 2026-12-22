// Turns scripts/icon.svg into the PNG icons. Run: node scripts/icons.ts
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

mkdirSync('public/icons', { recursive: true });
const svg = readFileSync('scripts/icon.svg', 'utf8');
const browser = await chromium.launch();
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: `public/icons/icon-${size}.png` });
}
await browser.close();
