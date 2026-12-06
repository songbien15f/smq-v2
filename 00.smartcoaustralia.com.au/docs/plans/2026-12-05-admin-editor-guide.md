# Admin Editor Guide — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm trang hướng dẫn cho người biên tập vào admin Payload của trang intro: một view đầy đủ tại `/admin/guide`, một link trong menu trái, và một thẻ ngắn trên Dashboard dẫn tới đó.

**Architecture:** Làm **cả hai** phương án đã đề xuất nhưng chỉ một nguồn nội dung: custom root view `/admin/guide` (nội dung đầy đủ, bọc trong `DefaultTemplate` để giữ menu/header của Payload) + component `beforeDashboard` chỉ là thẻ tóm tắt 3–4 dòng và nút "Open the editor guide". Bảng "trang công khai → form admin" trong guide được **sinh từ cùng mảng `PAGES`** mà `PageTreeNav` đang dùng, nên khi thêm trang mới không có hai danh sách lệch nhau. Nội dung chữ nằm trong một file dữ liệu TS, không cần collection/migration.

**Tech Stack:** Payload 3.88.0 (`@payloadcms/next`, `@payloadcms/ui`), Next 15.4, React 19, TypeScript. Không thêm dependency.

**Spec:** Không có spec riêng (việc nhỏ). Nguồn yêu cầu: trao đổi ngày 2026-12-05 — "admin chưa có trang hướng dẫn; thêm custom view `/admin/guide` + link menu, hoặc khối `beforeDashboard`". Nội dung lấy từ `docs/operations.md` mục 1–4 và 7.

## Hiện trạng (đã kiểm tra)

- `src/payload.config.ts:33-39` — `admin.components` chỉ có `beforeNavLinks: ['@/components/admin/PageTreeNav#default']`. Không có `views`, `beforeDashboard`, `afterDashboard`.
- `src/components/admin/PageTreeNav.tsx` — client component, mảng `PAGES` (9 trang, có `children`) và `CHROME` (5 mục) khai báo **trong file**, kiểu `PageNode { label, href, ready?, children? }`.
- `src/app/(payload)/admin/importMap.js` — file sinh tự động; component admin mới phải được thêm bằng `npm run generate:importmap`, không sửa tay.
- `src/app/(payload)/custom.css` (72 dòng) — CSS admin, đang chứa các class `.page-tree*`.
- `src/collections/Users.ts:22-31` — hai role `admin` / `editor`.
- `tests/e2e/20-admin-tree.spec.ts` — e2e kiểm tra cây trang; có helper đăng nhập `ensureSignedIn` và viewport 1440.
- Payload 3.88: `AdminViewServerProps` có `initPageResult` (`req.user`, `req.i18n`, `req.payload`, `permissions`, `visibleEntities`, `locale`); `DefaultTemplate` export từ `@payloadcms/next/templates`. **Custom root view của Payload là công khai mặc định** — view phải tự chặn khi chưa đăng nhập.

## Global Constraints

- Chỉ sửa trong `00.smartcoaustralia.com.au/` (project npm riêng, không thuộc pnpm workspace). Không động vào `apps/*`, `packages/*`.
- Không migration, không collection/global mới — guide là nội dung tĩnh trong code.
- Không sửa tay `importMap.js` hay `admin/[[...segments]]/page.tsx` (file sinh tự động).
- Ngôn ngữ nội dung guide: **English** (đã chốt 2026-12-05).
- Giữ palette/biến CSS của Payload (`var(--theme-elevation-*)`, `var(--base)`) để đúng cả light và dark mode của admin; không hard-code màu.
- Test/git opt-in theo `CLAUDE.md`: mặc định coder tự kiểm (typecheck + build + mở trang thật). Không commit trừ khi được yêu cầu; không push.
- Theo quy ước dự án: mỗi plan có report ảnh trước/sau tại `docs/reports/` (repo gốc).

## Review Focus

