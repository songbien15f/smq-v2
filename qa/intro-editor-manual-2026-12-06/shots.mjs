// Screenshots for the client editor manual. Usage: node shots.mjs <outDir>
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const outDir = process.argv[2]
const envText = fs.readFileSync(path.resolve('00.smartcoaustralia.com.au/.env'), 'utf8')
const env = Object.fromEntries(envText.split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^["']|["']$/g, '')]))
const base = 'http://localhost:3065'
fs.mkdirSync(outDir, { recursive: true })
const HIDE = `nextjs-portal{display:none!important}
.cell-name,.cell-email,.cell-phone,.cell-company,.cell-message{filter:blur(5px)}`

const browser = await chromium.launch({ channel: 'chrome' })
const anon = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
const res = await ctx.request.post(`${base}/api/users/login`, { data: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }, timeout: 180_000 })
if (!res.ok()) throw new Error(`login ${res.status()}`)

async function open(c, url, { menu = true } = {}) {
  const p = await c.newPage()
  await p.addInitScript(() => localStorage.setItem('payload-theme', 'light'))
  await p.goto(base + url, { waitUntil: 'networkidle', timeout: 180_000 })
  await p.addStyleTag({ content: HIDE })
  if (menu) {
    const btn = p.getByRole('button', { name: 'Open Menu' }).locator('visible=true').first()
    if (await btn.count()) await btn.click()
  }
  await p.waitForTimeout(1000)
  return p
}
async function shot(p, file, opts = {}) {
  await p.screenshot({ path: path.join(outDir, file), ...opts })
  console.log('saved', file, p.url())
}

let p = await open(anon, '/admin/login', { menu: false })
await shot(p, '01-login.png')

p = await open(ctx, '/admin')
await shot(p, '02-dashboard.png')

p = await open(ctx, '/admin/guide')
await shot(p, '03-guide.png')

p = await open(ctx, '/admin/globals/home-page')
await shot(p, '04-page-form.png')

p = await open(ctx, '/admin/collections/projects')
await shot(p, '05-projects-list.png')
const first = p.locator('table tbody tr a').first()
const href = await first.getAttribute('href')
p = await open(ctx, href)
await shot(p, '06-project-edit.png')
await p.close()

p = await open(ctx, '/admin/collections/media/create')
await shot(p, '07-media-upload.png')

p = await open(ctx, '/admin/collections/inquiries')
await shot(p, '08-inquiries.png')

p = await open(ctx, '/admin/globals/header')
await shot(p, '09-header.png')

await browser.close()
