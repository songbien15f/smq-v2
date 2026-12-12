# Plan — 3D Guest theo bản vẽ CAD của khách

> Thực hiện tuần tự, một coder (CLAUDE.md: "One repo, one coder"). Mỗi task là một lát dọc: build được, chạy được, có ảnh trước/sau.

**Mục tiêu:** làm R1–R22 trong spec mà không sửa BOM hay 2D.

**Kiến trúc:**
- Mặt cắt thật (C, top-hat, máng, flashing góc) là **polygon trong một file mới `sections.ts`**.
- Polygon được đùn (extrude) thành `StructurePart` có `outline`. `PartMesh.OutlinePart` đã render kiểu này: đùn theo trục z cục bộ, có `rotation`.
- Không thêm kiểu shape mới vào renderer.

**Stack:** TypeScript, `@sq/core` (tsup), `@sq/viewer3d` (react-three-fiber), Next.js `apps/site`.

**Spec:** [../specs/guest-3d-chi-tiet-cad.md](../specs/guest-3d-chi-tiet-cad.md)

## Ràng buộc chung

- Không sửa: `packages/core/src/lib/bom/**`, `packages/core/src/domain/placementRules.ts`, hình học 2D, admin.
- Tests mặc định tắt (CLAUDE.md). Không thêm file test mới. Phải sửa `structure3d.test.ts` và `openings3d.test.ts` khi số đổi; **không xóa** assertion, chỉ đổi giá trị mong đợi và ghi lý do.
- Hai mặt không trùng nhau. Tấm mỏng cách tấm khác ≥ 1 mm.
- Sau khi sửa `@sq/core` hoặc `@sq/viewer3d` phải rebuild (`pnpm dev` đang watch; `pnpm build:inc` chỉ rebuild core + contracts, **không** rebuild viewer3d → dùng `pnpm --filter @sq/viewer3d build`), vì app dùng bản `dist`.
- Dùng `localhost`, không dùng `127.0.0.1`.
- Không commit nếu người dùng chưa bảo; không bao giờ push.
- Mỗi task thêm một mục vào `docs/reports/2026-12-xx-guest-3d-cad.md`: sửa gì, ảnh trước/sau (`docs/reports/img/guest-3d-cad/<task>-before|after.png`).

## Lệnh kiểm tra (dùng ở mọi task)

```
pnpm --filter @sq/core typecheck
pnpm --filter @sq/core exec vitest run src/domain/__tests__/structure3d.test.ts src/domain/__tests__/openings3d.test.ts
pnpm --filter @sq/viewer3d typecheck
pnpm --filter @sq/site-app typecheck
```

Smoke: mở `http://localhost:3063/quote` (Guest) và `http://localhost:3061` (editor dealer, chỉ xem 3D không vỡ), kiểm tra console không lỗi, rồi chụp ảnh.

## Review Focus (dễ hỏng nhất)

1. **Nhà `roof_only` / carport (không có tường):** tôn ngoài slab, flashing góc và downpipe không được vẽ lơ lửng. Kiểm tra bằng `wallHasCladding` trong task 4 và task 6.
2. **Skillion (một mái):** máng chỉ có ở phía thấp; barge một phía dốc; girt đầu hồi R19 là tam giác vuông. Kiểm tra ở task 3, 5 và 8.
3. **Cửa sát góc (trong 100 + đường kính ống):** downpipe mới đè lên khung cửa. Task 4 phải giữ cách xử lý va chạm của `downpipeStations` hiện tại.
4. **Nhà rất ngắn hoặc rất hẹp (3 × 3 m):** máng 150 và flashing 100 không được chồng lên nhau ở góc.
5. **Đổi chế độ xem liên tục:** geometry bị bỏ phải được dispose (đã có `useEffect` trong `OutlinePart`). Không rò bộ nhớ GPU khi bật/tắt mái có sóng thật (task 9).

---

### Task 0: Ảnh "trước" (baseline)

**Files:** tạo `qa/guest-3d-cad-2026-12/capture.mjs` (dựa trên `qa/guest-3d-toolbar-2026-12-02/capture.mjs`); tạo `docs/reports/2026-12-xx-guest-3d-cad.md`.

