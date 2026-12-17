// How many cells of each gable end carry an X on the default 2-bay garage (front + back, frame view).
import { chromium } from '@playwright/test';
const OUT = 'docs/reports/img/window-bracing';
const design = { v: 2, typeId: 'garage', typeVersion: 0, site: { suburb: 'Ballarat', state: 'VIC', postcode: '3350' },
  building: { span: 6000, height: 3000, pitchDeg: 10, roof: 'gable', bayWidths: [3000, 3000], slab: 'in_slab', kneeBrace: 'standard', cladding: 'vertical' },
  openings: [{ type: 'roller_door', wall: 'front', offset: 1650, size: { width: 2700, height: 2400 } }],
  colours: { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' } } };
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(([s]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sq.guest.v1', JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } },
  [{ v: 2, design, step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }]);
const page = await ctx.newPage();
await page.goto('http://localhost:3063/quote?step=design'); await page.waitForTimeout(2500);
if (!page.url().includes('step=design')) {
  await page.fill('#g-first-name', 'Test'); await page.fill('#g-last-name', 'Guest');
  await page.fill('#g-email', 'test.guest+qa@example.com'); await page.fill('#g-mobile', '0412 345 678');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Continue to Build/.test(b.textContent.trim()))?.click());
  await page.waitForTimeout(3500);
}
const pick = (menu, item) => page.evaluate(([m, n]) => document.querySelector(`[role="group"][aria-label="${m}"] button[aria-label="${n}"]`)?.click(), [menu, item]);
console.log('openings:', await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('sq.guest.v1')).design.openings)));
await pick('View mode', 'Frame'); await page.waitForTimeout(1200);
for (const side of ['Front', 'Back', 'Left']) {
  await pick('Elevations', side); await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/endwall-2bay-${side.toLowerCase()}.png`, clip: { x: 24, y: 185, width: 1392, height: 690 } });
}
await browser.close();
