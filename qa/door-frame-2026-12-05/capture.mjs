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
    const doors = await page.evaluate(() => {
      try { return JSON.stringify(JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('guest')) ?? '') ?? 'null')?.state?.design?.openings ?? null).slice(0, 600); } catch (e) { return String(e); }
    });
    console.log('openings', doors);
    const shot = async (name) => {
      await page.waitForTimeout(1200);
      await page.locator('.g-stage').first().screenshot({ path: join(OUT, `${name}.png`) });
      console.log(name);
    };
    await shot('solid');
    await page.getByRole('button', { name: /View mode/ }).click();
    await page.getByRole('menuitemradio', { name: /Frame/ }).or(page.getByRole('menuitem', { name: /Frame/ })).or(page.getByRole('option', { name: /Frame/ })).first().click();
    await page.waitForTimeout(1500);
    await shot('frame');
    const views = [
      ['frame-front', [3, 2, 14], [3, 1.5, 3]],
      ['frame-side', [14, 2.2, 3], [3, 1.5, 3]],
      ['frame-side-left', [-8, 2.2, 3], [3, 1.5, 3]],
    ];
    for (const [name, p, t] of views) {
      await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [p, t]);
      await shot(name);
    }
    if (!process.argv.includes('--basic')) {
      // A straight look at the door from outside, then the same door moved to a side wall (the user's picture 1).
      await camera(page, [1.5, 1.9, -6.5], [1.5, 1.2, 0]);
      await shot('door-front-frame');
      const setView = async (re) => {
        await page.getByRole('button', { name: /View mode/ }).click();
        await page.getByRole('menuitemradio', { name: re }).or(page.getByRole('menuitem', { name: re })).or(page.getByRole('option', { name: re })).first().click();
        await page.waitForTimeout(1500);
      };
      await setView(/^Full/);
      await camera(page, [1.5, 1.9, -6.5], [1.5, 1.2, 0]);
      await shot('door-front-solid');
      await page.getByRole('tab', { name: /^Doors/ }).click();
      await page.locator('#g-wall-0 label', { hasText: 'Right' }).click();
      await page.waitForTimeout(600);
      await page.keyboard.press('Escape');
      const hide2 = page.getByRole('button', { name: 'Hide tools panel' });
      if (await hide2.isVisible().catch(() => false)) await hide2.click();
      await setView(/Frame/);
      await camera(page, [17, 2, 3], [8, 1.3, 3]);
      await shot('side-door-frame');
      await camera(page, [14, 3.5, -5], [7, 1.3, 3]);
      await shot('side-door-frame-angle');
      await setView(/^Full/);
      await camera(page, [17, 2, 3], [8, 1.3, 3]);
      await shot('side-door-solid');
    }
    console.log('problems', problems.length);
    for (const p of problems) console.log('  -', p);
  } finally { await browser.close(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
