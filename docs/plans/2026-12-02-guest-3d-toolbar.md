# Trang Guest: toolbar 3D mới (View mode, Elevations, Dimensions)

Ngày: 02/12. Trạng thái: chưa giao agent.
Phạm vi: chỉ trang Guest (`apps/site`, `localhost:3063/quote`, bước ② Building) và `packages/viewer3d` (thêm prop tuỳ chọn).
Dealer (`apps/client`) và admin không đổi.

## Người dùng yêu cầu (02/12)

Ảnh tham khảo là toolbar của Quotec: FRONT · LEFT · BACK · RIGHT · PLAN · 3D · FULL · NO ROOF · FRAME · HI RES · LOW RES · DIMENSION.
Trang mình chỉ lấy ý, làm theo style của mình (navy/gold, `design-system/smartquote-v2/MASTER.md`). Gom lại thành:

| Nút chính | Loại | Bên trong |
|---|---|---|
| **2D plan** | tab (đã có) | — |
| **3D model** | tab (đã có) | — |
| **View mode ▾** | menu chọn 1 | Full · No roof · Frame (bỏ cả mái lẫn tường) |
| **Elevations ▾** | menu lệnh | Front · Left · Back · Right · Plan (nhìn từ trên xuống) |
| **Dimensions** | bật/tắt | Hiện kích thước trên mô hình 3D |
| **Reset view** | lệnh (đã có) | Đưa camera về góc nhìn 3/4 mặc định |

Không làm HI RES / LOW RES.

## Hiện trạng (đã kiểm trong code, 02/12)

- Toolbar ở `apps/site/src/app/quote/components/Stage.tsx`:
  - :22-25 khai báo 2 tab.
  - :121-193 dựng hàng nút: tablist, cụm `.g-stage-tools` (Hide roof :156-164, Reset view :165-172), rồi nút Tools chỉ hiện trên phone.
  - Ở tab 2D, cụm `.g-stage-tools` vẫn giữ chỗ nhưng ẩn (`visibility: hidden`, class `g-stage-tools-off`).
  - State: `showRoof` :82, `resetView` :83 (số đếm).
- Viewer: `packages/viewer3d/src/ShedViewer.tsx`.
  - Props `showRoof`, `resetView` ở :121-156.
  - `FrameCamera` :39-69 nhận `key={resetView}` để nhắm lại camera.
  - `OrbitControls` :272-281 có `maxPolarAngle = π/2 − 0.02`.
  - `frameloop="demand"`.
- Camera: `packages/viewer3d/src/camera.ts`. `cameraFrameFor(shed, aspect)` tính góc 3/4 từ bán kính bao. Test có sẵn ở `src/__tests__/cameraFrame.test.ts`.
- Phần dựng nhà:
  - Tường có lỗ và phụ kiện cửa được vẽ trong `Shed3D.tsx:307-357`.
  - Khung, mái, trim lấy từ `structureParts` (`packages/core/src/domain/structure3d.ts:1537-1563`).
  - `showRoof=false` bỏ mái, barge và máng xối. **Không có cách nào bỏ tường**: gable end, base trim và corner trim luôn được vẽ.
  - Option meshes (skylight, stable, gable infill) ở `Shed3D.tsx:366-398`.
- Tên tường: Guest dùng `WALL_NAMES` (`designOps.ts:37`), tức `front/back/left/right` của v2.
  - `front` là tường đầu hồi ở z = 0, chạy theo trục x (span). `back` ở z = length. `left` ở x = 0. `right` ở x = span (`core/src/domain/walls.ts:60-77`).
  - **Không dùng** bảng `ELEVATION_ORDER` của desktop (`core/src/domain/elevation.ts:48`). Desktop gọi tường `left` là "front", nên sẽ lệch với nhãn mà Guest đang hiện trên 2D.
