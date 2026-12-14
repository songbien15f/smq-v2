# Toolbar 3D trang Guest — trải menu ra một hàng, hover tự mở (14/12)

**Yêu cầu.** Hai nút View mode / Elevations phải click mới xổ menu → muốn bấm thẳng. Chốt: trải ra một
hàng dài (dài quá thì group sau); chỗ nào thu gọn thì rê chuột vào là tự hiện.

## Đã sửa

- **Màn hình rộng (≥ 640 px):** View mode (Full, No roof, No wall, No options, Frame) và Elevations
  (Front, Left, Back, Right, Plan) thành **hai nhóm nút icon** nằm thẳng trên toolbar. Một click là đổi.
  Chế độ đang dùng là nút tô viền navy (`aria-pressed`), nhìn là biết, không phải mở menu.
- **Tooltip nhanh** (~0,15 s) hiện tên từng icon khi rê chuột, thay cho `title` của trình duyệt (~1 s).
- **Điện thoại (< 640 px):** không đủ chỗ cho 10 nút → vẫn giữ 2 menu xổ, nhưng **với chuột thì rê vào
  là tự mở**, rời ra là đóng (chạm trên điện thoại vẫn là chạm để mở).
- **Toolbar thu gọn (nút `<`):** rê chuột vào nút `>` là các công cụ tự hiện ra, rời chuột là thu lại;
  click thì ghim mở như cũ.
- Menu chỉ tự mở khi chuột **thật sự di chuyển** vào nó — tránh lỗi toolbar vừa bung ra, nút trượt tới
  dưới con trỏ đang đứng yên và tự bật menu.

File: `apps/site/src/app/quote/components/Stage.tsx`, `StageMenu.tsx`, `guest.css`.
Test/QA cập nhật theo: `e2e/guestQuote.spec.ts` (bấm nút "No roof" trong nhóm View mode),
`qa/guest-3d-cad-2026-12/capture.mjs` (`pick` bấm thẳng nút trong nhóm).

## Ảnh trước / sau

Ảnh chụp bằng `node qa/guest-3d-toolbar-row-2026-12-14/capture.mjs --label before|after`.

Desktop 1440 — toolbar mặc định:

| Trước | Sau |
|---|---|
| ![](img/guest-3d-toolbar-row/before/1440-toolbar.png) | ![](img/guest-3d-toolbar-row/after/1440-toolbar.png) |

Desktop 1440 — muốn đổi View mode: trước phải click mở menu; sau chỉ cần rê chuột (tooltip hiện tên) rồi bấm:

| Trước (sau khi click) | Sau (chỉ rê chuột) |
|---|---|
| ![](img/guest-3d-toolbar-row/before/1440-viewmode-click.png) | ![](img/guest-3d-toolbar-row/after/1440-viewmode-hover.png) |

Desktop 1440 — toolbar đã thu gọn, rê chuột vào nút `>`:

| Trước | Sau |
|---|---|
| ![](img/guest-3d-toolbar-row/before/1440-folded-hover.png) | ![](img/guest-3d-toolbar-row/after/1440-folded-hover.png) |

Tablet 1024:

| Trước | Sau |
|---|---|
| ![](img/guest-3d-toolbar-row/before/1024-toolbar.png) | ![](img/guest-3d-toolbar-row/after/1024-toolbar.png) |

Điện thoại 390 — rê chuột vào View mode (trước: không có gì; sau: menu tự mở):

| Trước | Sau |
|---|---|
| ![](img/guest-3d-toolbar-row/before/390-viewmode-hover.png) | ![](img/guest-3d-toolbar-row/after/390-viewmode-hover.png) |

Điện thoại 390 — thu gọn rồi rê chuột vào `>`:

| Trước | Sau |
|---|---|
| ![](img/guest-3d-toolbar-row/before/390-folded-hover.png) | ![](img/guest-3d-toolbar-row/after/390-folded-hover.png) |

## Kiểm tra

- `pnpm --filter @sq/site-app typecheck` sạch.
- `npx playwright test e2e/guestQuote.spec.ts -g "3D tab is the default" --project=guest` → 1 passed.
- Chưa chạy toàn bộ e2e.

## Để sau

- Nếu thêm công cụ làm hàng quá dài: gom thành nhóm (split button: icon = chức năng vừa dùng, mũi tên = chọn khác).
