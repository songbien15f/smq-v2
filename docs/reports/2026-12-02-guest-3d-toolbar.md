# Toolbar 3D trang Guest — báo cáo (02/12)

Kế hoạch: `docs/plans/2026-12-02-guest-3d-toolbar.md`. Phạm vi đã làm đúng: chỉ `apps/site` (trang
Guest), `packages/viewer3d`, một option của `packages/core`, `e2e/guestQuote.spec.ts`,
`scripts/qa-guest-shots.mjs` và `qa/guest-3d-toolbar-2026-12-02/`. **Không commit, không push.**
Dealer (`apps/client`) không sửa một dòng nào.

## Tóm tắt

| Việc | Kết quả |
|---|---|
| 0 — ảnh TRƯỚC | 3 ảnh trong `qa/guest-3d-toolbar-2026-12-02/before/` |
| 1 — core `showCladding` | `structure3d.ts:1530`, `:1568`; core test **1282 passed / 16 skipped**, không sửa test nào |
| 2 — viewer3d | `ViewMode`, `CameraView`, `viewFrameFor`, 5 prop tuỳ chọn của `ShedViewer`, `Shed3D` frame mode, `Dimensions3D`; build + 16 test + typecheck xanh |
| 3 — toolbar Guest | 4 nút + 2 menu, `StageMenu.tsx`, 3 icon mới, CSS; typecheck xanh |
| 4 — kiểm tay | đạt hết 12 ý (bảng dưới); dealer vẫn chạy |
| 5 — test/script | `guestQuote.spec.ts:293-317` và `qa-guest-shots.mjs:136-160` đã đổi sang menu; **5/5 test guest xanh** |
| 6 — ảnh SAU | 14 ảnh trong `qa/guest-3d-toolbar-2026-12-02/after/` |

## Việc 1 — core: tuỳ chọn bỏ tường

`packages/core/src/domain/structure3d.ts`

- `ShellOptions` (`:1522-1546`) thêm `showCladding?: boolean` (`:1530`), JSDoc ghi rõ "defaults to
  true" và rằng lớp tường/phụ kiện cửa là của renderer.
- `structureParts` (`:1568`): `gableEndParts` front/back, `baseTrimParts`, `cornerTrimParts` chỉ được
  thêm khi `options.showCladding !== false`. Mọi phần khác (slab, frame, mullion, purlin/girt, giằng,
  mái/barge/máng khi `showRoof`) giữ nguyên.
- Chú thích đầu hàm cập nhật theo.

Chứng minh bằng dữ liệu (Garage 9 × 6, `frameRows: null` như trang Guest):

| | số part | kind tường còn lại |
|---|---|---|
| `{showRoof:true}` | 101 | gable-end × 2, corner-trim × 8 |
| `{showRoof:false}` | 83 | như trên |
| `{showRoof:false, showCladding:false}` | 73 | **không còn kind nào khớp `gable/trim/corner`** |

Frame giữ `slab`, `column`, `base-plate`, `rafter-*`, `knee-brace`, `infill-column-*` (mullion),
`brace-*`. Purlin/girt không xuất hiện ở trang Guest vì trang không có bảng giá để biết số hàng —
khi dealer truyền `frameRows`, chúng vẫn được thêm như trước.

## Việc 2 — viewer3d

`packages/viewer3d/src/camera.ts`

- `POLAR_EPSILON = 0.02` (`:16`) dùng chung cho `maxPolarAngle` và độ nâng mắt camera.
- `CameraView` (`:38`).
- `viewFrameFor(shed, view, aspect)` (`:112`):
  - `home` trả đúng `cameraFrameFor` (kiểm bằng so sánh JSON, xem dưới).
  - `front/back/left/right`: target là tâm mặt tường ở `peak/2`; khoảng cách = khoảng cách vừa khung
    của mặt (nửa góc nhỏ hơn × `FIT_MARGIN`) + nửa chiều sâu nhà; mắt nâng `distance × tan(0.02)`.
  - `top`: camera trên tâm nhà, lệch `+0.001 m` theo z để `lookAt` có hướng lên; **cộng `peak`** vào
    khoảng cách (xem "Chỗ khác plan").
  - `extent` giữ như `cameraFrameFor`.

`packages/viewer3d/src/ShedViewer.tsx`

