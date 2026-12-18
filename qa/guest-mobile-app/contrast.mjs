// 18/12: dark-mode contrast audit of the Guest page. Lists text below WCAG AA. Run from qa/.
import { chromium } from '@playwright/test';
import { toBuild } from './_flow.mjs';
const scheme = process.argv[2] ?? 'dark';
const AUDIT = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const bgOf = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none' && !s.backgroundImage.startsWith('url')) return { grad: true }; const c = parse(s.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } if (e.matches('.g-design-stage, .g-stage')) { stack.push({ r: 214, g: 212, b: 206, a: 1, scene: true }); break; } } let out = { r: 255, g: 255, b: 255, a: 1 }; for (let i = stack.length - 1; i >= 0; i--) out = blend(stack[i], out); return out; };
  const res = [];
  for (const el of document.querySelectorAll('.guest-quote *')) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '');
    if (!own) continue;
    const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    const s = getComputedStyle(el); if (s.visibility === 'hidden' || +s.opacity === 0) continue;
    let hidden = false; for (let e = el; e; e = e.parentElement) if (+getComputedStyle(e).opacity < 0.5) { hidden = true; break; } if (hidden) continue;
    const fg = parse(s.color); const bg = bgOf(el); if (!fg || bg.grad) continue;
    const f = blend(fg, bg); const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize), bold = +s.fontWeight >= 700; const large = size >= 24 || (bold && size >= 18.66);
    const need = el.closest('[disabled],[aria-disabled="true"]') ? 0 : large ? 3 : 4.5;
    if (ratio < need) res.push({ sel: `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`, text: el.textContent.trim().slice(0, 40), fg: s.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, ratio: +ratio.toFixed(2) });
  }
  return res;
};
const browser = await chromium.launch({ channel: 'chrome' });
const seen = new Map();
const note = (where, list) => { for (const x of list) { const k = `${x.sel}|${x.fg}|${x.bg}`; if (!seen.has(k)) seen.set(k, { ...x, where }); } };
for (const [name, vp] of [['desk', { width: 1440, height: 900 }], ['land', { width: 956, height: 440 }], ['port', { width: 390, height: 844 }]]) {
  const context = await browser.newContext({ viewport: vp, colorScheme: scheme });
  const page = await context.newPage();
  await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"code":"unavailable","message":"x"}' }));
  await page.goto('http://localhost:3063/quote'); await page.waitForTimeout(1200);
  note(`${name}:start-empty`, await page.evaluate(AUDIT));
  await page.locator('.g-start-next .g-btn-primary').click(); await page.waitForTimeout(600);
  note(`${name}:start-missing`, await page.evaluate(AUDIT));
  await page.unrouteAll();
  await toBuild(page);
  note(`${name}:build`, await page.evaluate(AUDIT));
  for (const tab of ['Colours', 'Doors', 'AI']) { const t = page.getByRole('tab', { name: new RegExp(`^${tab}`) }).first(); if (await t.count()) { await t.click().catch(() => {}); await page.waitForTimeout(500); note(`${name}:build-${tab}`, await page.evaluate(AUDIT)); } }
  await page.locator('.g-check-chip').click(); await page.waitForTimeout(400);
  note(`${name}:check`, await page.evaluate(AUDIT));
  await page.goto('http://localhost:3063/quote?step=send'); await page.waitForTimeout(2500);
  note(`${name}:send`, await page.evaluate(AUDIT));
  await context.close();
}
await browser.close();
for (const x of [...seen.values()].sort((a, b) => a.ratio - b.ratio)) console.log(`${x.ratio}\t${x.where}\t${x.sel}\t"${x.text}"\t${x.fg} on ${x.bg}`);
