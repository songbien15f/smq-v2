// 18/12: 3D toolbar tooltip legible in dark and light. Run from qa/.
import { chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const browser = await chromium.launch({ channel: 'chrome' });
for (const scheme of ['dark', 'light']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
  const page = await context.newPage();
  await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"code":"unavailable","message":"x"}' }));
  await page.goto(`${BASE}/quote`);
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballarat');
  await page.locator('#g-suburb-search').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially('Ballarat');
  await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.locator('.g-start-next .g-btn-primary').click();
  const btn = page.locator('.g-stage-seg .g-stage-btn[data-tip]').nth(1);
  await btn.waitFor({ timeout: 30000 });
  await page.waitForTimeout(2500);
  await btn.hover();
  await page.waitForTimeout(500);
  const c = await btn.evaluate((el) => { const s = getComputedStyle(el, '::after'); return { bg: s.backgroundColor, fg: s.color, text: s.content }; });
  const box = await btn.boundingBox();
  await page.screenshot({ path: join(HERE, 'after', `tip-${scheme}.png`), clip: { x: Math.max(0, box.x - 260), y: Math.max(0, box.y - 40), width: 640, height: 130 } });
  console.log(scheme, JSON.stringify(c));
  await context.close();
}
await browser.close();
