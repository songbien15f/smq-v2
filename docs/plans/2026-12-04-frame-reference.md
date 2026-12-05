# Plan: khung 3D theo ảnh mẫu (04/12)

Ảnh mẫu do người dùng gửi: `qa/frame-ref-2026-12-04/ref/` (`ref-1-front-corner.png`, `ref-2-back-corner.png`, `ref-3-top.webp`).
Ảnh hiện tại cùng góc: `qa/frame-ref-2026-12-04/now/` (chụp bằng `node qa/frame-ref-2026-12-04/probe.mjs --label now`).

## Ảnh mẫu khác ảnh hiện tại ở đâu

| # | Ảnh mẫu | Guest hiện tại | Nguyên nhân (đã kiểm) |
|---|---|---|---|
| 1 | Có xà gồ mái chạy dọc nhà và đà tường 2 tầng ở cả 4 mặt | Không có xà gồ, không có đà tường | `Stage.tsx:298` không truyền `frameRows`, nên `ShedViewer` dùng `null` (`Shed3D.tsx:240`). Khi đó `purlinAndGirtParts` trả `[]` (`structure3d.ts:1491`). Số hàng chỉ có ở evaluation của dealer, mà Guest không có endpoint evaluation. |
| 2 | Xà gồ **nằm trên** kèo; có xà gồ biên (eave purlin) chạy dọc đỉnh tường bên, ngay trên đầu cột | Ở dealer, xà gồ chìm vào kèo khoảng 100 mm; xà gồ biên lún một nửa vào cột | `rafterLines.top` = `height` tại `FRAME_LINE` (`structure3d.ts:~970`). Mặt dưới tôn mái tại đó chỉ cao hơn khoảng 26 mm (dốc 10°), nên không còn chỗ cho xà gồ 100 mm. `purlinUnderside` (`:1468`) treo xà gồ dưới tôn, nên nó cắt vào kèo. |
| 3 | Đà tường ở **ngoài** mặt cột, giữa cột và tôn; hai tầng ở lưng chừng tường | Đà tường lồng **trong** cột (tâm `FRAME_LINE + 50`, mà cột chiếm `FRAME_LINE … FRAME_LINE + 150`). Hàng dưới nằm sát nền (y = 100). | `purlinAndGirtParts` `:1554-1575`; `evenPositions(rows, 100, height − 100)` lấy cả hai đầu. |
| 4 | Giằng gió là **dây cáp mảnh** | Thanh dẹt 60×8 | `braceBar(…, 60, 8, …)` `:1396-1397`, `:1428-1429`. Desktop vẽ giằng là **hình trụ bán kính 20 mm**: `GlobalStatus.cs:109` `WINDBRACING_RADIUS = 20`, `WindBracing3D.cs:108` `DrawSolidCylinder`. Code này đang chạy, không bị comment. |
| 5 | Khung màu kẽm sáng | Xám than `#8d9499` | `FRAME_COLOR` `:1141`. Desktop dùng `Color.LightGray` cho `FRAME_COLOR`, `COLUMN_COLOR`, `RAFTER_COLOR`, `KNEE_BRACE_COLOR` (`GlobalStatus.cs:47-49,56`). |
| 6 | Giằng chỉ có ở **một vài** khoang | Giằng ở mọi khoang và mọi ô đầu hồi | Bay nào có giằng là do `bracingPlan.ts` quyết (đóng băng, BOM đếm theo nó). Desktop cũng chọn khoang theo bay và infill (`Roof3D.cs:595-627`, `EndWall3D.cs:811-849`). Xem câu hỏi Q3. |

Desktop **không vẽ xà gồ hay đà tường trong 3D**: grep `purlin|girt|eave` trong `Roof3D.cs` và `SideWall3D.cs` không ra dòng nào. Vì vậy với mục 1–3, ảnh mẫu là chuẩn duy nhất, không có code desktop để chép.

