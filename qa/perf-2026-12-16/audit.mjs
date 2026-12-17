// Guest /quote UI audit (16/12): names, labels, touch targets, overflow, focus — at 320/390/768/1440.
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:3063';
const AUDIT = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent || el.textContent || el.getAttribute('title') || '').trim();
  const desc = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ')[0]} "${name(el).slice(0, 30)}"`;
  const ctrls = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=radio], [role=checkbox]')].filter(vis);
  const small = ctrls.filter((el) => { const r = el.getBoundingClientRect(); if (el.matches('input[type=radio],input[type=checkbox]')) { const l = el.closest('label'); if (l) { const lr = l.getBoundingClientRect(); return lr.height < 44 && lr.width < 44; } } if (el.matches('a') && getComputedStyle(el).display === 'inline') return false; return r.height < 44 || r.width < 44; }).map((el) => { const r = el.getBoundingClientRect(); return `${desc(el)} ${Math.round(r.width)}x${Math.round(r.height)}`; });
  const noName = ctrls.filter((el) => el.matches('button,a,[role=button]') && !name(el)).map(desc);
  const noLabel = [...document.querySelectorAll('input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, textarea')].filter(vis).filter((el) => !(el.labels && el.labels.length) && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')).map(desc);
  const imgs = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).map((i) => i.src.split('/').pop());
  const fontSmall = [...document.querySelectorAll('body *')].filter((el) => el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && vis(el) && parseFloat(getComputedStyle(el).fontSize) < 12).map((el) => `${desc(el)} ${getComputedStyle(el).fontSize}`);
  const hscroll = document.documentElement.scrollWidth > innerWidth + 1;
  // contrast of text vs nearest opaque bg
  const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b] = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > 0.9)) return c; if (getComputedStyle(e).backgroundImage !== 'none') return null; } return 'rgb(255,255,255)'; };
  const lowContrast = [];
  for (const el of document.querySelectorAll('body *')) { if (!vis(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const bg = bgOf(el); if (!bg) continue; const a = lum(getComputedStyle(el).color), b = lum(bg); if (a == null || b == null) continue; const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); const fs = parseFloat(getComputedStyle(el).fontSize); const bold = +getComputedStyle(el).fontWeight >= 700; const need = fs >= 24 || (fs >= 18.66 && bold) ? 3 : 4.5; if (ratio < need) lowContrast.push(`${desc(el)} ${ratio.toFixed(2)}:1 (${fs}px)`); }
  return { controls: ctrls.length, small: [...new Set(small)], noName, noLabel, imgsNoAlt: imgs, fontUnder12: [...new Set(fontSmall)].slice(0, 15), hscroll, lowContrast: [...new Set(lowContrast)].slice(0, 20), lang: document.documentElement.lang, title: document.title, viewportMeta: document.querySelector('meta[name=viewport]')?.content };
};
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const out = {};
for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 768, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.route(/\/api\/sq\/public\/guest\/places/, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"code":"unavailable","message":"x"}' }));
  await page.goto(BASE + '/quote'); await page.getByRole('button', { name: /^Garage/ }).waitFor();
  const start = await page.evaluate(AUDIT);
  await page.screenshot({ path: `qa/perf-2026-12-16/start-${w}.png`, fullPage: w <= 390 });
  // keyboard: first 8 tab stops have a visible focus indicator?
  const focus = [];
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); focus.push(await page.evaluate(() => { const el = document.activeElement; const s = getComputedStyle(el); return `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20)}" outline=${s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? s.outlineWidth : 'none'} shadow=${s.boxShadow !== 'none'}`; })); }
  // to design step
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballar');
  await page.locator('#g-suburb-search').pressSequentially('Ballar', { timeout: 15000 });
  await page.getByRole('option', { name: /^Ballarat\s*VIC 3350$/ }).click();
  await page.getByRole('textbox', { name: 'First name' }).fill('Ui'); await page.getByRole('textbox', { name: 'Last name' }).fill('Audit');
  await page.getByRole('textbox', { name: 'Email address' }).fill('ui@example.com'); await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678'); await page.getByRole('textbox', { name: 'Mobile' }).press('Tab');
  await page.getByRole('button', { name: /Continue to Build/ }).click(); await page.locator('canvas').first().waitFor(); await page.waitForTimeout(2000);
  const design = await page.evaluate(AUDIT);
  const toolbarRows = await page.evaluate(() => { const bar = document.querySelector('.g-stage-tabs'); if (!bar) return null; const bs = [...bar.querySelectorAll('button')].filter((b) => b.offsetParent); const tops = new Set(bs.map((b) => Math.round(b.getBoundingClientRect().top / 10))); return { rows: tops.size, barW: Math.round(bar.getBoundingClientRect().width), btns: bs.map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 12) + ':' + Math.round(b.getBoundingClientRect().width)) }; });
  const overlap = await page.evaluate(() => { const fab = document.querySelector('#g-assistant-fab'); if (!fab) return null; const f = fab.getBoundingClientRect(); return [...document.querySelectorAll('button, a[href]')].filter((b) => b !== fab && !fab.contains(b) && b.offsetParent).filter((b) => { const r = b.getBoundingClientRect(); return r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top; }).map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 25)); });
  await page.screenshot({ path: `qa/perf-2026-12-16/design-${w}.png` });
  out[w] = { start, focus, design, toolbarRows, fabCovers: overlap };
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(out, null, 1));
