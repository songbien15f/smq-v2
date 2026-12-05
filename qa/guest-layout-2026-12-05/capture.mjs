import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Guest Build page layout: whole viewport, stage, design-check chip text (05/12).
// node qa/guest-layout-2026-12-05/capture.mjs --label before|after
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
    await page.locator('#g-view-3d').click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: join(OUT, 'build-3d.png') });
    await page.locator('#g-view-2d').click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(OUT, 'build-2d.png') });
    const chip = await page.locator('.g-check-chip, [class*="check-chip"]').first().innerText().catch(() => '(no chip)');
    const summary = await page.locator('[aria-label="Design summary"]').count();
    const suggest = await page.locator('[aria-label="Suggestions for the AI assistant"]').count();
    const dots = await page.locator('[class*="dot"]:visible').count();
    const stage = await page.locator('.g-stage').first().boundingBox();
    notes.push(`chip: ${chip.replace(/\s+/g, ' ')}`, `design summary lists: ${summary}`, `ai suggestion lists: ${suggest}`, `visible dots: ${dots}`, `stage box: ${JSON.stringify(stage)}`);
    const fs = page.getByRole('button', { name: /full ?screen/i });
    if (await fs.count()) {
      await fs.first().click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: join(OUT, 'build-fullscreen.png') });
      notes.push(`fullscreen element: ${await page.evaluate(() => document.fullscreenElement?.className ?? 'none')}`);
      const ex = page.getByRole('button', { name: /exit full ?screen/i });
      notes.push(`exit button: ${await ex.count()}`);
      if (await ex.count()) { await ex.first().click(); await page.waitForTimeout(800); }
      notes.push(`after exit: ${await page.evaluate(() => document.fullscreenElement?.className ?? 'none')}`);
    } else notes.push('fullscreen button: none');
  } finally {
    await browser.close();
  }
  await writeFile(join(OUT, 'notes.txt'), notes.join('\n') + '\n');
  console.log(notes.join('\n'));
}
main().catch((e) => { console.error(e); process.exit(1); });
