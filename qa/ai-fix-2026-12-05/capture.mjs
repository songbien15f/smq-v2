// Before/after of the Design check's "AI fix" (05/12). `node capture.mjs --label before|after`.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : 'before';
const OUT = join(HERE, label);
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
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
  await page.waitForTimeout(1000);
  // A saved design from before the bay rule: two roller doors on the right wall, across the posts.
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('sq.guest.v1'));
    raw.design.building.bayWidths = [3500, 3500, 3500];
    raw.design.openings = [
      { type: 'roller_door', wall: 'front', offset: 300, size: { width: 2400, height: 2100 }, motorised: false },
      { type: 'roller_door', wall: 'right', offset: 500, size: { width: 3000, height: 2100 }, motorised: false },
      { type: 'roller_door', wall: 'right', offset: 6000, size: { width: 3600, height: 2400 }, motorised: false },
    ];
    localStorage.setItem('sq.guest.v1', JSON.stringify(raw));
  });
  await page.reload();
  await page.waitForTimeout(2500);
  // The contact is not saved across a reload; fill it again.
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.getByRole('button', { name: /Continue to Build/ }).click();
  await page.waitForURL(/step=design/, { timeout: 20000 });
  await page.waitForTimeout(2000);
  const hide = page.getByRole('button', { name: 'Hide tools panel' });
  if (await hide.isVisible().catch(() => false)) await hide.click();
  await page.locator('#g-view-3d').click();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: /^Design check/ }).click();
  await page.waitForTimeout(800);
  await page.locator('.g-design').screenshot({ path: join(OUT, 'check-open.png') });
  console.log('check-open');
  const fixes = page.getByRole('button', { name: /^AI fix/ });
  const n = await fixes.count();
  console.log('AI fix buttons', n);
  if (n > 0) {
    await page.locator('.g-check-pop').screenshot({ path: join(OUT, 'check-pop.png') });
    let i = 0;
    while ((await fixes.count()) > 0 && i < 6) {
      await fixes.first().click();
      await page.waitForTimeout(1200);
      i += 1;
      await page.locator('.g-design').screenshot({ path: join(OUT, `fixed-${i}.png`) });
      console.log('fixed', i, await page.locator('.g-stage-alert-text').textContent().catch(() => ''));
      if (!(await page.locator('.g-check-pop').isVisible().catch(() => false))) break;
    }
    if (await page.locator('.g-check-pop').isVisible().catch(() => false)) {
      await page.getByRole('button', { name: /^Design check/ }).click();
    }
    await page.waitForTimeout(800);
    await page.locator('.g-design').screenshot({ path: join(OUT, 'after-all.png') });
    console.log('chip', await page.getByRole('button', { name: /^Design check/ }).textContent());
    // Round 2 (05/12): the fixes are cards in the assistant; reply to the last one and send.
    const log = page.locator('.g-assistant-log');
    if (await log.isVisible().catch(() => false)) {
      await log.screenshot({ path: join(OUT, 'assistant-log.png') });
      console.log('cards', await page.locator('.g-assistant-log .g-change').count());
      await page.locator('.g-assistant-log .g-msg-reply').last().click();
      await page.locator('#g-assistant-input').fill('Can it be 3 m wide instead if I widen that bay?');
      await page.waitForTimeout(300);
      await page.locator('.g-design-assistant').screenshot({ path: join(OUT, 'reply-compose.png') });
      if (process.argv.includes('--send')) {
        const req = page.waitForRequest((r) => r.url().includes('assistant/turn'));
        await page.locator('#g-assistant-input').press('Enter');
        const body = (await req).postDataJSON();
        console.log('sent message:', JSON.stringify(body?.message ?? body));
        console.log('history tail:', JSON.stringify((body?.history ?? []).slice(-2)));
        await page.waitForTimeout(9000);
        await page.locator('.g-design-assistant').screenshot({ path: join(OUT, 'reply-answer.png') });
        if (process.argv.includes('--yes')) {
          // The model may ask before changing; answer yes and record what the server applied.
          const res = page.waitForResponse((r) => r.url().includes('assistant/turn'));
          await page.locator('#g-assistant-input').fill('Yes please, do it.');
          await page.locator('#g-assistant-input').press('Enter');
          const raw = await (await res).text();
          console.log('yes -> raw:', raw.slice(0, 300));
          let answer = null; try { answer = JSON.parse(raw); answer = answer?.data ?? answer; } catch {}
          const d = answer?.design;
          console.log('yes -> message:', answer?.message);
          console.log('yes -> ops:', JSON.stringify(answer?.ops), 'failures:', JSON.stringify(answer?.failures));
          if (d) console.log('yes -> bays', d.building.bayWidths.join('/'), 'openings', JSON.stringify(d.openings.map((o) => `${o.wall} ${o.size.width}x${o.size.height}@${o.offset}`)));
          await page.waitForTimeout(2500);
          await page.locator('.g-design-assistant').screenshot({ path: join(OUT, 'yes-answer.png') });
          await page.screenshot({ path: join(OUT, 'yes-page.png') });
        }
      }
    }
  }
  console.log('problems', problems.length);
  for (const p of problems) console.log('  -', p);
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
