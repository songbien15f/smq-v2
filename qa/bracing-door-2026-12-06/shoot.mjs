// Usage: node shoot.mjs <before|after>. Guest 3D, 9 m span, roller doors against a gable corner.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { setup } from '../guest-3d-guide-2026-12-06/lib.mjs';
const label = process.argv[2] ?? 'after';
await mkdir(new URL(label, import.meta.url).pathname.slice(1), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const { page, problems } = await setup(browser);

async function openTools() {
  const rail = page.locator('#g-rail-doors');
  if (await rail.isVisible().catch(() => false)) {
    if ((await rail.getAttribute('aria-selected')) !== 'true') await rail.click();
  } else {
    if ((await page.locator('.g-design').getAttribute('data-left')) === 'closed') await page.locator('#g-tools-btn').click();
    await page.locator('#g-grouptab-doors').click();
  }
  await page.waitForTimeout(500);
}
async function addRoller(wallName, metres) {
  await openTools();
  await page.locator('.g-kinds button[aria-label="Add a roller door"]').click();
  const dlg = page.locator('dialog[open]');
  await dlg.locator('#g-add-wall label', { hasText: new RegExp(`^${wallName}$`) }).click();
  await dlg.locator('#g-add-where label', { hasText: 'From left corner' }).click();
  await dlg.locator('.g-add-distance').fill(String(metres));
  await page.waitForTimeout(400);
  console.log(wallName, '->', (await dlg.locator('[role=status]').innerText()).trim());
  await dlg.getByRole('button', { name: /^Add roller/ }).click();
  await page.waitForTimeout(800);
}
await addRoller('Front', 0.2);
await addRoller('Back', 0.2);
const hide = page.getByRole('button', { name: 'Hide tools panel' });
if (await hide.isVisible().catch(() => false)) await hide.click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'View mode' }).click();
await page.getByRole('menuitemradio', { name: 'Frame' }).click();
await page.waitForTimeout(1500);
const shots = [
  ['front', [4.5, 2, -12], [4.5, 1.8, 0]],
  ['back', [4.5, 2, 24], [4.5, 1.8, 12]],
  ['iso', [-8, 6, -9], [4.5, 1.5, 4]],
];
for (const [n, p, t] of shots) {
  await page.evaluate(([pp, tt]) => window.__sqQaCamera?.(pp, tt), [p, t]);
  await page.waitForTimeout(1500);
  await page.locator('.g-stage').first().screenshot({ path: new URL(`${label}/frame-${n}.png`, import.meta.url).pathname.slice(1) });
  console.log('shot', n);
}
console.log('problems', problems.filter((x) => !/401|503|THREE/.test(x)).slice(0, 5));
await browser.close();
