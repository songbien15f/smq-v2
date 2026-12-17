# Hai xà gồ nóc cách đỉnh 150 — bỏ girt đầu hồi — 17/12/2026

Trang Guest (`/quote`), chỉ 3D. BOM và giá không đổi.

## Vì sao

FOR_DUY mục 4: *"vị trí này có 2 hàng girt cách đỉnh 150mm (tham khảo Quotec 3D)"*. Ảnh đi kèm chụp
**nóc mái**, hai vạch đỏ song song chạy **dọc nhà** hai bên đỉnh — tức là hai thanh xà gồ (khách gọi là
"girt"). Ảnh Quotec anh gửi 17/12 cũng vẽ hai thanh sát nóc, mỗi bên một thanh. Trước đó code đọc nhầm
thành "2 hàng girt chạy song song kèo trên tường đầu hồi".

## Sửa gì

| # | Trước | Sau | File |
|---|---|---|---|
| 1 | Một xà gồ chung nằm ngay trên đường nóc | **Hai xà gồ**, mỗi mái một thanh, tâm cách đỉnh **150** đo dọc mặt dốc (`RIDGE_PURLIN_OFFSET`) | `structure3d.ts` |
| 2 | Hai hàng girt đầu hồi song song kèo (`girt-gable-1/2`) | **Bỏ**. Girt tường đầu hồi dừng dưới kèo như tường hông | `structure3d.ts` |
| 3 | Test đếm 5 xà gồ; test girt đầu hồi | Đếm 6; test mới: hai xà gồ ở `span/2 ± 150·cos(dốc)`, không còn thanh ở giữa | `structure3d.test.ts` |

Top-hat đúng CAD (báo cáo trước) giữ nguyên. BOM chưa sửa — KNOWN-DEVIATIONS dòng 89.

## Ảnh trước / sau (garage 9 × 12 m, dốc 10°, chế độ Frame)

Nóc mái — một thanh ở giữa thành hai thanh hai bên đỉnh:

![](img/guest-3d-cad/ridge-compare-ridge.png)

Mặt đầu hồi — hết hai dải girt sát mái, thấy hai đầu xà gồ nhô lên hai bên đỉnh:

![](img/guest-3d-cad/ridge-compare-front.png)

Ảnh gốc: `img/guest-3d-cad/ridge-before/`, `img/guest-3d-cad/ridge-after/`.

## Kiểm tra

- `@sq/core`: 1294 test pass (domain 711/711), typecheck OK, build OK.
- Chụp bằng `qa/guest-3d-cad-2026-12/capture.mjs --label ridge-after --only garage --mode Frame --cams ...`.