1. **Chưa đăng nhập mở `/admin/guide`** → phải chuyển về `/admin/login` (không lộ nội dung). Kiểm ở Task 2 bước verify.
2. **Dark mode của admin** → chữ và nền thẻ guide vẫn đọc được (dùng biến theme). Kiểm ở Task 4 (ảnh dark).
3. **Màn hình hẹp (< 1024px, nav thành drawer)** → link "Editor guide" vẫn có trong drawer, bảng trong guide cuộn ngang thay vì tràn. Kiểm ở Task 4.
4. **Thêm trang mới vào `PAGES` sau này** → bảng trong guide tự có dòng mới, không cần sửa guide. Bảo đảm bằng thiết kế ở Task 1 (một nguồn dữ liệu).
5. **Role `editor`** → guide hiển thị đầy đủ như với admin; mục "Users" ghi rõ chỉ admin quản lý. Kiểm ở Task 2 (đăng nhập bằng tài khoản editor nếu có, nếu không thì ghi "not yet checked").

---

### Task 1: Tách sơ đồ trang thành module dùng chung

**Files:**
- Create: `src/components/admin/siteMap.ts`
- Modify: `src/components/admin/PageTreeNav.tsx` (xoá khai báo `PageNode`, `PAGES`, `CHROME` trong file, import từ `siteMap.ts`)

**Interfaces:**
- Produces:
  - `export type PageNode = { label: string; href: string; ready?: boolean; publicPath?: string; children?: PageNode[] }`
  - `export const PAGES: PageNode[]` — giữ nguyên 9 mục và children hiện tại, **thêm** `publicPath` cho mỗi trang cấp 1: Home `/`, Capabilities `/capabilities`, Process `/process`, Quality `/quality`, Projects `/projects`, Products `/products`, Team `/team`, Contact `/contact`, Privacy `/privacy`.
  - `export const CHROME: PageNode[]` — giữ nguyên 5 mục.
  - `export const GUIDE_HREF = '/admin/guide'`

- [ ] **Step 1:** Tạo `siteMap.ts` (không `'use client'` — file thuần dữ liệu, dùng được cả server lẫn client), chuyển dữ liệu sang, thêm `publicPath`.
- [ ] **Step 2:** `PageTreeNav.tsx` import `PAGES`, `CHROME`, `PageNode` từ `./siteMap`. Không đổi markup.
- [ ] **Step 3: Verify** — `npm run typecheck` → không lỗi. Mở `http://localhost:3065/admin` → cây trang y hệt trước (so ảnh "before" của Task 4).

### Task 2: Custom view `/admin/guide`

**Files:**
- Create: `src/components/admin/guide/content.ts` — nội dung chữ
- Create: `src/components/admin/guide/GuideView.tsx` — server component
- Modify: `src/payload.config.ts:35-38` — thêm `views`
- Modify: `src/app/(payload)/custom.css` — class `.editor-guide*`
- Regenerate: `src/app/(payload)/admin/importMap.js` (qua lệnh)

**Interfaces:**
- Consumes: `PAGES`, `CHROME`, `GUIDE_HREF` từ Task 1.
- Produces:
  - `export type GuideSection = { id: string; title: string; body: GuideBlock[] }`
  - `export type GuideBlock = { kind: 'p'; text: string } | { kind: 'steps'; items: string[] } | { kind: 'tip'; text: string } | { kind: 'pageTable' }`
  - `export const GUIDE_SECTIONS: GuideSection[]`
  - `export default function GuideView(props: AdminViewServerProps): JSX.Element` trong `GuideView.tsx`
  - Config: `admin.components.views.editorGuide = { Component: '@/components/admin/guide/GuideView#default', path: '/guide', meta: { title: 'Editor guide' } }`

Nội dung `GUIDE_SECTIONS` (thứ tự, `id` cố định để link neo `#id` dùng được):

