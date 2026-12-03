# 2D chỉ xem ở trang Guest (dealer giữ 2D sửa được)

Ngày: 02/12, cập nhật 03/12. Thay cho `docs/plans/2026-12-02-2d-view-only-3d-default.md` (plan đó làm nhầm vào editor dealer).
Trạng thái: **giao agent 03/12**. Người dùng bật lại việc này sau khi tạm hoãn ngày 02/12.
Phải làm **sau** `docs/plans/2026-12-02-dealer-revert-2d.md`, vì plan đó trả `apps/client` về HEAD.
Plan này chỉ sửa `apps/site` và `docs/specs`.

## Người dùng chốt

- **Trang Guest** (`apps/site`, `localhost:3063/quote`, bước ② Building, tab "2D plan"): 2D **chỉ để xem**.
- **Editor dealer** (`apps/client`, `localhost:3061`): 2D **vẫn sửa được**. Plan này không đụng dealer.
- Hai trang là hai app riêng, không dùng chung code 2D:
  - Guest vẽ bằng `GuestPlan.tsx` (SVG).
  - Dealer vẽ bằng `Render2D.tsx` và `PlanCanvas.tsx` (Konva).

## Hiện trạng (kiểm lại trong code 03/12, sau commit toolbar 3D 2cf9ef7)

**`apps/site/src/app/quote/components/GuestPlan.tsx`:** 874 dòng, không có thay đổi chưa commit. 2D đang sửa được:

- Kéo cửa dọc tường: `onPointerDown` (:232), gesture `kind: 'drag'` (:72, :258).
- Chạm cửa mở popover đổi cỡ, đổi tường, motor, xoá: `setPopover({ kind: 'opening' … })` (:340).
- Chạm tường mở popover thêm cửa: `kind: 'wall'` (:353).
- Popover là `PlanPopover` (:583, định nghĩa ở :700).
- Mỗi cửa là một tab stop: `tabIndex={0}` và `onOpeningKey` (:362, :542–545). Enter mở popover; mũi tên dời 100 mm.
- Chú thích đầu file (:40–51) mô tả đúng các hành vi trên.

**Nơi dùng GuestPlan:** chỉ `Stage.tsx`.

- Import ở :18, render ở :291.
- Stage mặc định mở 3D khi có WebGL (:128–145), nên muốn xem 2D phải bấm tab "2D plan".
- Toolbar 3D (`.g-stage-tools`) bị ẩn ở tab 2D (:153, :208). **Giữ nguyên.**

**Mọi việc sửa cửa đã có chỗ khác:**

- Panel **Doors & windows** (`ControlAccordion.tsx`, `GROUP_TABS` :74, `OpeningControls`): thêm, xoá, đổi cỡ, đổi tường, vị trí Left/Centre/Right, motor.
  Tên nhóm trên rail là "Doors and windows". Tiêu đề panel là "Doors & windows".
- Trợ lý AI (`AssistantPanel.tsx`) cũng sửa được cửa.

**Bỏ kéo trên 2D thì khách chỉ còn 3 vị trí** (Left/Centre/Right). Spec `docs/specs/quote-tiers-guest.md:272`
rút từ 7 nút vị trí còn 3, *vì* kéo trên 2D đã cho vị trí chính xác. Plan này chấp nhận còn 3 vị trí.
Muốn chính xác hơn thì làm việc riêng sau, ví dụ thêm ô nhập offset trong panel Doors.

**e2e:** `e2e/guestQuote.spec.ts`

- :320 bấm tab "2D plan".
- :321 dựa vào `role="group"` có tên `/Floor plan/`.
- Không test nào kéo hay chạm cửa trên 2D.

## Prompt cho agent (copy nguyên phần dưới)

````text
SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2): cho 2D của trang Guest (apps/site, localhost:3063/quote)
thành CHỈ XEM. Editor dealer (apps/client) KHÔNG đổi, vẫn sửa được 2D.
Đọc trước: CLAUDE.md ở gốc repo, docs/plans/2026-12-02-guest-2d-view-only.md.
Điều kiện trước: việc trả dealer về HEAD (docs/plans/2026-12-02-dealer-revert-2d.md) đã xong; `git status --short apps/client` rỗng.
Nếu chưa rỗng thì DỪNG và báo lại.

