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
    const shot = async (name, p, t) => {
      await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [p, t]);
      await page.waitForTimeout(1200);
      await page.locator('.g-stage').first().screenshot({ path: join(OUT, `${name}.png`) });
    };
    await shot('door-gable-z-minus', [4.5, 2.2, -9], [4.5, 1.8, 3]);
    await shot('door-gable-z-plus', [4.5, 2.2, 15], [4.5, 1.8, 3]);
    await page.getByRole('button', { name: /View mode/ }).click();
    await page.getByRole('menuitemradio', { name: /Frame/ }).or(page.getByRole('menuitem', { name: /Frame/ })).or(page.getByRole('option', { name: /Frame/ })).first().click();
    await page.waitForTimeout(1500);
    await shot('door-frame-z-minus', [4.5, 2.2, -9], [4.5, 1.8, 3]);
    await shot('door-frame-z-plus', [4.5, 2.2, 15], [4.5, 1.8, 3]);
    // The Doors panel text: what the dot reports.
    const rail = page.locator('#g-rail-doors');
    if (await rail.isVisible().catch(() => false)) await rail.click();
    else { await page.getByRole('button', { name: 'Show tools panel' }).first().click().catch(() => {}); await page.locator('#g-grouptab-doors').click().catch(() => {}); }
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT, 'doors-panel.png') });
    const text = await page.locator('body').innerText();
    await writeFile(join(OUT, 'page.txt'), text);
    await page.getByRole('radio', { name: '2.4 × 2.1 m' }).first().check({ force: true });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(OUT, 'doors-panel-24.png') });
    await writeFile(join(OUT, 'page-24.txt'), await page.locator('body').innerText());
    await page.getByRole('button', { name: 'Hide tools panel' }).click().catch(() => {});
    await page.waitForTimeout(800);
    await shot('door-frame-24-z-plus', [4.5, 2.2, 15], [4.5, 1.8, 3]);
    await page.getByRole('button', { name: /View mode/ }).click();
    await page.getByRole('menuitemradio', { name: /Solid|Clad|Full|Normal/ }).or(page.getByRole('menuitem', { name: /Solid|Clad|Full|Normal/ })).first().click().catch(() => {});
    await page.waitForTimeout(1500);
    await shot('door-solid-24-z-plus', [4.5, 2.2, 15], [4.5, 1.8, 3]);
    await shot('door-solid-24-z-minus', [4.5, 2.2, -9], [4.5, 1.8, 3]);
    await shot('door-frame-24-z-minus-solidcheck', [4.5, 2.2, -9], [4.5, 1.8, 3]);
    console.log('problems', problems.length);
  } finally { await browser.close(); }
}
main();