- Prop tuỳ chọn mới: `viewMode?` (`:142`), `cameraView = 'home'` (`:149`), `cameraRequest = 0`
  (`:154`), `showDimensions = false` (`:156`), `formatLength` mặc định `9.00 m` (`:158`). Không
  truyền gì thì hành vi y hệt hôm nay (dealer chỉ truyền `showRoof`/`resetView`).
- `frame = viewFrameFor(config, cameraView, aspect)` (`:239`) với dependency là các số của nhà +
  `cameraView` + aspect; `FrameCamera` key = `resetView:cameraRequest:cameraView` (`:338`).
- `maxDistance = max(extent × 4, khoảng cách khung × 1.2)` (`:251`) — nới khi view cần đứng xa hơn
  giới hạn cũ.
- Nhãn Dimensions là lớp DOM của viewer (`:371`), toạ độ do `DimensionLabels` chiếu mỗi frame.

`packages/viewer3d/src/Shed3D.tsx`

- `ViewMode` (`:232`). `mode = viewMode ?? (showRoof ? 'full' : 'no-roof')` (`:290`), nên chỗ gọi cũ
  không đổi.
- `full` như cũ; `no-roof` = `showRoof:false`; `frame` = `showRoof:false` + `showCladding:false`
  (`:302-305`), bỏ luôn khối `walls.map` (tường + phụ kiện cửa, `:339`) và `optionMeshes` (`:408`).

`packages/viewer3d/src/Dimensions3D.tsx` (mới)

- Đường kẻ: drei `<Line>` `lineWidth={2}`, navy `#071832`, gạch đầu mút 300 mm.
- Bốn nhãn: Span/Length/Eave/Ridge (skillion: "High side"), số qua `formatLength` (`metresLabel` của
  Guest khi gọi từ Stage).
- Nhãn là pill trắng chữ navy 12 px, `pointer-events: none`, lớp `z-index: 10` (menu toolbar 40).
- Vị trí nhãn: 900 mm ra ngoài đường; Eave/Ridge nâng lên 0,70/0,62 chiều cao để 4 pill không chồng
  nhau ở góc 3/4 (đo được 4 cặp chồng với 260 mm). `LABEL_GAP` có chú thích và số đo.

## Việc 3 — toolbar Guest

`apps/site/src/app/quote/components/Stage.tsx`

- State: `viewMode` (`:130`), `cameraView` (`:131`), `cameraRequest` (`:133`), `showDims` (`:134`);
  `showRoof`/`resetView` đã bỏ. `goTo()` tăng `cameraRequest`; Reset view đặt `'home'` + tăng.
- Cụm `.g-stage-tools` (`:208`) giữ 4 nút: View mode (`:211`), Elevations (`:221`), Dimensions
  (`:237`, `aria-pressed`), Reset view (`:249`). Ở 2D/cấu hình null cụm ẩn nhưng giữ chỗ.
- Truyền `viewMode`, `cameraView`, `cameraRequest`, `showDimensions`, `formatLength={metresLabel}`
  (`:300-304`).
- Chú thích đầu file mô tả toolbar mới.

`apps/site/src/app/quote/components/StageMenu.tsx` (mới) — menu dùng chung cho View mode
(`menuitemradio`, dấu tích) và Elevations (`menuitem`, không tích). Đủ bàn phím: Enter/Space/ArrowDown
mở + focus mục đang chọn, Up/Down/Home/End, Enter/Space chọn, Esc đóng + trả focus, Tab đóng; bấm ra
ngoài đóng; canh phải khi sát mép; `aria-haspopup`/`aria-expanded`/`aria-controls`; `aria-label` +
`title` để phone icon-only vẫn có tên.

`apps/site/src/app/quote/components/icons.tsx` — thêm `IconLayers`, `IconNoRoof`, `IconFrame`,
`IconElevationFacing(side)`, `IconPlanTop`. Dimensions/Reset dùng `IconRuler`/`IconRestart` có sẵn.

`apps/site/src/app/quote/guest.css` — `.g-stage-menu*` (z-index 40), `.g-stage-tools .g-stage-btn`
(40 px), trạng thái `aria-pressed`, và block `@media (max-width: 479px)` **đặt sau** rule gốc để nút
3D cao 44 px, icon-only. (Đặt trước rule gốc thì nút vẫn 40 px — đo được và đã dời.)

## Chỗ làm khác plan (kèm lý do và số đo)