RÀNG BUỘC
- Không commit, không push. Giữ kiểu xuống dòng của từng file (file cũ là CRLF). Dùng localhost, không dùng 127.0.0.1.
- Chỉ sửa: apps/site/src/app/quote/components/GuestPlan.tsx, apps/site/src/app/quote/guest.css (nếu cần),
  docs/specs/quote-tiers-guest.md, docs/smartquote-quote-editor-reference.md (một mục mới), và report, ảnh qa của việc này.
- Không sửa apps/client, apps/admin, apps/api, packages/*. Không đụng BOM, giá, ENGINE_VERSION.
- Không sửa Stage.tsx, StageMenu.tsx, toolbar 3D, designOps.ts, ControlAccordion.tsx, AssistantPanel.tsx.
- Cây làm việc còn nhiều thay đổi chưa commit của việc khác: wind region trong apps/api, contracts, AddressPanel,
  store.ts, siteGeo. KHÔNG restore, format hay sửa chúng.

VIỆC
0. Chụp ảnh TRƯỚC khi sửa vào qa/guest-2d-view-only-2026-12-02/before/.
   Dùng cửa sổ 1440×900 và thiết kế mặc định Garage 9×6 có sẵn cửa. Bấm tab "2D plan" (mặc định đang là 3D). Chụp:
   1-plan.png: tab 2D, không bấm gì.
   2-wall-tap.png: chạm một bức tường (lúc này còn hiện popover thêm cửa).
   3-door-tap.png: chạm một cửa (lúc này còn hiện popover).
   4-phone-390.png: cùng màn 2D ở khổ 390×844.
   Sau khi sửa, chụp ảnh SAU cùng tên, cùng cỡ, vào .../after/.
   Có thể sửa scripts/qa-guest-shots.mjs hoặc viết script riêng trong thư mục qa đó.
1. GIỮ trong GuestPlan:
   - Vẽ mặt bằng, nhãn kích thước, tên tường, cửa và cửa sổ.
   - Phóng to/thu nhỏ: nút +/−, chụm hai ngón, Ctrl + lăn chuột. Nút Fit.
   - Dời khung nhìn khi đang phóng to: kéo một ngón hoặc kéo chuột ở bất kỳ chỗ nào, kể cả lên cửa.
     Trước đây kéo một ngón là dời cửa, nay là dời khung nhìn.
   - Ở zoom 1, vuốt một ngón vẫn cuộn trang (touch-action pan-y).
   - Thông báo "Fix the building size to see the plan." khi cỡ sai.
   - role="group" với aria-label "Floor plan, ..." (e2e/guestQuote.spec.ts:321 dựa vào nó).
2. BỎ:
   - Kéo cửa (gesture 'drag').
   - Popover chạm tường (thêm cửa).
   - Popover chạm cửa (đổi cỡ, đổi tường, motor, xoá); bỏ luôn PlanPopover.
   - Tab stop, Enter và phím mũi tên trên từng cửa (tabIndex, onOpeningKey).
   - Con trỏ grab/pointer trên cửa và tường.
   Xoá luôn code, state, type và import không còn dùng: Popover, setPopover, ChipRadios, IconPlus, IconTrash nếu
   không còn chỗ dùng, và các hàm core chỉ phục vụ kéo. Không để lại cờ bật/tắt; bản cũ vẫn còn trong git (HEAD).
   CSS trong guest.css chỉ phục vụ popover hay tay nắm của 2D thì xoá. Trước khi xoá, grep class đó trong toàn apps/site.
   Không chắc thì để nguyên và ghi vào báo cáo.
3. Mỗi cửa có <title> trong SVG gồm tên và cỡ, ví dụ "Roller door 1 · 3.0 × 3.0 m".
   Lấy theo cách openingNames/sizeLabel đang làm, để rê chuột vẫn đọc được.
4. Thêm 1 dòng chữ nhỏ dưới mặt bằng (trong khung 2D, không đè lên hình). Dùng class chữ phụ có sẵn trong guest.css:
   "The plan is for viewing. Add or change doors and windows in Doors & windows."
   "Doors & windows" là tiêu đề nhóm thật (ControlAccordion.tsx GROUP_TABS :74). Nếu làm được gọn thì cho nó là nút
   mở đúng nhóm đó qua toggleToolsGroup('g-group-doors') trong ../panels. Không được thì để chữ thường.
   Ở 390×844, dòng này không được đẩy mặt bằng ra khỏi khung.
5. Sửa chú thích đầu file GuestPlan.tsx (:40–51) cho khớp hành vi mới.
6. Sửa docs/specs/quote-tiers-guest.md:
   - :233–236: bỏ "kéo một ngón để dời cửa"; kéo một ngón khi phóng to là dời khung nhìn.
   - :243: ghi "2D chỉ xem (03/12): cửa sửa ở panel Doors & windows hoặc qua trợ lý".
   - :272: bỏ "hoặc kéo trên 2D"; ghi vị trí còn 3 nút và không còn kéo 2D.
   - :348–376 (quyết định 2026-11-17 "khách tương tác trên 2D"): thêm 1 dòng "Thay bằng 03/12: 2D chỉ xem."
     Không xoá nội dung cũ.
7. docs/smartquote-quote-editor-reference.md: thêm mục "### 2D trang Guest chỉ xem (03/12)", 5–10 dòng, nói giữ gì,
   bỏ gì và sửa cửa ở đâu. Đặt ngay sau mục "### Toolbar 3D trang Guest (02/12)".
   KHÔNG đụng các đoạn khác của file: trong đó còn đoạn wind region chưa commit.

KIỂM TRA
- `pnpm --filter @sq/site-app typecheck` và `pnpm --filter @sq/site-app build`.
- `pnpm --filter @sq/site-app test`, nếu có.
- Chạy api + site (start\start-306.bat hoặc pnpm dev). Mở localhost:3063/quote, điền bước Start, sang Building,
  bấm tab "2D plan", rồi thử:
  - Chạm tường và chạm cửa: không có gì bật lên, thiết kế không đổi.
  - Kéo cửa ở zoom 1: cửa đứng yên. Khi đã phóng to: khung nhìn dời, cửa đứng yên.
  - Tab bằng bàn phím không dừng ở từng cửa.
  - Zoom +/−, Ctrl + lăn chuột và Fit vẫn chạy.
  - Panel Doors & windows thêm, xoá, đổi tường, đổi vị trí cửa: 2D và 3D đổi theo.
  - Chuyển lại tab 3D: toolbar 3D (View mode, Elevations, Dimensions, Reset) vẫn chạy như trước.
  - Console không có lỗi.
- Khổ 390×844: vuốt ở zoom 1 cuộn trang, chụm hai ngón vẫn phóng to, dòng hướng dẫn không tràn.
- e2e (nên chạy, cần pnpm dev đang chạy): `pnpm test:e2e -- e2e/guestQuote.spec.ts`.
  Spec này gửi 1 yêu cầu thật vào DB local và tự xoá trong afterAll.

BÁO CÁO
- Viết docs/reports/2026-12-02-guest-2d-view-only.md bằng tiếng Việt. Mỗi mục gồm:
  - sửa gì (file:line);
  - bảng ảnh trước | sau (<img src="../../qa/guest-2d-view-only-2026-12-02/before/1-plan.png" width="420">);
  - kết luận đạt hay chưa.
- Có đủ 4 cặp ảnh. Ảnh 2 và 3 của "sau" phải cho thấy không còn popover.
- Dán kết quả typecheck, build, e2e (nếu chạy) và `git status --short apps/client` (phải rỗng).
- Liệt kê CSS đã xoá hoặc để lại, và những chỗ làm khác plan kèm lý do.
````

## Nghiệm thu (Claude sẽ làm khi agent báo xong)

- `git status --short apps/client` rỗng. Diff chỉ nằm trong các file được phép.
- `GuestPlan.tsx` không còn `setPopover`, gesture `'drag'`, `tabIndex` trên cửa hay `onOpeningKey`.
  Zoom, pan và Fit còn nguyên. `role="group"` "Floor plan" còn.
- Trang Guest: chạm hay kéo trên 2D không sửa được gì. Panel Doors & windows vẫn sửa được. Toolbar 3D không đổi.
- Report có đủ 4 cặp ảnh. Typecheck và build xanh.