## Câu hỏi cần người dùng chốt (có khuyến nghị)

- **Q1. Guest lấy số hàng xà gồ / đà tường từ đâu?**
  - **Khuyến nghị:** thêm một helper chỉ để vẽ, nằm trong `@sq/core`: `previewFrameRows(shed)`. Nó gọi `purlinRows`/`girtRows` có sẵn (`optimise.ts:73,83`, chỉ import, không sửa) với khoảng cách mặc định cố định. Không đụng `apps/api`, BOM hay giá.
  - Cách khác: thêm endpoint public trả `frameLayout` thật từ sổ giá. Đúng 100% nhưng phải sửa `apps/api`, đang bị cấm.
- **Q2. Màu khung?**
  - **Khuyến nghị:** kẽm sáng như ảnh mẫu và desktop: khung `#c4c9cd`, xà gồ/đà `#b3b9be`, giằng cáp `#5f666b` (tối hơn, để dây mảnh vẫn nhìn ra).
  - Đổi màu này áp dụng cho cả dealer.
- **Q3. Giằng ở khoang nào?**
  - **Khuyến nghị:** giữ đúng các khoang `bracingPlan` chọn. 3D phải vẽ đúng thứ BOM đặt hàng; chỉ đổi dáng thành cáp mảnh.
  - Cách khác: 3D chỉ vẽ giằng ở hai khoang đầu, giống ảnh. Nhưng như vậy hình sẽ lệch với BOM.

## Phạm vi

Được sửa:
- `packages/core/src/domain/structure3d.ts`
- file mới `packages/core/src/domain/frameRowsPreview.ts`, cùng export trong index của core
- `apps/site/src/app/quote/components/Stage.tsx`: chỉ thêm prop `frameRows`
- test có sẵn `structure3d.test.ts`: thêm đúng một `it`, và sửa test nào bị vỡ
- `qa/frame-ref-2026-12-04/`
- report `docs/reports/2026-12-04-frame-reference.md`
- một dòng "Khung theo ảnh mẫu (04/12)" ở mục 12.6f của `docs/smartquote-quote-editor-reference.md` (file LF)

Không được sửa:
- `bracingPlan.ts`, `lib/bom/*`, pricing, estimating, `ENGINE_VERSION`, 2D
- `apps/client`, `apps/admin`, `apps/api`, contracts

Dealer 3D sẽ đổi theo (kèo hạ, màu, cáp). Phần khung dealer đã được chấp nhận sửa trước đây; ghi pixel diff thật.

## Các bước

### A. Hạ kèo để xà gồ nằm trên kèo

- `rafterLines.top(x)` = mặt dưới tôn mái tại x − `PURLIN_SECTION`. Mặt dưới tôn là đường `purlinUnderside(x) + PURLIN_SECTION` hiện nay.
- Viết lại `purlinUnderside(x)` thành `rafterLines(shed, roof).top(x)`, để chỉ còn một nguồn.
- Cột, chống góc (knee brace), giằng đầu hồi và cột đầu hồi đều đọc `rafterLines`, nên tự theo. Kiểm lại bằng mắt ở góc `ref4-eave-corner`.
- Hàng xà gồ đầu tiên (ở `FRAME_LINE`) là **xà gồ biên**. Đặt tâm nó ở `FRAME_LINE + PURLIN_SECTION / 2`, để nó ngồi trọn trên đầu cột thay vì lòi một nửa ra ngoài. Skillion làm tương tự cho cả hai mép.
- Nếu `golden.ts` đổi thì dừng lại: bước này chỉ được đổi hình học 3D.

### B. Đà tường ra ngoài cột, hai tầng lưng chừng

