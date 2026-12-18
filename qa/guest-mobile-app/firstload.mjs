// 18/12: /quote?step=design opened fresh on a phone held sideways starts with the sheet put away;
// reaching Build through "Continue" keeps it. `node firstload.mjs <tag>` → <tag>/first-*.png.
import { chromium, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'after');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const d = { ...devices['iPhone 15 Pro'], viewport: { width: 852, height: 393 }, colorScheme: 'dark' }; delete d.defaultBrowserType;
const ctx = await browser.newContext(d);
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
const state = () => page.evaluate(() => ({ url: location.search, sheet: document.querySelector('.g-app')?.getAttribute('data-sheet') ?? 'shown' }));
await toBuild(page); await page.waitForTimeout(1500);
console.log('via Continue', JSON.stringify(await state()));
await page.screenshot({ path: join(OUT, 'first-continue.png') });
// A fresh tab on the link, as a reload or a shared link would open it.
const fresh = await ctx.newPage(); fresh.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await fresh.goto('http://localhost:3063/quote?step=design'); await fresh.waitForSelector('.g-design-stage canvas', { timeout: 60000 }); await fresh.waitForTimeout(2500);
console.log('fresh load', JSON.stringify(await fresh.evaluate(() => ({ url: location.search, sheet: document.querySelector('.g-app')?.getAttribute('data-sheet') ?? 'shown' }))));
await fresh.screenshot({ path: join(OUT, 'first-load.png') });
// The button still brings it back.
const btn = fresh.getByRole('button', { name: /design panel/ });
console.log('button', await btn.getAttribute('aria-label')); await btn.click(); await fresh.waitForTimeout(800);
console.log('after button', await fresh.evaluate(() => document.querySelector('.g-app')?.getAttribute('data-sheet') ?? 'shown'));
await fresh.screenshot({ path: join(OUT, 'first-shown.png') });
console.log('errors', errors);
await browser.close();
