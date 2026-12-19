# Guest 3D — tài liệu tham khảo (chi tiết theo CAD khách)

Tài liệu **sống**: mỗi lần sửa 3D trang Guest (`/quote`) thì cập nhật vào file này rồi dựng lại PDF bằng
`python -I qa/guest-3d-cad-2026-12/report_pdf.py` → `docs/reports/guest-3d-cad.pdf`.
Các report theo ngày (`2026-12-11-guest-3d-cad.md`, `2026-12-17-*.md`…) giữ nguyên làm lịch sử; chỗ nào lệch thì **file này đúng**.

Spec: `docs/specs/guest-3d-chi-tiet-cad.md` · Plan: `docs/plans/guest-3d-chi-tiet-cad.md`

Ảnh chụp bằng `node qa/guest-3d-cad-2026-12/capture.mjs --label <nhãn>` (site 3063 + api 3060 đang chạy).
Ba mẫu: `garage` (gable 9000 × 12000, cửa cuốn trước + cửa đi bên trái), `skillion` (6000 × 9000),
`carport` (6000 × 6000, mái gable trên cột). Góc cận cảnh đặt bằng `window.__sqQaCamera` (chỉ có ở bản dev),
nên ảnh trước/sau cùng một góc máy.

## Tóm tắt hiện trạng

| # | Hạng mục (FOR_DUY / câu hỏi thêm) | Hiện trạng | Mục |
|---|---|---|---|
| 1 | Flashing 1 mm, thép góc, ridge đè barge | Xong 11/12 | Task 3 |
| 2 | Ống xả PVC Ø100 luôn trắng / thép 100×75, cách góc 100 | Xong 11/12; màu trắng sửa lại 17/12 (vật liệu nhựa) | Task 4, Bổ sung 17/12 |
| 3 | Máng xối 150/150/100, mái chìa 50 | Xong 11/12 | Task 5 |
| 4 | "2 hàng girt cách đỉnh 150" | **2 xà gồ nóc**, cách đỉnh 150 dọc dốc (17/12); bỏ girt đầu hồi | Task 8 |
| 5 | Tôn tường ngoài mép slab, cột cách mép 100 | Xong 11/12 | Task 6 |
| 6 | Cao độ girt tường 200 / 2100 / +1200 | Xong 14/12 | Bổ sung 14/12 |
| 7 | Cột C, girt top-hat, eave Cee, bỏ gusset | Xong 11/12; top-hat vẽ ngược, sửa đúng CAD 17/12 | Task 7, Bổ sung 17/12 |
| 8 | Tôn mái có sóng, ô "Roof sheeting" | Xong 11/12 | Task 9 |
| 9 | Kèo vẽ khối đặc | Giữ nguyên — Quotec cũng vẽ đặc | Hỏi đáp |
| 10 | Giằng gió chữ X đi qua cửa sổ | Khách chốt 17/12: **bay có giằng không được gắn cửa sổ**; trang Guest tự dời cửa sổ / báo lỗi. Giằng và BOM không đổi | Bổ sung 17/12 — Cửa sổ không vào bay có giằng |
| 12 | AI "add 1 window" báo không được dù tường sau còn chỗ | Sửa 17/12: AI tự đặt vào tường còn chỗ (garage 2 bay → tường sau); khách nói tường bị giằng thì AI gợi ý tường được | Bổ sung 17/12 — AI tự chọn tường cho cửa sổ |
| 13 | Camera 3D bị khóa, không xoay xuống dưới mặt đất để nhìn lên được | Sửa 17/12: trang Guest cho xoay xuống dưới, nhìn từ dưới lên; dealer giữ nguyên giới hạn cũ | Bổ sung 17/12 — Camera nhìn từ dưới lên |
| 14 | Khách yêu cầu có nhiều cách hiểu, AI chỉ trả lời chữ, khách phải tự gõ lại | Thêm 17/12: AI hỏi lại kèm **2–4 nút lựa chọn**; khách bấm một nút hoặc vẫn gõ chữ | Bổ sung 17/12 — AI gợi ý lựa chọn |
| 11 | End wall chỉ 1 ô có giằng | Đúng: mỗi end wall 1 ô; X thứ hai thấy trong ảnh là end wall đối diện nhìn xuyên khung | Hỏi đáp |

## Lịch sử cập nhật

| Ngày | Thay đổi |
|---|---|
| 11/12 | Task 0–9 theo FOR_DUY.docx |
| 14/12 | Cao độ girt tường 200 / 2100 / +1200 |
| 17/12 | Ống PVC vật liệu nhựa (trắng); top-hat đúng CAD; 2 xà gồ nóc thay girt đầu hồi; thêm mục Hỏi đáp; gộp thành tài liệu này |
| 17/12 | Cửa sổ không được đặt vào bay / ô có giằng gió (khách xác nhận), AI Assistant cũng theo luật này; kiểm tra end wall chỉ 1 ô giằng |
| 17/12 | AI "add 1 window" tự chọn tường còn chỗ thay vì báo lỗi ở tường trước |
| 17/12 | Camera Guest được xoay xuống dưới mặt đất để nhìn từ dưới lên |
| 17/12 | AI Assistant đưa nút lựa chọn khi yêu cầu có nhiều cách hiểu |

## Task 0 — Ảnh "trước" (baseline)

Thư mục: `docs/reports/img/guest-3d-cad/baseline/`

| Góc | garage | skillion | carport |
|---|---|---|---|
| Tổng thể | ![](img/guest-3d-cad/baseline/garage-home.png) | ![](img/guest-3d-cad/baseline/skillion-home.png) | ![](img/guest-3d-cad/baseline/carport-home.png) |
| Góc trước-trái (máng, ống xối, ốp góc) | ![](img/guest-3d-cad/baseline/garage-corner.png) | ![](img/guest-3d-cad/baseline/skillion-corner.png) | ![](img/guest-3d-cad/baseline/carport-corner.png) |
| Chân tường (mép sàn, tôn, cột) | ![](img/guest-3d-cad/baseline/garage-base.png) | ![](img/guest-3d-cad/baseline/skillion-base.png) | ![](img/guest-3d-cad/baseline/carport-base.png) |
| Đỉnh hồi (diềm mái, úp nóc) | ![](img/guest-3d-cad/baseline/garage-apex.png) | ![](img/guest-3d-cad/baseline/skillion-apex.png) | ![](img/guest-3d-cad/baseline/carport-apex.png) |
| Khung — góc mái hiên | ![](img/guest-3d-cad/baseline/garage-frame-eave.png) | ![](img/guest-3d-cad/baseline/skillion-frame-eave.png) | ![](img/guest-3d-cad/baseline/carport-frame-eave.png) |
| Khung — vách hồi | ![](img/guest-3d-cad/baseline/garage-frame-gable.png) | ![](img/guest-3d-cad/baseline/skillion-frame-gable.png) | ![](img/guest-3d-cad/baseline/carport-frame-gable.png) |

Những gì thấy được trên ảnh "trước", khớp với phản hồi trong FOR_DUY.docx:

- Cột và xà là hộp đặc, không phải tiết diện chữ C; xà gồ tường là thanh hộp, không phải top-hat.
- Tôn tường đứng **trong** mép sàn, sàn lộ ra ngoài chân tường (`garage-base`).
- Ống xối là trụ tròn đen, đứng cách tường; không có lựa chọn PVC/thép.
- Máng xối là một thanh hộp, không có 3 mặt và nắp hai đầu.
- Chế độ xem chỉ có Full / No roof / Frame — chưa có "No wall" và "No options".

## Task 1 — Chế độ xem "No wall" và "No options"

Sửa: `packages/viewer3d/src/Shed3D.tsx` (`ViewMode` thêm `no-wall`, `no-options`; `viewModeLayers(mode)` trả
`{roof, walls, options}`; tuỳ chọn gắn vào tường — `horizontal_cladding`, `dividing_wall`, `gable_infill`,
`stable` — ẩn cùng tường), `apps/site/src/app/quote/components/Stage.tsx` (menu View mode: Full, No roof,
No wall, No options, Frame), `icons.tsx` (`IconNoWall`, `IconNoOptions`).

| Trước (menu chỉ có Full / No roof / Frame) | Sau — No wall |
|---|---|
| ![](img/guest-3d-cad/baseline/garage-mode-no-roof.png) | ![](img/guest-3d-cad/t1/garage-mode-no-wall.png) |

Ghi chú: thiết kế Guest **chưa mang tuỳ chọn** (extras; `packages/contracts/src/guest.ts:152`, slice G-h), nên trên
trang Guest "No options" hiện vẽ giống Full ([ảnh](img/guest-3d-cad/t1/garage-mode-no-options.png)). Chế độ đã sẵn
cho khi extras có mặt; dealer không dùng menu này (vẫn đi qua `showRoof`).

## Task 2 — Thư viện mặt cắt `packages/core/src/domain/sections.ts`

Không đổi hình vẽ (chưa nối vào `structureParts`). Có các hàm:

- `bentPlate(path, t, align)` — làm dày một đường gấp thành tấm kín, góc gấp vát (mitre) nên độ dày đều.
- `cSection(200, 100, 20, 2)`, `topHat(100, 100, 30, 20, 1)`, `gutterChannel(150, 150, 100, 1)`,
  `angleSection(100, 100, 1)`.
- `sectionMember(kind, section, from, to, roll, color, finish)` — đùn mặt cắt dọc một đoạn, trả về `StructurePart`
  có `outline`, đúng kiểu `PartMesh.OutlinePart` đang vẽ.

Kiểm tra bằng script tạm (so với `THREE.Euler` thật): bbox C = 100 × 200, máng = 150 × 150, góc = 100 × 100; diện
tích thép C 864 mm², máng 398 mm², góc 199 mm² — khớp chu vi × độ dày. Trục z cục bộ trùng hướng thanh với thanh
ngang, đứng, dọc −z, nghiêng và có roll 0,7 rad. Vì vậy bỏ bước "probe tạm trong `structureParts`" của plan.

## Task 3 — Flashing dày 1 mm, thép góc, ridge đè barge, dây giằng bản dẹt

Sửa trong `packages/core/src/domain/structure3d.ts`:

- `FLASHING_THICK` 3 → **1 mm**, thêm `FLASHING_GAP = 1` (khe giữa flashing và tôn, không bao giờ chung mặt).
- **Corner flashing** (`cornerTrimParts`): trước là 2 tấm phẳng 60 mm/góc, nay **1 thép góc 100 × 100 × 1**
  (`angleMember`) ôm sát góc, cách tôn 1 mm. Kind `corner-trim-<góc>` (bỏ hậu tố `-x`/`-z`).
- **Barge** (`bargeParts`): trước là nắp + chân rời, dừng trước ridge; nay **1 thép góc 100 × 100 × 1** mỗi cạnh dốc,
  cánh nằm trên mái + cánh thả 100 mm vuông góc mái, chạy từ mép máng xối **lên tới đỉnh**. Skillion: 2 thanh dốc
  chạy hết chiều dốc + 1 thanh dọc mép cao, đè lên đầu 2 thanh dốc. Số thanh vẫn khớp bill (KNOWN-DEVIATIONS row 58).
- **Ridge cap**: cánh 175 → **150 mm**, nâng thêm một lớp flashing và dài quá mép mái mỗi đầu, nên **đè lên barge**
  (thứ tự lắp thật) — không còn hai mặt chung mặt phẳng ở đỉnh.
- **Giằng gió** (`braceBar`, `bracingParts`): thanh vuông 30 mm → **dây đai 50 × 1 mm** (`BRACE_STRAP_WIDTH/THICK`),
  bản nằm phẳng trong mặt tường (pháp tuyến x), mặt hồi (z) hoặc mặt mái (pháp tuyến mặt dốc). `braceBar` thêm tham
  số tùy chọn `normal`; không có `normal` thì vẫn như cũ (knee brace).

