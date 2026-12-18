// Render each phone frame of mockup.html to a 2x PNG (real device pixels).
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const out = path.join(here, 'out'); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 2000, height: 1200 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(path.join(here, 'mockup.html')).href);
await page.waitForLoadState('networkidle');
for (const id of ['p1', 'p2a', 'p2b', 'p2c', 'p3', 'l1', 'l2', 'l3']) {
  await page.locator(`#${id} .dev`).screenshot({ path: path.join(out, `${id}.png`) });
}
await page.screenshot({ path: path.join(out, 'all.png'), fullPage: true });
await browser.close();
console.log('ok');