- 2D Guest vẽ **tường Front ở trên cùng**, trục x sang phải (`GuestPlan.tsx:42`, :429). Góc nhìn Plan trong 3D phải xoay giống vậy.
- Chiều cao đỉnh: `ridgeHeightMm(shed)` (`core/src/domain/roof.ts:90`). Với skillion, hàm trả chiều cao cạnh cao.
- Nhãn "Hide roof" đang được dùng ở:
  - `e2e/guestQuote.spec.ts:293-307`;
  - `scripts/qa-guest-shots.mjs:137-160`;
  - một chú thích trong `scripts/qa-compare.mjs:52` (chỉ là chú thích, không đổi).
  - `e2e/stepOne.spec.ts:1320` là của dealer, không đụng.
- Dealer gọi `ShedViewer` ở `apps/client/src/components/editor/Render3D.tsx:69` với `showRoof`/`resetView`. Mọi prop mới phải là tuỳ chọn, và khi không truyền thì hình phải y hệt hôm nay.
- `@react-three/drei` 10.7.9 đã có sẵn (`Line`, `Html`). Không cần thêm package.

## Quyết định đã chốt trong plan (agent không tự đổi)

1. **View mode**:
   - **Full**: như hiện nay.
   - **No roof**: như "Hide roof" hiện nay.
   - **Frame**: bỏ mái, barge, máng xối, cả 4 tấm tường, gable end, base trim, corner trim, phụ kiện cửa và mọi option mesh.
   - Frame giữ: sàn bê tông, cột, kèo, gusset/knee brace, mullion, purlin, girt (nếu có), giằng gió.
2. **Elevations là lệnh camera**, không phải chế độ:
   - Bấm một mục thì camera nhảy (không animation) tới mặt đó và nhìn thẳng vào nó. Sau đó khách vẫn xoay, zoom tự do.
   - Menu không giữ dấu tích, vì sau khi xoay thì dấu tích sẽ sai.
   - Vẫn dùng camera phối cảnh. **Không** đổi sang orthographic ở đợt này.
3. **Hướng của Elevations** theo tên Guest đang hiện:
   - Front nhìn vào tường `front` từ phía z âm.
   - Back nhìn vào tường `back` từ phía z > length.
   - Left nhìn vào tường `left` từ phía x âm.
   - Right nhìn vào tường `right` từ phía x > span.
   - Plan nhìn thẳng từ trên xuống: tường Front ở **cạnh trên** màn hình, trục x sang phải, giống 2D.
4. **Reset view**: camera về góc 3/4 mặc định. Không đổi View mode, không tắt Dimensions.
5. **Dimensions** là bật/tắt (`aria-pressed`), mặc định tắt. Hiện 4 kích thước:
   - Span: dọc tường Front, ở mặt đất, cách tường 800 mm ra ngoài.
   - Length: dọc tường Left, ở mặt đất, cách tường 800 mm ra ngoài.
   - Eave height: đường đứng ở góc Front-Left, phía ngoài.
   - Ridge height: đường đứng ở giữa tường Front, phía ngoài. Với skillion, đặt ở cạnh cao và ghi "High side". Nếu `ridgeHeightMm` trả null thì không vẽ.
   - Định dạng số dùng `metresLabel` của Guest, truyền vào viewer qua prop.
6. **View mode, Elevations, Dimensions và Reset view chỉ chạy ở tab 3D.** Ở tab 2D chúng ẩn nhưng giữ chỗ, như cụm `g-stage-tools` đang làm, để hàng nút không nhảy. View mode và Dimensions được giữ khi đổi qua lại giữa hai tab.
7. "Hide roof" bị thay bằng View mode → No roof. Xoá nút cũ, không giữ song song.

## Prompt cho agent (copy nguyên phần dưới)

````text
SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2): làm toolbar 3D mới cho trang Guest
(localhost:3063/quote, bước ② Building).
Đọc trước: CLAUDE.md ở gốc repo, docs/plans/2026-12-02-guest-3d-toolbar.md (đọc hết phần "Hiện trạng" và
"Quyết định đã chốt"), design-system/smartquote-v2/MASTER.md.

RÀNG BUỘC
- Không commit, không push. Giữ kiểu xuống dòng của từng file. Dùng localhost, không dùng 127.0.0.1.
- KHÔNG sửa apps/client, apps/admin, apps/api. Dealer gọi ShedViewer (apps/client/src/components/editor/Render3D.tsx:69):
  mọi prop mới phải là tuỳ chọn, và khi không truyền thì hình phải y hệt hôm nay.
