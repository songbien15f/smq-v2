// 18/12: ① shows "Where will it be built?" before a building is picked (locked);
// a roller door takes a custom size. `node rdcustom.mjs <tag>` — desktop 1280 wide. Screens to <tag>/.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'after');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
page.on('load', () => page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {}));

// ① before a building is picked.
await page.goto('http://localhost:3063/quote');
await page.getByRole('button', { name: /^Garage/ }).waitFor({ timeout: 30000 });
await page.waitForTimeout(1200);
const addr = page.locator('.g-start-section[aria-labelledby="g-start-address"]');
console.log('start', JSON.stringify({
  addressShown: await addr.count(),
  locked: await addr.evaluate((n) => n.classList.contains('is-locked')).catch(() => null),
  inputDisabled: await page.locator('#g-address-search').isDisabled().catch(() => null),
}));
await addr.scrollIntoViewIfNeeded();
await page.screenshot({ path: join(OUT, 'start-locked.png') });
// Continue with nothing picked still points at ①.
await page.locator('.g-start-next .g-btn-primary').click();
await page.waitForTimeout(900);
console.log('continue', await page.locator('.g-field-error').first().textContent().catch(() => null));

// ② roller door custom size.
await toBuild(page);
await page.locator('.g-rail button, [class*=rail] button').filter({ hasText: /^Doors$/ }).first().click();
await page.waitForTimeout(500);
const card = page.locator('.g-opening').filter({ hasText: /Roller door/ }).first();
console.log('roller cards', await page.locator('.g-opening').filter({ hasText: /Roller door/ }).count());
await card.locator('label.g-chip', { hasText: 'Custom' }).click();
const w = card.getByLabel('Width (mm)');
const h = card.getByLabel('Height (mm)');
await w.fill('2600'); await h.fill('2400'); await h.press('Enter');
await page.waitForTimeout(1500);
const read = () => page.evaluate(() => {
  const raw = Object.keys(localStorage).map((k) => localStorage.getItem(k)).find((v) => v && v.includes('"openings"'));
  const d = raw ? JSON.parse(raw) : null;
  const design = d?.design ?? d;
  return (design?.openings ?? []).filter((o) => o.type === 'roller_door').map((o) => o.size);
});
console.log('alert', await page.locator('.g-design-alert, [class*=alert]').allTextContents(), 'head', await card.locator('.g-opening-head, .g-opening-summary').first().textContent().catch(()=>null), 'keys', await page.evaluate(() => Object.keys(localStorage)));
console.log('after 2600x2400', JSON.stringify(await read()), await card.locator('.g-custom-size p').textContent());
await card.scrollIntoViewIfNeeded();
await page.screenshot({ path: join(OUT, 'rd-custom.png') });
await w.fill('7000'); await w.press('Enter');
await page.waitForTimeout(600);
console.log('after 7000', JSON.stringify(await read()), await card.locator('.g-custom-size p').textContent());
await page.screenshot({ path: join(OUT, 'rd-custom-error.png') });
console.log('check', await page.locator('.g-check-chip').textContent());
console.log('errors', errors);
await browser.close();
