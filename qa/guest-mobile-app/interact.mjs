// Interaction checks for the phone app frame: AI tab, ⋮ menu, sheet grip; desktop keeps its old frame.
// `node interact.mjs` (from qa/). Writes after/x-*.png. Needs a design in the visitor's storage, so it
// builds one first through Start like shots.mjs.
import { chromium, devices } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const OUT = join(HERE, 'after');
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };
const browser = await chromium.launch({ channel: 'chrome' });
const d = { ...devices['iPhone 13'] }; delete d.defaultBrowserType;
const ctx = await browser.newContext(d);
const page = await ctx.newPage();
const out = [];
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }));
page.on('load', () => page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {}));
await page.goto(`${BASE}/quote`);
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /^Garage/ }).click();
await page.locator('#g-address-search').pressSequentially('Ballarat');
await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
await page.locator('#g-suburb-search').pressSequentially('Ballarat');
await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
await page.getByRole('textbox', { name: 'First name' }).fill('Test');
await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
await page.getByRole('button', { name: /Continue to Build/ }).first().click();
await page.waitForURL(/step=design/, { timeout: 20000 });
await page.waitForTimeout(2500);
// Grip opens and closes the sheet.
const grip = page.locator('.g-sheet-grip');
const left = () => page.locator('.g-design').getAttribute('data-left');
out.push(['grip visible', await grip.isVisible()]);
out.push(['sheet before', await left()]);
await grip.click(); await page.waitForTimeout(400);
out.push(['after grip', await left()]);
await page.screenshot({ path: join(OUT, 'x-grip-open.png') });
await grip.click(); await page.waitForTimeout(400);
out.push(['after 2nd grip', await left()]);
// AI tab opens the assistant.
const ai = page.locator('.g-sheet-ai');
out.push(['AI tab visible', await ai.isVisible()]);
await ai.click(); await page.waitForTimeout(800);
const dlg = page.locator('[role=dialog]:visible, .g-assistant:visible').first();
out.push(['assistant visible', await dlg.isVisible().catch(() => false)]);
await page.screenshot({ path: join(OUT, 'x-ai.png') });
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
// ⋮ menu.
await page.getByRole('button', { name: 'More' }).click(); await page.waitForTimeout(300);
const menu = page.locator('#g-appbar-menu');
out.push(['menu visible', await menu.isVisible()]);
out.push(['menu items', (await menu.innerText()).replace(/\s+/g, ' ').trim()]);
await page.screenshot({ path: join(OUT, 'x-menu.png') });
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
out.push(['menu after Esc', await menu.isVisible()]);
// Back button goes to Start.
await page.getByRole('button', { name: /^Back to/ }).click();
await page.waitForURL(/step=start|quote$|quote\?/, { timeout: 10000 }).catch(() => {});
out.push(['after back url', page.url().replace(BASE, '')]);
await ctx.close();
// Desktop: no app bar, old header and tab bar.
const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const dp = await dctx.newPage();
await dp.goto(`${BASE}/quote`); await dp.waitForTimeout(2000);
out.push(['desktop appbar shown', await dp.locator('.g-appbar').isVisible()]);
out.push(['desktop header shown', await dp.locator('.g-header').first().isVisible()]);
out.push(['desktop tabbar shown', await dp.locator('.g-tabbar').first().isVisible()]);
await dp.screenshot({ path: join(OUT, 'x-desktop.png') });
await browser.close();
for (const [k, v] of out) console.log(k.padEnd(22), v);
console.log('errors', errors);
