// 18/12: the smallest Guest garage (1.8 x 6.0 m, eave 2.2) - photograph the gable-end bracing. Not a test.
import { chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const label = process.argv[2] ?? 'before';
const design = {
  v: 2, typeId: 'garage', typeVersion: 0, site: { suburb: 'Ballarat', state: 'VIC', postcode: '3350' },
  building: { span: 1800, height: Number(process.argv[3] ?? 2200), pitchDeg: 10, roof: 'gable', bayWidths: [3000, 3000], slab: 'in_slab', kneeBrace: 'standard', cladding: 'vertical' },
  openings: [], colours: { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Monument', gutter: 'Monument', downpipe: 'Monument' } },
};
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await context.addInitScript(([d]) => {
  localStorage.setItem('sq.guest.v1', JSON.stringify({ v: 2, design: d, step: 'design', source: {}, revisionOf: null, designSeen: true, draftId: null }));
  localStorage.setItem('sq.guest.contact', JSON.stringify({ savedAt: Date.now(), firstName: 'Test', lastName: 'Guest', mobile: '0412 345 678', email: 'test.guest+qa@example.com' }));
}, [design]);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('load', () => page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {}));
await page.goto(`${BASE}/quote?step=design`);
await page.waitForTimeout(3500);
await page.evaluate(() => document.querySelector('#g-view-3d')?.click());
await page.waitForTimeout(1500);
// Frame only (no cladding) so the bracing shows: pick "Frame" view mode if present.
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button,[role^="menuitem"]')].find((x) => /^(Frame|Structure)/i.test((x.getAttribute('aria-label') ?? x.textContent ?? '').trim()));
  b?.click();
});
await page.waitForTimeout(1200);
await page.locator('canvas').first().waitFor({ timeout: 60000 }).catch(async () => { console.log('NO CANVAS', page.url(), errors.slice(0, 5), (await page.locator('body').innerText()).slice(0, 400)); process.exit(1); });
const shots = { front: [[900, 1500, -4500], [900, 1300, 0]], frontLeft: [[-3000, 2200, -3500], [900, 1100, 1500]], inside: [[900, 1200, 2500], [900, 1300, -100]], insideHigh: [[900, 2400, 2800], [900, 3300, -100]] };
for (const [name, [pos, target]] of Object.entries(shots)) {
  await page.evaluate(([p, t]) => window.__sqQaCamera?.(p.map((v) => v / 1000), t.map((v) => v / 1000)), [pos, target]);
  await page.waitForTimeout(900);
  await page.locator('canvas').first().screenshot({ path: join(HERE, `small-end-${label}-${name}.png`) });
}
console.log(JSON.stringify({ url: page.url(), qa: await page.evaluate(() => typeof window.__sqQaCamera), errors }));
await browser.close();
