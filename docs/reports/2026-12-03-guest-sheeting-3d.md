# Guest 3D — tôn vách có sóng thật, chọn loại tôn, zoom gần (03/12)

Trang Guest `/quote` (`apps/site`, localhost:3063). Làm tuần tự A → B → C. Dealer (`apps/client`) và
admin không đổi; mọi đường vẽ mới trong `@sq/viewer3d` nằm sau hai prop mặc định tắt (`ribbedWalls`,
`closeZoom`), chỉ `Stage.tsx` của Guest bật. Không commit, không push.

Lưu ý về ảnh: phiên này **không xem được ảnh** (provider từ chối image input), nên “chiều gân” và mức
giống ảnh mẫu được kiểm bằng số đo pixel/geometry dưới đây; ảnh vẫn được chụp đủ để người nghiệm thu
xem bằng mắt.

## A. Chọn loại tôn vách (mặc định Trimdek)

- `packages/contracts/src/guest.ts:67-68`: `guestWallProfileSchema = z.enum(['trimdek','corro','lo-rib','tl-5'])`,
  type `GuestWallProfile`.
- `packages/contracts/src/guest.ts:115`: `wallProfile` **optional** trong `guestBuildingSpecSchema`
  (“Recorded for the estimator and drawn in 3D; never priced”). Draft/`design_json` cũ vẫn parse.
  Assertion `_GuestBuildingSpecAgreesWithCore` vẫn xanh vì core có cùng field optional.
- `packages/core/src/domain/guest.ts`: type `GuestWallProfile` (`:73`), `GuestBuildingSpec.wallProfile?`
  (`:86`), `guestDesignFromType` đặt `'trimdek'` (`:528`), `upgradeGuestDesign` giữ nếu thuộc 4 giá trị
  ngược lại `'trimdek'` (`:695`; v1 `:729`), `configFromGuestDesign` map sang tên engine
  (`PROFILE_NAME`, `:567`; dùng ở `:623`). `roofProfile` vẫn của preset.
- `apps/site/src/app/quote/components/ControlAccordion.tsx:245-252`: nhóm chip **Wall sheeting**
  (`id="g-wall-profile"`) cạnh Cladding: Trimdek · Corrugated · Lo-Rib · TL-5, hint
  “Drawn for the look — your dealer confirms the profile they supply.”
- `apps/site/src/app/quote/summary.ts:184`: hàng “Base & cladding” thêm “Wall sheeting: …”; SendPanel
  dùng chung `summaryRows` nên phần gửi đi tự có.
- Kiểm: design cũ (không có field) → chip **Trimdek**, không lỗi console; chọn **Corrugated** → lưu
  `wallProfile: "corro"`, F5 (seed lại đúng dữ liệu đã lưu) → chip **Corrugated**.
- Không thêm op cho trợ lý AI (để sau, đúng plan).

## B. Gân tôn bằng geometry (chỉ Guest)

