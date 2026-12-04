import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : 'before';
const OUT = join(HERE, label);
const early = process.argv.includes('--early'); // tries: shots 1–4 only
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function setup(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
  await page.route('**/api/sq/public/guest/places/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }),
  );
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
  await page.waitForTimeout(1200);
  // Span 9 m, like the reference's "Width 9m".
  const rail = page.locator('#g-rail-size');
  if (await rail.isVisible()) await rail.click();
  else {
    if ((await page.locator('.g-design').getAttribute('data-left')) === 'closed') await page.locator('#g-tools-btn').click();
    await page.locator('#g-grouptab-size').click();
  }
  const span = page.locator('#g-span');
  await span.fill('9');
  await span.press('Tab');
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  const hide = page.getByRole('button', { name: 'Hide tools panel' });
  if (await hide.isVisible().catch(() => false)) await hide.click();
  await page.locator('#g-view-3d').click();
  await page.waitForTimeout(2500);
  return { context, page, problems };
}

async function camera(page, position, target) {
  await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [position, target]);
  await page.waitForTimeout(1200);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, problems } = await setup(browser);
    const info = await page.evaluate(() => ({
      length: document.querySelector('#g-length')?.textContent ?? 'n/a',
      height: document.querySelector('#g-height')?.value,
    }));
    console.log('info', JSON.stringify(info));
    const toFrame = async () => {
      await page.getByRole('button', { name: /View mode/ }).click();
      await page.getByRole('menuitemradio', { name: /Frame/ }).or(page.getByRole('menuitem', { name: /Frame/ })).or(page.getByRole('option', { name: /Frame/ })).first().click();
      await page.waitForTimeout(1500);
    };
    await toFrame();
    const L = Number(process.env.QA_LEN ?? 6), H = Number(process.env.QA_H ?? 3.0);
    const shot = async (name, p, t) => {
      await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [p, t]);
      await page.waitForTimeout(1200);
      await page.locator('.g-stage').first().screenshot({ path: join(OUT, `${name}.png`) });
      console.log(name, JSON.stringify([p, t]));
    };
    const shots = [
      ['1-overview', [12, 8, 12], [4.5, 2, 3]],
      ['2-eave-left-mid', [-1.4, H + 1.3, 3.2 - 1.9], [0.1, H + 0.1, 3.2]],
      ['3-knee-left-top', [1.2, 4.6, 4.0], [0.2, 3.0, 3.0]],
      ['4-ridge-mid', [4.5, 2.4, 4.6], [4.5, 3.6, 3.0]],
      ['5-ridge-top', [5.2, 5.2, 4.2], [4.5, 3.75, 3.0]],
      ['6-eave-right-end', [10.2, H + 1.2, 0.2 - 1.8], [8.9, H + 0.1, 0.2]],
      ['7-eave-front', [-1.4, H + 1.3, -1.7], [0.1, H + 0.1, 0.2]],
      ['8-mullion', [3.2, H + 1.4, -1.6], [4.5, H + 0.5, 0.2]],
    ];
    for (const [name, p, t] of shots) {
      if (early && Number(name[0]) > 4) break;
      await shot(name, p, t);
    }
    // Skillion
    try {
      const rail = page.locator('#g-rail-size');
      if (await rail.isVisible()) await rail.click();
      else {
        await page.getByRole('button', { name: 'Show tools panel' }).first().click({ timeout: 3000 }).catch(() => {});
        await page.locator('#g-grouptab-size').click({ timeout: 3000 }).catch(() => {});
      }
      await page.waitForTimeout(600);
      await page.getByText('Skillion', { exact: true }).first().click({ timeout: 5000, force: true });
      await page.waitForTimeout(800);
      const hide = page.getByRole('button', { name: 'Hide tools panel' });
      if (await hide.isVisible().catch(() => false)) await hide.click();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(800);
      await toFrame().catch(() => {});
      await shot('9-skillion-eave', [-1.8, H + 1.6, 3.0 - 2.4], [0.1, H + 0.2, 3.0]);
    } catch (e) { console.log('skillion skipped:', e.message.slice(0, 200)); }
    console.log('problems', problems.length);
    for (const p of problems) console.log('  -', p);
  } finally { await browser.close(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
