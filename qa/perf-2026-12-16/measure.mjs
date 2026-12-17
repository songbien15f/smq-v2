// Guest /quote perf probe (16/12): Playwright + the machine's Chrome, headless.
// node qa/perf-2026-12-16/measure.mjs  — needs api :3060 and the production site :3063.
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:3063';
const RUNS = 5;

const VITALS = () => {
  window.__v = { lcp: 0, lcpEl: '', cls: 0, lt: [], shifts: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__v.lcp = e.startTime; window.__v.lcpEl = e.element ? e.element.tagName + '.' + e.element.className : ''; } }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__v.cls += e.value; window.__v.shifts.push([Math.round(e.startTime), +e.value.toFixed(4), e.sources.map((s) => s.node ? s.node.tagName + '.' + s.node.className : '?').join(' | ')]); } }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
};

async function newPage(browser, mobile) {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(VITALS);
  await page.route(/\/api\/sq\/public\/guest\/places/, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"code":"unavailable","message":"x"}' }));
  if (mobile) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 }); }
  return { ctx, page };
}

async function vitals(page) {
  await page.waitForTimeout(2500);
  return page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const rs = performance.getEntriesByType('resource');
    const js = rs.filter((r) => r.name.endsWith('.js'));
    const tbt = window.__v.lt.reduce((s, [, d]) => s + Math.max(0, d - 50), 0);
    return { ttfb: Math.round(nav.responseStart), fcp: Math.round(fcp?.startTime ?? -1), lcp: Math.round(window.__v.lcp), lcpEl: window.__v.lcpEl, cls: +window.__v.cls.toFixed(4), tbt, longTasks: window.__v.lt.length, jsGzKB: Math.round(js.reduce((s, r) => s + r.transferSize, 0) / 1024), jsKB: Math.round(js.reduce((s, r) => s + r.decodedBodySize, 0) / 1024), requests: rs.length, shifts: window.__v.shifts };
  });
}

async function toDesign(page, mobile) {
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballar');
  await page.locator('#g-suburb-search').pressSequentially('Ballar', { timeout: 15000 });
  await page.getByRole('option', { name: /^Ballarat\s*VIC 3350$/ }).click();
  await page.getByRole('textbox', { name: 'First name' }).fill('Perf');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Probe');
  await page.getByRole('textbox', { name: 'Email address' }).fill('perf@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.getByRole('textbox', { name: 'Mobile' }).press('Tab');
  await page.evaluate(() => { window.__v.lt = []; performance.mark('go-design'); });
  const t0 = Date.now();
  await page.getByRole('button', { name: /Continue to Build/ }).click();
  await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 30000 });
  // first frame actually drawn: wait two rAFs after the canvas exists
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const canvasMs = Date.now() - t0;
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => {
    const rs = performance.getEntriesByType('resource');
    const mark = performance.getEntriesByName('go-design')[0].startTime;
    const later = rs.filter((r) => r.startTime >= mark && r.name.endsWith('.js'));
    return { lazyJsKB: Math.round(later.reduce((s, r) => s + r.decodedBodySize, 0) / 1024), lazyJsGzKB: Math.round(later.reduce((s, r) => s + r.transferSize, 0) / 1024), longTasks: window.__v.lt.slice(), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null };
  });
  return { canvasMs, ...after };
}

const FPS = (ms) => new Promise((res) => { const t = []; const s = performance.now(); const f = (n) => { t.push(n); if (n - s < ms) requestAnimationFrame(f); else { const d = t.slice(1).map((x, i) => x - t[i]); d.sort((a, b) => a - b); res({ fps: Math.round((t.length - 1) / ((t.at(-1) - t[0]) / 1000)), p95FrameMs: Math.round(d[Math.floor(d.length * 0.95)]), worstFrameMs: Math.round(d.at(-1)) }); } }; requestAnimationFrame(f); });

async function fps(page) {
  const box = await page.locator('canvas').first().boundingBox();
  const idle = await page.evaluate(FPS, 2000);
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const p = page.evaluate(FPS, 3000);
  await page.mouse.move(cx, cy); await page.mouse.down();
  for (let i = 0; i < 90; i++) { await page.mouse.move(cx + Math.sin(i / 10) * 200, cy + Math.cos(i / 15) * 60); await page.waitForTimeout(30); }
  await page.mouse.up();
  const orbit = await p;
  const p2 = page.evaluate(FPS, 2000);
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, i < 5 ? -300 : 300); await page.waitForTimeout(150); }
  const zoom = await p2;
  return { idle, orbit, zoom, canvas: `${Math.round(box.width)}x${Math.round(box.height)}` };
}

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-precise-memory-info', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const out = {};
for (const mobile of [false, true]) {
  const key = mobile ? 'mobile(390, CPU x4, 1.6Mbps/150ms)' : 'desktop(1440x900)';
  const runs = [];
  for (let i = 0; i < RUNS; i++) { const { ctx, page } = await newPage(browser, mobile); await page.goto(BASE + '/quote', { waitUntil: 'load' }); runs.push(await vitals(page)); await ctx.close(); }
  const { ctx, page } = await newPage(browser, mobile);
  await page.goto(BASE + '/quote'); await page.waitForTimeout(1500);
  let design = null, frame = null;
  try { design = await toDesign(page, mobile); frame = await fps(page); await page.screenshot({ path: `qa/perf-2026-12-16/${mobile ? 'mobile' : 'desktop'}-design.png` }); } catch (e) { design = { error: String(e).slice(0, 300) }; await page.screenshot({ path: `qa/perf-2026-12-16/${mobile ? 'mobile' : 'desktop'}-error.png` }); }
  await ctx.close();
  out[key] = { start: { median: Object.fromEntries(['ttfb', 'fcp', 'lcp', 'cls', 'tbt', 'longTasks'].map((k) => [k, med(runs.map((r) => r[k]))])), jsKB: runs[0].jsKB, jsGzKB: runs[0].jsGzKB, requests: runs[0].requests, lcpEl: runs[0].lcpEl, shifts: runs[0].shifts, all: runs.map((r) => [r.fcp, r.lcp, r.cls, r.tbt]) }, design, frame };
}
await browser.close();
console.log(JSON.stringify(out, null, 1));