Test: sửa giá trị mong đợi trong `structure3d.test.ts` (barge 4 thanh có `outline`, góc 4 thanh, đầu dây mái cách
xà gồ 1,5 mm, công thức trục x của test bracing tính cả γ); thay test "dừng ở máng xối" và "bắt đầu nơi ridge dừng"
bằng bản đúng với hình mới. `pnpm --filter @sq/core test`: 1289 pass.

| Trước | Sau |
|---|---|
| ![](img/guest-3d-cad/baseline/garage-apex.png) | ![](img/guest-3d-cad/t3/garage-apex.png) |
| ![](img/guest-3d-cad/baseline/garage-corner.png) | ![](img/guest-3d-cad/t3/garage-corner.png) |
| ![](img/guest-3d-cad/baseline/skillion-apex.png) | ![](img/guest-3d-cad/t3/skillion-apex.png) |
| ![](img/guest-3d-cad/baseline/garage-frame-gable.png) | ![](img/guest-3d-cad/t3/garage-frame-gable.png) |

Ghi chú khi soi ảnh: ở góc nhà, một cánh thép góc hiện xám nhạt và trơn — đó là kim loại phản chiếu trời (ảnh
baseline cũng vậy), không phải lỗ; tọa độ đã kiểm bằng script (cánh ôm x/z = −2…−1, dài 100). Không thấy nhấp nháy
ở chỗ ridge đè barge. `capture.mjs` có thêm `--cams '<json>' [--mode ...]` để chụp góc tùy ý.

## Task 4 — Ống xả (downpipe): PVC Ø100 trắng / thép 100×75, cách góc 100

**Kiểm tra sổ giá** (`data/price-books/fe5a7cae…eb8.db`, bảng `downpipe`):
- `downpipe_kind = PVC` chỉ có một cỡ là `90mm RND`, và chỉ màu White.
- `STEEL` có hai cỡ `100x50` và `100x75`, mỗi cỡ 34 màu.
- BOM `lib/bom/groups/gutter.ts:33` mặc định là PVC, và dòng 128 coi `downpipeType` rỗng là PVC.

**Đã sửa:**
- `structure3d.ts`:
  - PVC vẽ thành ống tròn **Ø100, luôn màu trắng** (`DOWNPIPE_PVC_COLOR`), bất kể màu trim. Sổ giá ghi 90mm, nhưng ống được vẽ Ø100 theo FOR_DUY.
  - Thép vẽ hộp 100×75: mặt 100 nằm dọc tường, sâu 75 ra ngoài, theo màu downpipe.
  - Mép gần của ống cách tường đầu hồi **100 mm** (`DOWNPIPE_CORNER_CLEAR`) cho cả hai loại. Trước đây tâm ống nằm ở 500.
  - `DOWNPIPE_INSET = 500` vẫn giữ cho bản vẽ 2D (elevation/planPage), vì phần 2D đang đóng băng.
- Contracts và `domain/guest.ts`: thêm `building.downpipe: 'pvc' | 'steel'`.
  - Giá trị này ánh xạ sang `ShedConfig.downpipeType` `PVC`/`STEEL`.
  - Thiết kế cũ được nâng lên thành `'pvc'`.
  - **Lựa chọn này có ảnh hưởng tới giá** (chấp nhận theo Q6).
- Trang Guest:
  - Mục "Downpipe" (PVC / Steel) nằm dưới "Wall sheeting".
  - Bảng tóm tắt có dòng "Downpipe: PVC (white) / Steel 100 × 75".
  - Ở phần chọn màu:
    - Khi đang dùng PVC, mục Downpipe hiện "White — PVC downpipes are white" và không cho chọn màu.
    - Mục Trim có thêm ghi chú rằng ống PVC vẫn giữ màu trắng.
    - Chọn Steel thì 30 ô màu hiện lại.

**Kiểm tra:**
- Toàn bộ test core: 1290 passed.
- Typecheck pass cho contracts, core và site.
- `qa/guest-3d-cad-2026-12/probe-downpipe.mjs` xác nhận:
  - Chọn Steel thì localStorage lưu `steel`.
  - Khi là PVC, mục màu Downpipe không có ô màu nào; khi là Steel thì có 30 ô.
  - Không có lỗi trên trang.

| PVC (mặc định) | Steel |
|---|---|
| ![](img/guest-3d-cad/t4/garage-pipetop.png) | ![](img/guest-3d-cad/t4-steel/garage-pipetop.png) |
| ![](img/guest-3d-cad/t4/garage-pipe.png) | ![](img/guest-3d-cad/t4-steel/garage-pipe.png) |

Ảnh trước (ống đặt ở 500 từ góc, PVC theo màu trim): ![](img/guest-3d-cad/baseline/garage-corner.png)

***Sửa 17/12:*** ống PVC trông xám vì được vẽ bằng vật liệu *kim loại bóng*, phản chiếu nền xám. Nay dùng vật liệu **nhựa** (`finish: 'plastic'`, metalness 0, roughness 0.4) nên hiện trắng. Ống thép 100×75 vẫn là kim loại. Xem mục "Bổ sung 17/12 — Ống PVC hiện màu trắng".

## Task 5 — Máng xối 3 mặt 150/150/100 + mái chìa 50

**Sửa gì** (`packages/core/src/domain/structure3d.ts`):
- Máng không còn là khối hộp 115 × 100. Giờ là **máng hở bằng tôn 1 mm** (`sectionMember(gutterChannel(150, 150, 100, 1))`):
  - rộng **150** tính từ tường ra;
  - mặt ngoài cao **150**, mặt sát tường cao **100**.
- Mỗi đầu máng có **nắp chặn** (`gutter-end-<bên>-front/back`): hình thang 150 × 150 / 100, dày 1 mm.
- Đỉnh mặt sát tường nằm dưới mặt dưới tôn mái **2 mm** (`GUTTER_TOP_GAP`).
- **Mái chìa 50** qua mặt ngoài tôn tường (`EAVE_SIDE = 50`, trước đây 105). Mép tôn mái rơi vào lòng máng, thấp hơn đỉnh mặt ngoài, nên nước chảy vào máng.
- Ống xả vẫn cắm lên qua đáy máng 10 mm (`DOWNPIPE_INTO_GUTTER`).
- Mái lệch (skillion) chỉ có máng ở phía thấp.
- `KNOWN-DEVIATIONS.md` thêm dòng **83**: hình 3D là 150, sổ giá vẫn là `115 Quad`. BOM không đổi.

**Kiểm tra**:
- `pnpm --filter @sq/core typecheck`: qua.
- `vitest src/domain`: **709/709** qua.
- Đã cập nhật test cũ, không thêm file test mới:
  - hình máng là outline 8 điểm (không phải box);
  - 2 máng + 4 nắp dày 1;
  - đỉnh mặt sau = mặt dưới tôn − 2;
  - mép tôn nằm giữa đáy và đỉnh mặt ngoài;
  - `EAVE_SIDE = 50`.

| Trước (baseline) | Sau (t5) |
|---|---|
| ![](img/guest-3d-cad/baseline/garage-corner.png) | ![](img/guest-3d-cad/t5/garage-eaveend.png) |
| — | ![](img/guest-3d-cad/t5/garage-eave.png) |
| — | ![](img/guest-3d-cad/t5/garage-eavetop.png) |
| ![](img/guest-3d-cad/baseline/skillion-corner.png) | ![](img/guest-3d-cad/t5/skillion-eaveend.png) |

Ở ảnh `garage-eaveend` thấy được:
- nắp đầu máng hình thang (mặt ngoài cao hơn mặt sát tường);
- mép tôn mái chìa ra một đoạn ngắn, nằm trong lòng máng;
- barge đi tới mặt ngoài máng.

## Task 6 — Tôn tường đứng ngoài mép slab, cột cách mép slab 100

**Đổi hệ quy chiếu** (spec R1–R3, Q7). Nhịp × dài là kích thước slab. Mép slab là mặt ngoài girt, gọi là "đường tường". Tôn nằm ngoài đường tường.

**Thay đổi**:
- `walls.ts`:
  - thêm `WALL_SHEET_DEPTH = 50` và `WALL_SKIRT = 50`;
  - gốc mỗi tường dời ra ngoài 50: trước `[0,0,−50]`, sau `[span,0,len+50]`, trái `[−50,0,len]`, phải `[span+50,0,0]`;
  - `width`, `height` và lỗ cửa giữ nguyên, nên 2D không đổi.
- `structure3d.ts`:
  - `FRAME_LINE = 100`: mặt ngoài cột cách mép slab 100 (trước là 150 tính từ mặt ngoài tôn);
  - girt nằm trong khe 0–100;
  - các chi tiết gắn ngoài tôn (máng, ống xả, nẹp góc, barge, nẹp chân) đo từ mặt ngoài tôn, tức −50 / span+50;
  - mái chìa: `EAVE_SIDE` = 100 tính từ đường tường, vẫn là 50 tính từ mặt ngoài tôn;
  - `EAVE_GABLE` = 51;
  - nẹp góc và nẹp chân xuống tới y = −50;
  - tam giác đầu hồi nằm trong mặt phẳng tôn đầu hồi;
  - ống xả carport (không có tôn) bắt vào đường tường.
- `Shed3D.tsx`:
  - tôn tường kéo xuống y = −50;
  - tường đầu hồi chạy thêm 50 qua mỗi góc, nên góc kín;
  - lỗ cửa sát sàn cắt xuống tới −50.
- Slab giữ đúng nhịp × dài (Q7): 50 mm trên của slab bị tôn che, 50 mm dưới lộ ra.

**Kiểm tra**:
- `pnpm --filter @sq/core typecheck`: qua.
- `vitest` toàn bộ core: **1290 qua**, 16 bỏ qua.
- `viewer3d` typecheck + build: qua.
- Đã cập nhật test cũ, không thêm file mới:
  - vị trí gốc tường (`walls.test.ts`, kể cả bản tham chiếu "behaviour-preserving");
  - `FRAME_LINE = 100`;
  - mặt sau máng và ống xả đo từ mặt ngoài tôn;
  - nẹp góc và nẹp chân bắt đầu ở −50;
  - `EAVE_SIDE = 100`.

| Trước (baseline) | Sau (t6) |
|---|---|
| ![](img/guest-3d-cad/baseline/garage-base.png) | ![](img/guest-3d-cad/t6/garage-foot.png) |
| ![](img/guest-3d-cad/baseline/garage-base.png) | ![](img/guest-3d-cad/t6/garage-doorfoot.png) |
| ![](img/guest-3d-cad/baseline/garage-corner.png) | ![](img/guest-3d-cad/t6/garage-corner.png) |
| ![](img/guest-3d-cad/t5/garage-eaveend.png) | ![](img/guest-3d-cad/t6/garage-eaveend.png) |
| ![](img/guest-3d-cad/t5/skillion-eaveend.png) | ![](img/guest-3d-cad/t6/skillion-eaveend.png) |
| ![](img/guest-3d-cad/baseline/carport-corner.png) | ![](img/guest-3d-cad/t6/carport-corner.png) |

Trong ảnh `garage-foot` và `garage-doorfoot`:
- tôn phủ qua mép slab;
- dưới chân tôn còn thấy dải slab xám;
- ở cửa cuốn, tôn được cắt tới sát đất và không che cánh cửa.

Ở góc mái, máng, barge và ống xả vẫn khớp nhau sau khi dời mặt phẳng.

## Task 7 — Cột C, girt top-hat, eave Cee, bỏ gusset

**Thay đổi** (spec R3, R4, R15, R16, Q2) trong `structure3d.ts`:
- **Cột khung và cột đầu hồi là thép C 200×100×20×2**, vẽ bằng 3 tấm (web và 2 cánh); kèo vẫn là khối đặc.
  - Cột khung: bụng C nằm phía ngoài khung (phía đầu nhà ở hai khung cuối), cánh quay vào trong. `FRAME_Z_INSET = 150` là đường tâm khung ở hai đầu.
  - Cột đầu hồi (mullion): bụng sâu 200 theo trục z, cánh rộng 100 theo x.
  - Các chỗ đo theo cột (giằng, khung cửa, girt cắt quanh cột) giờ dùng bề rộng cánh 100 (`COLUMN_FLANGE`).
