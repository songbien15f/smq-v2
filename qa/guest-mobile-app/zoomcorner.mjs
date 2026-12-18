// 18/12: aim the orbit at the front-right corner post, then wheel in at the screen centre until it stops.
// `node zoomcorner.mjs <tag>` → <tag>/corner-start.png, corner-stop.png, and the closest distance.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'after');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await toBuild(page); await page.waitForTimeout(1500);
// 6 × 6 garage: the corner post nearest the home camera stands at x = 6, z = 6.
await page.evaluate(() => window.__sqQaCamera([9.2, 2.6, 8.6], [6, 1.2, 6]));
await page.waitForTimeout(800);
await page.screenshot({ path: join(OUT, 'corner-start.png') });
const box = await page.locator('.g-design-stage canvas').first().boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
let last = null;
for (let i = 0; i < 120; i++) {
  await page.mouse.wheel(0, -100); await page.waitForTimeout(40);
}
await page.waitForTimeout(1500);
last = await page.evaluate(() => window.__sqQaCameraRead());
console.log('closest', last.distance.toFixed(2), 'eye', last.position.map((v) => v.toFixed(2)).join(','));
await page.screenshot({ path: join(OUT, 'corner-stop.png') });
console.log('errors', errors);
await browser.close();
