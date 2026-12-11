import { chromium } from '@playwright/test';
import { setup } from './lib.mjs';
const browser = await chromium.launch({ channel: 'chrome' });
const { page } = await setup(browser);
await page.getByRole('tab', { name: /Doors/ }).first().click();
await page.waitForTimeout(800);
const adds = await page.locator('.g-kinds button').evaluateAll(els => els.map(e => e.getAttribute('aria-label')).filter(l => l && /^Add/.test(l)));
console.log('ADDS', JSON.stringify(adds));
for (const a of adds) {
  if (/roller/i.test(a)) continue;
  await page.locator('.g-kinds button[aria-label="'+a+'"]').click();
  await page.waitForTimeout(500);
  const dlg = page.locator('dialog[open]');
  console.log(a, '->', (await dlg.innerText()).replace(/\n+/g,' | ').slice(0,300));
  const submit = dlg.getByRole('button', { name: /^Add/ }).last();
  await submit.click();
  await page.waitForTimeout(800);
}
await page.screenshot({ path: 'img/_doors-state.png' });
console.log((await page.locator('.g-kinds').innerText()).replace(/\n+/g,' | '));

await page.screenshot({ path:'img/_doors-state.png' });
await page.locator('.g-stage button').filter({ has: page.locator('svg') }).first().isVisible();
const txt=await page.locator('.g-group-body:not([hidden])').innerText();
console.log('PANEL', txt.replace(/\s+/g,' ').slice(0,900));
await page.locator('.g-stage').first().click({position:{x:154,y:15}}).catch(()=>{});
await page.waitForTimeout(800);
await page.getByRole('button',{name:'Hide tools panel'}).click();
await page.waitForTimeout(800);
const cams=[['d-wallA',[-14,2,3],[0,1.5,3]],['d-pa',[-5,1.4,0.6],[0,1.1,1.3]],['d-slide',[-6,1.6,4.2],[0,1.2,4.5]],['d-wallB',[23,2,3],[9,1.5,3]],['d-window',[13,1.6,1.4],[9,1.5,1.5]],['d-iso',[-9,5,-7],[3,1.5,3]]];
for (const [n,c,t] of cams){
  await page.evaluate(([p,tt])=>window.__sqQaCamera?.(p,tt),[c,t]);
  await page.waitForTimeout(1200);
  await page.locator('.g-stage').first().screenshot({ path:`img/${n}.png`, clip:{x:90,y:75,width:1120,height:540}});
  console.log('shot',n);
}
await browser.close();