- **Girt tường là top-hat**, áp mặt ngoài cột (`FRAME_LINE`), cách tôn 1 mm để tránh nhấp nháy khi render.
  - **Sửa 17/12:** bản 11/12 vẽ **ngược** (mặt rộng 100 áp tôn, 2 chân 30 áp cột, dải cao 160). Nay đúng CAD: **đế 100** có 2 cánh 20 áp cột, 2 vách vát vào **đỉnh 30** hướng ra tôn, sâu 98 (`GIRT_BAND = 100`). Xem "Bổ sung 17/12 — Tiết diện top-hat".
- **Eave Cee** `cSection(200, 100, 20, 2)` dọc đỉnh mỗi tường hông thay cho hàng purlin mái hiên (KNOWN-DEVIATIONS dòng 84).
  - Mái 2 dốc 4 hàng giờ còn 5 thanh purlin (trước là 7).
  - Mái 1 dốc bỏ cả 2 hàng ở mép.
  - Hàng girt hông nào chạm eave Cee thì bỏ.
- **Tường đầu hồi bỏ hàng girt trên cùng** (Q2). **Sửa 17/12:** phần tam giác đầu hồi không còn girt riêng (xem Task 8).
  - Nếu tường chỉ có 1 hàng girt thì giữ lại hàng đó, vì không còn hàng nào khác.
- **Bỏ gusset** (KNOWN-DEVIATIONS dòng 85):
  - không có knee brace thì không vẽ gì thay thế;
  - knee brace vướng cửa đầu hồi thì chỉ bỏ brace;
  - đã xoá `gussetPart` và `GUSSET_LEG`.
- BOM không đổi.

**Kiểm tra**:
- `pnpm --filter @sq/core typecheck`: qua.
- `vitest` toàn bộ core: **1290 qua**, 16 bỏ qua.
- `viewer3d` typecheck + build: qua.
- Đã sửa test cũ theo hành vi mới, không thêm file test mới:
  - số purlin 7 → 5;
  - girt đầu hồi 4 → 2;
  - mullion 4 → 12 tấm;
  - test gusset đổi thành "không có bracket";
  - kích thước girt đo theo khung thế giới (`worldSize`).

| Trước (baseline) | Sau (t7) |
|---|---|
| ![](img/guest-3d-cad/baseline/garage-frame-eave.png) | ![](img/guest-3d-cad/t7/garage-frame-eave.png) |
| ![](img/guest-3d-cad/baseline/garage-frame-gable.png) | ![](img/guest-3d-cad/t7/garage-frame-gable.png) |
| ![](img/guest-3d-cad/baseline/garage-mode-frame.png) | ![](img/guest-3d-cad/t7/garage-mode-frame.png) |
| ![](img/guest-3d-cad/baseline/skillion-frame-eave.png) | ![](img/guest-3d-cad/t7/skillion-eave.png) |
| ![](img/guest-3d-cad/baseline/carport-frame-eave.png) | ![](img/guest-3d-cad/t7/carport-frame-eave.png) |
| ![](img/guest-3d-cad/t6/garage-foot.png) | ![](img/guest-3d-cad/t7/garage-foot.png) |

Trong ảnh `frame-eave`:
- đỉnh tường hông là eave Cee cao 200 thay cho thanh purlin vuông 75;
- cột thấy rõ là C hở;
- girt có mũ top-hat;
- góc khung không còn tấm tam giác.

## Task 8 — Hai xà gồ nóc cách đỉnh 150 (thay cho "girt đầu hồi")

**Yêu cầu khách** (FOR_DUY mục 4): "vị trí này có 2 hàng girt cách đỉnh 150mm (tham khảo Quotec 3D)". Ảnh khách đánh dấu là **nóc mái**, hai vạch đỏ chạy **dọc nhà** hai bên đỉnh, tức là **2 thanh xà gồ** (khách gọi là "girt").

**Lịch sử:**
- 11/12: hiểu nhầm thành "2 hàng girt chạy song song kèo trên tường đầu hồi" (`girt-gable-1/2`, `GABLE_GIRT_TOP = 150`, khe `GABLE_GIRT_STEP = 150`).
- 17/12 (lần 1): dời 2 hàng girt đầu hồi lên sát mái (cách đọc b). Đã bỏ ở lần 2.
- **17/12 (lần 2, hiện hành):** đối chiếu ảnh Quotec, đổi sang 2 xà gồ nóc và **bỏ hẳn girt đầu hồi**.

**Hiện hành** (`structure3d.ts`):
- Hàng xà gồ nóc là **2 thanh**, mỗi mái một thanh, tâm cách đỉnh **150 mm đo dọc mặt dốc** (`RIDGE_PURLIN_OFFSET = 150`). Trước đó chỉ có 1 thanh ngay trên đường nóc.
- Tam giác đầu hồi **không có girt riêng**; girt tường đầu hồi dừng dưới kèo như tường hông. Đã xoá `girt-gable-*` và `slopedGirtRuns`.
- BOM **không đổi** (đang đóng băng); 3D vẽ 2 thanh nhưng BOM chưa kiểm xem đang đếm hàng nóc là 1 hay 2 thanh, ghi ở KNOWN-DEVIATIONS dòng 89.

**Kiểm tra:** `@sq/core` 1294 test qua (thêm test "2 xà gồ nóc ở `span/2 ± 150·cos(dốc)`, không còn thanh ở giữa").

Ảnh Quotec khách gửi tham khảo:

![](img/ref-khach/quotec-noc.png)

| Trước (1 thanh trên đỉnh, có girt đầu hồi) | Sau (2 xà gồ nóc, bỏ girt đầu hồi) |
|---|---|
| ![](img/guest-3d-cad/ridge-before/garage-ridge.png) | ![](img/guest-3d-cad/ridge-after/garage-ridge.png) |
| ![](img/guest-3d-cad/ridge-before/garage-front.png) | ![](img/guest-3d-cad/ridge-after/garage-front.png) |

## Task 9 — Tôn mái có sóng thật + chọn profile mái (R6)

**Thay đổi**
- **Viewer (`Shed3D.tsx`)**: trang Guest bật `ribbedWalls`. Ở chế độ này, mỗi mặt mái (`roof-left`, `roof-right`, `roof-single`) được vẽ bằng `RibbedRoof` thay cho hộp có texture.
  - Dùng lại `ribGeometry` với trục `'y'`, nên sóng chạy từ máng lên nóc.
  - Đỉnh sóng nằm đúng mặt trên của hộp cũ, nên nóc, barge và skylight giữ nguyên cao độ.
  - Dealer không bật `ribbedWalls` nên vẫn dùng texture như cũ.
- **Dữ liệu**: thêm `building.roofProfile?` (cùng 4 lựa chọn với tường) trong contract và `guest.ts`.
  - `configFromGuestDesign` ghi tên profile vào `ShedConfig.roofProfile`.
  - Thiết kế chưa chọn thì giữ profile của preset (`Corro`, `defaults.ts:124`).
  - Bước sanitise giữ giá trị hợp lệ và bỏ giá trị lạ.
- **UI**: thêm ô "Roof sheeting" ngay dưới "Wall sheeting", mặc định là Corrugated. Thêm dòng "Roof sheeting: …" trong Design summary.
- **Giá (Q6)**: không đổi gì.
  - Route Guest không trả giá ("No route answers a price", `apps/api/src/routes/guest.ts:25`).
  - `configFromGuestDesign` chỉ được dùng để vẽ (`Stage.tsx`, `designOps.ts`) và trong `guestAssistant.ts`.
  - Price book (`fe5a7cae…db`, `view_cost_sheeting`) chỉ có Corro, Lo-Rib, TL-5, không có Trimdek. Nếu sau này dùng cấu hình này để tính giá, mái Trimdek sẽ ra `SHEETING_PRICE_MISSING`, giống tường Trimdek hiện nay.

**Hiệu năng** (`qa/guest-3d-cad-2026-12/perf.mjs`):
- Cách đo: nhà gable 30 × 60 m, Chrome thật, kéo xoay 4 s, đo thời gian từng khung hình.
- Kết quả: cả 4 profile đều khoảng **143–144 fps**, p95 **7,0 ms/khung**, 0 lỗi.
- Chưa đo con số "trước" bằng cùng cách, nhưng con số "sau" đã vượt xa ngưỡng 30 fps nên không cần gộp mesh.

**Kiểm tra**:
- typecheck: contracts, core, viewer3d, site đều qua.
- vitest core: 1290 qua.
- Ô chọn nhận đúng Corrugated (mặc định), Trimdek, Lo-Rib, TL-5.

| Trước (baseline, texture) | Sau (t9, sóng thật) |
|---|---|
| ![](img/guest-3d-cad/baseline/garage-top.png) | ![](img/guest-3d-cad/t9/garage-roof.png) |
| ![](img/guest-3d-cad/baseline/garage-home.png) | ![](img/guest-3d-cad/t9/garage-soffit.png) |
| — | ![](img/guest-3d-cad/t9/perf-tl-5.png) (30 × 60, TL-5) |

## Bổ sung 14/12 — Cao độ hàng girt tường (200 / 2100 / +1200)

**Lỗi:** 3D chia đều chiều cao cột cho `girtRows + 1`, nên hàng girt thấp nhất nằm khoảng 800–1 200 mm trên mặt slab, không có hàng sát chân cột.

**Sửa** (`packages/core/src/domain/structure3d.ts`, hàm mới `wallGirtHeights`):
- Hàng 1 ở **200**, hàng 2 ở **2 100**, các hàng sau cách nhau **1 200** (đo từ mặt slab đến tim girt).
- Tường hông: dừng khi hàng tiếp theo chạm eave Cee.
- Tường hồi: dừng dưới kèo đầu hồi (sửa 17/12: trước dừng dưới hàng girt hồi `girt-gable-2`, nay đã bỏ).
- Hàng nào cắt qua cửa vẫn dừng ở khung cửa như trước.
- BOM không đổi (đang đóng băng): số hàng vẽ có thể khác số hàng tính tiền, ghi ở KNOWN-DEVIATIONS dòng 87.

Garage 9 × 12 m, cao 3 m, chế độ Frame:

| Trước | Sau |
|---|---|
| ![](img/guest-3d-cad/girt-before/garage-girt-corner.png) | ![](img/guest-3d-cad/girt-after/garage-girt-corner.png) |
| ![](img/guest-3d-cad/girt-before/garage-girt-gable.png) | ![](img/guest-3d-cad/girt-after/garage-girt-gable.png) |
| ![](img/guest-3d-cad/girt-before/garage-girt-side.png) | ![](img/guest-3d-cad/girt-after/garage-girt-side.png) |

Cùng nhà, cao 4,5 m (3 hàng: 200, 2 100, 3 300):

| Trước | Sau |
|---|---|
| ![](img/guest-3d-cad/girt-before-h45/garage-girt-corner.png) | ![](img/guest-3d-cad/girt-after-h45/garage-girt-corner.png) |
| ![](img/guest-3d-cad/girt-before-h45/garage-girt-gable.png) | ![](img/guest-3d-cad/girt-after-h45/garage-girt-gable.png) |
| ![](img/guest-3d-cad/girt-before-h45/garage-girt-side.png) | ![](img/guest-3d-cad/girt-after-h45/garage-girt-side.png) |

**Kiểm tra:** `pnpm --filter @sq/core typecheck` sạch; `vitest run src/domain` 711/711 pass (sửa 2 test cũ, thêm 2 test cho luật mới).

## Bổ sung 17/12 — Ống PVC hiện màu trắng

**Vấn đề:** code đặt màu `#ffffff` cho ống PVC nhưng vật liệu là `finish: 'metal'` (metalness 0.85), nên ống phản chiếu nền xám và trông như inox.

**Sửa:**
- `openings3d.ts`: thêm loại vật liệu `plastic`.
- `structure3d.ts`: ống PVC dùng `plastic`; ống thép 100×75 vẫn `metal` và theo màu chọn.
- `viewer3d/PartMesh.tsx`: `plastic` = metalness 0, roughness 0.4.

