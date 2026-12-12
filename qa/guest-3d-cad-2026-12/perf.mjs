/**
 * Task 9 (plan docs/plans/guest-3d-chi-tiet-cad.md): frame rate of the ribbed roof on a large shed,
 * and the Roof sheeting picker. Not a test.
 *
 *   node qa/guest-3d-cad-2026-12/perf.mjs
 *
 * Seeds a 30 × 60 m gable garage, then for each roof profile counts frames over 4 s (rAF) and
 * photographs the model. Output: docs/reports/img/guest-3d-cad/t9/perf-*.png, numbers on stdout.
 */

import { chromium } from '@playwright/test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const outDir = resolve(HERE, '../../docs/reports/img/guest-3d-cad/t9');
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

const design = (roofProfile) => ({
  v: 2,
  typeId: 'garage',
  typeVersion: 0,
  site: { suburb: 'Ballarat', state: 'VIC', postcode: '3350' },
  building: {
    span: 30000,
    height: 4500,
    pitchDeg: 10,
    roof: 'gable',
    bayWidths: Array.from({ length: 10 }, () => 6000),
    slab: 'in_slab',
    kneeBrace: 'standard',
    cladding: 'vertical',
    ...(roofProfile === null ? {} : { roofProfile }),
  },
  openings: [],
  colours: { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' } },
});

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
await mkdir(outDir, { recursive: true });
for (const profile of [null, 'trimdek', 'lo-rib', 'tl-5']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(
    ([saved]) => window.localStorage.setItem('sq.guest.v1', JSON.stringify(saved)),
    [{ v: 2, design: design(profile), step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }],
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/api/sq/public/guest/places/**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }),
  );
  await page.goto(`${BASE}/quote?step=design`);
  await page.waitForTimeout(3000);
  if (!page.url().includes('step=design')) {
    // A fresh browser has no contact yet: the same details `capture.mjs` enters.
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
  await page.evaluate(() => document.querySelector('#g-view-3d')?.click());
  await page.waitForTimeout(3000);
  // The model only redraws while something moves (`frameloop="demand"`): drag the orbit for 4 s and
  // time the animation frames, so a slow render shows as long frames.
  const box = await page.locator('canvas').first().boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const timing = page.evaluate(
    () =>
      new Promise((done) => {
        const gaps = [];
        let last = performance.now();
        const start = last;
        const tick = (now) => {
          gaps.push(now - last);
          last = now;
          if (now - start < 4000) requestAnimationFrame(tick);
          else done(gaps);
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 160; i += 1) {
    await page.mouse.move(cx + 300 * Math.sin(i / 12), cy + 60 * Math.cos(i / 15));
    await page.waitForTimeout(20);
  }
  await page.mouse.up();
  const gaps = (await timing).slice(1).sort((a, b) => a - b);
  const fps = 1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length);
  const p95 = gaps[Math.floor(gaps.length * 0.95)];
  await page.waitForTimeout(500);
  // The picker sits in the Size panel.
  await page.evaluate(() =>
    [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === 'Size')?.click(),
  );
  await page.waitForTimeout(800);
  const picker = await page.evaluate(() => {
    const fs = document.querySelector('#g-roof-profile');
    if (fs === null) return '(no picker)';
    return fs.querySelector('input:checked')?.closest('label')?.textContent?.trim() ?? '(none checked)';
  });
  const summaryLine = await page.evaluate(() =>
    (document.body.innerText.match(/Roof sheeting: [^\n]*/) ?? ['(no summary line)'])[0],
  );
  const name = profile ?? 'default';
  await page.screenshot({ path: resolve(outDir, `perf-${name}.png`) });
  console.log(`${name}: picker=${picker} | ${summaryLine} | drag fps=${fps.toFixed(1)} p95 frame=${p95.toFixed(1)} ms | errors=${errors.length}`);
  await context.close();
}
await browser.close();