| id | title | Nội dung (rút từ `docs/operations.md`) |
|---|---|---|
| `start` | Getting started | Sign in at `/admin`; one account per person; roles admin vs editor (§1). |
| `pages` | Editing a page | Each public page has its own form under **Website pages**; Save → live, no rebuild; Meta group = tab title/search text, blank falls back (§2). Block `pageTable`. |
| `entries` | Projects, products, team, offices | Nested under their page; Projects/Product groups/Team members have drafts + autosave; only one Featured project (§2 Entries). |
| `publish` | Drafts and publishing | 4 steps create → review → publish → unpublish/revert; page globals have no draft — Save is live (§3). |
| `images` | Images | Upload via Media; alt text required; ≤1920px, JPEG photos, PNG logos (§2 Images). |
| `inquiries` | Contact inquiries | Inbox at `Contact → Inquiries`; saved before email is sent; quote requests now go to the SmartQuote app, `/quote` links are rewritten automatically (§4). |
| `chrome` | Header, footer and site settings | What each form controls (§2 Site chrome). |
| `trouble` | My change doesn't show | Hard-reload; check Published vs draft; check the right form (§3 cuối). |

**Không** đưa vào guide: backup, SMTP/email, deploy (§5–6) — việc của admin kỹ thuật, giữ trong `operations.md`.

- [ ] **Step 1:** Viết `content.ts` theo bảng trên. Câu ngắn, mệnh lệnh, mỗi section ≤ ~120 từ.
- [ ] **Step 2:** Viết `GuideView.tsx`:
  - Đầu hàm: `if (!initPageResult.req.user) redirect('/admin/login?redirect=%2Fadmin%2Fguide')` (`redirect` từ `next/navigation`).
  - Bọc bằng `DefaultTemplate` (`@payloadcms/next/templates`) với `i18n`, `locale`, `params`, `payload`, `permissions`, `searchParams`, `user`, `visibleEntities` lấy từ `initPageResult`; bên trong dùng `Gutter` (`@payloadcms/ui`).
  - Layout: tiêu đề "Editor guide" + một dòng mô tả; mục lục (link `#id`); các section. `pageTable` render bảng 3 cột *Public page | Admin form | Also here* từ `PAGES` (`publicPath`, link `href`, tên các `children`), thêm dòng `/quote` → "none — redirects to the SmartQuote app".
  - Đối chiếu props với `node_modules/@payloadcms/next/dist/templates/Default/index.d.ts` trước khi viết; nếu tên prop khác thì theo file `.d.ts`.
- [ ] **Step 3:** Thêm `views` vào `payload.config.ts` như ở Interfaces; chạy `npm run generate:importmap` → `importMap.js` có dòng `@/components/admin/guide/GuideView#default`.
- [ ] **Step 4:** CSS `.editor-guide` trong `custom.css`: max-width ~ 760px cho đoạn văn, bảng bọc trong `div` `overflow-x: auto`, `.editor-guide__tip` nền `var(--theme-elevation-50)` viền trái `var(--theme-elevation-400)`.
- [ ] **Step 5: Verify**
  - `npm run typecheck` → sạch.
  - `npm run dev`, đăng nhập, mở `http://localhost:3065/admin/guide` → có menu trái + header Payload, đủ 8 section, bảng 10 dòng, link trong bảng mở đúng form.
  - Mở `/admin/guide` trong cửa sổ ẩn danh (chưa đăng nhập) → về `/admin/login`.
  - Nếu có tài khoản role `editor`: mở guide bằng tài khoản đó → hiển thị bình thường; không có thì ghi "not yet checked" trong report.

### Task 3: Link trong menu + thẻ trên Dashboard

**Files:**
- Modify: `src/components/admin/PageTreeNav.tsx` — thêm link đầu cây
- Create: `src/components/admin/guide/GuideCard.tsx`
- Modify: `src/payload.config.ts` — `beforeDashboard`
- Modify: `src/app/(payload)/custom.css` — `.guide-card*`
- Regenerate: `importMap.js`