- `packages/viewer3d/src/ribSection.ts` (mới): mặt cắt theo profile — bước sóng **thật** từ
  `sheetRibProfile` (Trimdek 190.5, Lo-Rib 204.25, TL-5 152.4, Corro 76.2 mm); độ sâu 29/27/24/16 mm và
  flank 0.55 × depth là **tỷ lệ vẽ** (ghi `docs/KNOWN-DEVIATIONS.md` dòng mới #79). Trimdek trapezoid
  pan ≈ 60 %; Corro sine 12 mẫu/bước. `ribQuads` cắt mặt tường theo điểm gãy + cạnh lỗ, trừ lỗ, trả quad
  `[u,v]` (đã sửa lỗi trục p/q bị hoán cho gân ngang trước khi chụp).
- `packages/viewer3d/src/ribGeometry.ts` (mới): dựng tam giác, normal phẳng cho trapezoid, normal giải
  tích cho sine; `z = depth − ribDepthAt(...)` → **crest ở z = 0 (mặt ngoài), pan lùi vào trong**.
- `packages/viewer3d/src/Shed3D.tsx`: prop `ribbedWalls` (`:243`, `:279`); wall sheet thay
  `extrudeGeometry` bằng `RibbedWall` (`:361`, `:498`) — bỏ `map`/`bumpMap`; gable end (`gable-end-*`)
  được bỏ khỏi shell map và vẽ `RibbedGable` (`:436`, `:545`) trong **khung local của tường** (đầu hồi
  sau dùng gốc + nửa vòng của tường sau) để gân và cạnh cao skillion thẳng hàng; horizontal cladding
  dùng `axis 'y'` và bỏ hộp option `horizontal_cladding` của tường đó. Mái, texture mái, phụ kiện cửa
  giữ nguyên.
- `packages/viewer3d/src/ShedViewer.tsx:207`, `Guest Stage.tsx:306`: bật `ribbedWalls`; dealer không
  truyền → mặc định false → code cũ.
- Tự kiểm mesher (`qa/guest-sheeting-3d-2026-12-03/check-mesher.mjs`, chạy từ package viewer3d):

```
wall x: quads=191 area=19260000.0 want=19260000 err=0.0000% quads-in-hole=0
wall y: quads=103 area=19260000.0 want=19260000 err=0.0000% quads-in-hole=0
gable x: quads=189 area=3567342.8 want=3568500.0 err=0.0324%
gable y: quads=17 area=3568500.0 want=3568500.0 err=0.0000%
```

- Chiều gân (kiểm bằng số, vì không xem được ảnh): với tường 9 × 3 m Trimdek, `ribGeometry` cho
  `crestZ = 0` tại `u ≈ 174.6` và `panZ = 29` tại `u = 0`; tường trước có `rotation 0`, local `+z` là
  **vào trong nhà**, nên crest nằm trên mặt ngoài và pan lùi vào trong. Ba tường còn lại có transform
  riêng cũng map `+z` vào trong. Nếu ngược dấu, crest sẽ chìm và mép trên không răng cưa.
- Đo bước sóng trên `after/2-front-straight.png`: tường 9 m chiếm x ≈ 263–1126 (**864 px**); lấy dải
  x 270–680, hàng 280–420, high-pass rồi tự tương quan → đỉnh **18 px** ⇒ 18 × 9000/864 =
  **187.5 mm** (lệch 1.6 % so với 190.5, trong ±5 %). Cùng phép đo trên ảnh trước cho 7 px ≈ 72.9 mm —
  đúng bước Corro cũ, nên phép đo phân biệt được. Corro sau cũng 7 px ≈ 72.9 mm (76.2, −4.3 %).

### Ảnh so với mẫu khách

| Trước | Sau | Mẫu khách |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/before/2-front-straight.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/2-front-straight.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/7.png" width="260"> |

| Trước | Sau | Mẫu khách |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/before/3-acute-side.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/3-acute-side.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/11.png" width="260"> |

| Trước (no roof) | Sau (no roof) | Mẫu khách |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/before/5-noroof-top-down.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/5-noroof-top-down.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/9.webp" width="260"> <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/10.webp" width="260"> |

| Trước (cận cảnh) | Sau (cận cảnh) | Mẫu khách |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/before/4-closeup-corner.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/4-closeup-corner.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/8.webp" width="260"> |

| Trước (mép trên) | Sau (mép trên) | Mẫu khách |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/before/6-wall-top-edge.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/6-wall-top-edge.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/8.webp" width="260"> |

### Số tam giác

Đếm hình học **vách + hai đầu hồi** của cùng một nhà 9 × 6 m (Trimdek) — phần còn lại của scene không đổi:

| | Tam giác |
|---|---|
| Trước (4 tường extrude 50 mm + 2 lăng trụ tam giác) | **80** |
| Sau (1 008 quad gân × 2) | **2 016** |

Tổng tam giác cả scene qua `renderer.info` không lấy được trong phiên này (không có hook renderer và
không muốn thêm API chỉ để đo); phần chênh lệch scene chính là delta trên.

## C. Zoom gần 1.5 m, camera không xuống dưới đất

- `packages/viewer3d/src/ShedViewer.tsx`: prop `closeZoom` (`:212`), `minDistance = 1.5` khi bật
  (`:443`), `zoomToCursor` (`:445`), `camera near = 0.05` (`:366`), `onChange` clamp
  `target.y ≥ 0`, `camera.position.y ≥ 0.3` (`:288`). Dealer/`closeZoom=false` giữ nguyên giới hạn cũ.
- `Guest Stage.tsx:307`: bật `closeZoom`.
- Ảnh: `after/7-closeup-1m5.png` (lăn chuột tới sát tường) và `after/8-from-below.png` (mắt 0.35 m,
  nhìn lên mép mái). Trước: hai ảnh này **n/a** (chưa có close zoom / không chụp trước khi sửa).

## D. Ảnh, dealer

- `qa/guest-sheeting-3d-2026-12-03/before/`: 6 ảnh (1-home … 6-wall-top-edge) chụp **trước khi sửa**.
- `.../after/`: 12 ảnh — 6 ảnh cũ cùng camera + `7-closeup-1m5`, `8-from-below`,
  `9-horizontal-cladding`, `10-corro`, `11-lo-rib`, `12-tl-5`. Ảnh 7 và 10–12 **n/a ở bước trước**
  (chưa có close zoom / chưa có chip loại tôn); 8 và 9 lẽ ra chụp được trước nhưng đã không chụp — ghi
  nhận là thiếu sót của đợt này, không ảnh hưởng kết luận.
- Dealer: `dealer-before.png` và `dealer-after.png` (cùng quote `E2ESHEDS`, cùng camera mặc định).

| Dealer trước | Dealer sau |
|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/dealer-before.png" width="320"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/dealer-after.png" width="320"> |

Đo pixel: **0 / 1 296 000 pixel khác** (ngưỡng 8 mỗi kênh) — 0.0000 %.

- Ảnh profile (sau):

| Corro | Lo-Rib | TL-5 |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/10-corro.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/11-lo-rib.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/12-tl-5.png" width="260"> |

| Horizontal cladding | Close 1.5 m | From below |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/9-horizontal-cladding.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/7-closeup-1m5.png" width="260"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after/8-from-below.png" width="260"> |

## Một lỗi tìm thấy và sửa trong đợt này

`frameloop="demand"` + thay đổi View mode: canvas **không vẽ lại** ngay (Full → No roof giữ nguyên
ảnh cho tới khi mở menu lần nữa). E2E `the 3D tab is the default` bắt được. Đã thêm
`InvalidateOnViewChange` trong `ShedViewer` (`:140`, `:433`) — một `invalidate()` khi token
`viewMode/showRoof/ribbedWalls/closeZoom` đổi. Guest e2e sau đó 5/5.

## E. Kết quả lệnh

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @sq/contracts build` | xanh |
| `pnpm build:inc` | xanh |
| `pnpm --filter @sq/viewer3d build` | xanh |
| `pnpm --filter @sq/viewer3d typecheck` | xanh |
| `pnpm --filter @sq/viewer3d test` | **16/16** |
| `pnpm --filter @sq/core test` | **1284 pass / 16 skip** |
| `pnpm --filter @sq/site-app typecheck` | xanh |
| `pnpm --filter @sq/site-app test` | **10/10** |
| `pnpm --filter @sq/site-app build` | xanh (6 route) |
| `pnpm --filter @sq/api typecheck` | xanh |
| `TEST_DATABASE_URL=postgres://…/smartquote_test pnpm --filter @sq/api test` | **42 file / 444 test pass** (URL lấy từ `.env.example`, không đọc `.env`) |
| `pnpm test:e2e` | **32 passed / 23 failed**. **Guest 5/5 pass** (assistant, 3D default, send, phone). 23 test dealer (`chrome`: stepOne/legacyImport/smoke) hỏng vì locator trùng/fixture cũ — cùng bộ 23 test đã hỏng trước đợt này (lần chạy cuối đợt polish cũng 32/23), không có test Guest nào hỏng |
| `git status --short apps/client` | **rỗng** |
| `node check-mesher.mjs` | xem mục B (0.0000 % / 0.0324 %) |

Mesher, đo pitch và console `/quote` đã nêu trên; console chỉ có 401/503 (chưa đăng nhập + Places stub)
và cảnh báo three/drei sẵn có, không có lỗi mới.

## Việc để sau

- Op cho trợ lý AI chọn loại tôn (`apps/api/src/lib/ai/schemas.ts`).
- Mái có gân thật (đợt này mái giữ texture đúng plan).
- Hiển thị loại tôn đã chọn trong admin/estimator (hiện chỉ trong design JSON và summary của khách).
- Đo `renderer.info` tổng scene (cần hook dev riêng) nếu muốn con số tổng thay cho delta hình học.

## File đã sửa

- `packages/contracts/src/guest.ts`, `packages/core/src/domain/guest.ts`
- `apps/site/src/app/quote/components/ControlAccordion.tsx`, `apps/site/src/app/quote/summary.ts`,
  `apps/site/src/app/quote/components/Stage.tsx`
- `packages/viewer3d/src/ribSection.ts` (mới), `ribGeometry.ts` (mới), `Shed3D.tsx`,
  `ShedViewer.tsx`, `index.ts`
- `docs/KNOWN-DEVIATIONS.md` (dòng #79), `docs/smartquote-quote-editor-reference.md` (đoạn tôn vách)
- `docs/reports/2026-12-03-guest-sheeting-3d.md`, `qa/guest-sheeting-3d-2026-12-03/`

## Chỉnh độ tương phản (03/12, tiếp)

Chỉ đổi vật liệu của `RibbedWall` / `RibbedGable`; đèn, environment, tone mapping, mái, khung, cửa,
hình học gân và đường vẽ cũ không đổi. Vật liệu gom về **một** hằng.

### Số vật liệu

`packages/viewer3d/src/Shed3D.tsx:495-505`:

```
cũ (tấm phẳng, và vẫn dùng cho tấm phẳng): roughness 0.5, metalness 0.35, envMapIntensity 1.1
mới (RIBBED_WALL_MATERIAL, dùng ở :540 RibbedWall và :587 RibbedGable):
                                          roughness 0.6, metalness 0.9,  envMapIntensity 0.4
```

Comment ngay trên hằng giải thích: tấm phẳng có normal không đổi nên phản chiếu environment trắng
không hại; gân thật thì environment lấp mặt khuất và làm pan chói. Giữ nguyên `color={config.colors.wall}`.

Đã thử (đo bằng `measure.py`, mỗi lần build + `capture --early`):

| roughness / metalness / env | front mean (p10/p90) | acute p90 | close p90 | home sunny / spread |
|---|---|---|---|---|
| 0.65 / 0.12 / 0.45 | 190.3 (0.984) | 221.1 | 220.0 | 226.9 / 6.2 |
| 0.60 / 0.35 / 0.15 | 184.6 (0.984) | 220.0 | 216.0 | 220.6 / 6.9 |
| 0.85 / 0.55 / 0.10 | 176.4 (0.972) | 215.0 | 213.0 | 219.8 / 8.0 |
| 0.60 / 0.90 / 0.40 | **167.5 (0.976)** | 217.0 | **203.1** | **187.9 / 4.6** |
| 0.72 / 0.90 / 0.30 | 168.6 (0.965) | 214.1 | 207.1 | 198.0 / 7.4 |
| 0.80 / 0.90 / 0.25 | 166.0 (0.959) | 213.0 | 208.0 | 206.4 / 9.8 |
| 0.68 / 0.95 / 0.30 | 167.2 (0.971) | 215.1 | 206.0 | 189.5 / 5.8 |
| 0.75 / 0.95 / 0.28 | 165.9 (0.959) | 213.0 | 207.0 | 197.9 / 8.3 |

Bộ chọn cuối là **0.6 / 0.9 / 0.4**: nó đạt nhiều chỉ tiêu nhất (front mean, close p90, sunny) và không
làm Corro/Lo-Rib/TL-5 tệ đi. Giảm metalness như gợi ý của plan (0.1–0.2) **làm sáng thêm** vì diffuse
tăng dưới hai đèn cố định; nên phải đi ngược hướng đó.

`flatShading` không dùng: `ribGeometry` đã gán normal phẳng cho trapezoid (mỗi quad một mặt), bật cờ
không đổi pixel.

### Đo trước / sau / mẫu (xám 0–255, `measure.py`)

| Vùng | after/ (trước) | after-contrast/ (sau) | Mẫu |
|---|---|---|---|
| 2-front-straight y300 x280–680 | mean 183.0, p10/p90 **0.989** | mean **167.5**, p10/p90 **0.976** | 7.png: 178, 0.842 |
| 3-acute-side y350 x660–1040 | mean 199.5, p90 **220**, p10/p90 0.805 | mean 186.1, p90 **217**, p10/p90 **0.710** | 11.png sunny: 178, p90 180 |
| 4-closeup-corner y350 x230–640 | mean 193.4, p90 **213**, p10/p90 0.826 | mean 172.3, p90 **203.1**, p10/p90 **0.714** | 11.png shaded: 137, p90 144 |
| 1-home tường back (581,388) / right (875,424) | 219.9 / 213.0, chênh **6.9** | **187.9 / 183.3**, chênh **4.6** | 11.png: 178 / 137, chênh ~40 |
| 9-horizontal | 205.0, p90 215 | 201.7, p90 218 | — |
| 10 Corro / 11 Lo-Rib / 12 TL-5 | 76.0 / 76.0 / 76.1, p90 ~182 | **70.0 / 71.5 / 71.7**, p90 160–163 | — |
| 13 Monument | (chưa có) | mean 44.9, p10 16, p90 **86**, p10/p90 0.186 | — |

### Đạt / hụt

- **Đạt:** front mean 155–190 (167.5); close p90 ≤205 (203.1) và tỉ lệ ≤0.85 (0.714); acute tỉ lệ ≤0.85
  (0.710); tường được nắng ≤195 (187.9); shot 9–12 không tệ đi (tối hơn, p90 Corro/Lo-Rib/TL-5 giảm);
  Monument không đen kịt (p90 86, tỉ lệ 0.186 — gân đọc được, dù tổng thể tối).
- **Hụt:** `2-front-straight` p10/p90 **0.976** vs ≤0.92 — khi nhìn thẳng, pan và crest cùng normal nên
  chỉ 1/6 bước (flank) có hướng khác; không có AO thì không tạo được sọc mạnh như ảnh mẫu (0.842).
  `3-acute-side` p90 **217** vs ≤205 — phần chói còn lại là specular của key light trên flank; tăng
  roughness làm p90 giảm nhưng kéo mean/sunny lên (xem bảng thử) nên phải chọn điểm cân bằng.
  `1-home` chênh **4.6** vs ≥15 — camera home đứng cùng phía (+x,+z) với key light, nên **cả hai tường
  nhìn thấy đều được nắng**; ảnh mẫu có một tường khuất nắng. Muốn đạt phải đổi đèn/góc camera, nằm
  ngoài phạm vi cho phép.

### Ảnh after/ | after-contrast/ | mẫu

| Shot 1 — after | Shot 1 — after-contrast | Mẫu 7.png |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/1-home.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/1-home.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/7.png" width="240"> |

| Shot 2 — after | Shot 2 — after-contrast | Mẫu 7.png |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/2-front-straight.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/2-front-straight.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/7.png" width="240"> |

| Shot 3 — after | Shot 3 — after-contrast | Mẫu 11.png |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/3-acute-side.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/3-acute-side.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/11.png" width="240"> |

| Shot 4 — after | Shot 4 — after-contrast | Mẫu 8.webp |
|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/4-closeup-corner.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/4-closeup-corner.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/8.webp" width="240"> |

### Kiểm tra + dealer

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @sq/viewer3d build` | xanh |
| `pnpm --filter @sq/viewer3d typecheck` | xanh |
| `pnpm --filter @sq/viewer3d test` | **16/16** |
| `pnpm --filter @sq/site-app build` | xanh |
| `pnpm exec playwright test e2e/guestQuote.spec.ts --project=guest` | **5/5** (lần đầu ngay sau build bị flake test phone chờ nút Garage; chạy lại nóng: 5/5) |
| Dealer `dealer-after.png` vs `dealer-before.png` | **0 / 1 296 000 pixel khác** |

Ảnh `qa/guest-sheeting-3d-2026-12-03/after-contrast/` có đủ shot 1–12 và `13-monument.png`; thư mục
`after/` cũ giữ nguyên.

## Ánh sáng Guest (daylight) — 04/12

Trang Guest có **bộ đèn riêng**; dealer không đổi. Đợt này nối tiếp mục "Chỉnh độ tương phản": vật
liệu gân đã chỉnh dưới rig cũ, nhưng rig cũ chiếu sáng **cả hai** tường nhìn thấy ở camera home nên
`1-home` chỉ chênh 4,6 trong khi ảnh mẫu chênh ~40. Cần "một tường nắng, một tường khuất" **trước** khi
siết tương phản gân.

### Hai rig, đặt tên, dealer giữ nguyên

`packages/viewer3d/src/ShedViewer.tsx:85-110`:

```
studio   (mặc định, dealer dùng):        environment 1     hemisphere 0.55
         key (26, 34, 16) × 2.4          fill (-22, 18, -14) × 0.55
daylight (Guest truyền vào):             environment 0.3   hemisphere 0.4
         key (30, 30, -8) × 3.1          fill (-28, 20, 10) × 0.22
```

Key của `daylight` đứng **gần như trên trục +x, hơi lùi −z** (30, 30, −8 so với tâm nhà), nên tường
phải (`x = span`) đón nắng và tường sau (`z = length`) nằm trong bóng — đúng hai tường camera home nhìn
thấy. Environment và fill hạ để bóng là bóng thật, không bị đèn môi trường lấp.

| Thay đổi | Ở đâu |
|---|---|
| prop `lighting?: 'studio' \| 'daylight'`, mặc định `'studio'` | `ShedViewer.tsx:249`, `:269` |
| chọn rig | `ShedViewer.tsx:375` |
| `StudioEnvironment` nhận `intensity` → `scene.environmentIntensity` | `StudioEnvironment.tsx:22,32,39` |
| `lighting` vào token của `InvalidateOnViewChange` | `ShedViewer.tsx:473` |
| Guest truyền `lighting="daylight"` | `apps/site/src/app/quote/components/Stage.tsx:308` |

`StudioEnvironment` lưu `scene.environmentIntensity` cũ rồi trả lại khi unmount, nên đổi rig không để
rác lại cho cảnh sau. `studio` giữ **đúng bộ số và đúng thứ tự đèn** như trước; không ánh sáng,
environment hay tone mapping nào bị sửa ngoài đường `lighting`.

### Vật liệu gân: đổi dưới daylight

`packages/viewer3d/src/Shed3D.tsx:510` (dùng ở `RibbedWall` và `RibbedGable`):

```
cũ (chốt đợt contrast, dưới studio):  roughness 0.6,  metalness 0.9,  envMapIntensity 0.4
mới (dưới daylight):                  roughness 0.45, metalness 0.4,  envMapIntensity 0.55
```

Metalness **giảm** (0,9 → 0,4): dưới `studio` phản chiếu trắng của environment là thứ làm chói nên đợt
trước phải nâng metalness để dập nó. Dưới `daylight` environment đã yếu và key mạnh — specular của key
chính là thứ vẽ đường gờ sáng trên crest. Giữ metalness cao thì crest cháy (p90 200+), hạ xuống thì pan
và crest tách nhau. Comment ngay trên hằng đã viết lại cho khớp số cuối (comment cũ nói "less metal"
trong khi code là 0,9 — nay cả hai nói cùng một điều). `color={config.colors.wall}` không đổi: không tô
tối màu để giả lập.

### Đo — after / after-contrast / after-daylight / mẫu

`measure.py`, một hàng pixel, xám 0–255. `after/` = trước đợt contrast (studio, vật liệu tấm phẳng);
`after-contrast/` = chốt đợt contrast (studio, 0.6/0.9/0.4); `after-daylight/` = rig này.

| Vùng | after/ | after-contrast/ | after-daylight/ | Mẫu |
|---|---|---|---|---|
| `1-home` tường back / right | 219,9 / 213,0 — chênh **6,9** | 187,9 / 183,3 — chênh **4,6** | **141,1 / 176,8 — chênh 35,7** | 137,5 / 178,1 — chênh ~40 |
| `2-front-straight` y300 x280–680 | mean 183,0, tỉ lệ **0,989** | mean 167,5, tỉ lệ **0,976** | mean **120,7**, tỉ lệ **0,900** | 7.png: 178,0, 0,842 |
| `3-acute-side` y350 x660–1040 | mean 199,5, p90 **220** | mean 186,1, p90 **217** | mean 176,2, p90 **191**, tỉ lệ **0,843** | 11.png nắng: 178,1, p90 180 |
| `4-closeup-corner` y350 x230–640 | mean 193,4, p90 **213** | mean 172,3, p90 **203,1** | mean 169,1, p90 **185**, tỉ lệ **0,849** | 11.png khuất: 137,5, p90 144 |
| Mái Surfmist (695,242) | 229,8 | 229,8 | **202,3** | — |
| `9-horizontal-cladding` | 205,0, p90 217 | 201,7, p90 218 | 137,7, p90 173,1 | — |
| `10 Corro` / `11 Lo-Rib` / `12 TL-5` | 76,0 / 76,0 / 76,1; p90 182/181/181 | 70,0 / 71,5 / 71,7; p90 160/163/163 | **43,2 / 40,6 / 41,0**; p90 156/118/118 | — |
| `13 Monument` | (chưa có) | mean 44,9, p10 16, p90 **86** | mean 37,2, p10 23, p90 **58,2** | — |
| `14-elev-back` / `15-elev-left` | (chưa có) | (chưa có) | **179,1** / **137,7** | — |

### Đạt / hụt so với chỉ tiêu

| Chỉ tiêu | Kết quả | |
|---|---|---|
| `1-home` nắng − khuất ≥ 20 | **35,7** | đạt |
| `1-home` tường nắng mean 165–195 | **176,8** | đạt |
| `1-home` tường khuất mean ≥ 110 | **141,1** | đạt |
| `2-front` p10/p90 ≤ 0,92 | **0,900** | đạt |
| `2-front` mean ≥ 120 | **120,7** | đạt (sát ngưỡng 0,7) |
| `3-acute` p90 ≤ 205, tỉ lệ ≤ 0,85 | **191**, **0,843** | đạt |
| `4-close` p90 ≤ 205, tỉ lệ ≤ 0,85 | **185**, **0,849** | đạt (sát ngưỡng 0,001) |
| Mái Surfmist ở home ≤ 225 | **202,3** | đạt |
| `14/15` không tường nào mean < 100 | 179,1 / 137,7 | đạt |
| Dealer **0 pixel** khác | **0 / 1 296 000** | đạt |
| Shot 9–13 "không tệ đi" | 9–12 tối hơn hẳn; 13 tối hơn nhưng gân rõ hơn | **hụt một phần — xem dưới** |

**Hụt:** `10-corro`, `11-lo-rib`, `12-tl-5` (view Front, nhìn thẳng vào đầu hồi) tối đi rõ so với
`after-contrast` — mean 43 so với 70, pan p10 **9** so với 35 (28,5 % pixel dưới 30/255). Nguyên nhân
đo được: đây là tường **đầu hồi** (`z = 0`) và key của `daylight` gần như song song với nó; rig
`studio` có key ở +z nên chiếu thẳng vào mặt này. Gân vẫn đọc được — crest sáng hơn pan 10–13 bậc
(p90 156/118/118) — nhưng tổng thể tối hơn "trước". Tôi đã thử bốn hướng cứu mặt này và **không hướng
nào giữ được các chỉ tiêu khác** (bảng thử dưới): key lùi về −z nhiều thì đầu hồi sáng lên nhưng
`3-acute`/`4-close` mất tương phản (tỉ lệ 0,93–0,96); fill mạnh về phía trước thì `2-front` vượt 0,92.
Đây là đánh đổi có thật của một key duy nhất: nó chỉ có thể cho "một tường nắng, một tường khuất" ở
**camera home**, mà camera home không nhìn mặt đầu hồi.

`13-monument` cũng tối hơn (mean 37,2 so với 44,9) nhưng p90 thấp hơn (58,2 so với 86) — gân đen trên
nền tối vẫn đọc, p10 23 trên mức đen.

`2-front` mean 120,7 chỉ hơn ngưỡng 120 có 0,7 — một dao động nhỏ khi đổi GPU/driver có thể đẩy nó
xuống dưới. Nếu cần biên, `hemisphere 0,5` lên 122,9 nhưng `4-close` thành 0,859 (hụt 0,009); tôi chọn
giữ chỉ tiêu tương phản.

### Bảng thử (mỗi dòng: build + `capture --label daylight-try` + `measure.py`)

Rig = environment / hemisphere / key / fill. Vật liệu = roughness / metalness / envMapIntensity.

| # | Rig | Vật liệu | front (mean, tỉ lệ) | acute tỉ lệ | close tỉ lệ | home chênh | roof |
|---|---|---|---|---|---|---|---|
| 1 | 0,3/0,4/k3,1/f0,22 | 0,60/0,35/0,70 | — , 0,919 | 0,874 | 0,871 | 29,0 | — |
| 2 | 0,3/0,4/k3,1/f0,22 | 0,55/0,25/0,70 | — , 0,920 | 0,880 | 0,878 | 27,6 | — |
| 3 | 0,3/0,4/k3,1/f0,22 | 0,55/0,25/0,70 | — , 0,893 | 0,874 | 0,872 | 36,5 | 202,3 |
| 4 | 0,3/0,4/k3,1/f0,22 | 0,70/0,20/0,90 | 133,5 , 0,889 | 0,891 | 0,885 | 36,1 | 202,3 |
| 5 | 0,3/0,4/k3,1/f0,22 | 0,45/0,35/0,60 | 123,3 , 0,895 | **0,850** | 0,856 | 35,7 | — |
| **6** | **0,3/0,4/k3,1/f0,22** | **0,45/0,40/0,55** | **120,7 , 0,900** | **0,843** | **0,849** | **35,7** | **202,3** |
| 7 | 0,62/0,4/k3,15/f0,22 | 0,45/0,40/0,55 | — , 0,949 | 0,870 | 0,886 | **13,7** | 218,7 |
| 8 | 0,3/0,4/k3,1/**f0,30** | 0,45/0,40/0,55 | 120,9 , 0,917 | 0,843 | 0,849 | 34,9 | 202,6 |
| 9 | 0,3/**0,45**/k3,1/f0,22 | 0,45/0,40/0,55 | 122,2 , 0,894 | 0,848 | 0,854 | 35,4 | 202,6 |
| 10 | 0,3/0,45/**k3,02**/f0,22 | 0,45/0,40/0,55 | 121,7 , 0,902 | 0,847 | 0,853 | 34,6 | 202,0 |
| 11 | 0,3/0,4/**k(30,30,−18)**/f0,22 | 0,45/0,40/0,55 | 145,6 , 0,775 | **0,931** | **0,934** | 29,2 | 201,4 |
| 12 | 0,3/0,4/**k(30,30,−11)**/f0,22 | 0,45/0,40/0,55 | 129,7 , 0,848 | 0,874 | 0,880 | 34,1 | 202,1 |
| 13 | **0,45**/0,4/k3,1/f0,22 | 0,45/0,40/0,55 | 139,8 , 0,929 | 0,855 | 0,866 | **22,0** | 211,1 |
| 14 | 0,3/0,4/**k(30,30,−30)**/f0,22 | 0,45/0,40/0,55 | 164,2 , 0,697 | **0,927** | **0,962** | 24,2 | 199,3 |
| 15 | 0,3/0,4/k3,1/**f(−28,20,−10)×0,30** | 0,45/0,40/0,55 | — , 0,919 | 0,843 | 0,849 | **37,2** | 203,4 |
| 16 | 0,3/0,4/k3,1/**f(−26,18,−16)×0,50** | 0,45/0,40/0,55 | 128,9 , 0,930 | 0,843 | 0,854 | 37,2 | 207,2 |
| 17 | 0,40/0,4/k2,85/f0,22 | 0,45/0,40/0,55 | 132,7 , 0,925 | 0,846 | 0,862 | 23,9 | 206,9 |
| 18 | 0,3/**0,5**/k3,0/f0,22 | 0,45/0,40/0,55 | 122,9 , 0,911 | 0,847 | 0,859 | 33,5 | 202,2 |
| 19 | 0,36/0,45/k3,02/f0,22 | 0,45/0,40/0,55 | 129,7 , 0,922 | 0,851 | 0,862 | 28,8 | 205,9 |
| 20 | 0,3/0,4/**k(30,26,−14)**/f0,22 | 0,45/0,40/0,55 | 139,0 , 0,797 | **0,901** | **0,909** | 34,1 | 200,1 |
| 21 | 0,3/0,4/k3,1/f0,22 | 0,50/**0,20**/0,55 | 131,1 , 0,894 | 0,875 | 0,878 | 35,5 | 202,3 |
| 22 | 0,3/0,4/k3,1/f0,22 | 0,45/0,40/**0,85** | 120,7 , 0,900 | 0,843 | 0,849 | 35,7 | 202,3 |

Hai quan sát đáng giữ:

- **Environment là đòn bẩy mất cân bằng nhất.** 0,3 → 0,45 kéo chênh home từ 35,7 xuống 22,0 dù chỉ
  thêm 0,15; 0,62 thì home phẳng lại (13,7) và mái lên 218,7. Environment đúng là "đèn trời" lấp bóng,
  nên nó chống lại chính mục tiêu của rig.
- **Dòng 22 trùng byte với dòng 6.** `envMapIntensity` 0,55 → 0,85 cho **ảnh y hệt** — không phải
  build không nạp: một probe cực đoan (roughness 1,0, metalness 0, env 0) làm pixel nhảy ngay
  (196,1 → 204,2 trên `3-acute`), nên đường nạp dist đúng; dưới rig tối này phản chiếu môi trường đóng
  góp **dưới 1 mức 8-bit** trên tường gân. Ghi lại để người sau khỏi thử lại.

### Ảnh: after / after-contrast / after-daylight / mẫu (shot 1–4)

| Shot 1 — after | after-contrast | after-daylight | Mẫu 7.png |
|---|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/1-home.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/1-home.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-daylight/1-home.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/7.png" width="240"> |

| Shot 2 — after | after-contrast | after-daylight | Mẫu 7.png |
|---|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/2-front-straight.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/2-front-straight.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-daylight/2-front-straight.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/7.png" width="240"> |

| Shot 3 — after | after-contrast | after-daylight | Mẫu 11.png |
|---|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/3-acute-side.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/3-acute-side.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-daylight/3-acute-side.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/11.png" width="240"> |

| Shot 4 — after | after-contrast | after-daylight | Mẫu 8.webp |
|---|---|---|---|
| <img src="../../qa/guest-sheeting-3d-2026-12-03/after/4-closeup-corner.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-contrast/4-closeup-corner.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/after-daylight/4-closeup-corner.png" width="240"> | <img src="../../qa/guest-sheeting-3d-2026-12-03/reference/8.webp" width="240"> |

### Dealer không đổi

| Ảnh | Kết quả |
|---|---|
| `qa/guest-sheeting-3d-2026-12-03/dealer-before.png` (HEAD) | — |
| `qa/guest-sheeting-3d-2026-12-03/dealer-daylight.png` (rig mới đã build, quote `E2ESHEDS`, cùng camera) | **0 / 1 296 000 pixel khác** |

Dealer không truyền `lighting`, nên nhận `studio`; `StudioEnvironment` nhận `intensity = 1` và gán
`scene.environmentIntensity = 1` — đúng giá trị three đã dùng mặc định.

### Kiểm tra

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @sq/viewer3d build` | xanh |
| `pnpm --filter @sq/viewer3d typecheck` | xanh |
| `pnpm --filter @sq/viewer3d test` | **16/16** |
| `pnpm --filter @sq/site-app typecheck` | xanh |
| `pnpm --filter @sq/site-app build` | xanh |
| `pnpm exec playwright test e2e/guestQuote.spec.ts --project=guest` | **5/5** (một lần đầu ngay sau `next build` bị flake phone chờ nút Garage rồi qua lần chạy lại — như các đợt trước; bản chốt: 5/5 sạch) |
| Dealer diff | 0 pixel |

Vùng đo `HOME_WALLS` trong `measure.py` **giữ nguyên toạ độ**: rig này làm tường **phải** nắng
(176,8) và tường **sau** khuất (141,1), đúng như hai box đang đo, nên không phải dời.

Ảnh `after-daylight/` có đủ 15 shot + `notes.json`; `after/` và `after-contrast/` giữ nguyên.
