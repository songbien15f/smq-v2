# 2D trang Guest chỉ xem — báo cáo (03/12)

Plan: `docs/plans/2026-12-02-guest-2d-view-only.md`. Điều kiện trước đạt: `git status --short apps/client`
rỗng, HEAD `c7c7195`. Chỉ sửa `GuestPlan.tsx`, `guest.css`, spec, mục tài liệu và thư mục qa của việc này.
Không commit, không push.

## Việc 1 — GIỮ

`apps/site/src/app/quote/components/GuestPlan.tsx`

- Mặt bằng, nhãn kích thước, tên tường, cửa/cửa sổ: phần vẽ không đổi (`:225-320`).
- Zoom: nút +/− và Fit (`:322-343`), chụm hai ngón + Ctrl + lăn chuột (pinch `:174-200`, wheel
  `:137-146`). Đo: Ctrl-wheel đổi `viewBox` từ `…13700×9879` sang `…6122×4414`; Fit trả lại đúng
  `…13700×9879`.
- Dời khung nhìn khi phóng to: `gesture 'pan'` (`:46`, `:148-166`, `:178-200`), kéo được ở mọi chỗ
  kể cả trên cửa. Đo: zoom 1.5 rồi kéo 60×20 px → `viewBox` x/y đổi, thiết kế không đổi.
- Ở zoom 1, vuốt một ngón cuộn trang: `touchAction` là `pan-y`; đo ở 390, vuốt dọc làm `scrollY`
  65 → 170/229.
- Chụm hai ngón vẫn phóng to: CDP pinch ở 390 làm `viewBox` `17360×12581` → `4340×3145`,
  `visualViewport.scale` giữ 1 (phóng mặt bằng, không phóng trang).
- Thông báo "Fix the building size to see the plan." giữ nguyên (`:117-123`).
- `role="group"` + `aria-label` "Floor plan, …" giữ nguyên (`:234-235`); e2e vẫn qua.

## Việc 2 — BỎ

- Kéo cửa: xoá biến thể `'drag'` của `Gesture`, nhánh drag trong `onPointerMove`, nhánh mở popover
  trong `onPointerUp`.
- Popover chạm tường và chạm cửa: xoá `Popover` type, `popover`/`setPopover`, hai `useEffect` đóng
  popover, `PlanPopover`, `OffsetInput`, `POP_*`, `POP_POSITIONS`.
- Tab stop/Enter/mũi tên trên cửa: xoá `tabIndex`, `role="button"`, `aria-label`, `onKeyDown`,
  `onOpeningKey`, `KEY_STEP_MM`; đo `document.querySelectorAll('.g-plan-svg [tabindex]').length = 0`.
- Con trỏ grab/copy: xoá `<line className="g-plan-handle">`, khối `.g-plan-wallhit` và `data-wall`;
  đo `cursor` của `.g-plan-opening` là `auto`, không còn `.g-plan-wallhit`.
- Import/state không dùng: `WallSide`, `planPointToWallU`, `WALLS`, `WALL_NAMES`, `addOpening`,
  `removeOpening`, `moveOpening`, `positionOf`, `positionOpening`, `setMotorised`, `setOpeningSize`,
  `setOpeningWall`, `countOf`, `ruleFor`, `snap`, `SNAP_MM`, `wallLength`, `updateDesign`, `Fit`,
  `Position`, `ChipRadios`, `IconPlus`, `IconTrash`, `message`, `announce`, `returnFocus`, `popRef`,
  `toPlan`. Không để lại cờ bật/tắt.

## Việc 3 — `<title>` mỗi cửa

`GuestPlan.tsx:294-301` — mỗi `<g className="g-plan-opening">` có
`<title>{`${openingNames[i]} · ${sizeLabel(spec.size)}`}</title>`. Đo trong trình duyệt:
`"Roller door 1 · 3.0 × 2.1 m"` (cửa mặc định của Garage).

## Việc 4 — dòng hướng dẫn dưới mặt bằng

- `GuestPlan.tsx:354-360`: `<p className="g-hint g-plan-hint">` với câu đúng như plan; "Doors & windows"
  là `<button className="g-plan-hint-link">` gọi `toggleToolsGroup('g-group-doors')` (`:6`, `:356`).
  Đo: bấm nút mở thẻ thiết kế với `data-left="open"` và panel `#g-tools-panel-doors` không `hidden`.
