/**
 * Screenshots for the plan docs/plans/guest-3d-chi-tiet-cad.md (FOR_DUY.docx, 2026-12-11).
 *
 * Not a test. Seeds the Guest page's own save format, stubs Places, then photographs the 3D model of
 * three designs from fixed cameras and in every view mode the menu offers.
 *
 *   node qa/guest-3d-cad-2026-12/capture.mjs --label baseline
 *   node qa/guest-3d-cad-2026-12/capture.mjs --label t1 --only garage
 *
 * Output: docs/reports/img/guest-3d-cad/<label>/<design>-<shot>.png
 */

import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
}

const label = arg('label', 'baseline');
const only = arg('only', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const outDir = resolve(HERE, '../../docs/reports/img/guest-3d-cad', label);

const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

const colours = {
  walls: 'Shale Grey',
  roof: 'Surfmist',
  trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' },
};
const site = { suburb: 'Ballarat', state: 'VIC', postcode: '3350' };

/** The three designs every run photographs (plan, Task 0). */
const DESIGNS = {
  garage: {
    v: 2,
    typeId: 'garage',
    typeVersion: 0,
    site,
    building: {
      span: 9000,
      height: 3000,
      pitchDeg: 10,
      roof: 'gable',
      bayWidths: [3000, 3000, 3000, 3000],
      slab: 'in_slab',
      kneeBrace: 'standard',
      cladding: 'vertical',
    },
    openings: [
      { type: 'roller_door', wall: 'front', offset: 3000, size: { width: 3000, height: 2400 }, motorised: false },
      { type: 'pa_door', wall: 'left', offset: 1000, size: { width: 820, height: 2040 } },
    ],
    colours,
  },
  skillion: {
    v: 2,
    typeId: 'garage',
    typeVersion: 0,
    site,
    building: {
      span: 6000,
      height: 3000,
      pitchDeg: 5,
      roof: 'skillion',
      bayWidths: [3000, 3000, 3000],
      slab: 'in_slab',
      kneeBrace: 'standard',
      cladding: 'vertical',
    },
    openings: [],
    colours,
  },
  carport: {
    v: 2,
    typeId: 'carport',
    typeVersion: 0,
    site,
    building: {
      span: 6000,
      height: 2700,
      pitchDeg: 10,
      roof: 'gable',
      bayWidths: [3000, 3000],
      slab: 'on_slab',
      kneeBrace: 'standard',
      cladding: 'vertical',
    },
    openings: [],
    colours,
  },
};

/** `--set '{"downpipe":"steel"}'` lays these fields over every design's `building`. */
const setBuilding = JSON.parse(arg('set', '{}'));
for (const d of Object.values(DESIGNS)) Object.assign(d.building, setBuilding);

const wanted = (name) => only.length === 0 || only.includes(name);

async function open(browser, design) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(
    ([saved]) => window.localStorage.setItem('sq.guest.v1', JSON.stringify(saved)),
    [{ v: 2, design, step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }],
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route('**/api/sq/public/guest/places/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }),
  );
  await page.goto(`${BASE}/quote?step=design`);
  await page.waitForTimeout(2500);
  if (!page.url().includes('step=design')) {
    await page.fill('#g-first-name', 'Test');
    await page.fill('#g-last-name', 'Guest');
    await page.fill('#g-email', 'test.guest+qa@example.com');
    await page.fill('#g-mobile', '0412 345 678');
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      [...document.querySelectorAll('button')]
        .find((b) => /^Continue to Build/.test((b.textContent ?? '').trim()))
        ?.click();
    });
    await page.waitForTimeout(3500);
  }
  if (!page.url().includes('step=design')) throw new Error(`could not reach step=design (at ${page.url()})`);
  await page.evaluate(() => document.querySelector('#g-view-3d')?.click());
  await page.waitForTimeout(2000);
  return { context, page, errors };
}

/** Clicks a toolbar/menu control by its accessible name (aria-label, title or text). */
async function press(page, name) {
  const found = await page.evaluate((n) => {
    const all = [...document.querySelectorAll('button, [role="menuitem"], [role="menuitemradio"]')];
    const hit = all.find((b) =>
      [b.getAttribute('aria-label'), b.getAttribute('title'), (b.textContent ?? '').trim()].includes(n),
    );
    hit?.click();
    return hit !== undefined;
  }, name);
  await page.waitForTimeout(900);
  return found;
}

