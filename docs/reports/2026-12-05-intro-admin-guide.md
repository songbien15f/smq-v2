# Intro admin — Editor guide (2026-12-05)

Plan: `00.smartcoaustralia.com.au/docs/plans/2026-12-05-admin-editor-guide.md`

## Sửa gì

Admin Payload của trang intro (`00.smartcoaustralia.com.au`) trước đây không có trang hướng dẫn nào. Giờ có:

| File | Mục đích |
|---|---|
| `src/components/admin/siteMap.ts` (mới) | Danh sách trang `PAGES`/`CHROME` tách khỏi `PageTreeNav`, thêm `publicPath`, `GUIDE_HREF`. Menu trái và bảng trong guide dùng chung danh sách này. |
| `src/components/admin/PageTreeNav.tsx` | Import từ `siteMap.ts`; thêm link **Editor guide** ở đầu menu (active khi đang ở guide). |
| `src/components/admin/guide/content.ts` (mới) | Nội dung guide (tiếng Anh, 8 mục) rút từ `docs/operations.md` §1–4. |
| `src/components/admin/guide/GuideView.tsx` (mới) | View `/admin/guide`: giữ menu/header của Payload (`DefaultTemplate`), mục lục, bảng "trang công khai → form admin". Chưa đăng nhập thì chuyển về login. |
| `src/components/admin/guide/GuideCard.tsx` (mới) | Thẻ trên Dashboard (`beforeDashboard`): 3 link nhanh + nút "Open the editor guide". |
| `src/payload.config.ts` | Đăng ký `beforeDashboard` và `views.editorGuide` (`path: '/guide'`). |
| `src/app/(payload)/admin/importMap.js` | Sinh lại bằng `npm run generate:importmap` (+2 component). |
| `src/app/(payload)/custom.css` | Style `.guide-card*`, `.editor-guide*`, `.page-tree__link--guide`; chỉ dùng biến theme của Payload, nên đúng cả light và dark. |
| `docs/operations.md` §2 | Ghi chú về guide và việc sửa `content.ts` cùng lúc với §1–4. |
| `../.claude/launch.json` | Thêm cấu hình `intro` (port 3065) để mở preview. |

Không có migration và không thêm collection.

## Ảnh trước / sau

| | Trước | Sau |
|---|---|---|
| Dashboard light | ![](2026-12-05-intro-admin-guide/before-dashboard-light.png) | ![](2026-12-05-intro-admin-guide/after-dashboard-light.png) |
| Dashboard dark | ![](2026-12-05-intro-admin-guide/before-dashboard-dark.png) | ![](2026-12-05-intro-admin-guide/after-dashboard-dark.png) |
| `/admin/guide` light 1440 | (không có trang này) | ![](2026-12-05-intro-admin-guide/after-guide-light.png) |
| `/admin/guide` dark 1440, menu mở | (không có trang này) | ![](2026-12-05-intro-admin-guide/after-guide-dark.png) |
| `/admin/guide` 768 | (không có trang này) | ![](2026-12-05-intro-admin-guide/after-guide-768.png) |
| 768, drawer menu mở | (không có trang này) | ![](2026-12-05-intro-admin-guide/after-guide-768-drawer.png) |

Ảnh chụp bằng `qa/intro-admin-guide-2026-12-05/capture.mjs` (Playwright, Chrome).

## Kiểm tra

| Kiểm | Kết quả |
|---|---|
| `npm run typecheck` | Sạch |
| `npm run build` | Thành công (cảnh báo "multiple lockfiles" đã có từ trước) |
| `/admin/guide` khi đã đăng nhập | 8 mục, bảng 10 dòng, link trong bảng trỏ đúng form |
| `/admin/guide` khi chưa đăng nhập | Chuyển về `/admin/login?redirect=%2Fadmin%2Fguide` |
| Dark mode | Chữ, khung mẹo, bảng đều đọc được |
| 768px | Link "Editor guide" có trong drawer (đếm được 1); bảng nằm trong khung cuộn ngang |
| Cây trang trong menu | Giống trước, chỉ thêm link guide ở đầu |
| Đăng nhập bằng role `editor` | **Chưa kiểm**: không có sẵn tài khoản editor. View chỉ yêu cầu đã đăng nhập, không kiểm role. |
| e2e `20-admin-tree.spec.ts` | Chưa chạy (test để opt-in). Không đổi label/href nào mà spec này kiểm. |
