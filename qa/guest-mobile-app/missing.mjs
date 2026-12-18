// 18/12: on ①, Continue with something missing scrolls to it, shows its error and shakes it. Run from qa/.
import { chromium, devices } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };
const browser = await chromium.launch({ channel: 'chrome' });
for (const landscape of [false, true]) {
  const d = { ...devices['iPhone 13'] };
  delete d.defaultBrowserType;
  if (landscape) d.viewport = { width: 844, height: 390 };
  const context = await browser.newContext(d);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }));
  page.on('load', () => page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {}));
  const o = landscape ? 'land' : 'port';
  await page.goto(`${BASE}/quote`);
  await page.waitForTimeout(1500);
  const btn = page.locator('.g-start-next .g-btn-primary');
  const press = async (name) => {
    await btn.click();
    await page.waitForTimeout(550); // mid-shake
    const r = await page.evaluate(() => ({
      focused: document.activeElement?.id || document.activeElement?.tagName,
      attention: [...document.querySelectorAll('.g-attention')].map((e) => e.className.split(' ')[0]),
      alerts: [...document.querySelectorAll('.g-field-error')].map((e) => e.textContent.trim()),
      url: location.search,
    }));
    await page.screenshot({ path: join(HERE, 'after', `m-${o}-${name}.png`) });
    return r;
  };
  const out = {};
  out.type = await press('1-type');
  await page.getByRole('button', { name: /^Garage/ }).click();
  out.address = await press('2-address');
  await page.locator('#g-address-search').pressSequentially('Ballarat');
  await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially('Ballarat');
  await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
  out.first = await press('3-first');
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('not-an-email');
  out.email = await press('4-email');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  out.mobile = await press('5-mobile');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await btn.click();
  await page.waitForTimeout(1500);
  out.done = new URL(page.url()).searchParams.get('step');
  console.log(o, JSON.stringify(out), JSON.stringify(errors));
  await context.close();
}
await browser.close();