1. **Nhãn Dimensions không dùng drei `<Html>`.** Plan chỉ định `<Html center>` + `zIndexRange`.
   Làm đúng vậy trước, đo được **4 lỗi React** "Attempted to synchronously unmount a root while React
   was already rendering" mỗi lần nhãn biến mất, và một ngoại lệ thật `removeChild ... is not a child
   of this node` khi chuyển tab. `Html` dựng một React root riêng cho mỗi nhãn và unmount nó trong
   layout-effect, cùng lúc R3F dỡ DOM canvas. Vì "console không có lỗi mới" là tiêu chí của chính
   plan, nhãn được chiếu ra DOM của viewer (`DimensionLabels` + `ShedViewer`), cùng pill, cùng vị
   trí; đường kẻ vẫn là drei `<Line>`. Sau khi đổi: không còn lỗi/warning mới trong 6 giai đoạn đo
   (boot, bật/tắt Dimensions, 2D↔3D, resize 390, mở menu).
2. **`top` cộng thêm chiều cao đỉnh.** Khoảng cách chỉ theo mặt bằng làm ridge 3,79 m chiếu ra NDC
   y = 1,52 — ra ngoài màn hình. Cộng `peak` (đo lại: ridge 0,893, mép trước/sau ±0,715).
3. **`LABEL_GAP` 900 mm và Eave/Ridge nâng cao.** 260 mm làm 4 nhãn chồng nhau ở góc 3/4 (đo được 0
   cặp chồng sau khi sửa).
4. **Phone: icon-only** (plan cho phép nếu quá 2 dòng). Nút 3D 44×44, `aria-label` + `title` đầy đủ.
5. **Viết mới `StageMenu`**: trong `apps/site` không có menu/popover dùng lại được — design check là
   popover `role="dialog"` có link, địa chỉ là combobox; cả hai không có `menuitem`.
6. **`maxDistance`** = `max(extent × 4, khoảng cách × 1.2)` thay cho `extent × 4`. Với home hiện tại
   không đổi (đo: 19,62 m < 36 m cho nhà 9 × 6).

## Việc 4 — kết quả từng ý

| Ý | Kết quả | Bằng chứng |
|---|---|---|
| Frame: không tường/mái/cửa/trim; còn sàn, cột, kèo, mullion, giằng | **đạt** | 73 part, 0 kind tường; ảnh 5, 13; khác 14,88 % pixel vùng 3D so với No roof |
| No roof giống Hide roof cũ; Full như ban đầu | **đạt** | ảnh 1, 2; canvas trước/sau khớp 0,00–0,29 % |
| Front/Left/Back/Right nhìn đúng tường Guest | **đạt** | chiếu cửa: cửa tường Left ở (0, −0,225) trong view Left; cửa Front ở (0, −0,263) trong view Front; ảnh 7–10 |
| Plan (top): Front ở cạnh trên, +x sang phải | **đạt** | frontCentre NDC y = +0,715, back −0,715; left x = −0,369, right +0,369; ảnh 11 |
| Sau mỗi lần chọn vẫn xoay/zoom; bấm lại cùng mặt sau khi xoay thì về lại | **đạt** | `cameraRequest` tăng mỗi lần chọn; key gồm cả request; 5 lần chọn trong probe đều đóng menu và vẽ lại |
| Span 9 → 12 khi ở Front: camera nhắm lại, nhà vẫn lọt khung | **đạt** | NDC lớn nhất 0,675 × 0,460 (span 12) và 0,624 × 0,530 (span 9); khoảng cách 12,15 m so với 9,87 m |
| Dimensions: 4 nhãn đúng số, xoay thì đi theo, menu nằm trên, tắt thì mất | **đạt** | "Span 9.0 m / Length 6.0 m / Eave 3.0 m / Ridge 3.79 m"; nhãn dời khi xoay; menu z 40 > lớp nhãn 10; ảnh 12, 13 |
| Reset view: về 3/4, giữ view mode + dimensions | **đạt** | sau Reset: Dimensions `aria-pressed="true"`, menu vẫn tick Full |
| Sang 2D: 4 nút ẩn, hàng không nhảy; quay lại còn nguyên | **đạt** | `.g-stage-tools-off`; chiều cao tab hàng 48 px trước/sau; về 3D: Full + Dimensions bật |
| Bàn phím | **đạt** | ArrowDown mở, focus "Full" (`aria-checked=true`); ↓ → "No roof"; Esc → focus "View mode", menu đóng |
| 390×844: không tràn ngang, menu trong màn, kéo vẫn xoay | **đạt** | `overflowX = 0`; nút 44×44/65×44; menu rect 80,278,180,130 trong viewport; canvas nhận pointer (elementFromPoint = CANVAS) |
| Console không lỗi mới | **đạt** | còn đúng cảnh báo cũ của three/drei và 401 của `/auth/session` (khách chưa đăng nhập) |
| Dealer không đổi | **đạt** | 3061: quote `bd2a7e48…/edit` → 3D: công tắc "Roof" `aria-pressed` true → false sau khi bấm, có "Reset view"; không lỗi mới |

## Việc 5 — test và script

- `e2e/guestQuote.spec.ts:293-317`: bỏ đoạn "Hide roof"; mở View mode, khẳng định menu
  `aria-expanded`, `Full` đang `aria-checked`, chọn `No roof`, so hai ảnh khác nhau như cũ; mở lại
  kiểm `No roof` được tick và nút không đổi tên.
- `scripts/qa-guest-shots.mjs:136-160`: `showRoof()` đọc `menuitemradio[aria-checked=true]`, chọn
  qua menu, kiểm lại trạng thái sau khi chọn.
- Chạy: `pnpm exec playwright test e2e/guestQuote.spec.ts --project=guest` → **5 passed (22,8 s)**,
  gồm test 3D mới và test phone 390.
- Lưu ý: lần chạy `pnpm test:e2e -- e2e/guestQuote.spec.ts` đầu tiên chạy **toàn bộ** suite; 24 test
  dealer hỏng vì tôi vừa `seats:release --all` (phiên trong `e2e/.auth` bị thu hồi) — không liên quan
  thay đổi này, và không dùng để kết luận. Project guest chạy riêng xanh 5/5.

## Ảnh trước | sau (3 cặp)

Ảnh trước chụp bằng code cũ (Hide roof + Reset view), ảnh sau cùng thiết kế Garage 9 × 6, gable 10°,
một cửa cuốn ở tường Front, Places bị chặn như e2e.

**1 — toolbar, 1440 × 900**

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-3d-toolbar-2026-12-02/before/1-toolbar-1440.png" width="420"> | <img src="../../qa/guest-3d-toolbar-2026-12-02/after/1-toolbar-1440.png" width="420"> |

**2 — No roof (trước: bấm Hide roof)**

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-3d-toolbar-2026-12-02/before/2-no-roof-1440.png" width="420"> | <img src="../../qa/guest-3d-toolbar-2026-12-02/after/2-no-roof-1440.png" width="420"> |

**3 — toolbar, 390 × 844**

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-3d-toolbar-2026-12-02/before/3-toolbar-390.png" width="180"> | <img src="../../qa/guest-3d-toolbar-2026-12-02/after/3-toolbar-390.png" width="180"> |

Đo trên cặp 1: dải toolbar khác 30,07 % pixel, vùng mô hình khác 0,29 % — đúng là chỉ toolbar đổi.
Cặp 2: toolbar 25,46 %, mô hình 0,00 %.

## Ảnh sau còn lại

| Ảnh | Mô tả |
|---|---|
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/4-viewmode-menu-1440.png" width="420"> | Menu View mode mở: Full (tick) · No roof · Frame |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/5-frame-1440.png" width="420"> | Frame: chỉ còn sàn, cột, kèo, mullion, giằng |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/6-elevations-menu-1440.png" width="420"> | Menu Elevations mở: Front · Left · Back · Right · Plan (top) |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/7-front-1440.png" width="420"> | Front — nhìn thẳng vào tường front (z = 0) |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/8-left-1440.png" width="420"> | Left — nhìn thẳng vào tường left (x = 0) |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/9-back-1440.png" width="420"> | Back — nhìn thẳng vào tường back (z = length) |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/10-right-1440.png" width="420"> | Right — nhìn thẳng vào tường right (x = span) |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/11-plan-top-1440.png" width="420"> | Plan (top) — tường Front ở cạnh trên, +x sang phải |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/12-dimensions-1440.png" width="420"> | Dimensions ở góc 3/4: Span 9.0 m · Length 6.0 m · Eave 3.0 m · Ridge 3.79 m |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/13-dimensions-frame-1440.png" width="420"> | Dimensions + Frame |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/14-menu-390.png" width="180"> | Menu View mode trên phone, nằm trong màn hình |

Ảnh chụp `fullPage`, nên chiều cao ảnh 1440 là 1042 px và 390 là 1095 px (trang dài hơn màn hình).

## Lệnh đã chạy

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @sq/core test` | 85 file pass / 1 skip; **1282 test pass / 16 skip** |
| `pnpm --filter @sq/viewer3d test` | 16/16 pass (`cameraFrame.test.ts`, không sửa) |
| `pnpm --filter @sq/viewer3d typecheck` | xanh |
| `pnpm typecheck` (toàn repo) | 14/14 task xanh |
| `pnpm --filter @sq/site-app typecheck` | xanh |
| `pnpm exec playwright test e2e/guestQuote.spec.ts --project=guest` | **5 passed** |
| `pnpm --filter @sq/site-app build` | xem mục dưới (chạy sau báo cáo) |

