# Report: khung 3D theo ảnh mẫu (04/12)

Plan: `docs/plans/2026-12-04-frame-reference.md`. Ảnh nằm trong `qa/frame-ref-2026-12-04/`: `ref/` (ảnh mẫu), `now/` (trước khi sửa), `after/` (sau đợt 1), `after2/` (sau khi đổi chất liệu khung), `after3/` (sau khi đưa giằng tường vào mặt phẳng cột — bản cuối).
Chụp lại bằng `node qa/frame-ref-2026-12-04/probe.mjs --label after3` và `node qa/frame-ref-2026-12-04/capture-dealer.mjs --label after3`.

## Sửa gì

| File | Thay đổi |
|---|---|
| `packages/core/src/domain/structure3d.ts` | **Kèo:** `rafterLines` hạ kèo xuống dưới tôn mái một khoảng nửa tôn + `PURLIN_SECTION` + `PURLIN_CLEAR` (15). `purlinUnderside` giờ chính là `rafterLines.top`.<br>**Xà gồ:** hàng đầu là xà gồ biên, tâm ở `FRAME_LINE + 50`.<br>**Đà tường:** nằm ngoài cột, tâm 100 = `WALL_DEPTH + FRAME_GAP/2`. Các hàng ở `k·h/(rows+1)`.<br>**Giằng:** là thanh 30×30 (`BRACE_ROD`); giằng mái nằm dưới xà gồ 15 mm.<br>**Giằng tường (đợt 3):** giằng hông chuyển từ x = 100 (khe đà tường) vào tâm cột x = 225, lên tới mặt dưới kèo − 40. Hai đầu của khoang đầu/cuối dừng trước khung đầu hồi. Giằng đầu hồi ở z = 225 + 60 (`END_BRACE_OFFSET`), để tránh knee brace của khung đầu hồi.<br>**Chất liệu:** khung, bản mã, gusset, knee brace, giằng, xà gồ và đà tường đổi từ finish `metal` sang `galvanised`. Máng xối và ống thoát vẫn là `metal`.<br>**Màu:** `FRAME_COLOR #c4c9cd`, `PURLIN_COLOR #b3b9be`, `BRACING_COLOR #5f666b`. |
| `packages/core/src/domain/openings3d.ts` | Thêm finish `'galvanised'` vào `PartFinish`. |
| `packages/viewer3d/src/PartMesh.tsx` | Chất liệu `galvanised`: kẽm mờ, `metalness 0.2`, `roughness 0.55`. Trước đây khung dùng chung `metal` (0.85 / 0.26) với máng xối, ống thoát và tay nắm cửa, nên phản chiếu căn phòng xám và trông như màu than. |
| `packages/core/src/domain/frameRowsPreview.ts` (mới) | `previewFrameRows(shed)` chỉ để vẽ: dùng luật `rowsFor` / `DEFAULT_BOM_RULES`, xà gồ cách 1200, đà tường cách 1500. File không import module BOM/pricing. |
| `packages/core/src/domain/index.ts` | Export file mới. |
| `apps/site/src/app/quote/components/Stage.tsx` | Truyền `frameRows` (tính bằng `useMemo` theo span/height/pitch/kiểu mái) vào `ShedViewer`. |
| `packages/core/src/domain/__tests__/structure3d.test.ts` | **Test mới:** `sits purlins on the rafters and girts outside the columns`.<br>**Test sửa:** hai test cũ theo vị trí mới. Giằng mái giờ ở `purlin − 15`; đà tường ở `FRAME_LINE − FRAME_GAP/2`.<br>**Test mới thêm ý (d):** không thanh giằng tường nào giao với đà tường hông hay đà tường đầu hồi. |
| `docs/smartquote-quote-editor-reference.md` | Thêm dòng "Khung theo ảnh mẫu (04/12)" ở §12.6f, và ghi chú Guest ở mục Purlin/girt. |

Không sửa: `bracingPlan.ts`, `lib/bom/*`, pricing, estimating, `ENGINE_VERSION`, 2D, `apps/client|admin|api`, contracts.

## Sáu điểm khác ảnh mẫu — đạt chưa

