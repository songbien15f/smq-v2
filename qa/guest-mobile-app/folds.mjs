// 18/12: Doors cards fold one by one or all at once; Send without the box ticked goes to the box.
// `node folds.mjs <tag>` — iPhone 13 portrait. Screens to <tag>/fold-*.png.
import { chromium, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'after');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const d = { ...devices['iPhone 13'] }; delete d.defaultBrowserType;
const page = await (await browser.newContext(d)).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await toBuild(page);
await page.locator('#g-grouptab-doors').click();
await page.waitForTimeout(500);
// At least three cards: add a window and a PA door if the stepper allows.
for (const kind of ['window', 'PA door', 'window']) {
  if ((await page.locator('.g-opening').count()) >= 3) break;
  const add = page.getByRole('button', { name: new RegExp(`^Add a ${kind}`, 'i') });
  if (!(await add.isEnabled().catch(() => false))) continue;
  await add.click();
  await page.locator('.g-add-dialog .g-btn-primary').click();
  await page.waitForTimeout(600);
}
const state = async (tag) => {
  const s = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('.g-opening')].map((li) => `${li.querySelector('.g-opening-name')?.textContent}:${li.hasAttribute('data-folded') ? 'folded' : 'open'}:${Math.round(li.getBoundingClientRect().height)}`),
    all: document.querySelector('.g-fold-all')?.textContent,
  }));
  console.log(tag, JSON.stringify(s));
};
const sheet = page.locator('.g-opening').first();
const shot = async (n) => { await page.waitForTimeout(400); await page.screenshot({ path: join(OUT, `fold-${n}.png`) }); };
await sheet.scrollIntoViewIfNeeded();
await state('open'); await shot('1-open');
await page.locator('.g-opening-toggle').first().click();
await state('one'); await shot('2-one');
await page.locator('.g-fold-all').click();
await page.locator('.g-openings-bar').scrollIntoViewIfNeeded();
await state('all'); await shot('3-all');
await page.locator('.g-fold-all').click();
await state('expand'); 
// Send without the box.
await page.goto(page.url().replace(/step=design/, 'step=send'));
await page.waitForTimeout(2500);
await page.locator('.g-send-btn').click({ force: true });
await page.waitForTimeout(900);
console.log('send', JSON.stringify(await page.evaluate(() => ({
  summary: document.querySelector('.g-error-summary')?.textContent ?? null,
  focus: document.activeElement?.id,
  err: document.querySelector('.g-field-error')?.textContent,
}))));
await shot('4-send');
console.log('errors', errors);
await browser.close();