- [ ] Script chụp Guest 3D bằng Playwright Chrome, với 3 mẫu nhà: gable enclosed 9×12, skillion 6×9, carport `roof_only`.
- [ ] Mỗi mẫu chụp 6 góc: home, front, left, back, top, và cận góc nhà trước-trái (zoom vào máng/downpipe). Thêm 1 ảnh mỗi chế độ xem.
- [ ] Lưu vào `docs/reports/img/guest-3d-cad/baseline/`. Mọi task sau dùng lại script này cho ảnh "after".

### Task 1: Chế độ xem No Wall / No Options (R21, R22)

**Files:**
- `packages/viewer3d/src/Shed3D.tsx:234` (`ViewMode`), `:303-305`
- `apps/site/src/app/quote/components/Stage.tsx:43-46`

**Interfaces — Produces:** `ViewMode = 'full' | 'no-roof' | 'no-wall' | 'no-options' | 'frame'`.

- [ ] Trong `Shed3D`, tách thành 4 cờ (bảng dưới). Truyền `showRoof: drawRoof`, `showCladding: drawWalls` vào `structureParts`. Các khối `walls.map`, ribbed walls và cửa dùng `drawWalls`. `optionMeshes` dùng `drawOptions`.

  | mode | drawRoof | drawWalls | drawOptions |
  |---|---|---|---|
  | full | ✓ | ✓ | ✓ |
  | no-roof | — | ✓ | ✓ |
  | no-wall | ✓ | — | ✓ (chỉ option không gắn tường) |
  | no-options | ✓ | ✓ | — |
  | frame | — | — | — |

- [ ] Với `no-wall`, option gắn tường (`horizontal_cladding`, `dividing_wall`, `gable_infill`, mặt tường của stable) cũng ẩn. Mái hiên, skylight, mezzanine vẫn hiện.
- [ ] Thêm 2 mục vào `VIEW_MODES` của Stage, thứ tự: Full, No roof, No wall, No options, Frame. Icon: dùng lại `IconFrame`/`IconLayers` có biến thể, hoặc thêm 2 SVG trong cùng file icon của Stage. Không dùng emoji.
- [ ] Toolbar dealer: không thêm mục (ngoài phạm vi). Kiểu mới phải biên dịch được ở `apps/client`.
- [ ] Kiểm tra: typecheck 3 gói. Bật lần lượt 5 chế độ trên Guest; ảnh after.

### Task 2: Thư viện mặt cắt (nền cho task 3–9)

**Files:** tạo `packages/core/src/domain/sections.ts`; thêm `export * from "./sections";` vào `packages/core/src/domain/index.ts` (cạnh dòng 34 `./structure3d`).

**Interfaces — Produces** (mọi polygon tính bằng mm, chạy ngược chiều kim đồng hồ, khép kín):
- `cSection(depth: number, flange: number, lip: number, t: number): Pt[]` — chữ C, bụng dài `depth` theo trục y, cánh theo +x.
- `topHat(depth: number, height: number, foot: number, lip: number, t: number): Pt[]` — R4: depth 100, height 100, foot 30, lip 20, t 1.
- `gutterChannel(width: number, frontH: number, backH: number, t: number): Pt[]` — chữ U hở trên; mặt áp tường ở x = 0.
- `angle(legA: number, legB: number, t: number): Pt[]` — chữ L cho flashing góc, barge, ridge.
- `sectionMember(kind, section: Pt[], from: Vec3, to: Vec3, roll: number, color, finish): StructurePart` — đùn `section` dọc đoạn `from→to`, trả `outline`, `size[2]` = chiều dài, `rotation` hướng trục z cục bộ theo đoạn. Dùng lại cách tính bounding box của `cutMember` (`structure3d.ts:1014`).
- `type Pt = readonly [number, number]`.

- [ ] Viết các hàm trên. Chưa nối vào `structureParts`.
- [ ] Kiểm tra: typecheck. Thêm tạm 1 `sectionMember` C 200×100 vào `structureParts` sau cờ `SHOW_SECTION_PROBE`, xem nó đứng đúng hướng trên Guest, rồi xóa cờ trước khi qua task 3.

### Task 3: Flashing, barge, ridge, giằng (R9, R10, R17, R18, R20)

