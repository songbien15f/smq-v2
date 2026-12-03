/**
 * BEFORE/AFTER screenshots for "2D trang Guest chỉ xem" (03/12).
 *
 *   node qa/guest-2d-view-only-2026-12-02/capture.mjs --label before
 *   node qa/guest-2d-view-only-2026-12-02/capture.mjs --label after
 *
 * Same visitor flow both times: Garage → Ballarat → contact → Building → span 9 m → tab "2D plan".
 * The taps land on the same plan points (front wall away from the door, and the roller door's centre)
 * computed from the SVG's own transform, so the before and after runs photograph the same gesture at
 * the same place even though the plan's scale changes when the hint line takes a little height.
 */

import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : 'before';
const OUT = join(HERE, label);

const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function reachPlan(page) {
  await page.goto(`${BASE}/quote`);
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballar');
  await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially('Ballar');
  await page.getByRole('option', { name: /^Ballarat\s*VIC 3350$/ }).click();
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.getByRole('button', { name: /Continue to Build/ }).click();
  await page.waitForURL(/step=design/, { timeout: 20000 });
  await page.waitForTimeout(1500);

  // 9 × 6 — the default garage, widened to 9 m.
  const rail = page.locator('#g-rail-size');
  if (await rail.isVisible()) await rail.click();
  else {
    if ((await page.locator('.g-design').getAttribute('data-left')) === 'closed') await page.locator('#g-tools-btn').click();
    await page.locator('#g-grouptab-size').click();
  }
  const span = page.locator('#g-span');
  await span.fill('9');
  await span.press('Tab');
  await page.waitForTimeout(800);
  // Close the card again so the plan has the whole stage, as a visitor would see it.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  await page.locator('#g-view-2d').click();
  await page.waitForTimeout(1200);
}

/** Client coordinates of a plan point (mm in the SVG's user units), through the live CTM. */
const planPoint = (page, x, y) =>
  page.evaluate(
    ([px, py]) => {
      const svg = document.querySelector('.g-plan-svg');
      const m = svg.getScreenCTM();
      const p = new DOMPoint(px, py).matrixTransform(m);
      return { x: p.x, y: p.y };
    },
    [x, y],
  );

async function tap(page, x, y) {
  const p = await planPoint(page, x, y);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(700);
}

const dialog = (page) =>
  page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].find((el) => el.getBoundingClientRect().width > 0);
    return d == null ? null : d.getAttribute('aria-label');
  });

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 160));
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 160)}`));
  await page.route('**/api/sq/public/guest/places/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }),
  );

  const result = { label };
  try {
    await reachPlan(page);

    // 1 — the 2D tab, untouched.
    await page.screenshot({ path: join(OUT, '1-plan.png') });

    // 2 — tap a wall, away from the door (door spans 1500–4500 mm; this is at 750).
    await tap(page, 750, 0);
    result.wallDialog = await dialog(page);
    await page.screenshot({ path: join(OUT, '2-wall-tap.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    // 3 — tap the roller door's centre (offset 1500 + width 3000 / 2).
    await tap(page, 3000, 0);
    result.doorDialog = await dialog(page);
    await page.screenshot({ path: join(OUT, '3-door-tap.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    // 4 — the same screen at 390 × 844.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(OUT, '4-phone-390.png') });

    result.problems = problems;
    console.log(JSON.stringify(result, null, 1));
  } finally {
    await browser.close();
  }
}

await main();
