// Usage: node capture.mjs <before|after> <outDir>
// Signs in to the intro admin with ADMIN_EMAIL/ADMIN_PASSWORD from the intro .env and screenshots admin pages.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const [, , phase, outDir] = process.argv
const envText = fs.readFileSync(path.resolve('00.smartcoaustralia.com.au/.env'), 'utf8')
const env = Object.fromEntries(envText.split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^["']|["']$/g, '')]))
const base = 'http://localhost:3065'
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome' })
async function ctx(scheme, viewport) {
  const c = await browser.newContext({ viewport, colorScheme: scheme })
  const res = await c.request.post(`${base}/api/users/login`, { data: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }, timeout: 180_000 })
  if (!res.ok()) throw new Error(`login ${res.status()}`)
  return c
}
async function openMenu(p) {
  const btn = p.getByRole('button', { name: 'Open Menu' }).locator('visible=true').first()
  if (await btn.count()) { await btn.click(); await p.waitForTimeout(800) }
}
async function shot(c, url, file, theme) {
  const p = await c.newPage()
  if (theme) await p.addInitScript((t) => localStorage.setItem('payload-theme', t), theme)
  await p.goto(base + url, { waitUntil: 'networkidle', timeout: 120_000 })
  await p.waitForTimeout(800)
  await openMenu(p)
  await p.screenshot({ path: path.join(outDir, file), fullPage: true })
  console.log('saved', file, p.url())
  await p.close()
}
const light = await ctx('light', { width: 1440, height: 900 })
const dark = await ctx('dark', { width: 1440, height: 900 })
await shot(light, '/admin', `${phase}-dashboard-light.png`, 'light')
await shot(dark, '/admin', `${phase}-dashboard-dark.png`, 'dark')
if (phase === 'after') {
  await shot(light, '/admin/guide', 'after-guide-light.png', 'light')
  await shot(dark, '/admin/guide', 'after-guide-dark.png', 'dark')
  const tab = await ctx('light', { width: 768, height: 1024 })
  const p = await tab.newPage()
  await p.goto(base + '/admin/guide', { waitUntil: 'networkidle', timeout: 120_000 })
  await p.screenshot({ path: path.join(outDir, 'after-guide-768.png'), fullPage: true })
  await openMenu(p)
  await p.screenshot({ path: path.join(outDir, 'after-guide-768-drawer.png') })
  console.log('drawer guide link count', await p.getByRole('link', { name: 'Editor guide' }).count())
  const anon = await browser.newContext()
  const a = await anon.newPage()
  await a.goto(base + '/admin/guide', { waitUntil: 'networkidle', timeout: 120_000 })
  console.log('anonymous ->', a.url())
}
await browser.close()
