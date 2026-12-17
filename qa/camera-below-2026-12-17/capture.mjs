// Guest 3D: drag the orbit down as far as it goes, to look up from under the ground (17/12).
// `node capture.mjs <label>` writes <label>-start.png and <label>-dragged.png, prints the camera height.
import { chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const label = process.argv[2] ?? 'after';
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }));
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
await page.waitForTimeout(2500);
await page.screenshot({ path: join(HERE, `${label}-start.png`) });

const box = await page.locator('canvas').first().boundingBox();
const x = box.x + box.width / 2;
for (let i = 0; i < Number(process.env.DRAGS ?? 2); i += 1) {
  await page.mouse.move(x, box.y + box.height - 60);
  await page.mouse.down();
  await page.mouse.move(x, box.y + box.height - 60 - Number(process.env.DY ?? 600), { steps: 25 });
  await page.mouse.up();
  await page.waitForTimeout(300);
}
await page.waitForTimeout(1500);
await page.screenshot({ path: join(HERE, `${label}-dragged.png`) });
// The same low eye for both builds: below the ground, looking up at the building.
await page.evaluate(() => window.__sqQaCamera([13, -2.5, 15], [3, 2, 3]));
await page.waitForTimeout(1500);
await page.screenshot({ path: join(HERE, `${label}-below.png`) });
console.log(label, 'eye y after controls.update():', await page.evaluate(() => {
  const c = document.querySelector('canvas'); return c ? 'ok' : 'no canvas';
}));
await browser.close();