/** Opens a Stage menu ("View mode", "Elevations") and picks one item by its label. */
async function pick(page, menu, item) {
  // Since 14/12 a wide window shows the choices as a button row (`role="group"`), not a drop-down.
  const direct = await page.evaluate(
    ([m, n]) => {
      const hit = document.querySelector(`[role="group"][aria-label="${m}"] button[aria-label="${n}"]`);
      hit?.click();
      return hit !== null;
    },
    [menu, item],
  );
  if (direct) {
    await page.waitForTimeout(900);
    return true;
  }
  await press(page, menu);
  // Only inside the open menu: the page has its own "Back" button (step navigation).
  const ok = await page.evaluate((n) => {
    const hit = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find(
      (b) => (b.textContent ?? '').trim() === n,
    );
    hit?.click();
    return hit !== undefined;
  }, item);
  if (!ok) {
    console.log(`    (no "${item}" in ${menu})`);
    await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(700);
  return ok;
}

async function shoot(page, name) {
  const canvas = page.locator('canvas').first();
  const path = join(outDir, `${name}.png`);
  await canvas.screenshot({ path });
  console.log(`  ${label}/${name}.png`);
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const [key, design] of Object.entries(DESIGNS)) {
      if (!wanted(key)) continue;
      const { context, page, errors } = await open(browser, design);
      // --cams '{"name":[[x,y,z],[tx,ty,tz]]}' [--mode 'No wall']: only these close-ups (metres).
      const cams = arg('cams', '');
      if (cams !== '') {
        const mode = arg('mode', '');
        if (mode !== '') await pick(page, 'View mode', mode);
        for (const [shotName, [pos, target]] of Object.entries(JSON.parse(cams))) {
          await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [pos, target]);
          await page.waitForTimeout(700);
          await shoot(page, `${key}-${shotName}`);
        }
        await context.close();
        continue;
      }
      await shoot(page, `${key}-home`);
      for (const cam of ['Front', 'Left', 'Back', 'Plan (top)']) {
        await pick(page, 'Elevations', cam);
        await shoot(page, `${key}-${cam === 'Plan (top)' ? 'top' : cam.toLowerCase()}`);
      }
      await press(page, 'Reset view');
      for (const mode of ['No roof', 'No wall', 'No options', 'Frame', 'Full']) {
        if (await pick(page, 'View mode', mode)) {
          await shoot(page, `${key}-mode-${mode.toLowerCase().replace(/ /g, '-')}`);
        }
      }
      // Close-ups through the dev-only `window.__sqQaCamera` (ShedViewer.tsx), metres: x across the
      // span (0 = left wall), y up, z along the length (0 = front end).
      const span = design.building.span / 1000;
      const h = design.building.height / 1000;
      const closeUps = {
        // Gutter end, downpipe and corner flashing at the front-left corner, from outside.
        corner: [[-1.4, h + 0.7, -1.4], [0.15, h - 0.3, 0.4]],
        // The foot of the wall at the front-left corner: slab edge, sheeting, column.
        base: [[-0.9, 0.45, -1.1], [0.15, 0.0, 0.3]],
        // The ridge/barge meeting at the front gable.
        apex: [[span / 2 - 1.2, h + 1.6, -1.8], [span / 2, h + 0.5, 0]],
      };
      for (const [shotName, [pos, target]] of Object.entries(closeUps)) {
        await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [pos, target]);
        await page.waitForTimeout(700);
        await shoot(page, `${key}-${shotName}`);
      }
      // The same corner with the walls off: the frame members at the eave.
      if (await pick(page, 'View mode', 'Frame')) {
        await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [[-1.2, h + 0.4, -1.0], [0.4, h - 0.4, 0.6]]);
        await page.waitForTimeout(700);
        await shoot(page, `${key}-frame-eave`);
        await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [[span / 2, h + 0.3, -4.5], [span / 2, h * 0.7, 0]]);
        await page.waitForTimeout(700);
        await shoot(page, `${key}-frame-gable`);
        await pick(page, 'View mode', 'Full');
      }
      if (errors.length > 0) console.log(`  ${key} errors:\n    ${errors.join('\n    ')}`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

await main();
