// Shared: fill ① and land on ② Build. Run from qa/.
export async function toBuild(page, base = process.env.QA_BASE ?? 'http://localhost:3063') {
  await page.route('**/api/sq/public/guest/places/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false,"code":"unavailable","message":"x"}' }));
  page.on('load', () => page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {}));
  await page.goto(`${base}/quote`);
  await page.getByRole('button', { name: /^Garage/ }).click();
  await page.locator('#g-address-search').pressSequentially('Ballarat');
  await page.locator('#g-suburb-search').waitFor({ timeout: 15000 });
  await page.locator('#g-suburb-search').pressSequentially('Ballarat');
  await page.getByRole('option', { name: /^Ballarat\s+[A-Z]{2,3}/ }).first().click();
  await page.getByRole('textbox', { name: 'First name' }).fill('Test');
  await page.getByRole('textbox', { name: 'Last name' }).fill('Guest');
  await page.getByRole('textbox', { name: 'Email address' }).fill('test.guest+qa@example.com');
  await page.getByRole('textbox', { name: 'Mobile' }).fill('0412345678');
  await page.locator('.g-start-next .g-btn-primary').click();
  await page.locator('.g-check-chip').waitFor({ timeout: 30000 });
  await page.waitForTimeout(2000);
}
