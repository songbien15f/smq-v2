import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The one-line alert at the foot of the workspace (05/12): a refused door size on the garage front wall.
// node qa/guest-layout-2026-12-05/alert.mjs --label after
const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : 'before';
const OUT = join(HERE, label);
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const notes = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => notes.push(`pageerror: ${e.message.slice(0, 200)}`));
    await page.route('**/api/sq/public/guest/places/**', (r) =>
      r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }));
    await page.goto(`${BASE}/quote`);
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /^Garage/ }).click();
    await page.locator('#g-address-search').pressSequentially('Ballarat');
    await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
    await page.locator('#g-suburb-search').pressSequentially('Ballarat');
    await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
    await page.waitForTimeout(600);
    await page.getByRole('textbox', { name: 'First name' }).fill('Test');
    await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
    await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
    await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
    await page.getByRole('button', { name: /Continue to Build/ }).click();
    await page.waitForURL(/step=design/, { timeout: 20000 });
    await page.waitForTimeout(1500);
    await page.locator('#g-view-2d').click();
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: /^Doors/ }).first().click();
    await page.waitForTimeout(600);
    const radios = await page.locator('#g-size-0 input').evaluateAll((els) => els.map((e) => (e.labels?.[0]?.innerText ?? '') + '|' + e.checked));
    notes.push(`size radios: ${radios.join(', ')}`);
    await page.screenshot({ path: join(OUT, 'alert-0-doors.png') });
    const big = page.locator('#g-size-0 input').last();
    await big.click({ force: true });
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT, 'alert-1-refused.png') });
    notes.push(`alert: ${await page.locator('.g-stage-alert').innerText().catch(() => '(none)')}`);
    notes.push(`left-card field errors: ${await page.locator('.g-group-body .g-field-error:visible, .g-group-body .g-issues:visible').count()}`);
    const box = await page.locator('.g-stage-alert').boundingBox().catch(() => null);
    notes.push(`alert box: ${JSON.stringify(box)}`);
    await page.locator('#g-left-toggle').click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, 'alert-1b-card-closed.png') });
    notes.push(`alert box, card closed: ${JSON.stringify(await page.locator('.g-stage-alert').boundingBox().catch(() => null))}`);
    await page.getByRole('button', { name: /^Doors/ }).first().click();
    await page.waitForTimeout(500);
    // a successful change clears it
    await page.locator('#g-size-0 input').first().click({ force: true });
    await page.waitForTimeout(600);
    notes.push(`after valid change: ${await page.locator('.g-stage-alert').count()}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#g-size-0 input').last().click({ force: true }).catch((e) => notes.push('phone check: ' + e.message.slice(0, 80)));
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT, 'alert-2-phone.png') });
    notes.push(`phone alert: ${await page.locator('.g-stage-alert').count()}`);
  } finally {
    await browser.close();
  }
  await writeFile(join(OUT, 'notes-alert.txt'), notes.join('\n') + '\n');
  console.log(notes.join('\n'));
}
main().catch((e) => { console.error(e); process.exit(1); });