| # | Điểm | Kết quả |
|---|---|---|
| 1 | Guest không có xà gồ / đà tường | **Đạt.** Nhà mặc định 9000×6000×3000, 10°, có 4 hàng xà gồ mỗi dốc (chung hàng nóc → 7 thanh) và 2 hàng đà tường ở cả 4 mặt. Số hàng giống sách giá ở ba case đã kiểm. |
| 2 | Xà gồ chìm vào kèo | **Đạt.** Đáy xà gồ = mặt trên kèo (±1 mm), đỉnh xà gồ ≤ mặt dưới tôn (có test). Xà gồ biên ngồi trên đầu cột. |
| 3 | Đà tường lồng trong cột, hàng dưới sát nền | **Đạt.** Đà tường nằm trong khe giữa tôn và mặt ngoài cột. Với nhà mặc định, đỉnh cột (mặt dưới kèo) ở khoảng 2708 mm, nên hai hàng ở khoảng 903 và 1806 mm, không giao với cột (có test). |
| 4 | Giằng là thanh dẹt 60×8 | **Đạt.** Giằng giờ là thanh tròn mảnh 30×30, theo desktop `WINDBRACING_RADIUS = 20`. |
| 5 | Màu khung xám than | **Đạt.** Ở đợt 1, chỉ đổi màu thì khung vẫn trông xám vừa (ảnh `after/`). Nguyên nhân là finish `metal` (`metalness 0.85`) phản chiếu môi trường thay vì hiện màu gốc. Đợt 2 thêm chất liệu `galvanised` (kẽm mờ), và khung giờ sáng như ảnh mẫu (ảnh `after2/`). Người dùng đồng ý sửa `viewer3d` ngày 04/12. |
| 5b | Giằng xuyên qua đà tường (người dùng phát hiện qua screenshot) | **Đạt.** Trước khi sửa, giằng nằm trùng khe với đà tường ở x/z = 100, nên đâm xuyên mọi hàng đà. Script kiểm va chạm lấy mẫu dọc trục từng thanh giằng và đo phần nằm trong hộp của xà gồ, đà tường, cột, kèo và knee brace. Kết quả trước khi sửa: giằng hông × đà tường 98 mm, giằng đầu hồi × đà tường 119–127 mm. Kết quả sau khi sửa: **0** ở cả 4 nhà (9000×6000×3000, 6000×6000×2400, 12000×9000×3600, skillion 6000×6000×2700). Lần thử đầu đặt giằng đầu hồi đúng tâm khung, nhưng thanh giằng cắt qua knee brace 16–24 mm, nên phải lệch vào trong 60 mm. |
| 6 | Giằng ở khoang nào | **Giữ theo Q3.** Khoang giằng vẫn do `bracingPlan` chọn, để hình khớp với BOM. |

**Lệch so với plan:** plan ghi giằng mái ở `rafter.top + 15`. Nhưng sau khi hạ kèo, `rafter.top` chính là đáy xà gồ, nên `+15` sẽ cắt vào xà gồ. Giằng được đặt ở `rafter.top − 15`, tức nằm ngay dưới xà gồ, sát mặt trên kèo.

## Ảnh: mẫu | trước | sau

Ảnh đợt 1 (chưa đổi chất liệu) ở `qa/frame-ref-2026-12-04/after/`, ảnh đợt 2 (giằng còn xuyên đà tường) ở `after2/`. Cột "Sau" là `after3/`.

| Góc | Mẫu | Trước | Sau |
|---|---|---|---|
| Góc trước | ![](../../qa/frame-ref-2026-12-04/ref/ref-1-front-corner.png) | ![](../../qa/frame-ref-2026-12-04/now/ref1-front-corner.png) | ![](../../qa/frame-ref-2026-12-04/after3/ref1-front-corner.png) |
| Góc sau | ![](../../qa/frame-ref-2026-12-04/ref/ref-2-back-corner.png) | ![](../../qa/frame-ref-2026-12-04/now/ref2-back-corner.png) | ![](../../qa/frame-ref-2026-12-04/after3/ref2-back-corner.png) |
| Từ trên | ![](../../qa/frame-ref-2026-12-04/ref/ref-3-top.webp) | ![](../../qa/frame-ref-2026-12-04/now/ref3-top.png) | ![](../../qa/frame-ref-2026-12-04/after3/ref3-top.png) |
| Góc mái hiên (cận) | — | ![](../../qa/frame-ref-2026-12-04/now/ref4-eave-corner.png) | ![](../../qa/frame-ref-2026-12-04/after3/ref4-eave-corner.png) |
| Skillion | — | ![](../../qa/frame-ref-2026-12-04/now/7-skillion-gable.png) | ![](../../qa/frame-ref-2026-12-04/after3/7-skillion-gable.png) |

**Dealer** (Q-2026-0081, 1440×900):

| | Trước | Sau | Pixel đổi (>16) |
|---|---|---|---|
| Có mái | ![](../../qa/frame-ref-2026-12-04/dealer-before.png) | ![](../../qa/frame-ref-2026-12-04/dealer-after3.png) | 0 (0 %), vì mái che kín khung |
| Tắt mái | ![](../../qa/frame-ref-2026-12-04/dealer-noroof-before.png) | ![](../../qa/frame-ref-2026-12-04/dealer-noroof-after3.png) | 21 668 (1,67 %) so với trước; đợt 3 so với after2 khác 787 px (0,06 %), là phần giằng hông dời vào |

## Kiểm

- `pnpm --filter @sq/core test`: 1286 passed, 16 skipped (structure3d 70/70, sau đợt 3).
- `tsc --noEmit` sạch ở `packages/viewer3d`, `apps/site` và `apps/client`, vì kiểu `PartFinish` có thêm giá trị.
- `npx playwright test --project guest`: **5/5**.
- `golden.ts`: so trước/sau chỉ khác dòng PID của cảnh báo SQLite (`golden-before.txt` / `golden-after3.txt`). BOM và giá không đổi.

Chưa commit.
