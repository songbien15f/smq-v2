import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Stage toolbar as icons + collapse, Full screen top-right (05/12).
// node qa/guest-toolbar-2026-12-05/capture.mjs --label after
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
    await page.waitForTimeout(2500);
    const shot = async (name) => {
      await page.screenshot({ path: join(OUT, `${name}.png`) });
      const tb = await page.locator('.g-stage-tabs').boundingBox();
      if (tb) await page.screenshot({ path: join(OUT, `${name}-toolbar.png`), clip: { x: Math.max(0, tb.x - 12), y: Math.max(0, tb.y - 12), width: Math.min(page.viewportSize().width - Math.max(0, tb.x - 12), tb.width + 24), height: tb.height + 24 } });
      notes.push(`${name}: toolbar ${JSON.stringify(tb)}`);
      const fs = await page.locator('.g-stage-full').boundingBox().catch(() => null);
      notes.push(`${name}: full screen btn ${JSON.stringify(fs)}`);
    };
    await shot('desk-3d');
    await page.locator('.g-rail').getByText('Doors', { exact: true }).click();
    await page.waitForTimeout(700);
    await shot('desk-3d-card');
    await page.locator('#g-left-toggle').click();
    await page.waitForTimeout(600);
    const collapse = page.locator('#g-stage-collapse');
    if (await collapse.count()) {
      await collapse.click();
      await page.waitForTimeout(400);
      await shot('desk-3d-collapsed');
      await collapse.click();
      await page.waitForTimeout(300);
    }
    // hover tooltip check: names still reachable
    for (const n of ['View mode', 'Elevations', 'Dimensions', 'Reset view']) {
      notes.push(`${n}: ${await page.getByRole('button', { name: n, exact: true }).count()}`);
    }
    await page.getByRole('button', { name: 'View mode', exact: true }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(OUT, 'desk-3d-menu.png') });
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(1200);
    await shot('phone-3d');
  } finally {
    await browser.close();
  }
  await writeFile(join(OUT, 'notes.txt'), notes.join('\n') + '\n');
  console.log(notes.join('\n'));
}
main().catch((e) => { console.error(e); process.exit(1); });
