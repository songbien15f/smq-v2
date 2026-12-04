/**
 * One 3D screenshot of the dealer editor, before and after the Guest sheeting work. Same quote, same
 * default camera, same viewport; the two files are meant to be byte-compared.
 *
 *   node qa/bracing-2026-12-04/capture-dealer.mjs --label before|after
 */

import { chromium } from '@playwright/test';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : 'before';

const browser = await chromium.launch({ channel: 'chrome' });
// Keeps its own session between the before and after runs, so the two runs hold one licence seat.
const STATE = join(HERE, '.dealer-state.json');
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(existsSync(STATE) ? { storageState: STATE } : {}) });
const page = await context.newPage();
await page.goto('http://localhost:3061/');
await page.waitForTimeout(1500);
if (await page.locator('#companyCode').isVisible().catch(() => false)) {
  await page.fill('#companyCode', 'E2ESHEDS');
  await page.fill('#username', 'owner');
  await page.fill('#password', 'e2e-long-password-2026');
  await page.click('button[type="submit"]');
}
await page.waitForTimeout(4000);
await context.storageState({ path: STATE });
await page.goto('http://localhost:3061/quotes');
await page.waitForTimeout(3000);
// The first non-deleted quote, oldest id order from the API — the same quote on both runs.
const id = await page.evaluate(async () => {
  const r = await fetch('/api/sq/quotes?limit=50');
  if (!r.ok) return null;
  const items = (await r.json()).data?.items ?? [];
  return items.filter((i) => i.status !== 'deleted').map((i) => i.id).sort()[0] ?? null;
});
if (!id) throw new Error('no quote for the dealer screenshot (signed in? ' + page.url() + ')');
const href = '/quotes/' + id;
console.log('quote', id);
await page.goto('http://localhost:3061' + href + '/edit');
await page.waitForTimeout(4500);
await page.getByRole('button', { name: '3D', exact: true }).click();
await page.waitForTimeout(2500);
await page.screenshot({ path: join(HERE, `dealer-${label}.png`) });
console.log(`dealer-${label}.png`);
try {
  const vm = page.getByRole('button', { name: /View mode|Frame|Wireframe/i }).first();
  await vm.click({ timeout: 5000 });
  await page.getByRole('menuitemradio', { name: /Frame/ }).or(page.getByRole('menuitem', { name: /Frame/ })).or(page.getByRole('option', { name: /Frame/ })).first().click({ timeout: 5000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(HERE, `dealer-frame-${label}.png`) });
  console.log(`dealer-frame-${label}.png`);
} catch (e) {
  console.log('dealer frame shot skipped:', e.message.slice(0, 200));
  console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 30)).filter(Boolean).slice(0, 60))));
}
await browser.close();