**Files:** `structure3d.ts`:
- hằng số `:163-205`
- `ridgeCapParts:332`, `cornerTrimParts:612`, `bargeParts:799`
- `BRACE_ROD:1551`, `braceBar:1279`

**Consumes:** `angle`, `sectionMember` (task 2).

- [ ] `FLASHING_THICK = 1`.
- [ ] Flashing góc: `CORNER_TRIM_FACE = 100`, dựng bằng `angle(100, 100, 1)` thay cho 2 hộp. Cách mặt ngoài tôn 1 mm.
- [ ] Barge: `angle(100, 100, 1)` chạy từ mép mái hiên tới **đỉnh** mái (bỏ đoạn dừng trước ridge). Skillion: chạy hết chiều dốc.
- [ ] Ridge: `RIDGE_CAP_WING = 150`, dày 1. Nằm **trên** barge 1 mm ở hai đầu hồi (đè lên, không nối đầu).
- [ ] Giằng: thay thanh vuông bằng dây đai bản `BRACE_STRAP_WIDTH = 50`, dày `BRACE_STRAP_THICK = 1`. Mặt bản song song với mặt phẳng mái/tường đang giằng. `braceBar` giữ chữ ký, đổi tiết diện.
- [ ] Sửa giá trị mong đợi trong `structure3d.test.ts` cho barge, ridge, corner, brace.
- [ ] Kiểm tra: lệnh chung, rồi xoay quanh đỉnh mái xem có nhấp nháy ở chỗ ridge chồng barge không. Ảnh after.

### Task 4: Downpipe (R11–R14)

**Files:**
- `structure3d.ts` (`DOWNPIPE_*:120-126`, `DOWNPIPE_INSET:421`, `downpipeStations:674`, phần downpipe trong `gutterParts:706`)
- `packages/contracts/src/guest.ts:115` (cạnh `wallProfile`)
- `packages/core/src/domain/guest.ts:628`
- `apps/site/src/app/quote/components/ControlAccordion.tsx:233-240`
- `apps/site/src/app/quote/summary.ts:184`

**Interfaces — Produces:**
- `guestDownpipeSchema = z.enum(['pvc', 'steel'])`
- `building.downpipe?: GuestDownpipe` (mặc định `'pvc'`)
- ánh xạ sang `ShedConfig.downpipeType`

- [ ] **Bước đầu (claim discipline):** mở price book `data/price-books/<hash>.db`, liệt kê các giá trị kind/type của downpipe. Đối chiếu `apps/client/src/components/editor/details/ColourGroup.tsx:93-96` để biết chuỗi `downpipeType` hợp lệ. Ghi kết quả vào report.
  - Nếu book không có PVC hoặc thép, dừng phần R14 và báo lại. Không tự đặt tên.
- [ ] Thêm trường vào contract, `toShed` (guest.ts), migrate/default (`guest.ts:533,700,734`), ô chọn chip "Downpipe: PVC / Steel" cạnh "Wall sheeting", và dòng tóm tắt.
- [ ] 3D:
  - `DOWNPIPE_PVC_DIAMETER = 100`.
  - PVC luôn màu `#ffffff`, bỏ qua `colors.downpipe`.
  - Thép xoay 90° để mặt 100 nằm dọc tường, mặt 75 nhô ra.
  - `DOWNPIPE_INSET` = 100 + nửa kích thước ống theo chiều dọc tường (Q4: đo tới mép ống).
- [ ] Giữ logic tránh cửa của `downpipeStations`. Nhà `roof_only` vẫn có downpipe theo cột như hiện tại.
- [ ] SwatchGrid: khi chọn PVC, ô màu Downpipe ẩn hoặc khóa trắng, kèm ghi chú "PVC downpipes are white".
- [ ] Kiểm tra: lệnh chung + `pnpm --filter @sq/contracts typecheck`. Guest: đổi PVC ↔ thép, xem 3D và tóm tắt. Ảnh after.

### Task 5: Máng xối 3 mặt, tôn mái chìa 50 (R7, R8)

**Files:** `structure3d.ts` (`GUTTER_*:101-113`, `EAVE_SIDE:203`, `gutterParts:706`, `roofParts:265`).

**Consumes:** `gutterChannel`, `sectionMember`.

