// Task 4 check: the Downpipe chip, its summary line, and the PVC-white colour lock.
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:3063';
const design = { v: 2, typeId: 'garage', typeVersion: 0, site: { suburb: 'Ballarat', state: 'VIC', postcode: '3350' },
  building: { span: 9000, height: 3000, pitchDeg: 10, roof: 'gable', bayWidths: [3000, 3000, 3000], slab: 'in_slab', kneeBrace: 'standard', cladding: 'vertical' },
  openings: [], colours: { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' } } };
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(([s]) => localStorage.setItem('sq.guest.v1', JSON.stringify(s)),
  [{ v: 2, design, step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }]);
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`${BASE}/quote?step=design`); await page.waitForTimeout(2500);
if (!page.url().includes('step=design')) {
  await page.fill('#g-first-name', 'Test'); await page.fill('#g-last-name', 'Guest');
  await page.fill('#g-email', 'test.guest+qa@example.com'); await page.fill('#g-mobile', '0412 345 678');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Continue to Build/.test(b.textContent.trim()))?.click());
  await page.waitForTimeout(3500);
}
const fs = await page.$$eval('fieldset', (els) => els.map((f) => f.querySelector('legend')?.textContent?.trim()));
console.log('legends:', fs.filter(Boolean).join(' | '));
const radio = (label) => page.locator('fieldset', { has: page.locator('legend', { hasText: /^Downpipe$/ }) }).getByLabel(label);
console.log('pvc checked:', await radio('PVC').isChecked().catch((e) => 'n/a ' + e.message.split('\n')[0]));
await radio('Steel').evaluate((el) => el.click()).catch((e) => console.log('check failed', e.message.split('\n')[0]));
await page.waitForTimeout(500);
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sq.guest.v1')).design.building.downpipe);
console.log('saved downpipe:', saved);
const body = await page.evaluate(() => document.body.innerText);
await page.evaluate(() => document.body.innerText); console.log('summary line:', (body.match(/Downpipe: [^\n,]*/g) ?? []).join(' / '));
await radio('PVC').evaluate((el) => el.click()); await page.waitForTimeout(300);
console.log('back to:', await page.evaluate(() => JSON.parse(localStorage.getItem('sq.guest.v1')).design.building.downpipe));
const partChip = (name) => page.locator('fieldset', { has: page.locator('legend', { hasText: /^Part$/ }) }).locator('label', { hasText: new RegExp('^' + name + '$') });
const colourText = () => page.evaluate(() => document.querySelector('.g-colours')?.textContent.replace(/(Choose trim parts separately|Part)/g, '\n$1\n').split('\n').filter((l) => /PVC|Downpipe:|Trim:/.test(l)).join(' / '));
await partChip('Trim').locator('input').evaluate((el) => el.click()); await page.waitForTimeout(200);
console.log('PVC, trim part:', await colourText());
await page.locator('.g-switch input').evaluate((el) => el.click()); await page.waitForTimeout(200);
await partChip('Downpipe').locator('input').evaluate((el) => el.click()); await page.waitForTimeout(200);
console.log('PVC, downpipe part:', await colourText(), '| swatches shown:', await page.locator('.g-colours .g-swatch').count());
await radio('Steel').evaluate((el) => el.click()); await page.waitForTimeout(200);
console.log('Steel, downpipe part:', await colourText(), '| swatches shown:', await page.locator('.g-colours .g-swatch').count());
await radio('PVC').evaluate((el) => el.click());
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
