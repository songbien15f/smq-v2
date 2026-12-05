// "+ door" form (05/12): desktop and phone. `node capture.mjs [--phone]`.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const phone = process.argv.includes('--phone');
const OUT = join(HERE, phone ? 'phone' : 'desktop');
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text().slice(0, 160)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 160)}`));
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
  await page.waitForTimeout(1500);
  const rail = page.locator('#g-rail-doors');
  if (await rail.isVisible()) await rail.click();
  else {
    if ((await page.locator('.g-design').getAttribute('data-left')) === 'closed') await page.locator('#g-tools-btn').click();
    await page.locator('#g-grouptab-doors').click();
  }
  await page.waitForTimeout(600);
  const before = await page.locator('.g-opening').count();
  await page.locator('#g-tools').getByRole('button', { name: 'Add a roller door', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add a roller door' });
  await form.waitFor();
  await page.waitForTimeout(400);
  console.log('openings before', before, '| status:', await form.locator('.g-add-status').textContent());
  await page.screenshot({ path: join(OUT, '1-open.png') });
  // Right wall, bay 2, 0.5 m from the post, widest size.
  await form.getByRole('radio', { name: 'Right', exact: true }).check();
  await form.locator('[data-chip-group="g-add-bay"] input').nth(1).check();
  await form.getByRole('radio', { name: 'From left post' }).check();
  await form.locator('.g-add-distance').fill('0.5');
  const sizes = form.locator('[data-chip-group="g-add-size"] input');
  await sizes.last().check();
  await page.waitForTimeout(300);
  console.log('widest size, bay 2:', await form.locator('.g-add-status').textContent());
  console.log('widen button:', await form.getByRole('button', { name: /^Widen bay/ }).textContent().catch(() => '(none)'));
  await page.screenshot({ path: join(OUT, '2-too-wide.png') });
  await sizes.first().check();
  await page.waitForTimeout(300);
  console.log('first size, bay 2:', await form.locator('.g-add-status').textContent());
  const widen = form.getByRole('button', { name: /^Widen bay/ });
  console.log('widen button now:', await widen.textContent().catch(() => '(none)'));
  await page.screenshot({ path: join(OUT, '3-widen-offer.png') });
  if (await widen.isVisible().catch(() => false)) await widen.click();
  else await form.getByRole('button', { name: 'Add roller door' }).click();
  await page.waitForTimeout(800);
  console.log('dialog open after add:', await form.isVisible(), '| openings after', await page.locator('.g-opening').count());
  await page.screenshot({ path: join(OUT, '4-added.png') });
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('sq.guest.v1')).design);
  console.log('bay count', d.building.bayWidths.length);
  console.log('bays', d.building.bayWidths.join('/'), 'openings', JSON.stringify(d.openings.map((o) => `${o.wall} ${o.size.width}x${o.size.height}@${o.offset}`)));
  console.log('problems', problems.length);
  for (const p of problems) console.log('  -', p);
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
