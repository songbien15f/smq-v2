// Carport trên trang Guest: chụp 3D Full / No roof cho carport mái gable, mái skillion và garage đối chứng.
// Chạy: node qa/guest-carport-walls-2026-12-14/probe.mjs --label before|after   (cần api 3060 + site 3063)
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf('--label');
const label = i >= 0 ? process.argv[i + 1] : 'before';
const outDir = resolve(HERE, '../../docs/reports/img/guest-carport-walls', label);
const colours = { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' } };
const CASES = {
  'carport-gable': { typeId: 'carport', building: { span: 6000, height: 3000, pitchDeg: 10, roof: 'gable', bayWidths: [5900], slab: 'footing_only', kneeBrace: 'standard', cladding: 'vertical' }, openings: [] },
  'carport-skillion': { typeId: 'carport', building: { span: 6000, height: 3000, pitchDeg: 5, roof: 'skillion', bayWidths: [5900], slab: 'footing_only', kneeBrace: 'standard', cladding: 'vertical' }, openings: [] },
  garage: { typeId: 'garage', building: { span: 9000, height: 3000, pitchDeg: 10, roof: 'gable', bayWidths: [3000, 3000, 3000, 3000], slab: 'in_slab', kneeBrace: 'standard', cladding: 'vertical' },
    openings: [{ type: 'roller_door', wall: 'front', offset: 3000, size: { width: 3000, height: 2400 }, motorised: false }] },
};

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
for (const [name, c] of Object.entries(CASES)) {
  const design = { v: 2, typeId: c.typeId, typeVersion: 0, site: { suburb: 'Ballarat', state: 'VIC', postcode: '3350' }, building: c.building, openings: c.openings, colours };
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(([s]) => window.localStorage.setItem('sq.guest.v1', JSON.stringify(s)),
    [{ v: 2, design, step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/api/sq/public/guest/places/**', (r) =>
    r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"code":"unavailable","message":"x"}' }));
  await page.goto('http://localhost:3063/quote?step=design');
  await page.waitForTimeout(3500);
  if (!page.url().includes('step=design')) {
    await page.fill('#g-first-name', 'Test'); await page.fill('#g-last-name', 'Guest');
    await page.fill('#g-email', 'test.guest+qa@example.com'); await page.fill('#g-mobile', '0412 345 678');
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Continue to Build/.test((b.textContent ?? '').trim()))?.click());
    await page.waitForTimeout(4000);
  }
  await page.evaluate(() => document.querySelector('#g-view-3d')?.click());
  await page.waitForTimeout(3000);
  await page.mouse.move(5, 890);
  const stage = page.locator('.g-stage-3d');
  await stage.screenshot({ path: join(outDir, `${name}-full.png`) });
  await page.evaluate(() => document.querySelector('[role="group"][aria-label="View mode"] button[aria-label="No roof"]')?.click());
  await page.waitForTimeout(1500);
  await stage.screenshot({ path: join(outDir, `${name}-noroof.png`) });
  console.log(name, errors.length ? errors : 'ok');
  await context.close();
}
await browser.close();