| Trước | Sau |
|---|---|
| ![](img/pvc-white/before-base.png) | ![](img/pvc-white/after-base.png) |

## Bổ sung 17/12 — Tiết diện top-hat đúng CAD

**CAD khách:** đế rộng **100** có 2 cánh **20** áp cột, 2 vách vát vào đỉnh hẹp **30** áp tôn, sâu ~100.
Bản 11/12 vẽ ngược (mặt rộng áp tôn, dải cao 160). Nay `sections.ts` `topHat` vẽ đúng chiều, sâu 98, `GIRT_BAND = 100`.
Ngưỡng cao độ girt theo dải 100: test `wallGirtHeights(5749)`.

![](img/ref-khach/cad-girt.png)

| Trước | Sau |
|---|---|
| ![](img/guest-3d-cad/gable-before/garage-girt-end.png) | ![](img/guest-3d-cad/gable-after/garage-girt-end.png) |

## Bổ sung 17/12 — Cửa sổ không vào bay có giằng

**Khách xác nhận 17/12:** bay có giằng gió thì không được gắn cửa sổ. Desktop 3D cũng vậy: `SideWall3D.cs:98-147` chỉ vẽ giằng ở bay trống, nên cửa sổ và giằng không chung bay.

**Không đổi:** chọn bay giằng vẫn theo luật 02/12 (`bracingPlan.ts`, cửa sổ không dời giằng), nên **BOM và giá không đổi**. Chỉ đổi chỗ được đặt cửa sổ.

**Sửa** (`packages/core/src/domain/guest.ts`):
- `guestWindowOnBracing(shed, opening)` — cửa sổ có chồng lên bay giằng (tường bên) hoặc ô giằng (end wall) không; dùng đúng `bracedBays` mà 3D vẽ.
- `nearestLegalGuestOffset` — thêm / kéo / chọn vị trí / đổi tường / mở lại thiết kế: chỗ có giằng bị bỏ qua, tìm bay trống gần nhất. Không còn bay trống thì báo: *"Every bay on the left wall that could take this window has wind bracing, and a window can't go in a braced bay. Try another wall."*
- `validateGuestDesign` — cửa sổ đã nằm trong bay giằng (vd. thêm cửa đi làm giằng dời sang bay đó) thì Design check báo: *"The window is in a bay with wind bracing on the left wall. Move it to a bay without bracing."*

**AI Assistant cũng biết luật** (`apps/api/src/lib/guestAssistant.ts`):
- Prompt thêm đoạn WIND BRACING: cửa sổ không vào bay / ô có giằng; tường bên giằng bay đầu + bay cuối, end wall 1 ô (trái trước, có cửa thì phải); cửa đi thì được, giằng tự dời. Khách xin cửa sổ vào bay có giằng → AI nói không được và gợi ý bay / ô trống gần nhất hoặc tường khác; không bao giờ dời hay bỏ giằng.
- Mỗi lượt AI nhận thêm dòng vị trí giằng hiện tại, lấy từ `guestBracingSummary` (cùng luật 3D vẽ). Ví dụ garage 2 bay: *"Wind bracing (no window may sit here): left wall bay index 0, 1; right wall bay index 0, 1; front wall 3000–6000 mm …; back wall 3000–6000 mm …"*.
- Lệnh của AI vẫn đi qua `nearestLegalGuestOffset` như thao tác tay, nên kể cả AI đặt sai thì trang vẫn dời cửa sổ hoặc từ chối.

**Hệ quả cần biết:** nhà **2 bay** có cả 2 bay tường bên đều có giằng (bay đầu + bay cuối), nên **không gắn được cửa sổ ở tường bên** trừ khi một bay có cửa đi. Cửa sổ vẫn gắn được ở ô end wall không có giằng.

| Trước (cửa sổ nằm trên X) | Sau (đặt vào bay 1 → tự dời sang bay 2) |
|---|---|
| ![](img/guest-3d-cad/hoi-dap/giang-cua-so-khung.png) | ![](img/window-bracing/after-left-frame.png) |

Cửa lùa ở bay 1 đẩy giằng vào bay 2 — đúng chỗ cửa sổ, Design check báo lỗi:

![](img/window-bracing/after-door-left-frame.png)

## Bổ sung 17/12 — AI tự chọn tường cho cửa sổ

**Lỗi:** garage 2 bay mặc định, gõ *"add 1 window"* → AI chọn tường trước và trả *"Not done: … Every bay on the front wall that could take this window has wind bracing … Try another wall."* Trong khi **tường sau vẫn còn chỗ**. Garage 2 bay: hai tường bên giằng cả 2 bay; mặt trước nửa trái là cửa cuốn, nửa phải có giằng → chỉ còn **tường sau** (ô 0–3000 nhìn từ ngoài) đặt được cửa sổ.

**Sửa** (`apps/api/src/lib/guestAssistant.ts`, `packages/core/src/domain/guest.ts`):
- `rehomeBracedWindows` — sau khi áp lệnh của AI, cửa sổ nào bị từ chối vì giằng thì thử lần lượt tường sau, trước, phải, trái (đặt giữa, vẫn qua `nearestLegalGuestOffset`), giữ tường đầu tiên nhận được. AI báo: *"Done — the front wall has no room for a window clear of the wind bracing, so I put it on the back wall."*
- Khách **đã nói tên tường** ("on the front wall") thì không tự dời; câu trả lời thêm *"A window would fit on the back wall — ask me to put it there."*
- Prompt: khách xin cửa sổ mà không nói tường thì AI không hỏi lại, tự chọn tường còn bay / ô trống (nhà 2 bay thường là tường sau) và nói đã đặt ở đâu.
- Câu lỗi đổi thành *"Every part of the front wall that could take this window has wind bracing or a door …"* (end wall dùng "part", tường bên dùng "bay"; nêu cả cửa đi vì ô còn lại có thể bị cửa chiếm).

**Kiểm tra:** gọi API thật (Gemini) 4 lần "add 1 window" / "add a window" → cả 4 lần cửa sổ ở tường sau, offset 1950. "add a window on the front wall" → không đặt, gợi ý tường sau. `guestAssistant.test.ts` + `aiRouter.test.ts` 34/34; core domain 711/711. Script: `qa/ai-window-2026-12-17/ai.mjs`.

| Trước (khách báo) | Sau — "add 1 window" |
|---|---|
| *"I could not make that change on this building … Not done: The window does not fit on the front wall: Every bay on the front wall … has wind bracing … Try another wall."* | ![](img/ai-window/after-add-1-window.png) |

Sau — "add a window on the front wall" (khách chỉ định tường có giằng, AI từ chối và nói lý do). Lần chụp này AI tự từ chối, không gửi lệnh, nên chưa có câu gợi ý tường sau. Câu gợi ý chỉ có khi AI gửi lệnh và lệnh bị luật chặn, như lần gọi API ở trên:

![](img/ai-window/after-front-wall.png)

## Bổ sung 17/12 — Camera nhìn từ dưới lên

**Yêu cầu:** trước đây camera bị khóa, chỉ xoay được tới ngang mặt đất. Khách muốn mở khóa để nhìn được từ dưới lên.

**Đã sửa** (`packages/viewer3d/src/ShedViewer.tsx`, chỉ áp dụng cho trang Guest qua prop `closeZoom`):
- Góc xoay dọc tối đa đổi từ 90° (ngang mặt đất) thành gần 180°, nên xoay được xuống hẳn dưới đất.
- Bỏ giới hạn "mắt camera luôn cao hơn 0,3 m".
- Điểm nhìn (tâm xoay) vẫn được giữ ở trên hoặc bằng mặt sàn, để khi zoom theo con trỏ tâm xoay không bị trôi xuống đất.
- Mặt đất là mặt phẳng một mặt: nhìn từ dưới lên thì nó trong suốt và không che tòa nhà. Lưới vẫn hiện để giữ cảm giác phương hướng.
- Trình soạn của dealer giữ nguyên giới hạn cũ (`closeZoom` tắt).

Cùng một vị trí camera, đặt dưới mặt đất 2,5 m và nhìn lên tòa nhà:

| Trước | Sau |
|---|---|
| ![trước](img/camera-below/before.png) | ![sau](img/camera-below/after.png) |
| Camera bị đẩy lên trên mặt đất, chỉ nhìn ngang được | Nhìn từ dưới lên: thấy đáy sàn bê tông và tường bên trên |

Kéo chuột lên tới hết cỡ thì camera nằm thẳng dưới sàn, nhìn lên đáy sàn:

![kéo hết cỡ](img/camera-below/after-drag-up.png)

## Bổ sung 17/12 — AI gợi ý lựa chọn

**Yêu cầu:** khi câu của khách có nhiều cách hiểu, AI đưa ra các lựa chọn để khách bấm; khách vẫn có thể gõ chữ để trả lời.

**Đã làm:**

- Câu trả lời của AI có thêm danh sách `suggestions` (tối đa 4 câu, mỗi câu ≤ 80 ký tự) trong JSON schema của cả Gemini và Vilao. Server lọc: chỉ giữ chuỗi, bỏ trùng, bỏ câu có giá tiền hoặc nói về cấu tạo (cùng bộ lọc với lời nhắn).
- Prompt dặn AI: yêu cầu mơ hồ về chính toà nhà ("make it bigger", "change the roof colour") **không phải ngoài phạm vi**; hỏi lại một câu ngắn và đưa 2–4 lựa chọn, mỗi lựa chọn là một câu khách có thể gửi ("Put the window on the back wall"). Đã làm xong thì danh sách rỗng.
- Khi khách chỉ định một tường bị giằng, server tự thêm nút "Put the window on the <tường> wall" cho các tường còn chỗ.
- Trang Guest: các nút hiện ngay dưới câu trả lời **mới nhất** (câu cũ không còn nút, để không trả lời một câu hỏi hai lần). Bấm nút = gửi đúng câu đó như khách tự gõ. Nút cao ≥ 44 px, chữ xuống dòng khi dài.
- API cũ không gửi `suggestions` thì trang coi như không có nút.

**Trước / sau:**

| Trước: AI chỉ trả lời chữ | Sau: AI hỏi kèm nút lựa chọn |
|---|---|
| ![trước](img/ai-choices/before.png) | ![sau](img/ai-choices/after-window-choices.png) |

| Bấm "Put the window on the back wall" → cửa sổ được thêm | "change the roof colour" → 3 màu để chọn |
|---|---|
| ![bấm](img/ai-choices/after-clicked.png) | ![mái](img/ai-choices/after-roof-choices.png) |

"make it bigger" → AI hỏi rộng hơn, dài hơn hay cao hơn:

![bigger](img/ai-choices/after-bigger-choices.png)

**Kiểm tra:** typecheck API + site đạt; 34/34 test `guestAssistant` + `aiRouter`; chạy thật với Gemini qua `qa/ai-choices-2026-12-17/ai.mjs` (5 bước, 2 lần bấm nút đều thực hiện đúng). Trước khi sửa prompt, "make it bigger" bị AI coi là ngoài phạm vi; sau khi sửa, AI hỏi lại kèm nút.

## Bổ sung 17/12 — iPhone: fullscreen, danh sách "to check", nút AI, iOS 15

**Khách báo:** (1) trang `/quote?step=design` trên iPhone 8 và 16 Pro Max (Safari lẫn Chrome) không có nút fullscreen; mở danh sách "to check" thì vỡ khung; nút đỏ "AI Assistant" đè lên thanh cảnh báo vàng. (2) iPhone 7 Plus (iOS 15) ở `/quote?step=start` không tải được mục "1. What are you building?".

**Nguyên nhân và cách sửa:**

