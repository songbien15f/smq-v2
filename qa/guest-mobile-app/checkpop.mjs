// 18/12: landscape phone, the Design check list must stay inside the 3D area. Run from qa/.
import { chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const tag = process.argv[2] ?? 'after';
const browser = await chromium.launch({ channel: 'chrome' });
for (const [name, vp, mobile] of [['land956', { width: 956, height: 440 }, true], ['land844', { width: 844, height: 390 }, true], ['desk', { width: 1440, height: 900 }, false]]) {
  const context = await browser.newContext({ viewport: vp, colorScheme: 'dark', isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 3 : 1 });
  const page = await context.newPage();
  await toBuild(page);
  await page.locator('.g-check-chip').click();
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
    const pop = document.querySelector('.g-check-pop, .g-check-sheet-inner');
    return { pop: r('.g-check-pop') ?? r('.g-check-sheet-inner'), kind: pop?.className, stage: r('.g-design-stage'), canvas: r('.g-design-stage canvas'), sheet: r('.g-tools') ?? r('.g-design-tools'), w: innerWidth };
  });
  await page.screenshot({ path: join(HERE, tag, `cp-${name}.png`) });
  console.log(name, JSON.stringify(m));
  await context.close();
}
await browser.close();