## Chỗ plan chưa nói, đã chọn

- **Đơn vị nhãn**: dùng `metresLabel` của Guest như plan yêu cầu, nên hiện "9.0 m" chứ không phải
  "9.00 m" như ví dụ trong plan; số và đơn vị đúng, chỉ khác cách viết của trang.
- **`showRoof` vẫn còn trong `ShedViewer`/`Shed3D`** đúng nghĩa "giữ cho chỗ gọi khác"; Guest không
  dùng nữa.
- **Nhãn Dimensions ở view Plan** nằm ngoài footprint (theo 800 mm), nên ở 390 có thể bị lớp
  `overflow: hidden` cắt bớt nếu nhà quá rộng; plan không yêu cầu Dimensions trên phone, và nút vẫn
  bật/tắt được. Ghi lại để lần sau xử lý nếu khách dùng.

## Sửa sau nghiệm thu (03/12)

Ba điểm sửa sau khi nghiệm thu, ảnh mới trong `qa/guest-3d-toolbar-2026-12-02/after-fix/`.

### Sửa 1 — Dimensions về phía camera mặc định

`packages/viewer3d/src/Dimensions3D.tsx`

- Chú thích đầu file (`:6-19`) mô tả vị trí mới và lý do: camera `home` đứng ở `+x, +z`, nên nó nhìn
  tường **Back** (`z = length`) và **Right** (`x = span`); dimensions cũ nằm ở Front/Left, sau nhà.
