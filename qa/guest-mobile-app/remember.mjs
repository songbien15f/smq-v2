// Checks 18/12: the Start button reads the same in portrait and landscape, and the name/mobile/email
// survive a reload and Start over (localStorage `sq.guest.contact`) until "Clear my details". Run from qa/.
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
  const label = async () => (await page.locator('.g-start-next .g-btn-primary').innerText()).replace(/\s+/g, ' ').trim();
  const before = await label();
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballarat');
  await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially('Ballarat');
  await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.getByRole('textbox', { name: /Additional/ }).fill('secret note').catch(() => {});
  await page.goto(`${BASE}/quote?step=design`);
  await page.waitForTimeout(2000);
  const stepAfterReload = new URL(page.url()).searchParams.get('step');
  await page.goto(`${BASE}/quote?step=start`);
  await page.waitForTimeout(1500);
  const vals = {};
  for (const n of ['First name', 'Last name', 'Email address', 'Mobile']) vals[n] = await page.getByRole('textbox', { name: n }).inputValue();
  vals.request = await page.getByRole('textbox', { name: /Additional/ }).inputValue().catch(() => 'n/a');
  const stored = await page.evaluate(() => localStorage.getItem('sq.guest.contact'));
  await page.getByRole('textbox', { name: 'First name' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(HERE, 'after', `r-${o}-reloaded.png`) });
  const after = await label();
  // Start over through the app bar menu.
  await page.locator('.g-appbar-more, [aria-controls="g-appbar-menu"]').first().click();
  await page.getByRole('menuitem', { name: /Start over/ }).or(page.getByRole('button', { name: /^Start over/ })).first().click();
  await page.locator('dialog[open]').getByRole('button', { name: /Start over/ }).click();
  await page.waitForTimeout(800);
  const cleared = await page.evaluate(() => localStorage.getItem('sq.guest.contact'));
  const firstAfterStartOver = await page.getByRole('textbox', { name: 'First name' }).inputValue().catch(() => 'n/a');
  // 18/12 (2): Start over keeps the name, mobile and email; "Clear my details" forgets them.
  const keptVals = {};
  for (const n of ['First name', 'Last name', 'Email address', 'Mobile']) keptVals[n] = await page.getByRole('textbox', { name: n }).inputValue();
  await page.locator('.g-contact-clear').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(HERE, 'after', `r-${o}-startover.png`) });
  await page.locator('.g-contact-clear').click();
  await page.waitForTimeout(400);
  const afterClear = { first: await page.getByRole('textbox', { name: 'First name' }).inputValue(), stored: await page.evaluate(() => localStorage.getItem('sq.guest.contact')), link: await page.locator('.g-contact-clear').count() };
  console.log(o, JSON.stringify({ before, after, stepAfterReload, vals, stored, cleared, firstAfterStartOver, keptVals, afterClear, errors }));
  await context.close();
}
await browser.close();
