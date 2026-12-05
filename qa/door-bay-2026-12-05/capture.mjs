import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const label = 'after';
const OUT = join(HERE, label);
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function setup(browser, typeName = /^Garage/) {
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
  await page.getByRole('button', { name: typeName }).click();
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


async function setView(page, re) {
  await page.getByRole('button', { name: /View mode/ }).click();
  await page.getByRole('menuitemradio', { name: re }).or(page.getByRole('menuitem', { name: re })).or(page.getByRole('option', { name: re })).first().click();
  await page.waitForTimeout(1500);
}

async function moveDoorToRight(page) {
  await page.getByRole('tab', { name: /^Doors/ }).click();
  await page.locator('#g-wall-0 label', { hasText: 'Right' }).click();
  await page.waitForTimeout(800);
}

async function hidePanel(page) {
  await page.keyboard.press('Escape');
  const hide = page.getByRole('button', { name: 'Hide tools panel' });
  if (await hide.isVisible().catch(() => false)) await hide.click();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const all = [];
  try {
    // 1. Garage: thicker frame (P4), then the roller door refused on the side wall (P1/P3).
    {
      const { context, page, problems } = await setup(browser);
      const shot = async (name, target = page.locator('.g-stage').first()) => {
        await page.waitForTimeout(1200);
        await target.screenshot({ path: join(OUT, `${name}.png`) });
        console.log(name);
      };
      await setView(page, /Frame/);
      await shot('frame');
      await camera(page, [3, 2, 14], [3, 1.5, 3]);
      await shot('frame-front');
      await camera(page, [14, 2.2, 3], [3, 1.5, 3]);
      await shot('frame-side');
      await camera(page, [1.5, 1.9, -6.5], [1.5, 1.2, 0]);
      await shot('door-front-frame');
      await moveDoorToRight(page);
      await shot('garage-right-refused', page.locator('.g-design').first());
      const alertText = await page.locator('.g-stage-alert-text').first().textContent().catch(() => null);
      const wall = await page.evaluate(() => {
        try { return JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('guest')) ?? '') ?? 'null')?.state?.design?.openings?.map((o) => o.wall + ':' + o.offset + ':' + o.size.width).join(' '); } catch (e) { return String(e); }
      });
      console.log('garage alert:', alertText, '| openings:', wall);
      all.push(...problems);
      await context.close();
    }
    // 2. Riding Arena (3750 bays): the 3000 roller door moves to the right wall and lands inside one bay.
    {
      const { context, page, problems } = await setup(browser, /^Riding Arena/);
      const shot = async (name) => {
        await page.waitForTimeout(1200);
        await page.locator('.g-stage').first().screenshot({ path: join(OUT, `${name}.png`) });
        console.log(name);
      };
      await moveDoorToRight(page);
      await hidePanel(page);
      const wall = await page.evaluate(() => {
        try { return JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('guest')) ?? '') ?? 'null')?.state?.design?.openings?.map((o) => o.wall + ':' + o.offset + ':' + o.size.width).join(' '); } catch (e) { return String(e); }
      });
      console.log('arena openings:', wall);
      await setView(page, /Frame/);
      await camera(page, [28, 3, 13.2], [15, 1.8, 13.2]);
      await shot('arena-side-door-frame');
      await camera(page, [24, 5, 4], [14, 1.8, 13]);
      await shot('arena-side-door-frame-angle');
      await setView(page, /^Full/);
      await camera(page, [28, 3, 13.2], [15, 1.8, 13.2]);
      await shot('arena-side-door-solid');
      all.push(...problems);
      await context.close();
    }
    console.log('problems', all.length);
    for (const p of all) console.log('  -', p);
  } finally { await browser.close(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
