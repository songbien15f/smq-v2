/**
 * Wall/roof sheeting in the Guest 3D — the same six camera angles as the client's reference shots.
 *
 *   node qa/guest-sheeting-3d-2026-12-03/capture.mjs --label before
 *   node qa/guest-sheeting-3d-2026-12-03/capture.mjs --label after
 *
 * Needs `pnpm dev` (site on 3063, API on 3060). Uses `window.__sqQaCamera` (dev builds only) so each
 * shot is taken from a fixed, repeatable camera (metres; origin = front-left corner, x = span, z = length). Garage, Ballarat, span 9 m, default length.
 */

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

async function shot(page, name) {
  await page.locator('.g-stage').first().screenshot({ path: join(OUT, `${name}.png`) }).catch(() =>
    page.screenshot({ path: join(OUT, `${name}.png`) }),
  );
  console.log(`  ${label}/${name}.png`);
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

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const notes = { label };
  try {
    const { context, page, problems } = await setup(browser);
    notes.hasQaCamera = await page.evaluate(() => typeof window.__sqQaCamera === 'function');

    // 1 — home camera (three-quarter view).
    await shot(page, '1-home');
    // 2 — straight-on end wall (Front elevation from the toolbar), like reference 7.png.
    await page.getByRole('button', { name: 'Elevations' }).click();
    await page.getByRole('menuitem', { name: /^Front/ }).or(page.getByRole('button', { name: /^Front/ })).first().click();
    await page.waitForTimeout(1500);
    await shot(page, '2-front-straight');
    // 3 — acute angle along the side wall, low to the ground, like reference 11.png.
    await camera(page, [10.6, 1.0, -1.6], [8.6, 1.6, 6]);
    await shot(page, '3-acute-side');
    // 4 — close-up on a wall corner (ribs and the sheet edge).
    await camera(page, [10.4, 2.6, -1.4], [9, 2.0, 0.4]);
    await shot(page, '4-closeup-corner');
    if (early) {
      notes.console = problems;
      await context.close();
      await writeFile(join(OUT, 'notes.json'), JSON.stringify(notes, null, 2));
      console.log(JSON.stringify(notes, null, 2));
      return;
    }

    // 5 — No roof, looking down inside, like references 9/10.
    await page.getByRole('button', { name: 'View mode' }).click();
    await page.getByRole('menuitemradio', { name: /No roof/ }).or(page.getByRole('menuitem', { name: /No roof/ })).or(page.getByRole('button', { name: /^No roof/ })).first().click();
    await page.waitForTimeout(1200);
    await camera(page, [4.5, 10, 0.5], [4.5, 0, 3]);
    await shot(page, '5-noroof-top-down');
    // 6 — top edge of the wall seen from above, close (the rib silhouette along the top).
    await camera(page, [10.2, 4.6, 0.6], [9, 2.8, 2.6]);
    await shot(page, '6-wall-top-edge');

    // ---- Shots added 03/12 (after only; see the plan's D): close zoom, from below, horizontal
    // cladding, and the three other profiles. The before run had no close zoom and no profile chips.
    await page.getByRole('button', { name: 'Reset view' }).click();
    await page.waitForTimeout(1400);
    const box = await page.locator('.g-stage-3d canvas').boundingBox();
    await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.62);
    for (let i = 0; i < 8; i += 1) {
      await page.mouse.wheel(0, -300);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(900);
    await shot(page, '7-closeup-1m5');

    await camera(page, [10.6, 0.35, -1.6], [8.6, 1.6, 6]);
    await shot(page, '8-from-below');

    await openSizePanel(page);
    await page.locator('#g-cladding label.g-chip').filter({ hasText: /^Horizontal$/ }).click();
    await page.waitForTimeout(1200);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await camera(page, [10.6, 1.0, -1.6], [8.6, 1.6, 6]);
    await shot(page, '9-horizontal-cladding');
    await openSizePanel(page);
    await page.locator('#g-cladding label.g-chip').filter({ hasText: /^Vertical$/ }).click();
    await page.waitForTimeout(1000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    for (const [chip, name] of [
      ['Corrugated', '10-corro'],
      ['Lo-Rib', '11-lo-rib'],
      ['TL-5', '12-tl-5'],
    ]) {
      await openSizePanel(page);
      await page.locator('#g-wall-profile label.g-chip').filter({ hasText: new RegExp(`^${chip}$`) }).click();
      await page.waitForTimeout(1000);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: 'Elevations' }).click();
      await page.getByRole('menuitem', { name: /^Front/ }).click();
      await page.waitForTimeout(1400);
      await shot(page, name);
    }

    // 14/15 — the elevations the toolbar offers; no wall may read as black under daylight.
    await openSizePanel(page);
    await page.locator('#g-wall-profile label.g-chip').filter({ hasText: /^Trimdek$/ }).click();
    await page.waitForTimeout(800);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    for (const [view, name] of [
      ['Back', '14-elev-back'],
      ['Left', '15-elev-left'],
    ]) {
      await page.getByRole('button', { name: 'Elevations' }).click();
      await page.getByRole('menuitem', { name: new RegExp(`^${view}`) }).click();
      await page.waitForTimeout(1400);
      await shot(page, name);
    }

    // 13 — dark wall colour (Monument), camera as the acute side shot; ribs must still read.
    await openSizePanel(page);
    const coloursRail = page.locator('#g-rail-colours');
    if (await coloursRail.isVisible()) {
      const openOnColours = await page.evaluate(
        () => document.querySelector('.g-design')?.getAttribute('data-left') === 'open' && !document.querySelector('#g-tools-panel-colours')?.hasAttribute('hidden'),
      );
      if (!openOnColours) await coloursRail.click();
    }
    await page.waitForTimeout(500);
    await page.locator('#g-tools-panel-colours label.g-swatch').filter({ hasText: /^Monument$/ }).first().click();
    await page.waitForTimeout(900);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await camera(page, [10.6, 1.0, -1.6], [8.6, 1.6, 6]);
    await shot(page, '13-monument');

    notes.console = problems;
    await context.close();
  } finally {
    await browser.close();
  }
  await writeFile(join(OUT, 'notes.json'), JSON.stringify(notes, null, 2));
  console.log(JSON.stringify(notes, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