- `GROUND_Y = 20` mm (`:56`): mọi đường nằm trên mặt đất nâng lên 20 mm.
- Đường kẻ (`:126-139`):
  - Span: `[0 … span]` tại `z = length + OFFSET`.
  - Length: `[0 … length]` tại `x = span + OFFSET`.
  - Eave: đứng ở góc **Back-Left** (`x = −OFFSET`, `z = length + OFFSET`), từ 20 mm lên `height`.
  - Ridge: đứng giữa tường Back (`x = span/2`, `z = length + OFFSET`), từ 20 mm lên `peak`.
  - Skillion: đường "High side" ở góc **Back-Right** (`x = span + OFFSET`, `z = length + OFFSET`).
- Nhãn (`:117-137`): Span ở `z = backZ + 900`, Length ở `x = rightX + 900`, Eave ở
  `x = −OFFSET − 900`, Ridge ở `x = peakX + 900`; `LABEL_GAP = 900` (`:66`) có chú thích số đo.
  Nhãn Ridge hạ xuống `peak × 0.22` (`:137`) vì ở giữa chiều cao nó rơi lên mặt mái (đo: y ≈ 378
  trong khi mép mái tại x đó ≈ 324).

Đo ở 1440 × 900, `getBoundingClientRect` của 4 pill (toạ độ viewport):

| Trường hợp | Span | Length | Eave | Ridge / High side | Chồng nhau |
|---|---|---|---|---|---|
| Home + Full, 9 × 6 | 498,665 (85×23) | 923,707 (95×23) | 350,432 (83×23) | 558,632 (96×23) | **0 cặp** |
| Home + Frame | như trên | như trên | như trên | như trên | **0 cặp** |
| Span 12 × 6 | 528,636 (93×23) | 933,703 (95×23) | 376,428 (83×23) | 580,606 (96×23) | **0 cặp** |
| Skillion, 9 × 6 | 498,665 | 923,707 | 350,432 | **778,795 "High side 4.59 m"** | **0 cặp** |

Kiểm thêm bằng toán/pixel (không nhìn ảnh):

