// 18/12: portrait → landscape rotation on iPhone 16 (393×852 ↔ 852×393): nothing wider than the screen.
// `node rotate.mjs <tag>`. Screens to <tag>/rot-*.png.
import { chromium, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'after');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', ignoreDefaultArgs: process.env.BARS ? ['--hide-scrollbars'] : [] });
const d = process.env.FINE ? { viewport: { width: 393, height: 852 }, colorScheme: 'dark' } : { ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 852 }, colorScheme: 'dark' }; delete d.defaultBrowserType;
const page = await (await browser.newContext(d)).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await toBuild(page);
const m = (tag) => page.evaluate((tag) => {
  const r = (s) => { const b = document.querySelector(s)?.getBoundingClientRect(); return b ? [Math.round(b.left), Math.round(b.right), Math.round(b.width)] : null; };
  return { tag, iw: innerWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, sx: scrollX, app: r('.g-app'), stage: r('.g-design-stage'), view: r('.g-stage-view'), canvas: r('.g-stage-view canvas'), tog: r('.g-sheet-toggle'), full: r('.g-stage-full, [aria-label*="full screen" i]'), sheet: document.querySelector('.g-app')?.getAttribute('data-sheet') };
}, tag);
const out = async (tag) => { await page.waitForTimeout(1500); console.log(JSON.stringify(await m(tag))); await page.screenshot({ path: join(OUT, `rot-${tag}.png`) }); };
await out('portrait');
await page.setViewportSize({ width: 852, height: 393 });
await out('land');
const tog = page.getByRole('button', { name: /design panel/ });
await tog.click(); await out('land-hidden');
await page.setViewportSize({ width: 393, height: 852 }); await out('back-portrait');
await page.setViewportSize({ width: 852, height: 393 }); await out('land-again');
await tog.click(); await out('land-shown');
const full = page.locator('.g-stage-full, [aria-label*="full screen" i]').first();
console.log('fullLabel', await full.getAttribute('aria-label'));
await full.click(); await out('land-full');
await page.getByRole('button', { name: /design panel/ }).click(); await out('land-full-hidden');
await page.setViewportSize({ width: 393, height: 852 }); await out('full-portrait');
await page.setViewportSize({ width: 852, height: 393 }); await out('full-land2');
console.log('fs', await page.evaluate(() => !!document.fullscreenElement));
console.log('errors', errors);
await browser.close();
