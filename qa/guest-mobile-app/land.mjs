// 18/12: iPhone 16 landscape (852×393) — nothing wider than the screen. `node land.mjs <tag>`.
import { chromium, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'after');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const d = { ...devices['iPhone 15 Pro landscape'], viewport: { width: 852, height: 393 }, colorScheme: 'dark' }; delete d.defaultBrowserType;
const page = await (await browser.newContext(d)).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
// Chrome has no notch: stand in for iPhone 16's 59 px landscape safe area on the stage's own padding.
page.on('load', () => page.addStyleTag({ content: `.g-app .g-design-stage{padding-left:59px!important}.g-app[data-sheet='hidden'] .g-design-stage{padding-right:59px!important}` }).catch(() => {}));
await toBuild(page);
await page.waitForTimeout(1500);
const report = () => page.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  const st = document.querySelector('.g-design-stage')?.getBoundingClientRect();
  const sh = document.querySelector('.g-main')?.getBoundingClientRect();
  const wide = [...document.querySelectorAll('body *')].filter((n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.right > vw + 1 && getComputedStyle(n).position !== 'fixed'; })
    .slice(0, 12).map((n) => `${n.tagName.toLowerCase()}.${String(n.className).split(' ').slice(0, 2).join('.')} L${Math.round(n.getBoundingClientRect().left)} R${Math.round(n.getBoundingClientRect().right)}`);
  return { stage: st && [Math.round(st.left), Math.round(st.right)], main: sh && [Math.round(sh.left), Math.round(sh.right)], vw, sw: document.documentElement.scrollWidth, bodySw: document.body.scrollWidth, wide };
});
console.log('build', JSON.stringify(await report()));
await page.screenshot({ path: join(OUT, 'land-build.png') });
// Hide the side sheet (the panel toggle), as on the reported screen.
const tog = page.getByRole('button', { name: 'Hide the design panel' });
console.log('toggle', await tog.getAttribute('aria-label').catch(() => null));
await tog.click().catch((e) => console.log('noclick', e.message.slice(0, 80)));
await page.waitForTimeout(1200);
console.log('hidden', JSON.stringify(await report()));
console.log('cs', JSON.stringify(await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.g-design-stage')); const v = document.querySelector('.g-stage-view')?.getBoundingClientRect(); const t = document.querySelector('.g-sheet-toggle')?.getBoundingClientRect(); return { bs: c.boxSizing, pl: c.paddingLeft, pr: c.paddingRight, view: v && [Math.round(v.left), Math.round(v.right)], tog: t && [Math.round(t.left), Math.round(t.right)], dpr: devicePixelRatio, iw: innerWidth, vv: visualViewport.width }; })));
console.log('btns', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.right > innerWidth - 80 && r.top < 200; }).map((b) => `${b.className}|${b.getAttribute('aria-label')} L${Math.round(b.getBoundingClientRect().left)} R${Math.round(b.getBoundingClientRect().right)}`))));
await page.screenshot({ path: join(OUT, 'land-hidden.png') });
console.log('errors', errors);
await browser.close();
