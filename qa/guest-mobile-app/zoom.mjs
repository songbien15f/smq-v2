// 18/12: how close the mouse wheel gets to the building's nearest corner on the Guest page.
// `node zoom.mjs <tag> [x y]` → <tag>/zoom-home.png, zoom-max.png. x,y = the corner on screen.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'after');
const [cx, cy] = [Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 0)];
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await toBuild(page); await page.waitForTimeout(1500);
await page.screenshot({ path: join(OUT, 'zoom-home.png') });
if (cx > 0) {
  await page.mouse.move(cx, cy);
  // One frame every 4 notches, so the point where the wheel stops is visible.
  for (let i = 1; i <= Number(process.env.STEPS ?? 32); i++) {
    await page.mouse.wheel(0, -100); await page.waitForTimeout(120);
    if (i % 4 === 0) { await page.waitForTimeout(900); await page.screenshot({ path: join(OUT, `zoom-${String(i).padStart(2, '0')}.png`) }); const c = await page.evaluate(() => window.__sqQaCameraRead?.()); console.log(i, c && c.distance.toFixed(2), c && c.position.map((v) => v.toFixed(2)).join(','), c && c.target.map((v) => v.toFixed(2)).join(',')); }
  }
}
console.log('errors', errors);
await browser.close();
