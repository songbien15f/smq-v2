import { chromium } from '@playwright/test';
import { setup } from './lib.mjs';
const browser = await chromium.launch({ channel: 'chrome' });
const { page } = await setup(browser);
const r = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const keys = Object.keys(c).filter((k) => k.startsWith('__'));
  const st = c.__r3f?.store?.getState?.() ?? c.parentElement?.__r3f?.store?.getState?.();
  let n = 0; const names = new Set();
  st?.scene?.traverse((o) => { n++; if (o.name) names.add(o.name); });
  return { keys, hasStore: !!st, n, names: [...names].slice(0, 30), fov: st?.camera?.fov, size: [c.width, c.height] };
});
console.log(JSON.stringify(r));
await browser.close();
