// 17/12: a window may not sit in a wind-braced bay. Before/after captures for the report.
// Usage: node capture.mjs <prefix>   (run once on the old core build as "before", once on the new as "after")
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:3063';
const OUT = 'docs/reports/img/window-bracing';
const prefix = process.argv[2] ?? 'after';
const design = { v: 2, typeId: 'garage', typeVersion: 0, site: { suburb: 'Ballarat', state: 'VIC', postcode: '3350' },
  building: { span: 9000, height: 3000, pitchDeg: 10, roof: 'gable', bayWidths: [3000, 3000, 3000], slab: 'in_slab', kneeBrace: 'standard', cladding: 'vertical' },
  openings: process.argv[3] === 'door'
    // A sliding door in bay 1 moves the brace into bay 2, onto the window: no free bay is left.
    ? [{ type: 'window', wall: 'left', offset: 3900, size: { width: 1200, height: 900 } },
       { type: 'sliding_door', wall: 'left', offset: 300, size: { width: 2400, height: 2400 } }]
    : [{ type: 'window', wall: 'left', offset: 900, size: { width: 1200, height: 900 } }],
  colours: { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' } } };
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(([s]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sq.guest.v1', JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } },
  [{ v: 2, design, step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }]);
const page = await ctx.newPage();
await page.goto(`${BASE}/quote?step=design`); await page.waitForTimeout(2500);
if (!page.url().includes('step=design')) {
  await page.fill('#g-first-name', 'Test'); await page.fill('#g-last-name', 'Guest');
  await page.fill('#g-email', 'test.guest+qa@example.com'); await page.fill('#g-mobile', '0412 345 678');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Continue to Build/.test(b.textContent.trim()))?.click());
  await page.waitForTimeout(3500);
}
const offset = () => page.evaluate(() => JSON.parse(localStorage.getItem('sq.guest.v1')).design.openings.map((o) => `${o.wall}@${o.offset}`).join(','));
console.log(prefix, 'window after load:', await offset());
await page.getByRole('button', { name: 'Left', exact: true }).first().click(); await page.waitForTimeout(2000);
const pick = (menu, item) => page.evaluate(([m, n]) => document.querySelector(`[role="group"][aria-label="${m}"] button[aria-label="${n}"]`)?.click(), [menu, item]);
await page.screenshot({ path: `${OUT}/${prefix}-left.png`, clip: { x: 24, y: 185, width: 1392, height: 690 } });
await pick('View mode', 'Frame'); await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/${prefix}-left-frame.png`, clip: { x: 24, y: 185, width: 1392, height: 690 } });
await pick('View mode', 'Full'); await page.waitForTimeout(800);
// Try to drag the window back into bay 1 through the same op the plan uses: Position "left" chip.
await page.getByRole('button', { name: 'Doors' }).first().click().catch(() => {}); await page.waitForTimeout(800);
const leftChip = page.locator('label', { hasText: /^Left$/ }).locator('input');
if (await leftChip.count()) { await leftChip.first().evaluate((el) => el.click()); await page.waitForTimeout(1200); }
console.log(prefix, 'after "Left" position chip:', await offset());
const text = await page.evaluate(() => document.body.innerText);
console.log(prefix, 'messages:', (text.match(/[^\n]*(bracing|Nothing to flag|issue)[^\n]*/gi) ?? []).join(' || '));
await page.screenshot({ path: `${OUT}/${prefix}-panel.png` });
await browser.close();
