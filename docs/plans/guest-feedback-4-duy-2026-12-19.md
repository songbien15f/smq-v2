# Plan — feedback client "4_DUY" (19/12)

Nguồn: `C:\Users\admin\Downloads\4_DUY (2).docx` (5 mục, 5 ảnh). Phạm vi: 3D trang Guest (`/quote`).
Phần hình học nằm trong `@sq/core/domain/structure3d.ts` (dùng chung) nên 3D của dealer cũng đổi theo, như các mục CAD R16–R18 trước đây. Không sửa geometry 2D (`walls.ts`, `elevation.ts`), BOM hay `bracingPlan.ts`.

## Phân tích từng mục

| # | Client nói | Nguyên nhân trong code | Cách sửa |
|---|---|---|---|
| 7 | Gable flashing chưa khít ở đỉnh; ridge flashing nhích lên 2 mm phủ gable flashing | `ridgeCapParts` (structure3d.ts:394) đặt đáy ridge cap chỉ cao hơn mặt barge **1 mm** (`lift = ROOF_SHEET/2 + 2·GAP + THICK + THICK/2`). Hai barge (`bargeParts`:904) cắt vuông góc trục ở đỉnh, nên khi nhìn sát vẫn thấy khe tam giác | Nâng ridge cap thêm 2 mm (hằng số `RIDGE_CAP_RAISE = 2`). Chụp lại đúng góc ảnh 1; nếu còn khe thì cắt vát (miter) đầu barge theo mặt phẳng đứng qua đỉnh |
| 8 (ý 1) | Nhích gable flashing lên 1 mm phủ roof sheeting | Barge hiện cách mặt tôn `FLASHING_GAP` = 1 mm | Thêm 1 mm khe riêng cho barge (`BARGE_LIFT = FLASHING_GAP + 1`). Không đổi `FLASHING_GAP` vì corner trim và gutter cũng dùng nó |
| 8 (ý 2) | Chiều dài barge kết thúc = roof sheeting | Đầu dưới barge chạy tới mặt ngoài gutter trừ 1 mm (`eaveT` dùng `outer - BARGE_GUTTER_CLEAR`), nên dài hơn tôn mái khoảng 100 mm | Đầu dưới dừng ở mép tôn mái (`EAVE_SIDE` tính từ đường tường), áp dụng cho cả gable lẫn skillion (`lowX`) |
| 8 (ý 3) | Hạ wall sheeting và corner flashing để không xuyên qua roof sheeting | Tôn tường (`sheetOutline` trong Shed3D.tsx) và corner trim (`cornerTrimParts`:686) đều lên tới `shed.height`. Đường tâm tôn mái đi qua (0, height), nên mặt dưới tôn mái ở mặt ngoài tường thấp hơn khoảng `20/cos θ + WALL_DEPTH·tan θ` (≈ 25 mm ở 10°) → xuyên qua | Chỉ cắt ở phía 3D: thêm `top` vào `WallSheet` (viewer3d) cho tường bên, và cho góc trên của tường hồi (phần `extend`). Corner trim dừng `FLASHING_GAP` dưới mặt dưới tôn mái tại vị trí của nó. `walls.ts` giữ nguyên vì 2D đọc nó |
| 9 (ý 1) | Chế độ "No options" vẫn hiện cửa; phải chỉ còn ô opening | Shed3D.tsx vẽ `openingParts` (cánh cửa, ray, khung) cùng với tường, không theo `layers.options` | Khi `!drawOptions` thì không vẽ `openingParts`; lỗ trên tường vẫn giữ. Khung opening trong frame (`openingFrameParts`) vẫn giữ vì nó là kết cấu |
| 9 (ý 2) | Tooltip "nền xanh nhạt chữ trắng" khó đọc | — | **Bỏ qua:** anh đã làm |
| 9 (ý 3) | Group toolbar dọc bên trái, dưới menu chính | — | **Bỏ qua:** anh đã làm theo design mới |
| 9 (mục 9 thứ hai trong file) | Downpipe và gutter ẩn/hiện theo **wall**, không theo roof | `structureParts`:2191 đẩy `gutterParts` trong nhánh `showRoof` | Thêm `ShellOptions.gutterWith?: 'roof' \| 'walls'` (mặc định `'roof'`, dealer không đổi); Guest truyền `'walls'`. Kết quả: No wall và Frame → ẩn; No roof → hiện |
| 10 | Áp profile của wall girt lên roof purlin, nghiêng theo pitch | Purlin là hộp 75×75 không xoay (`purlinAndGirtParts`:1772). Girt là `topHat(98, 100, 30, 20, 1)` | Purlin dùng cùng `topHat(GIRT_HAT_DEPTH…)` qua `sectionMember`, đế nằm trên rafter, mũ hướng lên tôn (roll = pháp tuyến mái của từng mái; skillion một pháp tuyến). Khoảng trống dưới tôn đang là 75 + 15 mm, không đủ cho 98 mm → `rafterLines` đổi `GIRT_SECTION` thành `PURLIN_DEPTH = GIRT_HAT_DEPTH` (rafter hạ khoảng 23 mm). Cột, knee brace và end-wall column đọc `rafterLines` nên tự theo; eave Cee (`sheetUnder`) đổi theo cùng hằng số |

