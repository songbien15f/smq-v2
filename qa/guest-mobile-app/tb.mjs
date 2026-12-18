// 18/12: measure the 3D toolbar (folded/unfolded) on small landscape phones. Run from qa/guest-mobile-app.
import { chromium } from '@playwright/test';
import { toBuild } from './_flow.mjs';
const tag = process.argv[2] ?? 'probe';
const browser = await chromium.launch({ channel: 'chrome' });
for (const [name, vp] of [['se1', { width: 568, height: 320 }], ['se', { width: 667, height: 375 }], ['p16', { width: 844, height: 390 }], ['max', { width: 956, height: 440 }]]) {
  const context = await browser.newContext({ viewport: vp, colorScheme: 'dark', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await toBuild(page);
  const fold = page.locator('#g-stage-collapse');
  const m = () => page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    return { tabs: r('.g-stage-tabs'), stage: r('.g-design-stage'), list: r('.g-stage-tools-list'), sheet: document.querySelector('.g-app')?.dataset.sheet ?? '-', btns: [...document.querySelectorAll('.g-stage-tabs button')].filter(b=>b.offsetParent).map(b=>Math.round(b.getBoundingClientRect().width)).join(',') };
  });
  console.log(name, 'initial', JSON.stringify(await m()), await fold.getAttribute('aria-expanded'));
  if ((await fold.getAttribute('aria-expanded')) === 'false') { await fold.click(); await page.waitForTimeout(400); }
  console.log(name, 'open   ', JSON.stringify(await m()));
  await page.screenshot({ path: `${tag}/tb-${name}-open.png` });
  await fold.click(); await page.waitForTimeout(400);
  console.log(name, 'folded ', JSON.stringify(await m()));
  await page.screenshot({ path: `${tag}/tb-${name}-folded.png` });
  await fold.click(); await page.waitForTimeout(500);
  console.log(name, 'reopen ', JSON.stringify(await m()));
  await page.screenshot({ path: `${tag}/tb-${name}-reopen.png` });
  await fold.click(); await page.waitForTimeout(500);
  console.log(name, 'refold ', JSON.stringify(await m()));
  const toggle = page.locator('.g-sheet-toggle');
  if (await toggle.isVisible()) {
    if ((await toggle.getAttribute('aria-pressed')) === 'true') { await toggle.click(); await page.waitForTimeout(600); }
    console.log(name, 'hidden ', JSON.stringify(await m()), 'appbar', await page.locator('.g-appbar').isVisible(), 'dock', await page.locator('.g-mbar.g-dock').isVisible());
    await page.screenshot({ path: `${tag}/tb-${name}-hidden.png` });
    await toggle.click(); await page.waitForTimeout(600);
    console.log(name, 'shown  ', JSON.stringify(await m()), 'appbar', await page.locator('.g-appbar').isVisible());
  }
  await context.close();
}
await browser.close();
