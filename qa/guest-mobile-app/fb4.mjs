// 19/12 feedback 4_DUY: the five client angles, before/after. `node guest-mobile-app/fb4.mjs <tag>` from qa/.
// Default Garage (6 m span × 6 m long × 3 m eave, 10° gable). Camera units are metres (see QaCamera).
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toBuild } from './_flow.mjs';
const OUT = join(dirname(fileURLToPath(import.meta.url)), process.argv[2] ?? 'fb4-after');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await toBuild(page);
const dims = await page.evaluate(() => {
  const raw = Object.keys(localStorage).map((k) => localStorage.getItem(k)).find((v) => v && v.includes('"openings"'));
  const d = raw ? JSON.parse(raw) : null; const s = d?.design ?? d;
  return { span: s?.span, length: s?.length, height: s?.height, pitch: s?.pitch, roof: s?.roofType };
});
console.log('dims', JSON.stringify(dims));
const S = (dims.span ?? 6000) / 1000, L = (dims.length ?? 6000) / 1000, H = (dims.height ?? 3000) / 1000;
const R = H + (S / 2) * Math.tan(((dims.pitch ?? 10) * Math.PI) / 180);
const canvas = page.locator('canvas').first();
const mode = async (label) => { await page.locator(`button[aria-label="${label}"]`).first().click(); await page.waitForTimeout(700); };
const shot = async (name, pos, at) => {
  await page.evaluate(([p, t]) => window.__sqQaCamera(p, t), [pos, at]);
  await page.waitForTimeout(900);
  await canvas.screenshot({ path: join(OUT, `${name}.png`) });
};
await mode('Full');
// ① ridge cap over the gable flashing at the front peak.
await shot('1-ridge', [S / 2 + 0.5, R + 0.35, -0.7], [S / 2, R, 0.05]);
await shot('1b-apex', [S / 2 + 0.12, R + 0.05, -0.35], [S / 2, R, 0]);
// ② eave corner: gable flashing, gutter, roof sheet end (front-left).
await shot('2-eave', [-0.6, H + 0.55, -0.6], [0.05, H, 0.1]);
// ⑧ wall sheet + corner flashing against the roof sheet, front-left corner from below.
await shot('8-corner', [-0.5, H - 0.4, -0.5], [0, H, 0]);
// ③ No options: doors must go, the openings stay.
await mode('No options');
await shot('3-nooptions', [S / 2 - 3, H, -7], [S / 2, H * 0.6, L / 2]);
// ④ No wall: gutter + downpipe follow the walls.
await mode('No wall');
await shot('4-nowall', [-1.2, H + 0.8, -1.4], [0.4, H - 0.3, 0.6]);
await mode('No roof');
await shot('4b-noroof', [-3, H + 2.5, -4], [S / 2, H * 0.6, L / 2]);
// ⑧ with the roof hidden: the wall and gable sheets' tops now follow the roof's underside.
await shot('8b-walltop', [-0.45, H + 0.2, -0.45], [0.15, H - 0.03, 0.15]);
// ⑤ Frame: purlins on the rafters.
await mode('Frame');
await shot('5-frame', [-4, 5, -5], [3, 1.5, 3]);
await shot('5-frame-close', [S * 0.3, R + 0.5, -1.0], [S * 0.3, R - 0.2, 0.6]);
console.log('errors', errors);
await browser.close();