- Bố cục: `.g-plan` thành cột flex, mặt bằng nằm trong `.g-plan-draw` (`:225`) nên dòng chữ là một
  hàng riêng, không đè hình. Ở 1440: SVG đáy 758, hint đỉnh 758 (`overlap: false`). Ở 390: hint
  356 × 40 px trong màn 390, `draw` 356 × 258, `overflowX = 0`.

## Việc 5 — chú thích đầu file

`GuestPlan.tsx:8-30` mô tả đúng: bản vẽ để xem, cửa sửa ở panel/trợ lý, zoom/pan/Fit giữ, mỗi cửa có
`<title>`.

## Việc 6 — spec `docs/specs/quote-tiers-guest.md`

- `:233`: bỏ "kéo một ngón để dời cửa"; nay kéo một ngón khi phóng to là dời khung nhìn, zoom 1 cuộn trang.
- `:243`: "2D chỉ xem (03/12): cửa sửa ở panel Doors & windows hoặc qua trợ lý".
- `:272`: bỏ "hoặc kéo trên 2D"; ghi còn 3 nút vị trí và không còn kéo 2D.
- `:352`: thêm "**Thay bằng 03/12: 2D chỉ xem.**" trong mục quyết định 2026-11-17; nội dung cũ giữ nguyên.

## Việc 7 — tài liệu editor

`docs/smartquote-quote-editor-reference.md:1516-1525`: mục "### 2D trang Guest chỉ xem (03/12)" ngay
sau mục Toolbar 3D (02/12), 9 dòng: giữ gì, bỏ gì, sửa cửa ở đâu, dealer không đổi. Không đụng đoạn
wind region hay mục khác.

## Ảnh trước | sau

Cùng luồng: Garage → Ballarat → liên hệ → Building → span 9 m → tab "2D plan", cùng 1440 × 900
(ảnh 4: 390 × 844).

**1 — tab 2D, không bấm gì**

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-2d-view-only-2026-12-02/before/1-plan.png" width="420"> | <img src="../../qa/guest-2d-view-only-2026-12-02/after/1-plan.png" width="420"> |

**2 — chạm một bức tường**

| Trước (popover thêm cửa) | Sau (không có gì) |
|---|---|
| <img src="../../qa/guest-2d-view-only-2026-12-02/before/2-wall-tap.png" width="420"> | <img src="../../qa/guest-2d-view-only-2026-12-02/after/2-wall-tap.png" width="420"> |

**3 — chạm một cửa**

| Trước (popover đổi cửa) | Sau (không có gì) |
|---|---|
| <img src="../../qa/guest-2d-view-only-2026-12-02/before/3-door-tap.png" width="420"> | <img src="../../qa/guest-2d-view-only-2026-12-02/after/3-door-tap.png" width="420"> |

**4 — 390 × 844**

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-2d-view-only-2026-12-02/before/4-phone-390.png" width="180"> | <img src="../../qa/guest-2d-view-only-2026-12-02/after/4-phone-390.png" width="180"> |

Ảnh 1, 2, 3 của "sau" **giống nhau từng byte** (cùng 144 445 bytes): chạm tường/cửa không mở gì và
không đổi thiết kế. Ảnh "trước" 2 và 3 khác 1 vì có popover.

## Kết quả kiểm

| Mục | Kết quả |
|---|---|
| Chạm tường, chạm cửa | 0 dialog, `viewBox` không đổi, `localStorage` thiết kế không đổi — **đạt** |
| Kéo cửa ở zoom 1 | `viewBox` và thiết kế không đổi — **đạt** |
| Kéo khi đã phóng to | `viewBox` dời, thiết kế không đổi — **đạt** |
| Tab bàn phím | 0 tab stop trong SVG — **đạt** |
| Zoom +/−, Ctrl + lăn, Fit | chạy — **đạt** |
| Panel Doors & windows thêm cửa | 1 → 2 cửa trên 2D, thiết kế đổi — **đạt** |
| Toolbar 3D sau khi quay lại tab 3D | View mode / Elevations / Dimensions / Reset view còn, canvas có — **đạt** |
| Console (luồng thường) | 0 lỗi — **đạt** (xem ghi chú dưới) |
| 390: vuốt cuộn trang, pinch zoom, dòng chữ không tràn | cuộn 65→229; pinch `viewBox` 17360→4340; `overflowX = 0` — **đạt** |

