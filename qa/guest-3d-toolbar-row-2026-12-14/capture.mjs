/**
 * Screenshots of the Guest 3D toolbar (14/12: menus laid out in one row, hover opens what is folded).
 * Not a test.   node qa/guest-3d-toolbar-row-2026-12-14/capture.mjs --label before
 * Output: docs/reports/img/guest-3d-toolbar-row/<label>/<width>-<shot>.png
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const i = process.argv.indexOf('--label');
const label = i >= 0 ? process.argv[i + 1] : 'before';
const outDir = resolve(HERE, '../../docs/reports/img/guest-3d-toolbar-row', label);

const design = {
  v: 2, typeId: 'garage', typeVersion: 0,
  site: { suburb: 'Ballarat', state: 'VIC', postcode: '3350' },
  building: { span: 9000, height: 3000, pitchDeg: 10, roof: 'gable', bayWidths: [3000, 3000, 3000, 3000],
    slab: 'in_slab', kneeBrace: 'standard', cladding: 'vertical' },
  openings: [{ type: 'roller_door', wall: 'front', offset: 3000, size: { width: 3000, height: 2400 }, motorised: false }],
  colours: { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' } },
};

async function open(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.addInitScript(([s]) => window.localStorage.setItem('sq.guest.v1', JSON.stringify(s)),
    [{ v: 2, design, step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/api/sq/public/guest/places/**', (r) =>
    r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"code":"unavailable","message":"x"}' }));
  await page.goto(`${BASE}/quote?step=design`);
  await page.waitForTimeout(3000);
  if (!page.url().includes('step=design')) {
    await page.fill('#g-first-name', 'Test'); await page.fill('#g-last-name', 'Guest');
    await page.fill('#g-email', 'test.guest+qa@example.com'); await page.fill('#g-mobile', '0412 345 678');
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Continue to Build/.test((b.textContent ?? '').trim()))?.click());
    await page.waitForTimeout(3500);
  }
  await page.evaluate(() => document.querySelector('#g-view-3d')?.click());
  await page.waitForTimeout(2500);
  return { context, page, errors };
}

async function shot(page, name, width) {
  const box = await page.locator('.g-stage-tabs').boundingBox();
  const clip = { x: Math.max(0, box.x - 12), y: Math.max(0, box.y - 12), width: Math.min(width - Math.max(0, box.x - 12), Math.max(box.width + 24, 420)), height: box.height + 300 };
  await page.screenshot({ path: join(outDir, `${width}-${name}.png`), clip });
  console.log('  ', `${width}-${name}`);
}

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
for (const width of [1440, 1024, 390]) {
  const { context, page, errors } = await open(browser, width);
  await page.mouse.move(5, 890);
  await shot(page, 'toolbar', width);
  // Hover the View mode control (button or group), then, if nothing opened, click it (the old way).
  const vm = page.locator('[aria-label="View mode"]').first();
  await vm.hover(); await page.waitForTimeout(500);
  await shot(page, 'viewmode-hover', width);
  if ((await vm.getAttribute('aria-expanded')) === 'false') { await vm.click(); await page.waitForTimeout(400); await shot(page, 'viewmode-click', width); }
  await page.mouse.move(5, 890); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // Fold, move away, then hover the folded toolbar.
  await page.locator('#g-stage-collapse').click(); await page.mouse.move(5, 890); await page.waitForTimeout(500);
  await shot(page, 'folded', width);
  await page.locator('#g-stage-collapse').hover(); await page.waitForTimeout(500);
  await shot(page, 'folded-hover', width);
  if (errors.length) console.log('  errors:', errors.slice(0, 3));
  await context.close();
}
await browser.close();
