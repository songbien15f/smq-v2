/**
 * BEFORE/AFTER screenshots for the Guest polish round (03/12).
 *
 *   node qa/guest-polish-2026-12-03/capture.mjs --label before
 *   node qa/guest-polish-2026-12-03/capture.mjs --label after
 *
 * Eight shots: the design summary with two identical doors, the 2D plan at three widths, the 3D
 * Ridge/High side label for gable and skillion, and the wind box for Cairns before/after a reload.
 * Same visitor flow and the same fixed designs in both runs, so each pair is comparable.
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

async function newPage(browser, width, height) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
  await page.route('**/api/sq/public/guest/places/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }),
  );
  return { context, page, problems };
}

async function chooseAddress(page, suburb) {
  await page.locator('#g-address-search').pressSequentially(suburb);
  await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially(suburb);
  await page.getByRole('option', { name: new RegExp(`^${suburb}\\s+[A-Z]{2,3}`) }).first().click();
  await page.waitForTimeout(600);
}

async function contactAndContinue(page) {
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.getByRole('button', { name: /Continue to Build/ }).click();
  await page.waitForURL(/step=design/, { timeout: 20000 });
  await page.waitForTimeout(1200);
}

async function openSizePanel(page) {
  const rail = page.locator('#g-rail-size');
  if (await rail.isVisible()) {
    const openOnSize = await page.evaluate(
      () => document.querySelector('.g-design')?.getAttribute('data-left') === 'open' && !document.querySelector('#g-tools-panel-size')?.hasAttribute('hidden'),
    );
    if (!openOnSize) await rail.click();
    return;
  }
  if ((await page.locator('.g-design').getAttribute('data-left')) === 'closed') await page.locator('#g-tools-btn').click();
  await page.locator('#g-grouptab-size').click();
}

async function setSpan9(page) {
  await openSizePanel(page);
  const span = page.locator('#g-span');
  await span.fill('9');
  await span.press('Tab');
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}

async function shot(page, name) {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log(`  ${label}/${name}.png`);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const result = { label, console: {} };
  try {
    // 1 — design summary with two identical roller doors (1440).
    {
      const { context, page, problems } = await newPage(browser, 1440, 900);
      await page.goto(`${BASE}/quote`);
      await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /^Garage/ }).click();
      await chooseAddress(page, 'Ballarat');
      await contactAndContinue(page);
      // A roller door is already there; add a second, identical one from the panel.
      const rail = page.locator('#g-rail-doors');
      if (await rail.isVisible()) await rail.click();
      else {
        if ((await page.locator('.g-design').getAttribute('data-left')) === 'closed') await page.locator('#g-tools-btn').click();
        await page.locator('#g-grouptab-doors').click();
      }
      // Two identical windows: the doorway rules put them on different walls, so move both to the
      // left wall. The summary then carries two identical lines (the state the duplicate key came from).
      await page.getByRole('button', { name: /^Add a window$/i }).click();
      await page.waitForTimeout(600);
      await page.getByRole('button', { name: /^Add a window$/i }).click();
      await page.waitForTimeout(600);
      for (const i of [1, 2]) {
        await page.locator(`#g-wall-${i} label.g-chip`).filter({ hasText: /^Left$/ }).click();
        await page.waitForTimeout(500);
      }
      await page.locator('.g-summary-toggle').click();
      await page.waitForTimeout(700);
      await shot(page, '1-summary-2-doors');
      result.console.summary = problems.filter((p) => /same key|key/i.test(p));
      await context.close();
    }

    // 2/3/4 — the 2D plan at 390, 768, 1440.
    {
      const { context, page, problems } = await newPage(browser, 1440, 900);
      await page.goto(`${BASE}/quote`);
      await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /^Garage/ }).click();
      await chooseAddress(page, 'Ballarat');
      await contactAndContinue(page);
      await setSpan9(page);
      await page.locator('#g-view-2d').click();
      await page.waitForTimeout(1200);
      await shot(page, '4-plan-1440');
      await page.setViewportSize({ width: 768, height: 900 });
      await page.waitForTimeout(1200);
      await shot(page, '3-plan-768');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(1400);
      await shot(page, '2-plan-390');
      result.console.plan = problems.filter((p) => /same key|key/i.test(p));
      await context.close();
    }

    // 5/6 — 3D with Dimensions, gable then skillion, camera home (1440).
    {
      const { context, page, problems } = await newPage(browser, 1440, 900);
      await page.goto(`${BASE}/quote`);
      await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /^Garage/ }).click();
      await chooseAddress(page, 'Ballarat');
      await contactAndContinue(page);
      await setSpan9(page);
      await page.locator('#g-view-3d').click();
      await page.waitForTimeout(2200);
      await page.getByRole('button', { name: 'Dimensions' }).click();
      await page.waitForTimeout(1500);
      await shot(page, '5-3d-ridge-gable');
      // Skillion: same shed, single-slope roof.
      await openSizePanel(page);
      await page.locator('label.g-chip').filter({ hasText: 'Skillion' }).click();
      await page.waitForTimeout(800);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1600);
      await shot(page, '6-3d-ridge-skillion');
      result.console.threeD = problems.filter((p) => /same key|key/i.test(p));
      await context.close();
    }

    // 7/8 — suburb Cairns and the same screen after F5 (1440).
    {
      const { context, page, problems } = await newPage(browser, 1440, 900);
      await page.goto(`${BASE}/quote`);
      await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /^Garage/ }).click();
      await chooseAddress(page, 'Cairns');
      result.cairnsRegion = await page.evaluate(() => document.querySelector('.g-wind')?.innerText ?? null);
      await shot(page, '7-suburb-cairns');
      await page.reload();
      await page.waitForTimeout(2200);
      result.cairnsRegionAfterReload = await page.evaluate(() => document.querySelector('.g-wind')?.innerText ?? null);
      await shot(page, '8-suburb-cairns-f5');
      result.console.cairns = problems.filter((p) => /same key|key/i.test(p));
      await context.close();
    }

    console.log(JSON.stringify(result, null, 1));
  } finally {
    await browser.close();
  }
}

await main();