| Lỗi | Nguyên nhân | Sửa |
|---|---|---|
| Không có nút fullscreen | Mọi trình duyệt trên iPhone đều không cho fullscreen một phần tử (`document.fullscreenEnabled` = false), nên code cũ không vẽ nút. | Nút luôn hiện. Có Fullscreen API thì dùng; có bản `webkit…` (iPad cũ) thì dùng bản đó; không có thì **phủ toàn màn hình**: `.g-design[data-fake-full]` cố định sát viewport (100dvh, chừa safe-area), khoá cuộn trang, Esc hoặc bấm nút lần nữa để thoát. Dưới 1024 px khung 3D giãn hết chiều cao còn lại (áp dụng cho cả fullscreen thật). |
| "to check" làm trang rộng ra | Hàng chip trong `.g-stage-foot` để `flex: none` nên rộng bằng câu dài nhất của danh sách: 715 px trên màn 375 px. Safari thu nhỏ cả trang cho vừa (viewport thành 731 px). | Trên điện thoại hàng chip chiếm cả dòng và được co (`flex: 1 1 100%; min-width: 0`), chữ xuống dòng. Đo lại: mở danh sách vẫn 375 px. |
| Nút AI đè thanh cảnh báo | Nút AI cố định ở góc phải dưới, ngay trên thanh "Send quote request"; khi cuộn, chân khung (chip "to check", danh sách, thanh cảnh báo vàng) đi qua bên dưới nó. | Khi chân khung nằm trong dải 150 px dưới cùng màn hình (IntersectionObserver), nút AI mờ đi và tạm ẩn; cuộn qua thì hiện lại. Ở chế độ toàn màn hình không ẩn (không có thanh tóm tắt nên nút không đè). |
| iOS 15 không tải step 1 | Next 16 mặc định biên dịch cho Safari ≥ 16.4. Runtime App Router của Next và three.js có cú pháp *class static block* (`class X { static { … } }`), Safari 15 không hiểu → cả file JS báo SyntaxError, trang không hydrate nên danh sách loại công trình kẹt ở trạng thái đang tải. | Thêm `browserslist` vào `apps/site/package.json` (Safari/iOS ≥ 15, Chrome/Edge/Firefox ≥ 100) để Next hạ cú pháp. Đổi `structuredClone` (cần Safari 15.4) trong `designFix.ts` sang bản sao JSON. |

**Trước / sau (iPhone 8, 375 × 667):**

| Trước: mở "to check" → trang rộng 731 px, chữ bị cắt | Sau: danh sách xuống dòng trong 375 px |
|---|---|
| ![trước](img/iphone/check-before.png) | ![sau](img/iphone/check-after.png) |

| Trước: không có nút fullscreen (dựng lại*) | Sau: bấm nút → khung 3D phủ toàn màn hình |
|---|---|
| ![trước](img/iphone/full-before.png) | ![sau](img/iphone/full-after.png) |

| Trước: nút AI đè hàng "1 to check" (dựng lại*) | Sau: nút AI tạm ẩn khi chân khung đi qua |
|---|---|
| ![trước](img/iphone/dock-before.png) | ![sau](img/iphone/dock-after.png) |

\* Code cũ đã được thay nên hai ảnh "trước" này được dựng lại trên trang mới bằng cách tắt đúng thay đổi (ẩn nút fullscreen như code cũ làm khi không có Fullscreen API; bắt nút AI luôn hiện). Huy hiệu "N 1 Insight" là lớp phủ của Next ở chế độ dev, không có trên site thật.

**iOS 15 — quét bundle production** (`next build`, parse từng file JS, tìm cú pháp Safari 15 không hiểu):

| | File có class static block | `structuredClone` |
|---|---|---|
| Trước | 2 (runtime App Router của Next, three.js) | 1 |
| Sau | 0 | 0 |

`.at()` và `Object.hasOwn` (Safari 15.4) đã có polyfill sẵn của Next. Regex lookbehind và cờ `v`: không có.

**Kiểm tra:** typecheck site đạt; `next build` site đạt; `qa/iphone-2026-12-17/phone.mjs` (Chrome giả lập iPhone 8, tắt Fullscreen API như iPhone): mở danh sách vẫn 375 px, fullscreen bật/tắt đúng (khung 375 × 667, thoát thì trả lại cuộn trang), nút AI ẩn khi chân khung nằm dưới nó, không có lỗi trang. **Chưa thử trên máy iOS 15 thật** (máy này không có WebKit cũ); bằng chứng là bundle không còn cú pháp Safari 15 không hiểu. Site thật cần build và deploy lại mới có hiệu lực.

## Bổ sung 17/12 — Guest trên điện thoại thành khung "app"

Khách: người dùng trang Guest phần lớn dùng điện thoại; cần giống app và ưu tiên phần 3D ở cả màn dọc lẫn màn ngang. Làm theo mockup đã duyệt (`qa/guest-mobile-mockup/out/`, plan `docs/plans/guest-mobile-app.md`). Chỉ áp dụng khi màn hình < 768 px hoặc điện thoại xoay ngang (cao < 500 px, rộng < 1024); **desktop và iPad giữ nguyên**, geometry 2D không đụng.

**Sửa gì**
- **Thanh trên chung cho 3 step** (`PhoneAppBar.tsx`): nút quay lại (step 1 là logo), tiêu đề (Start / "Garage · 6.00 × 6.00 m" / Send), dòng "Step N of 3", 3 vạch tiến độ bấm được (xanh = xong, đỏ = đang ở), menu ⋮ gồm Sign in hoặc My profile/Sign out, Start over, ghi chú "Your design is saved on this device". Thay cho header + thanh tab cũ trên điện thoại.
- **Dock đáy chung**: một nút đỏ 50 px — "Continue to Build", "Continue to Send", "Send quote request". Ở Build có thêm nút danh sách bên trái (mở bảng tóm tắt thiết kế, sửa được). Bỏ thanh navy "Send quote request" luôn hiện ở mọi step. Bàn phím bật thì dock ẩn.
- **Build**: 3D chiếm hết phần giữa thanh trên và dock; công cụ thành **ngăn kéo** dưới mô hình với tab Size · Colours · Doors · **AI** (AI là một tab, bỏ nút đỏ "AI Assistant" nổi). Bấm tab hoặc tay nắm thì ngăn kéo mở (tối đa 46% chiều cao), bấm tay nắm lần nữa thì thu lại.
- **Màn ngang**: 2 cột — trái ~62% là 3D (Build) hoặc mảng navy giới thiệu/tóm tắt (Start, Send); phải là app (thanh trên, nội dung, dock). Ở Build ngăn công cụ luôn mở.
- Bảng tóm tắt ở Send xếp nhãn trên giá trị (trước đây cột ngang bị bóp, chữ "Garage" rớt từng ký tự).

| | Trước | Sau |
|---|---|---|
| Dọc (iPhone 13, 390 × 844) | ![](img/guest-mobile-app/before-port.png) | ![](img/guest-mobile-app/after-port.png) |
| Ngang (844 × 390) | ![](img/guest-mobile-app/before-land.png) | ![](img/guest-mobile-app/after-land.png) |

Thứ tự 5 ảnh dọc: Start trống · Start đã điền · Build · Build mở Size · Send. Ảnh "trước" cột cuối là Start chứ không phải Send: code cũ không có nút qua Send trên điện thoại ở chỗ script bấm, và không dựng lại được bản cũ (không dùng git stash). Huy hiệu "N 1 Insight" là lớp phủ dev của Next.

| Tay nắm mở ngăn kéo · tab AI mở trợ lý · menu ⋮ | Desktop 1440 (không đổi) |
|---|---|
| ![](img/guest-mobile-app/after-interact.png) | ![](img/guest-mobile-app/after-desktop.png) |

**Kiểm tra:** typecheck site đạt. `qa/guest-mobile-app/shots.mjs --tag after` (Chrome giả lập iPhone 13, dọc + ngang): không lỗi trang, không tràn ngang. `qa/guest-mobile-app/interact.mjs`: tay nắm mở/đóng đúng, tab AI mở trợ lý, menu ⋮ mở và đóng bằng Esc, nút quay lại về Start, desktop không có thanh app và còn header + tab cũ. **Chưa thử trên iPhone thật.** Site thật cần build và deploy lại mới có hiệu lực.

**Bổ sung 18/12**
- **Nhãn nút Start thống nhất:** trước đây màn dọc ghi "Continue to Build", màn ngang lại ghi "Continue to Building" (màn ngang rộng 844 px nên lấy nhãn dài). Giờ trong khung app, cả 2 chiều đều ghi **"Continue to Build"**, khớp với tên step trên thanh tiến độ và nút "Continue to Send" ở Build. Desktop vẫn giữ nhãn dài.
- **Ghi nhớ Tên, Họ, Email, Mobile trên máy:** lưu trong `localStorage` của trình duyệt, khoá `sq.guest.contact`, giữ 90 ngày. Tải lại trang hoặc làm thiết kế thứ hai không phải gõ lại. Ô "Additional request" và ô đồng ý **không** lưu. Bấm Start over hoặc Sign out thì xoá luôn, và câu dưới form đổi thành "Your name, mobile and email are remembered on this device. Start over clears them." Dùng localStorage chứ không dùng cookie, vì cookie bị gửi lên server ở mọi request (lộ thông tin cá nhân qua mạng và log) mà không đem lại lợi ích gì. Với khách, hai cách giống nhau: "nhớ trên máy này".

![](img/guest-mobile-app/after-remember.png)

Kiểm tra bằng `qa/guest-mobile-app/remember.mjs` (dọc và ngang). Nhãn nút là "Continue to Build" ở cả 2 chiều. Sau khi tải lại, 4 ô được điền lại, ô yêu cầu thì để trống. Mở thẳng `?step=design` sau khi tải lại vẫn vào được Build (trước đây bị đẩy về Start vì mất thông tin liên hệ). Start over xoá cả khoá lẫn ô. Không có lỗi trang.

**Bổ sung 18/12 (2) — Bấm "Continue to Build" khi còn thiếu**

- **Trước:** khi còn ô bắt buộc chưa điền, nút bị `disabled`. Bấm không có phản hồi gì, nên khách không biết còn thiếu gì.
- **Sau:** nút luôn bấm được.
  - Đủ thông tin: bấm thì sang Build như cũ.
  - Còn thiếu: trang cuộn mượt tới ô thiếu **đầu tiên**, theo thứ tự trên trang: loại công trình → địa chỉ → First name → Last name → Email → Mobile.
  - Con trỏ được đặt vào ô đó, lời nhắc đỏ hiện ngay dưới ô (ví dụ "Enter the address and pick it from the list to continue."), và ô rung nhẹ một lần kèm vòng đỏ lan ra.
  - Nếu máy bật "giảm chuyển động" (reduced motion) thì không rung, chỉ hiện viền đỏ.
  - Áp dụng cho cả điện thoại (dọc/ngang) lẫn desktop, vì cùng một nút.

Ảnh dưới chụp giữa lúc rung, mỗi ảnh sau một lần bấm: chưa chọn loại → chưa có địa chỉ → thiếu First name → email sai → thiếu mobile.

![](img/guest-mobile-app/after-missing-port.png)

Màn ngang 844×390, 4 lần bấm đầu:

![](img/guest-mobile-app/after-missing-land.png)

Kiểm tra bằng `qa/guest-mobile-app/missing.mjs`, chạy cả dọc và ngang:
- Mỗi lần bấm, ô đúng được focus và được đánh dấu.
- URL vẫn là `?step=start`.
- Khi điền đủ, bấm thì sang `?step=design`.
- Không có lỗi trang.

**Bổ sung 18/12 (3) — Chữ tooltip thanh công cụ 3D ở chế độ tối**