- Tâm đà tường bên ở x = `WALL_DEPTH + FRAME_GAP / 2` (và đối xứng). Đà chiếm khe 50…150 giữa tôn và mặt ngoài cột.
- Đà đầu hồi làm tương tự theo z.
- Độ cao: `rows` hàng chia đều trong khoảng (0, đỉnh cột), **không** đặt hàng nào sát nền. Cụ thể y_k = k · h / (rows + 1), với k = 1…rows; h là độ cao đỉnh cột phía đó (skillion: tường cao dùng h của nó).
- Đà đầu hồi chỉ chạy giữa hai cột góc.

### C. Guest có xà gồ và đà tường (theo Q1)

- `previewFrameRows(shed): FrameRowLayout` trả `{ purlinRows, purlinSpanMm, girtRows, girtSpanMm }`.
- Chọn hằng khoảng cách sao cho ra đúng ba case thật lấy từ sổ giá (`qa/frame-ref-2026-12-04/rows.ts`):

  | Kích thước | purlinRows | girtRows |
  |---|---|---|
  | 9000×6000×3000, 10° | 4 | 2 |
  | 6000×6000×2400 | 3 | 2 |
  | 12000×9000×3600, 11° | 5 | 3 |

- Trong `Stage.tsx`: `frameRows={useMemo(() => previewFrameRows(shed), [span, length, height, pitch, roofType])}`. Chỉ tính lại khi kích thước đổi (xem cảnh báo `Shed3D.tsx:217-219`).

### D. Giằng thành cáp mảnh, màu kẽm (theo Q2, Q3)

- Thêm `braceCable(kind, a, b, color)`: hình trụ bán kính 20 mm, giống desktop. Nếu renderer chưa có `shape: 'cylinder'` thì dùng box 30×30.
- Thay mọi `braceBar(…, 60, 8, BRACING_COLOR)` trong `bracingParts` bằng `braceCable`.
- Giằng mái nằm trên mặt trên kèo, dưới xà gồ: y = `rafter.top(x) + 15`.
- Chống góc giữ `braceBar` 90×20, chỉ đổi màu.
- Đổi màu: `FRAME_COLOR` thành `#c4c9cd`, xà gồ/đà (hiện hard-code `#a3aaae`) thành hằng `PURLIN_COLOR = '#b3b9be'`, `BRACING_COLOR` thành `#5f666b`.

### E. Test (một `it`)

Thêm `it('sits purlins on the rafters and girts outside the columns', …)` vào `structure3d.test.ts`. Với shed 9000×6000×3000, 10°, `frameRows = previewFrameRows(shed)`:

- (a) mọi `purlin`: đáy = `rafterLines.top(x)` ± 1, và đỉnh ≤ mặt dưới tôn mái + 1;
- (b) mọi `girt-side`: hộp không giao hộp cột, và không hàng nào có y < 300;
- (c) `previewFrameRows` ra đúng ba case của bảng ở mục C.

## Ảnh và report

1. Ảnh `before` đã có trong `qa/frame-ref-2026-12-04/now/`. Sau khi build `@sq/core`, chạy lại `node qa/frame-ref-2026-12-04/probe.mjs --label after`.
   - Nhớ `preview_stop`/`preview_start` server `api` nếu nó chết lúc build core.
2. Viết report `docs/reports/2026-12-04-frame-reference.md`. Mỗi góc là một hàng ba ảnh: **mẫu | trước | sau**, gồm ref1, ref2, ref3, ref4 và skillion.
   - Kèm bảng 6 mục ở đầu plan, mỗi mục ghi đã đạt hay chưa, và lý do.
3. Chụp dealer bằng `qa/frame-joints-2026-12-04/capture-dealer.mjs` (copy sang thư mục này), cả trước và sau. Ghi pixel diff.
4. Kiểm tra:
   - `pnpm --filter @sq/core test`
   - `pnpm --filter @sq/site typecheck`
   - `npx playwright test --project guest --reporter=line` phải đạt 5/5
   - `golden.ts` chạy trước và sau, diff chỉ được khác dòng PID.

Không commit, không push.