## Thứ tự làm (mỗi bước build + chụp ảnh trước khi sang bước sau)

1. **9 thứ hai (gutter theo wall) và 9 ý 1 (No options bỏ cửa).** Ít rủi ro nhất. Sửa `structure3d.ts` `structureParts` và `Shed3D.tsx`.
2. **7 + 8 ý 1–2 (flashing).** Sửa `ridgeCapParts` và `bargeParts`; cập nhật test hình học trong `packages/core/src/domain/__tests__` nếu test đang khóa vị trí cũ (chỉ sửa số, không thêm file test).
3. **8 ý 3: cắt tôn tường và corner trim.** Sửa `Shed3D.tsx` (`WallSheet.top`, cả `RibbedWall`/`RibbedGable`) và `cornerTrimParts`. Kiểm bằng script: mọi đỉnh của tôn tường và corner trim phải ≤ mặt dưới tôn mái tại x của nó, ở pitch 5°, 10°, 22.5° và skillion.
4. **10 purlin top-hat nghiêng.** Sửa `purlinAndGirtParts` và `rafterLines`. Chụp Frame view gần đầu hồi, đúng góc ảnh 5.
5. Rebuild core → `touch apps/api/src/server.ts` → health. Typecheck site, core và viewer3d; chạy `pnpm --filter @sq/core test`.

## Ảnh trước/sau (theo quy ước)

- Script mới: `qa/guest-mobile-app/fb4.mjs <tag>`. Dùng `__sqQaCamera` để đặt camera **đúng 5 góc trong ảnh client**: đỉnh hồi (ảnh 1), góc eave/gutter (ảnh 2), No options (ảnh 3), No wall (ảnh 4), Frame ở đầu hồi (ảnh 5).
- Chụp `before` ngay bây giờ, trước khi sửa; chụp `after` sau mỗi bước.
- Ghép ảnh bằng `montage.py`, lưu vào `docs/reports/img/guest-mobile-app/fb4-*.png`.
- Thêm mục "Feedback 4_DUY (19/12)" vào `docs/reports/guest-3d-cad.md`, ngay trước `## Hỏi đáp`: mỗi mục ghi client nói gì, sửa gì và ảnh trước/sau. Sau đó build lại PDF: `python -I qa/guest-3d-cad-2026-12/report_pdf.py`.

## Cần anh chốt

1. **10:** ĐÃ CHỐT (19/12) — hạ rafter khoảng 23 mm, purlin dùng đúng top-hat 98 mm của girt.
