// Retake the project edit shot, waiting for the form to render. Usage: node retake06.mjs <outDir>
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
const outDir = process.argv[2]
const envText = fs.readFileSync(path.resolve('00.smartcoaustralia.com.au/.env'), 'utf8')
const env = Object.fromEntries(envText.split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^["']|["']$/g, '')]))
const base = 'http://localhost:3065'
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
const res = await ctx.request.post(`${base}/api/users/login`, { data: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }, timeout: 180_000 })
if (!res.ok()) throw new Error(`login ${res.status()}`)
const p = await ctx.newPage()
await p.addInitScript(() => localStorage.setItem('payload-theme', 'light'))
await p.goto(base + '/admin/collections/projects/6', { waitUntil: 'networkidle', timeout: 180_000 })
await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
await p.locator('.document-fields, form').first().waitFor({ state: 'visible', timeout: 120_000 })
await p.waitForTimeout(3000)
const btn = p.getByRole('button', { name: 'Open Menu' }).locator('visible=true').first()
if (await btn.count()) await btn.click()
await p.waitForTimeout(1500)
await p.screenshot({ path: path.join(outDir, '06-project-edit.png') })
console.log('saved', p.url())
await browser.close()