**Interfaces:**
- Consumes: `GUIDE_HREF` (Task 1), `GUIDE_SECTIONS` (Task 2 — chỉ lấy `id`/`title` của `pages`, `publish`, `inquiries` làm link nhanh).
- Produces: `export default function GuideCard(): JSX.Element`; config `beforeDashboard: ['@/components/admin/guide/GuideCard#default']`.

- [ ] **Step 1:** Trong `PageTreeNav`, trên tiêu đề "Website pages", thêm `<a className="page-tree__link page-tree__link--guide" href={GUIDE_HREF}>Editor guide</a>`, active khi `pathname === GUIDE_HREF` (cùng cách tính `active` hiện có).
- [ ] **Step 2:** `GuideCard.tsx` (server component, không cần props): tiêu đề "New to editing this site?", một câu "Every page has its own form under Website pages. Save makes it live.", 3 link nhanh `GUIDE_HREF#pages`, `#publish`, `#inquiries`, nút chính "Open the editor guide".
- [ ] **Step 3:** Thêm `beforeDashboard` vào config, `npm run generate:importmap`.
- [ ] **Step 4:** CSS `.guide-card`: viền `var(--theme-elevation-150)`, padding theo `var(--base)`, margin-bottom trước các CollectionCards.
- [ ] **Step 5: Verify** — `npm run typecheck`; `/admin` có thẻ phía trên danh sách collection, nút dẫn tới `/admin/guide`; link "Editor guide" trong menu sáng (active) khi đang ở guide; ở viewport 768 mở drawer menu → link vẫn có.
- [ ] **Step 6 (chỉ khi `tests=on`):** thêm vào `tests/e2e/20-admin-tree.spec.ts` (dùng lại `ensureSignedIn`):
  - `test('editor guide is reachable from the sidebar and the dashboard')`: link `Editor guide` có `href="/admin/guide"`; ở `/admin` thấy nút `Open the editor guide`; click → URL `/admin/guide`, heading `Editor guide` hiển thị, `getByRole('table')` chứa `Capabilities`.
  - `test('editor guide requires sign-in')`: context mới không cookie, `goto('/admin/guide')` → URL khớp `/admin\/login/`.

### Task 4: Kiểm toàn bộ, report ảnh, cập nhật tài liệu

**Files:**
- Create: `../docs/reports/2026-12-05-intro-admin-guide.md` + ảnh trong `../docs/reports/2026-12-05-intro-admin-guide/`
- Modify: `docs/operations.md` — §2 thêm một câu: sidebar giờ mở đầu bằng **Editor guide** (`/admin/guide`), và guide là bản rút gọn cho editor của §1–4; ai sửa §1–4 thì sửa `src/components/admin/guide/content.ts` cùng lúc.

- [ ] **Step 1 (làm TRƯỚC Task 1):** chụp ảnh "before": `/admin` (dashboard, 1440, light) và `/admin` dark.
- [ ] **Step 2:** chụp "after": `/admin` dashboard có thẻ (light + dark), `/admin/guide` (1440 light, 1440 dark, 768 với drawer mở).
- [ ] **Step 3:** `npm run build` → thành công (bắt lỗi RSC/importMap mà `dev` bỏ qua).
- [ ] **Step 4:** viết report: sửa gì (file + mục đích), bảng ảnh trước/sau, kết quả các bước verify, mục nào "not yet checked".
- [ ] **Step 5:** cập nhật `docs/operations.md` như trên. Không commit trừ khi được yêu cầu.

---

## Quyết định mở (có mặc định)

1. **Ngôn ngữ nội dung guide** — **ĐÃ CHỐT (2026-12-05): English.**
2. **Phạm vi** — mặc định làm cả view + menu link + thẻ Dashboard (thẻ chỉ ~40 dòng code, giúp người mới thấy ngay). Nếu chỉ muốn một trong hai, bỏ Task 3 Step 2–4 hoặc bỏ link menu.

## Ước lượng

~4 file mới, ~3 file sửa, ~300 dòng (phần lớn là nội dung chữ). Cỡ **small**: coder tự kiểm → review nhanh.
