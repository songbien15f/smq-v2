// Guest mobile app shell (plan guest-mobile-app, 17/12): the three steps on an iPhone 13, portrait
// and landscape. `node shots.mjs --tag before|after`. Chrome engine, no element full screen (as iPhone).
import { chromium, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = join(HERE, arg('--tag', 'before'));
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function run(browser, landscape) {
  const d = { ...devices['iPhone 13'] };
  delete d.defaultBrowserType;
  if (landscape) d.viewport = { width: 844, height: 390 };
  const context = await browser.newContext(d);
  await context.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }));
  const o = landscape ? 'land' : 'port';
  page.on('load', () => page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {}));
  const shot = async (name) => {
    await page.waitForTimeout(700);
    const m = await page.evaluate(() => ({ docW: document.documentElement.scrollWidth, vw: innerWidth }));
    if (m.docW > m.vw + 1) errors.push(`${name}: horizontal overflow ${m.docW}>${m.vw}`);
    await page.screenshot({ path: join(OUT, `${o}-${name}.png`) });
  };
  await page.goto(`${BASE}/quote`);
  await page.waitForTimeout(1500);
  await shot('1-start-empty');
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballarat');
  await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially('Ballarat');
  await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('1-start');
  await page.getByRole('button', { name: /Continue to Build/ }).first().click();
  await page.waitForURL(/step=design/, { timeout: 20000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('2-build');
  // Open the Size group: the sheet's tab (after) or the Tools drawer (before).
  const tab = page.locator('#g-grouptab-size');
  if (await tab.isVisible()) await tab.click();
  else await page.locator('#g-tools-btn').click();
  await shot('2-build-size');
  if (await tab.isVisible()) await page.locator('#g-left-toggle, .g-sheet-grip').first().evaluate((b) => b.click());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Continue to Send|^Send/ }).last().evaluate((b) => b.click());
  await page.waitForURL(/step=send/, { timeout: 20000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('3-send');
  await context.close();
  return errors;
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
for (const l of [false, true]) console.log(l ? 'landscape' : 'portrait', JSON.stringify(await run(browser, l)));
await browser.close();
