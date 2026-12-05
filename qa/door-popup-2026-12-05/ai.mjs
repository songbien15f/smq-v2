// The assistant places, moves and removes doors by wall + bay (05/12). `node ai.mjs [--phone]`.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const phone = process.argv.includes('--phone');
const OUT = join(HERE, phone ? 'ai-phone' : 'ai-desktop');
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text().slice(0, 160)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 160)}`));
  await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify(PLACES_OFF) }));
  await page.goto(`${BASE}/quote`);
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballarat');
  await page.getByText('Address search is unavailable — type your suburb instead.').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially('Ballarat');
  await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
  await page.waitForTimeout(600);
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.getByRole('button', { name: /Continue to Build/ }).click();
  await page.waitForURL(/step=design/, { timeout: 20000 });
  await page.waitForTimeout(1500);

  await page.getByRole('button', { name: /^Open the AI assistant/ }).first().click();
  await page.locator('#g-assistant-input').waitFor({ timeout: 10000 });
  const asks = [
    'Add a PA door on the right wall in bay 2, half a metre from the post.',
    'Move the roller door to the back wall, centred.',
    'Remove the PA door.',
    'Add a 2.4 m roller door on the left wall in bay 1.',
  ];
  let i = 0;
  for (const text of asks) {
    i += 1;
    const res = page.waitForResponse((r) => r.url().includes('assistant/turn'), { timeout: 60000 });
    await page.locator('#g-assistant-input').fill(text);
    await page.locator('#g-assistant-input').press('Enter');
    let answer = null;
    try { answer = JSON.parse(await (await res).text()); answer = answer?.data ?? answer; } catch {}
    console.log(`\n#${i} ${text}`);
    console.log('  message:', answer?.message);
    console.log('  ops:', JSON.stringify(answer?.ops), 'failures:', JSON.stringify(answer?.failures), 'needsConfirm:', answer?.needsConfirm);
    const d = answer?.design;
    if (d) console.log('  bays', d.building.bayWidths.join('/'), 'openings', JSON.stringify(d.openings.map((o) => `${o.type} ${o.wall} ${o.size.width}x${o.size.height}@${o.offset}`)));
    await page.waitForTimeout(2000);
    await page.screenshot({ path: join(OUT, `${i}.png`) });
  }
  console.log('problems', problems.length);
  for (const p of problems) console.log('  -', p);
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