Lệnh:

- `pnpm --filter @sq/site-app typecheck` — xanh.
- `pnpm --filter @sq/site-app build` — xanh (6 route).
- `pnpm --filter @sq/site-app test` — **10/10 pass** (`siteGeo.test.ts`).
- `pnpm exec playwright test e2e/guestQuote.spec.ts --project=guest` — **5/5 pass**. Lần chạy ngay sau
  `next build` có 1 test phone hỏng khi chờ nút Garage (trang trắng lúc dev server biên dịch lại);
  chạy lại khi server nóng: 5/5, không phải lỗi sản phẩm.
- `git status --short apps/client` — **rỗng**.

## CSS đã xoá / để lại

Đã xoá (grep toàn `apps/site` trước khi xoá: chỉ `GuestPlan.tsx` dùng):

- `.g-plan-wallhit` (vùng chạm tường, con trỏ copy).
- `.g-plan-handle`, `.g-plan-handle:active`, `.g-plan-handle:focus-visible` (tay nắm cửa, con trỏ grab).
- `.g-plan-opening.is-active .g-plan-sym` (tô cửa đang mở popover).
- `.g-plan-message` (thông báo lỗi của popover).
- Toàn bộ khối `.g-popover*` (`.g-popover`, `-title`, `-sub`, `-note`, `-actions`, `-btn`, `-max`,
  `-row`, `-close`, `-opening`, `-offset`, `-offset-row`, và ba rule `.g-popover-opening .g-chip*`).

Để lại: `.g-plan`, `.g-plan-svg`, `.g-plan-floor`, `.g-plan-outline`, `.g-plan-bay`, các rule
dimension/wallname, `.g-plan-sym`, `.g-plan-fill`, `.g-plan-track`, `.g-plan-zoom`, `.g-icon-btn`,
`.g-hint`, `.g-input`, `.g-field-error`, `.g-chip*`, `.g-switch` — chúng còn dùng ở nơi khác hoặc
vẫn cần cho khung vẽ.

Thêm: `.g-plan` thành cột flex; `.g-plan-draw`, `.g-plan-hint`, `.g-plan-hint-link`,
`.g-plan-hint-link:focus-visible` (`guest.css:1725-1817`).

## Chỗ làm khác plan (kèm lý do)

1. **Đặt span 9 m bằng tay.** Plan ghi "Garage 9×6", nhưng cỡ khởi đầu thật của loại Garage là
   6 × 6 m; ảnh chụp mở nhóm Size và nhập 9 m để đúng cỡ plan yêu cầu. Cùng một luồng cho cả
   before và after.
2. **Thêm một lớp bọc `.g-plan-draw`.** Để dòng hướng dẫn là hàng riêng dưới hình (không đè), SVG
   phải đo theo phần còn lại; đo trực tiếp trên `.g-plan` sẽ tính cả dòng chữ và hình bị cắt. Đây là
   thay đổi CSS nhỏ, được phép.
3. **Xoá luôn `.g-plan-message`.** Nó chỉ phục vụ lỗi của popover đã bỏ; grep xác nhận không còn chỗ
   dùng. Nếu sau này cần thông báo lỗi trên 2D thì thêm lại.
4. **Ghi nhận một cảnh báo có sẵn, không sửa.** Khi thêm **hai cửa giống hệt nhau** trong panel,
   React báo trùng key `Roller door 3.0 × 2.1 m · Front wall`; nguồn là `SummaryBar.tsx:100`
   (`key={v}` trên các dòng tóm tắt), không liên quan `GuestPlan` và không nằm trong phạm vi được
   sửa (chỉ GuestPlan/guest.css/docs). Luồng thường (một cửa, chạm/kéo/zoom/3D) không phát cảnh báo.
5. **e2e chạy bằng `--project=guest`** thay vì `pnpm test:e2e -- e2e/guestQuote.spec.ts`: lệnh sau
   chạy cả suite (24 test dealer phụ thuộc phiên `e2e/.auth`), không cần cho việc này.