- [ ] `GUTTER_WIDTH = 150`, `GUTTER_FRONT_HEIGHT = 150`, `GUTTER_BACK_HEIGHT = 100`, dày 1.
- [ ] Máng = 1 `sectionMember(gutterChannel(...))` + 2 nắp đầu là box 150×150×1 (cạnh sau cắt theo cao 100).
- [ ] Đỉnh mặt áp tường nằm ngay dưới mặt dưới tôn mái, cách 2 mm (`GUTTER_TOP_GAP`).
- [ ] Đổi công thức `EAVE_SIDE`: tôn mái chìa **50** qua mặt ngoài tôn tường. Mép tôn rơi vào lòng máng.
- [ ] Downpipe (task 4) vẫn chui vào đáy máng (`DOWNPIPE_INTO_GUTTER`).
- [ ] Skillion: chỉ phía thấp có máng. Ghi dòng KNOWN-DEVIATIONS: máng 3D 150 so với book 115 Quad.
- [ ] Kiểm tra: lệnh chung; camera front cận máng. Ảnh after.

### Task 6: Vị trí tôn, girt, cột trên slab (R1–R3)

Task rủi ro nhất: mọi vị trí theo trục z bám vào `WALL_DEPTH` và `FRAME_LINE`.

**Files:**
- `structure3d.ts:48,84-86`, `slabParts:585`, `wallPlacement:474`, `gableEndParts:378`
- `openings3d.ts` (mọi chỗ dùng `WALL_DEPTH`: `:16,40-41,255-346`)
- `packages/viewer3d/src/Shed3D.tsx` (`WALL_DEPTH:45`, đùn tường `:370`, `:670`)

**Interfaces — Produces** (ghi trong JSDoc đầu file):
- Đường tường z = 0 = **mép slab = mặt ngoài girt**.
- Tôn nằm ở z ∈ [−`SHEET_DEPTH`, 0] (ngoài slab), xuống tới y = −50.
- `FRAME_LINE = 100` = mặt ngoài cột.
- Cần thêm hằng mới `SHEET_DEPTH`: độ dày tôn khi vẽ (50 như `WALL_DEPTH` hiện tại).

- [ ] Đổi hệ quy chiếu theo Interfaces. Slab giữ nguyên nhịp × dài (Q7).
- [ ] Đổi theo: Shed3D đùn tôn ra ngoài, đáy tôn y = −50. `gableEndParts` dùng cùng mặt phẳng.
- [ ] `openings3d`: khung, ray và hộp cuốn của cửa cuốn bám mặt trong tôn mới (z = 0). Dời theo hằng, không đổi khoảng cách tương đối.
- [ ] Kiểm tra lại flashing góc (task 3), downpipe (task 4) và máng (task 5) với mặt phẳng mới.
- [ ] Sửa giá trị mong đợi trong `structure3d.test.ts` và `openings3d.test.ts`.
- [ ] Kiểm tra: lệnh chung. Camera front: mép slab cách mặt ngoài cột 100; tôn ngoài slab, xuống 50. Mở 1 cửa cuốn, 1 cửa đi, 1 cửa sổ: không xuyên tôn. Ảnh after cho cả 3 mẫu nhà.

### Task 7: Cột C, girt top-hat, eave Cee, bỏ gusset (R4, R5, R15, R16)

**Files:**
- `structure3d.ts`: `FRAME_SECTION:55`, `GIRT_SECTION:65`, `columnPart:1045`, `frameParts:1073`, `kneeBraceParts:1232`, `gussetPart:1255`, `endWallColumnParts:1318`, `purlinAndGirtParts:1575`, `openingFrameParts:1802`

**Consumes:** `cSection`, `topHat`, `sectionMember`.

- [ ] Cột cổng và cột đầu hồi dùng `cSection(200, 100, 20, 2)`.
  - Đỉnh cột hiện cắt theo dốc bằng `cutMember`. Giữ đỉnh cắt dốc: dựng C bằng 3 tấm phẳng (bụng + 2 cánh), mỗi tấm là một `cutMember` có đỉnh nghiêng, thay cho một khối đùn.
