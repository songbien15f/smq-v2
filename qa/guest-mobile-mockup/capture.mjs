// Captures real Guest pieces for the mobile mockups (18/12): step texts and the bare 3D canvas at
// the canvas sizes the mockups use. `node capture.mjs` with the site on 3063.
import { chromium, devices } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const OUT = join(HERE, 'src');
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext((({ defaultBrowserType, ...d }) => d)(devices['iPhone 13']));
  await context.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
  });
  const page = await context.newPage();
  await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }));
  await page.goto(`${BASE}/quote`);
  await page.waitForTimeout(2000);
  const texts = {};
  texts.start = await page.locator('main').innerText();
  await page.screenshot({ path: join(OUT, 'now-start.png'), fullPage: true });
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
  await page.screenshot({ path: join(OUT, 'now-start-filled.png'), fullPage: true });
  await page.getByRole('button', { name: /Continue to Build/ }).click();
  await page.waitForURL(/step=design/, { timeout: 20000 });
  await page.waitForTimeout(3000);
  texts.design = await page.locator('main').innerText();
  await page.screenshot({ path: join(OUT, 'now-design.png'), fullPage: true });
  // Bare canvas: fake full screen, everything but the canvas hidden.
  await page.locator('.g-stage-full').evaluate((b) => b.click());
  await page.waitForTimeout(800);
  await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}' });
  const sizes = { 'canvas-portrait-full': [390, 640], 'canvas-portrait-half': [390, 330], 'canvas-landscape': [560, 390], 'canvas-landscape-b': [600, 640] };
  for (const [name, [w, h]] of Object.entries(sizes)) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(3500);
    console.log(name, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.g-design-stage canvas')].map((c) => [c.width, c.height, c.getBoundingClientRect().width|0, c.getBoundingClientRect().height|0]))));
    const c = page.locator('.g-design-stage canvas').first();
    await c.screenshot({ path: join(OUT, `${name}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.g-stage-full').evaluate((b) => b.click()).catch(() => {});
  await page.waitForTimeout(500);
  await page.goto(`${BASE}/quote?step=send`);
  await page.waitForTimeout(2500);
  texts.send = await page.locator('main').innerText();
  await page.screenshot({ path: join(OUT, 'now-send.png'), fullPage: true });
  await writeFile(join(OUT, 'texts.json'), JSON.stringify(texts, null, 1));
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