- Chiếu 4 đường với chính camera `home`: quét 39 điểm mỗi đường, tìm pixel navy trong bán kính 3 px —
  **span 38/39, length 39/39, eave 39/39, ridge 38/39**; một đường đối chứng trên mái: 0/39. Tức cả
  4 đường đều vẽ ra và nhìn thấy.
- Pill so với đa giác mái (chiếu 4 góc mái): **0/1955 … 0/2691 pixel** của mỗi pill nằm trên mái ở cả
  4 trường hợp — nhãn nằm ngoài silhouette, không đè lên mái.

### Sửa 2 — StageMenu không lật phía mỗi lần mở

`apps/site/src/app/quote/components/StageMenu.tsx:110`

- `measure()` đổi từ `menu.right > window.innerWidth − 8` sang
  `button.left + menu.width > window.innerWidth − 8`. Phép cũ đọc chính mép của menu đang canh phải
  (luôn nằm trong màn hình), nên lần mở sau nó tưởng "vừa" và lật về trái — menu đổi phía mỗi lần bấm.
  Phép mới không phụ thuộc `align` hiện tại.

Đo ở 320 × 700, mở **Elevations 3 lần liên tiếp**: cùng `left = 24`, `right = 204`, cả 3 lần
`inside = true` (menu canh phải vì `139 + 180 > 312`). Kiểm thêm 320/360/390/430/479/520/700: mỗi
chiều rộng mở 3 lần, class và `left` **không đổi** giữa các lần, và menu luôn nằm trong màn hình.

### Sửa 3 — chú thích CSS

`apps/site/src/app/quote/guest.css:3097-3102` — bỏ câu "whose `zIndexRange` stops at 20"; nay ghi
đúng: lớp nhãn Dimensions là `z-index: 10` (lớp DOM thường của `ShedViewer`, không phải drei `Html`),
menu là `z-index: 40`, và menu lật phải khi "button + chiều rộng menu" vượt màn hình.

### Ảnh trước | sau — 12 và 13

Trước là `after/` (bản 02/12), sau là `after-fix/` (bản 03/12), cùng thiết kế 9 × 6, camera home.

**12 — Dimensions ở home**

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/12-dimensions-1440.png" width="420"> | <img src="../../qa/guest-3d-toolbar-2026-12-02/after-fix/12-dimensions-1440.png" width="420"> |

**13 — Dimensions + Frame**

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after/13-dimensions-frame-1440.png" width="420"> | <img src="../../qa/guest-3d-toolbar-2026-12-02/after-fix/13-dimensions-frame-1440.png" width="420"> |

### Ảnh kiểm thêm

| Ảnh | Mô tả |
|---|---|
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after-fix/16-dimensions-span12-1440.png" width="420"> | Span 12 × 6: nhãn "Span 12.0 m", "Ridge 4.06 m", 4 pill không chồng |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after-fix/17-dimensions-skillion-1440.png" width="420"> | Skillion: "High side 4.59 m" ở góc Back-Right |
| <img src="../../qa/guest-3d-toolbar-2026-12-02/after-fix/15-menu-elevations-320.png" width="180"> | Menu Elevations ở 320 × 700, lần mở đầu, nằm trọn trong màn hình |

### Lệnh và kết quả

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @sq/viewer3d build` | xanh |
| `pnpm --filter @sq/viewer3d typecheck` | xanh |
| `pnpm --filter @sq/viewer3d test` | **16/16 passed** |
| `pnpm --filter @sq/site-app typecheck` | xanh |
| `pnpm exec playwright test e2e/guestQuote.spec.ts --project=guest` | **5 passed** (22,8 s) |

Lần chạy ngay sau khi build lại `@sq/viewer3d` có 1 test phone hỏng khi chờ nút Garage (trang trắng
lúc dev server biên dịch lại); chạy lại khi server đã nóng: 5/5 xanh, và test phone chạy riêng cũng
xanh. Không phải lỗi sản phẩm.

### Chỗ khác plan (nhỏ)

- Nhãn Ridge không đặt ở giữa đường mà ở 22 % chiều cao đỉnh. Plan chỉ nói "đặt lại vị trí nhãn …
  để 4 pill không chồng nhau"; đo cho thấy giữa đường thì pill nằm trên mặt mái, 22 % thì ở cạnh nửa
  dưới của đường và dưới mái.
- `GROUND_Y = 20` áp cho cả điểm đầu của đường đứng Eave/Ridge, không chỉ đường ngang — cùng lý do
  z-fight, và chênh 20 mm không nhìn ra ở tỉ lệ trang.
