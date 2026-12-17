# Girt đầu hồi sát mái + tiết diện top-hat đúng CAD — 17/12/2026

Trang Guest (`/quote`), chỉ 3D. BOM và giá không đổi.

> **Mục 2 đã bị thay** cùng ngày: "2 hàng girt cách đỉnh 150" là **2 xà gồ nóc**, không phải girt đầu hồi — xem [2026-12-17-ridge-purlins.md](2026-12-17-ridge-purlins.md). Girt đầu hồi đã bỏ; mục 1 (top-hat) giữ nguyên.

## Sửa gì

| # | Trước | Sau | File |
|---|---|---|---|
| 1 | Top-hat vẽ **ngược** CAD: đỉnh rộng 100 áp tôn, 2 chân 30 áp cột → dải cao 160 | Đúng CAD (image1 FOR_DUY): **đế 100** có 2 cánh 20 áp cột, 2 vách **vát** vào **đỉnh 30** hướng ra tôn, sâu 98 → dải cao 100 | `sections.ts` `topHat`, `structure3d.ts` `GIRT_BAND = 100` |
| 2 | Girt đầu hồi: hàng 1 cách mặt dưới tôn 150, hai dải cách nhau **thông thuỷ** 150 → cả dải ≈ 620 mm, nằm thấp hẳn dưới mái | Cách đọc (b), khớp ảnh Quotec (đo ≈ 280–300 mm): **hàng 1 sát mặt dưới tôn**, **tâm hàng 2 cách tâm hàng 1 150** → cả dải ≈ 250 mm | `structure3d.ts` `GABLE_GIRT_TOP = 1`, `GABLE_GIRT_STEP` (tâm-tâm), `gableLow` |
| 3 | Test `wallGirtHeights(5779)` (ngưỡng theo dải 160) | `wallGirtHeights(5749)` (ngưỡng theo dải 100); quy tắc 200 / 2100 / +1200 giữ nguyên | `structure3d.test.ts` |

Kèo vẫn vẽ khối đặc — Quotec cũng vẽ đặc, nên giữ.

## Ảnh trước / sau (garage 9 × 12 m, chế độ Frame)

Mặt đầu hồi — hai hàng girt giờ nằm sát dưới mái:

![](img/guest-3d-cad/gable-compare-gable-front.png)

Góc girt tường — tiết diện đế rộng áp cột, đỉnh hẹp hướng ra ngoài:

![](img/guest-3d-cad/gable-compare-girt-end.png)

Cận đầu hồi:

![](img/guest-3d-cad/gable-compare-gable-corner.png)

Ảnh gốc: `img/guest-3d-cad/gable-before/`, `img/guest-3d-cad/gable-after/`.

## Kiểm tra

- `@sq/core` domain tests: 711/711 pass. Build core + viewer3d OK, typecheck core OK.
- Chụp lại bằng `qa/guest-3d-cad-2026-12/capture.mjs --label gable-after --only garage --mode Frame`.