- [ ] Kèo giữ là khối (spec không yêu cầu).
- [ ] Girt tường: `topHat(100, 100, 30, 20, 1)`, chân áp vào cột ở z = `FRAME_LINE`, mặt 30 áp tôn ở z = 0. Khoảng chia hàng giữ nguyên.
- [ ] Eave Cee: hàng trên cùng ở tường dọc là `cSection(200, 100, 20, 2)`, đứng (bụng thẳng đứng), cánh 100 nằm trong dải girt 100. Đây là thanh R16, thay purlin 75×75 ở `FRAME_LINE`.
- [ ] Hàng girt trên cùng của tường đầu hồi ở cao độ mái hiên: bỏ (Q2); thay bằng R19 ở task 8.
- [ ] Xóa `gussetPart` và `GUSSET_LEG`, kể cả nhánh "knee brace chạm cửa": chỗ đó để trống. Sửa JSDoc `ShellOptions.kneeBrace` (`structure3d.ts:1880-1884`).
- [ ] Khung cửa (`openingFrameParts`) vẫn chặn girt; girt top-hat dừng đúng ở mép khung.
- [ ] Sửa test; ghi 2 dòng KNOWN-DEVIATIONS (eave Cee thay purlin; bỏ gusset).
- [ ] Kiểm tra: lệnh chung; chế độ Frame, camera home và cận góc. Ảnh after.

### Task 8: Girt tam giác đầu hồi (R19)

**Files:** `structure3d.ts` `purlinAndGirtParts:1575` (nhánh đầu hồi), dùng `rafterLines:984` và `purlinUnderside:1564`.

- [ ] Ở mỗi tường đầu hồi có `wallHasCladding`, thêm 2 hàng `topHat` song song với kèo:
  - hàng 1: mép trên cách mặt dưới tôn mái 150;
  - hàng 2: thấp hơn hàng 1 một khoảng `GABLE_GIRT_STEP = 150` (Q1 mặc định).
  - Gable: mỗi hàng 2 đoạn gặp nhau ở đỉnh; skillion: 1 đoạn.
  - Cắt bởi cột đầu hồi và khung cửa giống girt thường (`girtRuns:1773`).
- [ ] Kiểm tra: lệnh chung; Frame view, camera front, so với ảnh Quotec (ảnh 5). Ảnh after.

### Task 9: Tôn mái có sóng thật + chọn profile mái (R6)

**Files:**
- `packages/viewer3d/src/Shed3D.tsx:288`, `ribGeometry.ts`, `ribSection.ts`
- `structure3d.ts` `roofParts:265`
- contract và `guest.ts` (như task 4)
- `ControlAccordion.tsx`, `summary.ts`

**Interfaces — Produces:**
- `building.roofProfile?: GuestWallProfile` (dùng lại enum 4 profile)
- `toShed` ghi `roofProfile: PROFILE_NAME[...]`; mặc định giữ profile của preset (hiện `guest.ts:627` để nguyên preset)

- [ ] Dùng lại `ribGeometry` cho mặt mái. Sóng chạy theo chiều dốc. Đặt hình học trong khung cục bộ của từng tấm mái, xoay theo `roofGeometry`.
- [ ] Bỏ texture sóng khi đã có sóng thật. Giữ texture cho dealer nếu dealer không bật `ribbedWalls`.
- [ ] Ô chọn "Roof sheeting" cạnh "Wall sheeting", cùng 4 lựa chọn, và một dòng tóm tắt.
- [ ] Hiệu năng: đo fps nhà 30×60 trước và sau (`renderer.info.render.triangles` + fps). Nếu < 30 fps, gộp geometry mỗi tấm mái thành một mesh. Ghi số đo vào report.
- [ ] Kiểm tra: lệnh chung + contracts typecheck. Đổi profile mái trên Guest: sóng đổi bước; giá ước tính đổi theo (Q6). Ảnh after.

### Task 10: Hoàn tất

- [ ] `pnpm build` và `pnpm typecheck` toàn repo.
- [ ] `pnpm test:e2e` (khi `pnpm dev` đang chạy): Guest spec qua.
- [ ] Cập nhật `docs/smartquote-quote-editor-reference.md` phần 3D (tiếng Việt).
- [ ] Rà `docs/KNOWN-DEVIATIONS.md`: đủ các dòng ở spec. Report đủ ảnh before/after cho task 1–9.
- [ ] Checkpoint `docs/state/guest-3d-cad.md`. Để thay đổi chưa commit cho người dùng xem.
