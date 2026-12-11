// usage: node shoot.mjs <batch.json>  — batch: [{name, mode:'Full|No roof|Frame', cam:[x,y,z], target:[x,y,z]}]
import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { setup } from './lib.mjs';
const batch = JSON.parse(readFileSync(process.argv[2], 'utf8'));
mkdirSync('img', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const { page } = await setup(browser);
let current = null;
async function mode(m) {
  if (m === current) return;
  await page.getByRole('button', { name: /View mode/ }).click();
  const re = new RegExp(m, 'i');
  await page.getByRole('menuitemradio', { name: re }).or(page.getByRole('menuitem', { name: re })).or(page.getByRole('option', { name: re })).first().click();
  await page.waitForTimeout(1500);
  current = m;
}
for (const s of batch) {
  await mode(s.mode ?? 'Full');
  await page.evaluate(([p, t]) => window.__sqQaCamera?.(p, t), [s.cam, s.target]);
  await page.waitForTimeout(1200);
  await page.locator('.g-stage').first().screenshot({ path: `img/${s.name}.png`, clip: { x: 90, y: 75, width: 1120, height: 540 } });
  console.log('shot', s.name);
}
await browser.close();
