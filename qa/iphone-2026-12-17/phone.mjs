// iPhone layout check on the Guest design step (17/12): "to check" list width, AI dock overlap,
// fullscreen button. `node phone.mjs [--tag before|after] [--engine webkit|chromium]`.
import { chromium, webkit, devices } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.QA_BASE ?? 'http://localhost:3063';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TAG = arg('--tag', 'before');
const ENGINE = arg('--engine', 'webkit');
const DEVICE = arg('--device', 'iPhone 8');
const OUT = join(HERE, TAG);
const PLACES_OFF = { ok: false, code: 'unavailable', message: 'Address suggestions are not available.' };

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
  const d = { ...devices[DEVICE] };
  if (ENGINE !== 'webkit') delete d.defaultBrowserType;
  const context = await browser.newContext(d);
  // iPhone Safari and Chrome have no element full screen; Chromium does, so take it away to match.
  if (!process.argv.includes('--keep-fs')) await context.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
    Object.defineProperty(Document.prototype, 'webkitFullscreenEnabled', { get: () => false });
  });
  const page = await context.newPage();
  const problems = [];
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
  await page.waitForTimeout(2500);

  if (process.argv.includes('--issues')) {
    // Footing Only is an estimator "review" finding, so the chip reads "1 to check".
    const head = page.getByRole('button', { name: /Size (&|and) structure/ }).first();
    if (await head.count()) { await head.evaluate((b) => { if (b.getAttribute('aria-expanded') !== 'true') b.click(); }); await page.waitForTimeout(600); }
    const ok = await page.evaluate(() => {
      const r = [...document.querySelectorAll('#g-slab label')].find((l) => l.textContent.trim() === 'Footing Only')?.querySelector('input');
      if (!r) return false;
      r.click();
      return true;
    });
    console.log('footing only set:', ok);
    await page.waitForTimeout(800);
  }
  const slug = DEVICE.replace(/\W+/g, '-').toLowerCase() + (process.argv.includes('--issues') ? '-issues' : '');
  const measure = () => page.evaluate(() => ({
    vw: window.innerWidth,
    docW: document.documentElement.scrollWidth,
    full: document.querySelector('.g-stage-full') !== null,
  }));
  console.log(DEVICE, ENGINE, 'closed', JSON.stringify(await measure()));
  await page.screenshot({ path: join(OUT, `${slug}-stage.png`) });
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.g-stage-foot').getBoundingClientRect().top + window.scrollY - 300));
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT, `${slug}-foot.png`) });
  // The foot inside the dock's band (bottom of the screen): does the visible dock cover it?
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.g-stage-foot').getBoundingClientRect().top + window.scrollY - (innerHeight - 130)));
  await page.waitForTimeout(600);
  console.log('dock vs foot', JSON.stringify(await page.evaluate(() => {
    const f = document.querySelector('.g-stage-foot').getBoundingClientRect();
    const dEl = document.querySelector('.g-ai-dock');
    const d = dEl.getBoundingClientRect();
    const shown = getComputedStyle(dEl).visibility !== 'hidden';
    const ox = Math.max(0, Math.min(f.right, d.right) - Math.max(f.left, d.left));
    const oy = Math.max(0, Math.min(f.bottom, d.bottom) - Math.max(f.top, d.top));
    return { foot: [f.top, f.bottom].map(Math.round), dock: [d.top, d.bottom].map(Math.round), shown, coveredPx: shown ? Math.round(ox * oy) : 0 };
  })));
  await page.screenshot({ path: join(OUT, `${slug}-foot-band.png`) });
  if (process.argv.includes('--old')) {
    // Reconstruct the pre-17/12 page for the report: the dock never stepped aside, and with no
    // `fullscreenEnabled` the old Stage drew no full-screen button at all.
    await page.addStyleTag({ content: '.g-ai-dock[data-away]{opacity:1!important;visibility:visible!important;transform:none!important}' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(OUT, `${slug}-foot-band-old.png`) });
    await page.addStyleTag({ content: '.g-stage-full{display:none!important}' });
    await page.evaluate(() => window.scrollTo(0, document.querySelector('.g-stage-view').getBoundingClientRect().top + window.scrollY - 120));
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(OUT, `${slug}-stage-old.png`) });
    await browser.close();
    return;
  }
  console.log('alert:', await page.locator('.g-stage-alert').count());

  const chip = page.locator('.g-check-chip');
  if (await chip.count()) {
    await chip.evaluate((b) => b.click());
    await page.waitForTimeout(800);
    const wide = await page.evaluate(() => {
      const vw = window.innerWidth;
      return [...document.querySelectorAll('.g-check-sheet, .g-check-sheet *')]
        .map((el) => ({ c: el.className && String(el.className).slice(0, 40), r: el.getBoundingClientRect().right }))
        .filter((x) => x.r > vw + 1).slice(0, 8);
    });
    console.log('open', JSON.stringify(await measure()), 'wider:', JSON.stringify(wide));
    if (process.argv.includes('--probe')) console.log(JSON.stringify(await page.evaluate(() => {
      const out = []; let el = document.querySelector('.g-check-sheet-inner');
      while (el && el !== document.body) { const cs = getComputedStyle(el); out.push(`${el.tagName}.${String(el.className).slice(0, 50)} w=${Math.round(el.getBoundingClientRect().width)} ws=${cs.whiteSpace} d=${cs.display} minw=${cs.minWidth} gtc=${cs.gridTemplateColumns.slice(0, 40)}`); el = el.parentElement; }
      return out;
    }), null, 1));
    await page.screenshot({ path: join(OUT, `${slug}-check-open.png`) });
    await page.locator('.g-check-sheet-inner').screenshot({ path: join(OUT, `${slug}-check-list.png`) }).catch(() => {});
    await chip.evaluate((b) => b.click());
    await page.waitForTimeout(400);
  }
  const full = page.locator('.g-stage-full');
  if (await full.count()) {
    await full.evaluate((b) => b.click());
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT, `${slug}-fullscreen.png`) });
    console.log('fullscreen on', JSON.stringify(await page.evaluate(() => { const d = document.querySelector('.g-design'); const r = d.getBoundingClientRect(); return { fake: d.hasAttribute('data-fake-full'), fsEl: document.fullscreenElement !== null, rect: [r.x, r.y, r.width, r.height].map(Math.round), vh: innerHeight }; })));
    await full.evaluate((b) => b.click());
    await page.waitForTimeout(500);
    console.log('fullscreen off', JSON.stringify(await page.evaluate(() => ({ fake: document.querySelector('.g-design').hasAttribute('data-fake-full'), ov: document.documentElement.style.overflow }))));
  }
  console.log(problems.length ? problems.join('\n') : 'no page errors');
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