Nền tooltip dùng màu `--g-heading`. Ở chế độ tối màu này thành xanh nhạt (#c7d5f5), nhưng chữ vẫn để trắng cố định, nên "No wall", "No roof"… gần như không đọc được. Giờ chữ lấy màu nền trang (`--g-surface`):
- Chế độ sáng giữ nguyên: chữ trắng trên nền navy.
- Chế độ tối: chữ navy đậm #131c33 trên nền xanh nhạt, tương phản khoảng 12:1.

Trước (ảnh khách gửi, chế độ tối):

![](img/guest-mobile-app/before-tip-dark.png)

Sau, chế độ tối rồi chế độ sáng:

![](img/guest-mobile-app/after-tip-dark.png)

![](img/guest-mobile-app/after-tip-light.png)

Kiểm tra bằng `qa/guest-mobile-app/tip.mjs` (desktop 1440×900, đo màu `::after` khi hover).

**Bổ sung 18/12 (4) — Ô "Nothing to flag" khi xoay ngang, và rà màu chế độ tối**

*Lỗi tràn khung.* Điện thoại xoay ngang (ví dụ 956×440) rộng hơn 767 px, nên không ăn quy tắc màn dọc. Khi mở "Nothing to flag", hàng chip giãn theo câu dài nhất và chạy xuống dưới bảng công cụ bên phải: khung chiếm 8–723 px trong khi vùng 3D chỉ rộng 593 px. Giờ ở cả màn dọc lẫn màn ngang, hàng chip được xuống dòng và rộng không quá vùng 3D: còn 8–585 px ở máy 956 px và 8–515 px ở máy 844 px. Desktop vẫn dùng popover như cũ.

*Rà màu chế độ tối.* Script `qa/guest-mobile-app/contrast.mjs` mở từng màn: Start (trống và khi báo thiếu ô), Build (Size, Colours, Doors, AI, danh sách kiểm tra) và Send. Mỗi màn chạy ở desktop 1440×900, điện thoại ngang 956×440 và dọc 390×844. Script đo tương phản mọi chữ đang hiện so với nền thật phía sau, rồi liệt kê chữ dưới chuẩn WCAG AA (4.5:1, chữ lớn 3:1). Trước khi sửa có 3 lỗi:

| Chỗ | Trước | Sửa |
|---|---|---|
| Chữ "Nothing to flag" | xanh lá #177245 trên navy, 2.8:1 | thêm `--g-ok` riêng cho chế độ tối là #4cc38a, khoảng 8:1 |
| Chữ "AI" trên avatar trợ lý | trắng trên xanh nhạt, 1.5:1 | chữ lấy `--g-surface` (navy ở chế độ tối, trắng ở chế độ sáng) |
| Nút "2D" trên thanh nổi của vùng 3D (màn ngang) | xám nhạt trên tấm trắng, 1.8:1 | tấm nền theo theme qua token mới `--g-float` (navy mờ ở chế độ tối) |

Cùng lỗi "chữ trắng trên nền sẽ thành nhạt ở chế độ tối" còn ở 5 chỗ ít gặp, script không bắt được vì lúc đo chúng không hiện: số bước đã xong, nút navy của thanh 3D, dấu tick xác nhận, badge trợ lý, badge nút nổi. Các chỗ này cũng đã chuyển sang `--g-surface`. Sau khi sửa, script không còn chữ nào dưới chuẩn, ở cả chế độ tối lẫn chế độ sáng.

Trước (máy 956×440, chế độ tối): khung chạy dưới bảng bên phải, chữ xanh khó đọc, thanh 2D/3D nền trắng:

![](img/guest-mobile-app/before-check-land-dark.png)

Sau, máy 956×440 rồi máy 844×390:

![](img/guest-mobile-app/after-check-land-dark.png)

![](img/guest-mobile-app/after-check-land844-dark.png)

Kiểm tra bằng `qa/guest-mobile-app/checkpop.mjs` (đo vị trí khung) và `contrast.mjs dark|light` (đo tương phản).

**Bổ sung 18/12 (5) — Thanh công cụ 3D trên iPhone SE ngang, và nút ẩn/hiện bảng bên phải**

*Thanh công cụ xuống hàng.* iPhone SE xoay ngang (667×375) chỉ có 414 px cho vùng 3D, nên thanh nổi được tối đa 350 px. Thanh mở rộng gồm 2D, 3D, hai menu, Kích thước, Đặt lại và nút gập, và cần 355 px. Thiếu 5 px nên nút cuối rơi xuống hàng thứ hai, cao 100 px. Ở màn ngang, khoảng cách giữa các nút giảm từ 4 px xuống 2 px. Giờ thanh rộng 343 px, nằm trên 1 hàng (cao 52 px) ở SE, iPhone 16 (844×390) và Pro Max (956×440). Nút vẫn giữ cỡ chạm 44 px.

*Ẩn/hiện bảng bên phải.* Ở màn ngang của bước ② có thêm nút ẩn/hiện bảng, nằm ngay dưới nút toàn màn hình. Bấm lần đầu thì bảng công cụ, thanh tiêu đề và thanh đáy cùng ẩn đi, và vùng 3D chiếm hết bề ngang: 667 px ở SE, 956 px ở Pro Max. Bấm lần nữa thì bảng hiện lại, đúng tab đang mở. Nếu trợ lý AI cần mở một nhóm công cụ (ví dụ Size), bảng tự hiện lại. Màn dọc và desktop không có nút này.

*Tự ẩn khi mở rộng thanh công cụ (chỉnh theo góp ý cùng ngày).* Mỗi lần người dùng mở rộng thanh (nút mũi tên), bảng bên phải luôn tự ẩn, không cần chờ thanh bị xuống hàng. Gập thanh lại thì bảng vẫn ẩn; muốn mở lại thì bấm nút ẩn/hiện bảng. Lúc mới vào bước ② bảng vẫn hiện. Đã kiểm tra ở SE 667×375 và SE 568×320: mở rộng thì bảng ẩn, vùng 3D rộng hết màn hình; gập lại thì bảng vẫn ẩn; bấm nút thì bảng hiện.

Từ trên xuống: trước khi sửa (SE, 2 hàng); sau khi sửa (SE, 1 hàng, bảng vẫn hiện); sau khi bấm nút ẩn bảng; mở rộng thanh thì bảng tự ẩn (ảnh chụp ở SE 568×320):

![](img/guest-mobile-app/toolbar-sheet-toggle.png)

Kiểm tra bằng `qa/guest-mobile-app/tb.mjs` ở 4 cỡ máy (568×320, 667×375, 844×390, 956×440). Script đo kích thước thanh, vùng 3D, thuộc tính `data-sheet`, và kiểm tra thanh tiêu đề/thanh đáy ẩn và hiện đúng sau mỗi lần bấm.

**Bổ sung 18/12 (6) — Thu gọn thẻ cửa trong tab Doors; lỗi "Tick the box" ở bước ③**

*Thu gọn cửa.* Trước đây mỗi cửa là một thẻ luôn mở (Size, Wall, Position, Motorised), nên hai cửa đã dài hơn một màn hình điện thoại. Bây giờ:
- Đầu mỗi thẻ có mũi tên. Bấm vào đầu thẻ thì thẻ thu về một dòng, ví dụ "Roller door 1 2.4 × 2.1 m" và bên dưới là "Front · Centre". Bấm lần nữa thì thẻ mở lại.
- Khi có từ 2 cửa trở lên, phía trên danh sách có dòng "2 doors & windows" và nút **Collapse all / Expand all** để thu gọn hoặc mở tất cả.
- Cửa mới thêm luôn mở sẵn. Nút thùng rác vẫn nằm ở đầu thẻ, kể cả khi thẻ đã thu gọn.

*"Tick the box so we can contact you about this quote" là gì.* Đây là ô đồng ý "I agree to be contacted about this quote by phone and email" ở cuối bước ③. Bên bán cần khách đồng ý thì mới được gửi báo giá qua email hoặc điện thoại, và API cũng bắt buộc `consent: true`. Có ba chỗ làm khách khó hiểu:
- Lỗi nằm trong khung "There is 1 problem" ở đầu form, cách xa ô tick.
- Bấm vào lỗi thì bị đưa về bước ① thay vì tới ô tick.
- Câu chữ không nói rõ phải tick vào ô nào.

Đã sửa như sau:
- Nếu chỉ thiếu ô tick, khi bấm Send trang sẽ cuộn tới ô tick, focus vào ô và rung nhẹ giống ở bước ①. Lỗi hiện ngay dưới ô: "Tick this box first — we can only send you a quote if you agree to be contacted".
- Khung "There is N problems" chỉ còn dùng khi thiếu thông tin ở bước ①. Nếu trong khung có lỗi ô tick thì bấm vào lỗi đó sẽ tới ô tick, không về bước ① nữa.

Đã kiểm tra bằng `qa/guest-mobile-app/folds.mjs` trên iPhone 13 dọc:
- Thu gọn 1 thẻ: thẻ cao 64 px thay vì 411 px.
- Collapse all: cả 2 thẻ còn 64 px. Expand all mở lại như cũ.
- Send khi chưa tick: không còn khung tóm tắt, focus vào `g-send-consent`, không có lỗi JS.

![Thu gọn cửa và ô đồng ý](img/guest-mobile-app/doors-fold-consent.png)

**Bổ sung 18/12 (7) — Tên, phone, mail không còn bị xoá khi làm báo giá mới**

*Lỗi.* Mục "Bổ sung 18/12" phía trên đã lưu 4 ô Tên, Họ, Email, Mobile vào `localStorage`, nhưng khi đó tôi để nút Start over xoá luôn cả 4 ô. Sau khi gửi yêu cầu, nút "Start a new design" cũng gọi đúng hàm `startOver()` đó. Vì vậy mỗi lần bắt đầu báo giá mới, form lại trống. Nghĩa là chỉ phần "tải lại trang" chạy đúng, còn đúng trường hợp khách quan tâm là làm yêu cầu tiếp theo thì không.

*Sửa.* `startOver()` (trong `store.ts`) bây giờ chỉ xoá thiết kế, địa chỉ và bước đang làm. Tên, Họ, Email, Mobile được giữ lại. Ô đồng ý và ô Additional Request vẫn bắt đầu trống.

Để xoá thông tin, ví dụ khi dùng máy chung, câu dưới form ở bước ① đổi thành "Your name, mobile and email are remembered on this device for your next quote." Câu này đi kèm link **Clear my details**, chỉ hiện khi đã có thông tin. Sign out cũng vẫn xoá như trước. Câu trong hộp xác nhận Start over đổi thành "…Your name, mobile and email stay for the next quote."

*Kiểm tra* bằng `qa/guest-mobile-app/remember.mjs`, ở iPhone 13 dọc và ngang:
- Sau Start over, 4 ô vẫn là Test / Guest / test.guest+qa@example.com / 412 345 678, và khoá `sq.guest.contact` vẫn còn.
- Bấm Clear my details thì các ô trống, khoá bị xoá và link biến mất.
- Không có lỗi trang.

![Sau Start over](img/guest-mobile-app/contact-kept-startover.png)

**Bổ sung 18/12 (8) — Nút "Send quote request" trên thanh tiêu đề chỉ còn ở bước ②**

*Nút này dùng để làm gì.* Ở màn hình rộng từ 768 px trở lên, khung "Your design" trên thanh tiêu đề có nút đỏ "Send quote request". Nút này đưa khách sang bước ③, hoặc quay về bước nào còn thiếu thông tin. Trên điện thoại thì không có nút này, chỗ đó là nút "Continue to Send" ở thanh dưới của bước ②.

*Vấn đề ở bước ①.*
- Nút này trùng việc với "Continue to Build" ở cuối form.
- Khi form còn thiếu, nút tính ra đích đến là bước ①. Khách đang ở chính bước ① nên bấm không có phản ứng gì (`goTo('start')` trả về ngay).

*Sửa.*
- Nút chỉ hiện ở bước ②. Ở đó nó là lối tắt sang ③ luôn nhìn thấy được trong lúc khách xoay hoặc chỉnh 3D.
- Ở bước ① khách chỉ còn một nút chính là Continue to Build, vốn đã cuộn tới ô thiếu và rung ô đó.
- `focusSelector` nay rung khung `.g-field` của ô được nhảy tới, giống bước ①. Vì vậy mọi lần bị đưa về ô còn thiếu (từ tab, từ danh sách tóm tắt) đều có phản hồi thấy được.

*Kiểm tra* bằng `qa/guest-mobile-app/sendbtn.mjs`, ở khổ 1280×800: bước ① có 0 nút, bước ② có 1 nút, bấm nút thì sang `step=send`, không có lỗi trang.

![Send quote request chỉ ở bước 2](img/guest-mobile-app/send-btn-step2-only.png)

## Bổ sung 18/12 — Giằng đầu hồi ở nhà nhỏ

*Lỗi:* nhà 1.8 × 6.0 m (và mọi nhà không có cột giữa đầu hồi, nhịp dưới khoảng 6 m) có dấu X ở end wall chỉ phủ nửa đầu hồi. Một đầu của X bám vào giữa nhịp, nơi không có cột nào.

*Nguyên nhân:* quy tắc chọn ô giằng (`bracingPlan.ts`, đóng băng) chia đôi đầu hồi tại đỉnh mái khi không có cột giữa; đó là cách BOM đo. Phần vẽ coi mép nửa đó như một cột thật. Desktop thì không vẽ giằng end wall khi đầu hồi không có cột giữa (`EndWall3D.cs:721`).

*Sửa (chỉ phần vẽ, `structure3d.ts` `bracingParts`):* mép ô không có cột được kéo tới chỗ bám gần nhất: cột giữa, cột khung cửa (nếu nửa kia có cửa đi), hoặc cột góc. Nhà nhỏ giờ có X từ cột góc sang cột góc. Nhà có cột giữa (từ 6 m) không đổi. `bracingPlan.ts` và BOM không đổi: BOM vẫn tính giằng nửa nhịp.

*Kiểm tra:* `qa/guest-3d-cad-2026-12/small-end.mjs` chụp trước/sau. Chạy thử toạ độ: nhịp 1.8 và 4 m có X nằm giữa nhịp; nhịp 4 m có cửa PA ở nửa phải (trước hoặc sau) thì X dừng ở cột khung cửa; nhịp 9 m giữ nguyên.

![Giằng đầu hồi nhà 1.8 m, trước và sau](img/guest-mobile-app/end-wall-brace-small.png)

## Bổ sung 18/12 — Giằng góc (knee brace) ở nhà thấp và nhà hẹp

*Lỗi:* ở nhà 1.8 × 2.2 m, hai thanh chéo nhỏ ở đỉnh end wall là hai giằng góc. Mỗi thanh chạy tới 1 100 mm, quá đỉnh mái 500 mm, nên hai thanh bắt chéo nhau.

*Luật thật (bảng kỹ thuật trong sách giá, `view_system_lookup_data.KB_type`):* trên 2 752 dòng, mọi dòng có chiều cao 2.5, 3.0 hoặc 3.5 m đều là `NONE`. Giằng góc (`SINGLE`, thép Z15019, hoặc `DOUBLE`) chỉ xuất hiện từ chiều cao 3.6 m. BOM đã theo bảng này (`lib/bom/groups/frame.ts:318`): khi `KB` để trống thì không tính tiền giằng góc. Trang Guest không có dòng kỹ thuật, nên trước đây vẽ giằng góc theo mong muốn của khách.

*Sửa:*
- Thêm `previewKneeBrace(wish, height)` và `KNEE_BRACE_MIN_HEIGHT = 3600` vào `structure3d.ts`. Trang Guest (`Stage.tsx`) chỉ vẽ giằng góc khi khách chọn "Knee Brace" **và** nhà cao từ 3.6 m. Mong muốn của khách vẫn được gửi cho estimator như cũ.
- Thêm chốt an toàn `kneeBraceLeg` cho mọi nơi vẽ giằng góc: cạnh của thanh không dài quá chiều dài / √2, nửa chiều cao cột, và khoảng từ mặt trong cột tới giữa nhịp trừ 100 mm. Hai giằng góc của một khung không bao giờ chạm nhau, cả ở mái dốc hai phía lẫn mái đơn.
- Chỉ sửa phần vẽ. BOM, sách giá và trang dealer không đổi.

*Kiểm tra:* 1 294 test của core đều qua. Typecheck của core và site đều qua. Chụp lại bằng `qa/guest-3d-cad-2026-12/small-end.mjs <nhãn> [chiều cao]`.

![Giằng góc ở nhà thấp và nhà hẹp, trước và sau](img/guest-mobile-app/knee-brace-low-shed.png)

## Bổ sung 18/12 — Step 1 hiện mục địa chỉ; roller door kích thước tùy chỉnh

*Step 1:* trước đây mục "2. Where will it be built?" chỉ hiện sau khi khách chọn loại nhà. Giờ mục này luôn hiện. Khi chưa chọn loại nhà, mục bị làm mờ và khóa (`fieldset disabled`), kèm dòng nhắc "Pick a building above first…". Lý do khóa: địa chỉ được lưu trong thiết kế (`design.site`), mà thiết kế chỉ có sau khi chọn loại nhà. Bấm Continue khi chưa chọn gì vẫn báo "Pick a building to continue." như cũ. (`StartPanel.tsx`, `guest.css`)

*Roller door:* thêm chip "Custom" bên cạnh các size có sẵn. Chọn Custom thì hiện hai ô Width / Height (mm), áp dụng khi rời ô hoặc nhấn Enter.
- Khoảng cho phép là 1850–5600 mm rộng × 2100–5000 mm cao, bước 10 mm. Đây là khoảng của bảng `roller_door` trong sách giá (type A, AA và B). Engine báo giá một size bất kỳ bằng cửa nhỏ nhất trong sách mà vẫn đủ lớn (`lib/bom/openings.ts`), nên mọi size trong khoảng này đều tính được giá.
- Nhập ngoài khoảng: ô đỏ, báo lỗi, size cũ được giữ nguyên.
- Luật đặt cửa vẫn áp dụng. Ví dụ, cửa 3.2 m trên đầu hồi 6 m bị từ chối vì rộng hơn khoảng giữa hai cột.
- Core: `GUEST_ROLLER_CUSTOM` và `guestOpeningSizeAllowed` (`guest.ts`) dùng chung cho `validateGuestDesign`, `addOpening` và `resizeOpening` (`guestOps.ts`). AI Assistant cũng được báo là có thể đặt size tùy chỉnh (`guestAssistant.ts`).
- Cửa sổ và cửa PA vẫn chỉ chọn theo chip.

*Kiểm tra:* typecheck của core, site và api đều qua. 711 test domain của core đều qua. Chạy trên trang bằng `qa/guest-mobile-app/rdcustom.mjs`: mục 2 bị khóa đúng; 2600 × 2400 được áp dụng và check list báo "Nothing to flag"; nhập 7000 bị từ chối; không có lỗi trong console.

![Step 1 mục địa chỉ và roller door Custom](img/guest-mobile-app/step1-address-rd-custom.png)

## Bổ sung 18/12 — Tên "PA door"

Ở mục Doors, dòng chọn số lượng cửa từng ghi "Personal access door 820 mm". Giờ dòng này ghi "PA door", giống tên trên thẻ cửa và trong popover 2D (`OPENING_NAMES` trong `designOps.ts`). Chỉ đổi chữ hiển thị trên trang Guest. Email gửi khách và trang admin vẫn ghi "Personal access door". Kiểm tra bằng `qa/guest-mobile-app/padoor.mjs`, không có lỗi trong console.

![Tên PA door, trước và sau](img/guest-mobile-app/pa-door-name.png)

## Bổ sung 18/12 — Màn hình ngang khi ẩn bảng: nút bên phải bị tràn

**Lỗi:** iPhone 16 nằm ngang (852×393), bấm ẩn bảng thiết kế → hai nút Full screen và Hiện bảng ở góc phải bị cắt mất một phần.

**Nguyên nhân (tái hiện được):**
- Vùng 3D được đặt `width: 100vw`. Ở trình duyệt có thanh cuộn chiếm chỗ (Chrome máy tính, DevTools), `100vw` tính cả thanh cuộn: trang rộng 837 px nhưng vùng 3D rộng 852 px, nên hai nút nằm dưới thanh cuộn.
- Thanh cuộn vẫn còn vì bảng chỉ bị ẩn bằng `visibility`, chiều cao 1863 px của nó vẫn giữ trang cuộn dọc.

**Sửa (`guest.css`, chỉ trong layout màn hình ngang):**
- Vùng 3D dùng `right: 0` thay cho `width: 100vw`.
- Khi ẩn bảng, khung chính bị giới hạn `max-height: 100dvh; overflow: hidden`, nên trang không còn cuộn.

**Kiểm tra** (`qa/guest-mobile-app/rotate.mjs`, có và không có thanh cuộn, có xoay dọc ↔ ngang và Full screen):

| | Trước | Sau |
|---|---|---|
| Chiều cao trang | 1863 px | 393 px |
| Chiều rộng trang | 837 px (bị thanh cuộn chiếm) | 852 px |
| Mép phải nút Hiện bảng | 844 px (khuất) | 844 px (nằm trọn) |

Khi hiện bảng, trang vẫn cuộn như cũ. Không có lỗi trang.

![Màn hình ngang khi ẩn bảng — trước/sau](img/guest-mobile-app/landscape-hidden-sheet.png)

## Bổ sung 18/12 — Mở thẳng Build thì tự ẩn bảng bên phải

**Yêu cầu:** mở trang bằng `/quote?step=design` (tải lại trang, hoặc link được chia sẻ) thì tự ẩn bảng bên phải cho gọn màn hình.

**Sửa (`GuestQuote.tsx`):** sau khi trang đọc xong địa chỉ (`hydrate`), nếu bước được mở là Build thì đặt `sheetHidden = true`.
- Chỉ bố cục điện thoại nằm ngang mới vẽ bảng bên cạnh mô hình; các bố cục khác bỏ qua cờ này.
- Đi tới Build bằng nút Continue thì bảng vẫn hiện như cũ, vì người dùng cần bảng để chỉnh ngay.
- Nút "Show the design panel" ở góc phải vẫn mở lại bảng.

**Kiểm tra** (`qa/guest-mobile-app/firstload.mjs`, 852×393):

| | Trước | Sau |
|---|---|---|
| Đi tới Build bằng Continue | hiện | hiện |
| Mở mới `/quote?step=design` | hiện | **ẩn** |
| Bấm nút mở bảng | — | hiện lại |

Không có lỗi trang. Ô "N · 1 Insight" trong ảnh là huy hiệu của chế độ dev Next.js, không có trên bản chạy thật.

![Mở thẳng Build — trước/sau](img/guest-mobile-app/first-load-sheet-hidden.png)

## Bổ sung 18/12 — Cuộn chuột phóng to sát hơn: giới hạn 1.5 m → 0.3 m

**Yêu cầu:** cuộn chuột phóng to thì bị dừng trước khi tới sát góc nhà; tăng giới hạn phóng to.

**Nguyên nhân:** trên trang Guest, camera không được lại gần điểm tâm xoay dưới 1.5 m (`minDistance` của OrbitControls).

**Sửa:**
- `packages/viewer3d/src/camera.ts`: thêm hằng `CLOSE_ZOOM_MIN = 0.3`.
- `ShedViewer.tsx`: chế độ `closeZoom` (chỉ trang Guest bật) dùng hằng này thay cho 1.5.
- Trình soạn báo giá của đại lý giữ nguyên giới hạn cũ (tối thiểu 4 m, hoặc 35% chiều lớn nhất của nhà nếu lớn hơn).
- Mặt phẳng cắt gần của camera ở chế độ này là 0.05 m, nên ở 0.3 m tường trước mặt vẫn hiện đủ.
- Thêm `window.__sqQaCameraRead()`, chỉ có ở bản dev, để script đọc lại vị trí camera.

**Kiểm tra** (`qa/guest-mobile-app/zoomcorner.mjs`, 1280×800, nhà 6×6 m):
- Đặt tâm xoay vào cột góc nhà, rồi cuộn 120 nấc tại giữa màn hình.

| | Trước | Sau |
|---|---|---|
| Khoảng cách gần nhất tới cột góc | 1.50 m | **0.30 m** |

Không có lỗi trang. Mỗi nấc cuộn vẫn tiến khoảng 5% khoảng cách còn lại, nên càng gần thì càng chậm, giống trước.

![Cuộn chuột vào góc nhà — trước/sau](img/guest-mobile-app/zoom-limit.png)

## Bổ sung 18/12 — Điện thoại xoay ngang: vào bước 2 Build là bảng phải tự ẩn

**Yêu cầu:** ở màn hình điện thoại nằm ngang, mỗi khi vào bước 2 thì bảng bên phải tự ẩn, để mô hình chiếm cả màn hình.

**Trước:** chỉ ẩn khi mở thẳng link `/quote?step=design`. Bấm Continue từ bước 1 sang thì bảng vẫn mở.

**Sửa** (`apps/site/src/app/quote/components/GuestQuote.tsx`):
- Mỗi lần chuyển sang bước 2 (mở link, Continue, bấm tab bước) thì ẩn bảng.
- Đang ở bước 2 thì giữ nguyên lựa chọn của khách. Nút bảng (góc phải) vẫn mở lại được.
- Màn hình dọc và máy tính không đổi, vì chỉ bố cục điện thoại nằm ngang dùng cờ này.

**Kiểm tra** (`qa/guest-mobile-app/firstload.mjs`, 852×393):

| Cách vào bước 2 | Trước | Sau |
|---|---|---|
| Bấm Continue | bảng mở | **ẩn** |
| Mở thẳng link | ẩn | ẩn |
| Bấm nút bảng | — | bảng mở lại |

Không có lỗi trang; typecheck site qua.

![Vào Build trên điện thoại nằm ngang — trước/sau](img/guest-mobile-app/step2-sheet-hidden.png)

## Feedback 4_DUY (19/12) — flashing, tôn tường, No options, gutter, purlin

Nguồn: `4_DUY (2).docx`, các mục 7, 8, 9, 9 (mục 9 thứ hai) và 10. Plan: `docs/plans/guest-feedback-4-duy-2026-12-19.md`.
Bỏ qua 9 ý 2 (tooltip) và 9 ý 3 (toolbar) vì anh đã làm.
Hình học nằm trong `@sq/core/domain/structure3d.ts` (dùng chung), nên 3D của trình soạn báo giá dealer cũng đổi theo.
Ảnh chụp bằng `qa/guest-mobile-app/fb4.mjs` (nhà Garage mặc định 6×6 m, cao 3 m, mái 10°), ghép bằng `fb4-montage.py`.

### 7 + 8 ý 1–2 — Gable flashing và ridge flashing

**Client:** gable flashing chưa khít ở đỉnh; ridge flashing nhích lên 2 mm để phủ gable flashing; gable flashing nhích lên 1 mm để phủ tôn mái; barge kết thúc bằng mép tôn mái.

**Sửa:**
- Ridge cap nâng thêm 2 mm (`RIDGE_CAP_RAISE = 2`).
- Barge cách mặt tôn mái 2 mm thay vì 1 mm (`BARGE_LIFT = FLASHING_GAP + 1`). `FLASHING_GAP` giữ nguyên vì corner trim và gutter cũng dùng nó.
- Đầu dưới barge dừng ở mép tôn mái (`EAVE_SIDE`) thay vì chạy tới mặt ngoài gutter (trước đó dài hơn tôn khoảng 100 mm). Áp dụng cho cả mái hai mái lẫn mái một mái.
- Ở đỉnh, hai barge trước đây cắt vuông nên nhìn sát vẫn thấy khe tam giác. Nay mỗi barge gồm một dải phẳng và một tấm đứng (`-drop`) cắt vát theo mặt phẳng đứng qua đỉnh, nên hai bên gặp nhau khít.

![Đỉnh hồi — trước/sau](img/guest-mobile-app/fb4-ridge.png)

![Góc eave, gable flashing dừng ở mép tôn — trước/sau](img/guest-mobile-app/fb4-eave.png)

### 8 ý 3 — Tôn tường và corner flashing không xuyên qua tôn mái

**Nguyên nhân:** tôn tường và corner trim đều cao tới `shed.height`. Mặt dưới tôn mái ở mặt ngoài tường thấp hơn mức đó (khoảng 25 mm ở mái 10°), nên tôn tường xuyên qua tôn mái.

**Sửa:**
- Core: hàm mới `roofUndersideY(shed, x)` cho cao độ mặt dưới tôn mái tại x.
- Corner trim dừng 1 mm (`FLASHING_GAP`) dưới mặt dưới tôn mái, lấy điểm thấp hơn giữa mặt ngoài và mặt trong của nó.
- `Shed3D.tsx`: thêm `sheetCeiling(shed, side)`. Mép trên tôn tường (cả `RibbedWall` của Guest lẫn tường phẳng) và tôn tam giác đầu hồi (`RibbedGable`) được cắt theo mặt dưới tôn mái, kể cả độ dày 50 mm của tôn tường.
- `walls.ts` (2D) không đổi.

**Kiểm tra** (`npx tsx qa/guest-mobile-app/fb4-clip.ts`): so mọi đỉnh của tôn tường, tôn đầu hồi và corner trim với `roofUndersideY`.

| Mái | Tôn tường/hồi cao nhất so với mặt dưới tôn mái | Corner trim |
|---|---|---|
| Hai mái 5° | 0.00 mm | −5.37 mm |
| Hai mái 10° | 0.00 mm | −9.82 mm |
| Hai mái 22.5° | 0.00 mm | −21.71 mm |
| Một mái 5° | 0.00 mm | −5.37 mm |

Ảnh dưới bên phải (`8b-walltop`) chụp ở chế độ No roof: mép trên tôn tường nay chạy theo độ dốc mái.

![Góc trước-trái nhìn từ dưới lên — trước/sau](img/guest-mobile-app/fb4-corner.png)

**Còn lại:** trình soạn dealer khi không dùng tôn có sóng vẽ tam giác đầu hồi bằng khối `gable-end-*` của core; khối này chưa được cắt.

### 9 ý 1 — "No options" chỉ còn ô trống của cửa

**Sửa:** ở chế độ No options, `Shed3D.tsx` không vẽ cánh cửa, ray và khung cửa (`openingParts`). Lỗ trên tường vẫn giữ. Khung opening trong frame vẫn giữ vì nó là kết cấu.

![No options — trước/sau](img/guest-mobile-app/fb4-nooptions.png)

### 9 (mục thứ hai) — Gutter và downpipe đi theo tường

**Sửa:** thêm `ShellOptions.gutterWith: 'roof' | 'walls'`, mặc định `'roof'`. Viewer dùng `'walls'` khi có chọn chế độ xem; hiện chỉ trang Guest truyền `viewMode`, nên dealer không đổi.
- No wall và Frame: gutter và downpipe ẩn.
- No roof: gutter và downpipe hiện.

![No wall (trên) và No roof (dưới) — trước/sau](img/guest-mobile-app/fb4-gutter.png)

### 10 — Purlin dùng profile top-hat của wall girt, nghiêng theo mái

**Trước:** purlin là hộp vuông 75×75 không xoay.

**Sửa:**
- Purlin dùng đúng tiết diện girt: `topHat(98, 100, 30, 20, 1)`. Đế nằm trên mặt rafter, mũ hướng lên tôn mái, xoay theo độ dốc của từng mái (`PURLIN_DEPTH = GIRT_HAT_DEPTH`).
- Purlin cao 98 mm thay vì 75 mm, nên rafter hạ xuống để vẫn chừa 15 mm (`PURLIN_CLEAR`) dưới tôn mái. Rafter hạ 23 mm (98 − 75) ở mái phẳng. Khoảng trống nay được đo vuông góc với mặt mái, nên theo phương đứng rafter hạ khoảng 24.7 mm ở mái 10°. Cột, knee brace và cột đầu hồi đọc `rafterLines` nên tự theo.
- Eave Cee giữ nguyên vị trí (hàm mới `eaveCeeTop`).

![Frame view ở đầu hồi — trước/sau](img/guest-mobile-app/fb4-purlin.png)

### Kiểm tra chung

- Typecheck core, viewer3d, site và client đều qua. Build core và viewer3d qua.
- Test core: 1294 qua, 16 bỏ qua, 0 lỗi. Test hình học được sửa theo vị trí mới (corner trim dưới mặt tôn, ridge purlin nghiêng, purlin nằm trên rafter); không thêm file test.
- Không có lỗi trang khi chụp ảnh.

## Hỏi đáp

**Ô "Roof sheeting" nằm ở đâu?** Bảng thiết kế bên trái trang Guest, ngay dưới "Wall sheeting"; mặc định Corrugated. Design summary có dòng "Roof sheeting: …".

**Ống PVC sao không trắng?** Lỗi vật liệu kim loại bóng — đã sửa 17/12 (xem trên).

**"Mục 6 — Cao độ girt tường" là gì?** Quy tắc khách đưa: hàng girt 1 ở 200 mm, hàng 2 ở 2 100 mm, sau đó cứ +1 200 mm (đo từ mặt slab tới tim girt). Đã làm 14/12.

**"Cách đỉnh 150" là gì?** Là 2 xà gồ nóc, mỗi bên đỉnh một thanh, tâm cách đỉnh 150 mm (Task 8). Không phải girt đầu hồi.

**Kèo vẽ khối đặc có sai không?** Không sửa: ảnh Quotec khách gửi cũng vẽ kèo đặc. Cột đã vẽ thép C hở (Task 7).

**Giằng gió chữ X đi qua cửa sổ là đúng hay sai?** (hỏi 17/12 — *đã đổi theo khách cùng ngày, xem "Bổ sung 17/12 — Cửa sổ không vào bay có giằng"; phần dưới là câu trả lời lúc đó*)
- **Đúng theo luật đã chốt 02/12** (`docs/bom-later/2026-12-02-bom-bracing-fix.md` Q3): bay có **cửa đi** (cuốn, trượt, PA) thì bỏ/dời giằng; **cửa sổ không tính**. Desktop cũng chỉ bỏ giằng ở cửa cuốn/cửa trượt. Code: `domain/bracingPlan.ts` `isDoor`.
- Giằng là dây dẹt nằm trong mặt phẳng girt, phía trong tôn; cửa sổ nằm ở mặt tôn. Nên trên 3D thấy dây X chạy sau kính, trông như "dính" vào cửa sổ, nhưng hai thứ không chạm nhau.
- Ngoài thực tế: dây giằng đi sau cửa sổ vẫn chịu lực được, nhưng nhìn qua kính thấy dây; nhiều nhà xưởng tránh đặt cửa sổ ở bay có giằng, hoặc dời giằng sang bay khác.
- **Nếu muốn cửa sổ cũng chặn giằng:** đổi luật trong `bracingPlan.ts`. Luật này dùng chung cho **3D và BOM**, nên số cuộn giằng/giá có thể đổi — cần anh duyệt riêng (BOM đang khoá).

| Chế độ Frame | Có tôn |
|---|---|
| ![](img/guest-3d-cad/hoi-dap/giang-cua-so-khung.png) | ![](img/guest-3d-cad/hoi-dap/giang-cua-so-ton.png) |

**End wall có phải chỉ 1 ô có giằng?** (hỏi 17/12) Đúng, mỗi end wall đúng **1 ô**: ô trái trước, có cửa thì ô phải, rồi ô bất kỳ không có cửa (`bracingPlan.ts` `bracedEndCell`). Nhà không có cột giữa end wall thì chia đôi tại đỉnh → 2 ô, chọn 1. Garage 2 bay mặc định (cửa cuốn ở ô trái mặt trước): mặt trước giằng ô 3000–6000, mặt sau ô 0–3000. Ở chế độ Frame nhìn thẳng, X đậm là end wall gần, X mảnh phía sau là end wall **đối diện** nhìn xuyên khung — nên trông như cả 2 ô đều có giằng. Còn **tường bên** nhà 2 bay thì cả 2 bay đều có giằng, vì luật tường bên là bay đầu + bay cuối.

| Nhìn mặt trước (Frame) | Nhìn mặt sau (Frame) |
|---|---|
| ![](img/window-bracing/endwall-2bay-front.png) | ![](img/window-bracing/endwall-2bay-back.png) |