- Không sửa packages/core/src/lib/**, giá, BOM, ENGINE_VERSION. Không đổi hình học 2D, không sửa GuestPlan.tsx.
- Ở packages/core chỉ được thêm 1 option vào structureParts (việc 1). Không đổi kết quả khi không truyền option đó.
- Không thêm package npm (drei 10.7.9 đã có Line, Html).
- Không viết test mới (test là opt-in), trừ khi một test cũ hỏng vì đổi nhãn (việc 5).
- Không đụng .env, data/, .claude/, docs/note.md.
- Nhớ: apps dùng @sq/core và @sq/viewer3d từ dist. Sửa package xong phải build lại (pnpm build:inc hoặc
  pnpm --filter @sq/viewer3d build) rồi mới xem trên trang.

VIỆC 0 — ảnh TRƯỚC
Chạy api + site (start\start-306.bat hoặc pnpm dev). Mở localhost:3063/quote, điền bước Start (Garage 9 × 6,
mặc định), sang Building, tab 3D model. Chụp vào qa/guest-3d-toolbar-2026-12-02/before/:
  1-toolbar-1440.png   cửa sổ 1440×900, toàn trang
  2-no-roof-1440.png   bấm Hide roof
  3-toolbar-390.png    khổ 390×844, toàn màn
Ảnh SAU cùng cỡ, vào .../after/ (danh sách ở việc 6).

VIỆC 1 — core: tuỳ chọn bỏ tường (packages/core/src/domain/structure3d.ts)
- ShellOptions (:1518) thêm `showCladding?: boolean`. Không truyền thì coi là true.
- Trong structureParts (:1537): khi showCladding === false thì không thêm gableEndParts (cả front và back),
  baseTrimParts, cornerTrimParts. Mọi phần khác giữ nguyên.
- Sửa chú thích trên ShellOptions cho khớp.
- Chạy: pnpm --filter @sq/core test. Phải xanh mà không sửa test cũ.

VIỆC 2 — viewer3d (packages/viewer3d)
a) Kiểu dữ liệu, export ở src/index.ts:
   export type ViewMode = 'full' | 'no-roof' | 'frame';
   export type CameraView = 'home' | 'front' | 'back' | 'left' | 'right' | 'top';
b) camera.ts: thêm `viewFrameFor(shed: DimensionedShed, view: CameraView, aspect: number): CameraFrame`.
   - 'home' trả đúng cameraFrameFor(shed, aspect).
   - Bốn mặt: target là tâm mặt tường, ở độ cao (đỉnh mái)/2. Lấy đỉnh mái từ ridgeHeightMm(shed) ?? shed.height.
     Camera nằm trên đường vuông góc với tường, đi qua target, ở phía ngoài nhà.
     Khoảng cách phải để cả mặt nhìn thấy (rộng span hoặc length, cao bằng đỉnh mái) lọt khung. Dùng halfV và
     halfH như cameraFrameFor, nhân FIT_MARGIN, cộng nửa bề dày nhà (tính từ tâm).
     Nâng mắt camera lên đúng distance × tan(0.02), để góc polar không vượt maxPolarAngle của OrbitControls và
     không bị kẹp.
   - 'top': target là tâm nhà ở mặt đất. Camera ở ngay phía trên, cao đủ để span × length lọt khung theo aspect.
     Lệch camera +0.001 m theo z, để màn hình có tường Front (z = 0) ở cạnh trên và trục x sang phải, giống 2D
     (GuestPlan.tsx:42). Kiểm lại bằng ảnh chụp, không đoán.
   - `extent` giữ như cameraFrameFor, để giới hạn zoom và bóng không đổi.
   - Nếu khoảng cách tính ra lớn hơn maxDistance (extent × 4) hiện tại thì nới maxDistance lên
     max(extent × 4, khoảng cách × 1.2). Ghi rõ trong báo cáo.
c) ShedViewer.tsx: thêm props tuỳ chọn, cùng chú thích JSDoc:
   - `viewMode?: ViewMode`. Không truyền thì suy từ showRoof như hôm nay: showRoof ? 'full' : 'no-roof'.
   - `cameraView?: CameraView` (mặc định 'home') và `cameraRequest?: number` (mặc định 0, tăng mỗi lần bấm).
     FrameCamera nhận frame = viewFrameFor(config, cameraView, aspect). Key gồm resetView và cameraRequest, để bấm
     lại cùng một mặt sau khi đã xoay vẫn nhắm lại camera. Memo của frame thêm cameraView vào dependency.
     Khi đổi kích thước nhà, camera nhắm lại theo view hiện tại (giống hành vi hôm nay).
   - `showDimensions?: boolean` (mặc định false) và `formatLength?: (mm: number) => string`
     (mặc định `${(mm / 1000).toFixed(2)} m`).
   resetView giữ nguyên ý nghĩa cho dealer.
d) Shed3D.tsx: nhận `viewMode` thay cho showRoof (vẫn nhận showRoof cũ để không vỡ chỗ gọi khác).
   - full: như hôm nay.
   - no-roof: structureParts với showRoof false. Còn lại như hôm nay.
   - frame: structureParts với showRoof false và showCladding false. Không vẽ 4 tấm tường, phụ kiện cửa
     (khối walls.map ở :307-357) và option meshes (:366-398).
   Thêm viewMode vào dependency của useMemo `shell`.
e) Tạo src/Dimensions3D.tsx (component trong Canvas, cùng nhóm scale mm như Shed3D, hoặc tự đổi sang mét).
   Vẽ 4 kích thước như mục "Quyết định" số 5 của plan.
   - Đường kẻ: drei <Line>, lineWidth 2, màu navy của design system. Mỗi đầu có gạch ngang ngắn khoảng 300 mm.
   - Nhãn: drei <Html center>, là một pill nền trắng chữ navy, cỡ chữ 12–13px.
     Đặt zIndexRange={[20, 0]}. Mặc định của Html là z-index rất lớn, sẽ đè lên menu toolbar.
     Đặt style pointerEvents 'none', để kéo xoay không bị nhãn chặn.
   - Nhãn ghi "Span 9.00 m", "Length 6.00 m", "Eave 3.00 m", "Ridge 3.79 m" (skillion: "High side …").
     Số lấy từ config.span, config.length, config.height và ridgeHeightMm(config), định dạng bằng formatLength.
   - Chỉ render khi showDimensions. Dimensions vẫn hiện ở cả ba view mode.
   - Kiểm: frameloop "demand" vẫn cập nhật vị trí nhãn khi xoay. Nếu nhãn đứng yên khi xoay thì báo lại.
f) pnpm --filter @sq/viewer3d build và typecheck.

VIỆC 3 — toolbar Guest (apps/site/src/app/quote/components/Stage.tsx, guest.css, icons.tsx)
a) State trong Stage:
   - viewMode: ViewMode, mặc định 'full'. Bỏ showRoof.
   - cameraView: CameraView, mặc định 'home'. Thêm cameraRequest: number.
   - showDims: boolean, mặc định false.
   - Bỏ state resetView. Reset view đặt cameraView 'home' và tăng cameraRequest.
   Truyền vào ShedViewer: viewMode, cameraView, cameraRequest, showDimensions, formatLength={metresLabel}.
b) Hàng nút, theo thứ tự: [2D plan][3D model] | [View mode ▾][Elevations ▾][Dimensions][Reset view] | [Tools (phone)].
   - Hai tab giữ nguyên code tablist hiện tại.
   - Bốn nút 3D nằm trong cụm .g-stage-tools như hôm nay. Ở tab 2D, hoặc khi config === null, cụm này ẩn và giữ
     chỗ (không đổi cách đang làm).
   - Mỗi nút có icon SVG (cùng style Svg trong icons.tsx) và chữ.
     Thêm icon mới vào icons.tsx: IconLayers (View mode), IconElevation (khối hộp có mũi tên hoặc mặt nhà),
     IconFrame (khung chữ A). Dimensions dùng IconRuler có sẵn, Reset view dùng IconRestart có sẵn.
     Không dùng emoji.
   - Nút dùng class có sẵn (.g-btn .g-btn-ghost hoặc .g-stage-btn), không tạo kiểu mới nếu không cần.
     Vùng chạm tối thiểu 44×44 px trên phone.
c) Menu (View mode, Elevations): tạo apps/site/src/app/quote/components/StageMenu.tsx dùng chung.
   - Trước khi viết, tìm trong apps/site xem đã có menu hay popover nào dùng lại được không, rồi ghi kết quả vào báo cáo.
   - Nút mở menu: aria-haspopup="menu", aria-expanded, aria-controls. Chữ trên nút cố định ("View mode",
     "Elevations"). Chế độ đang chọn hiện bằng dấu tích trong menu, không đổi chữ trên nút.
   - Menu: role="menu".
     View mode dùng role="menuitemradio" với aria-checked, có dấu tích ở mục đang chọn.
     Elevations dùng role="menuitem", không có dấu tích.
     Mỗi mục có icon nhỏ và chữ: "Full", "No roof", "Frame" / "Front", "Left", "Back", "Right", "Plan (top)".
   - Bàn phím: mở bằng Enter, Space hoặc ArrowDown, focus vào mục đang chọn (hoặc mục đầu). Lên/xuống di chuyển,
     Home/End nhảy đầu/cuối. Enter hoặc Space chọn và đóng menu. Esc đóng menu và trả focus về nút.
     Tab đóng menu.
   - Chuột/chạm: bấm ra ngoài thì đóng. Chọn xong thì đóng. Chỉ mở một menu tại một thời điểm.
   - Vị trí: thả xuống ngay dưới nút. Trên phone (390 px) menu không được tràn ra ngoài màn hình, nếu sát mép
     phải thì canh phải. z-index trên canvas và trên nhãn Dimensions.
d) Dimensions: <button aria-pressed={showDims}>Dimensions</button>, chữ cố định.
e) Phone (bp === 'phone'): hàng nút được phép xuống 2 dòng như hôm nay. Nếu 4 nút 3D cùng chữ làm hàng quá 2 dòng
   ở 390 px thì chỉ hiện icon, kèm aria-label và title bằng đúng chữ đầy đủ.
f) Sửa chú thích đầu Stage.tsx: bỏ đoạn nói "Hide roof", mô tả toolbar mới.

VIỆC 4 — kiểm tay (api + site đang chạy, pnpm build:inc sau khi sửa package)
Ở localhost:3063/quote → Building → tab 3D model, 1440×900:
- View mode → Frame: không còn tấm tường, mái, cửa, trim. Còn sàn, cột, kèo, mullion, purlin, giằng.
  → No roof: giống Hide roof cũ. → Full: như ban đầu.
- Elevations → Front, Left, Back, Right: mỗi lần camera nhìn thẳng vào đúng tường mà 2D đặt tên như vậy.
  Đối chiếu bằng cách thêm 1 roller door ở tường Left (Tools → Doors), cửa phải hiện ở góc Left.
  Plan (top): nhìn từ trên xuống, tường Front ở cạnh trên, giống tab 2D plan.
  Sau mỗi lần chọn vẫn xoay và zoom được. Bấm lại cùng mặt sau khi xoay thì camera về lại mặt đó.
- Đổi span từ 9 sang 12 khi đang ở Front: camera nhắm lại, nhà vẫn lọt khung.
- Dimensions bật: 4 nhãn đúng số (so với panel kích thước). Xoay thì nhãn đi theo. Mở menu View mode thì menu
  nằm TRÊN nhãn. Tắt thì nhãn mất.
- Reset view: về góc 3/4, giữ view mode và dimensions.
- Sang tab 2D plan: 4 nút 3D ẩn, hàng nút không nhảy. Quay lại 3D: view mode và dimensions còn nguyên.
- Bàn phím: Tab tới View mode, ArrowDown, đi lên/xuống, Enter chọn, Esc đóng thì focus về nút.
- Khổ 390×844: hàng nút không tràn ngang. Menu không ra ngoài màn hình. Kéo trên canvas vẫn xoay mô hình.
- Console không có lỗi hay warning mới.
- Dealer không đổi: mở localhost:3061, vào một quote, xem 3D. Nút Hide roof và Reset view của dealer vẫn chạy.
  Chỉ xem, không sửa gì.

VIỆC 5 — test và script đang dựa vào "Hide roof"
- e2e/guestQuote.spec.ts:293-307: thay đoạn bấm Hide roof bằng: mở "View mode", chọn menuitemradio "No roof",
  kiểm aria-checked, rồi vẫn so 2 ảnh khác nhau như cũ. Giữ nguyên ý của test.
- scripts/qa-guest-shots.mjs:137-160: đổi cách bấm Hide roof sang menu mới.
- Không sửa e2e/stepOne.spec.ts (dealer).
- Nếu có pnpm dev chạy sẵn: pnpm test:e2e -- e2e/guestQuote.spec.ts. Spec này gửi 1 yêu cầu thật vào DB local
  và tự xoá trong afterAll. Không chạy được thì ghi lý do.

VIỆC 6 — ảnh SAU, vào qa/guest-3d-toolbar-2026-12-02/after/
  1-toolbar-1440.png          toolbar mới, Full
  2-no-roof-1440.png          View mode → No roof (cặp với before/2)
  3-toolbar-390.png           khổ phone (cặp với before/3)
  4-viewmode-menu-1440.png    menu View mode đang mở
  5-frame-1440.png            Frame
  6-elevations-menu-1440.png  menu Elevations đang mở
  7-front-1440.png, 8-left-1440.png, 9-back-1440.png, 10-right-1440.png, 11-plan-top-1440.png
  12-dimensions-1440.png      Dimensions bật, góc 3/4
  13-dimensions-frame-1440.png  Dimensions + Frame
  14-menu-390.png             menu mở trên phone

KIỂM TRA CHUNG
- pnpm typecheck xanh. pnpm --filter @sq/core test xanh. pnpm --filter @sq/viewer3d test xanh (cameraFrame.test.ts
  cũ). pnpm --filter @sq/site-app build xanh.
- git status: chỉ đổi trong packages/core/src/domain/structure3d.ts, packages/viewer3d/src/**,
  apps/site/src/app/quote/**, e2e/guestQuote.spec.ts, scripts/qa-guest-shots.mjs, qa/guest-3d-toolbar-2026-12-02/,
  docs/. Thấy file khác thì DỪNG, báo lại.

BÁO CÁO (tiếng Việt): docs/reports/2026-12-02-guest-3d-toolbar.md
- Mỗi việc: sửa gì (file:line), kết quả lệnh.
- Bảng ảnh trước | sau cho 3 cặp có before. Các ảnh còn lại thì một bảng "sau" kèm 1 câu mô tả mỗi ảnh.
  Dùng <img src="../../qa/guest-3d-toolbar-2026-12-02/after/..." width="420">.
- Kết quả từng ý ở việc 4: đạt hay chưa.
- Chỗ làm khác plan, kèm lý do (ví dụ maxDistance, icon-only trên phone, menu dùng lại component nào).
- Thêm 1 mục ngắn "### Toolbar 3D trang Guest (02/12)" vào docs/smartquote-quote-editor-reference.md, gần mục
  "Camera, khung nhìn, Reset view" (~:1486): liệt kê 4 nút, các mục con, hướng Elevations theo tên tường Guest.
````

## Nghiệm thu (Claude sẽ làm khi agent báo xong)

- `git status`: không có file nào trong `apps/client` hay `apps/admin`. Dealer vẫn có Hide roof và Reset view, chạy như cũ.
- Mở `localhost:3063/quote`, kiểm lại từng ý ở việc 4, đặc biệt:
  - Front/Left/Back/Right khớp tên tường trên 2D.
  - Plan (top) xoay giống 2D.
  - Frame không còn sót trim hay gable.
  - Nhãn Dimensions không đè lên menu.
- Đủ 14 ảnh. Report có 3 cặp trước | sau.
- `structureParts` gọi không có `showCladding` thì cho đúng số part như trước (core test xanh).

## Ngoài phạm vi (làm sau nếu khách muốn)

- Camera orthographic cho elevation (hình chiếu đứng thật, không phối cảnh).
- Animation khi chuyển camera.
- HI RES / LOW RES.
- Dimensions trên tab 2D (2D đã có nhãn kích thước).
- Đưa toolbar mới sang dealer: chờ người dùng nhắc.
