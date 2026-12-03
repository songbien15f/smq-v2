# Guest polish 03/12 — key trùng, chữ BACK bị chật ở 390 px, nhãn Ridge thấp, vùng gió thành phố lớn

Trang: Guest `/quote` (`apps/site`, http://localhost:3063/quote). Ba lỗi nhỏ còn lại sau đợt "Guest 2D chỉ xem" (A–C) và một lỗ hổng của vùng gió suburb (D).
Một coder, làm tuần tự A → B → C → D.

## Ràng buộc (bắt buộc)

- **Không commit, không push.** Để mọi thay đổi trong working tree.
- File đang dùng **CRLF**, giữ nguyên CRLF (không đổi line ending cả file).
- Chỉ sửa: `apps/site/src/app/quote/components/SummaryBar.tsx`, `apps/site/src/app/quote/components/GuestPlan.tsx`,
  `apps/site/src/app/quote/guest.css`, `packages/viewer3d/src/Dimensions3D.tsx`, file report và ảnh QA;
  riêng mục D: `tools/wind-suburb/{build.py,check.ts,README.md}`, `packages/core/src/domain/suburbWindRegionData.ts`
  (**chỉ sinh lại bằng build.py, không sửa tay**), `packages/core/src/domain/__tests__/suburbWindRegion.test.ts`,
  mục vùng gió trong `docs/smartquote-quote-editor-reference.md`.
- **Không đụng**: `apps/client` (dealer — 2D dealer vẫn phải sửa được), `apps/admin`, `apps/api`,
  `packages/core/src/lib/bom/**`, pricing, `ENGINE_VERSION`, geometry 2D trong core (đang đóng băng).
- Vùng gió đã commit (`af16c7d`). Ngoài các file mục D liệt kê ở trên, **không** sửa `AddressPanel.tsx`, `store.ts`,
  `siteGeo*`, `packages/contracts/src/guest.ts`, `apps/api/**`, `suburbWindRegion.ts` (hàm tra giữ nguyên).
  Không `git restore`/`git checkout` bất kỳ file nào.
- Mục D: không gọi Google, không cài gói vào máy chung (chỉ dùng `tools/wind-suburb/.venv` có sẵn).
- Không đọc/in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`.
- Dùng `localhost`, không dùng `127.0.0.1`.
- Viewer3d được app dùng qua `dist`: sau khi sửa `Dimensions3D.tsx` phải `pnpm --filter @sq/viewer3d build`
  (hoặc đang chạy `pnpm dev`) rồi mới chụp ảnh.

## A. Key React trùng trong Design summary (bug)

**Fact:** `SummaryBar.tsx:98` — `row.value.map((v) => <span key={v}>{v}</span>)`. Khi khách thêm 2 cửa giống hệt
(ví dụ 2 roller door cùng cỡ, cùng tường) thì `row.value` có 2 chuỗi giống nhau → React cảnh báo
"Encountered two children with the same key" và có thể render sót/lặp dòng.

**Sửa:** key theo chỉ số + giá trị: `row.value.map((v, i) => <span key={`${i}-${v}`}>{v}</span>)`.
Grep thêm trong `apps/site/src/app/quote/**` mẫu `key={v}` / `.map((v) =>` cho cùng loại danh sách
(`summaryRows`) — nếu chỗ khác render `row.value` thì sửa giống vậy; không sửa chỗ key đã duy nhất.

**Kiểm:** thêm 2 cửa giống hệt → mở "Design summary" → cả 2 dòng hiện, console không còn cảnh báo key trùng.

## B. Chữ "BACK" chật cạnh nút zoom ở 390 px (cosmetic)

**Fact:** từ đợt 2D chỉ xem, dưới bản vẽ có thêm dòng hint (`GuestPlan.tsx:354`, `.g-plan-hint` ở `guest.css:1796`),
nên `.g-plan-draw` (`guest.css:1734`) thấp đi. Nút zoom là `position:absolute; right:8px; bottom:8px`
(`.g-plan-zoom`, `guest.css:1788`) nằm đè/sát chữ BACK (`GuestPlan.tsx:283`, `y = length + px(24)`).
So `qa/guest-2d-view-only-2026-12-02/before/4-phone-390.png` với `after/4-phone-390.png`.

**Yêu cầu:** ở 390 px, chữ BACK và dải kích thước dưới cùng không bị nút zoom che hay chạm (cách ≥ 8 px).
Ở 768/1440 px không xấu đi.

**Cách sửa (chọn cách nhẹ nhất, ưu tiên theo thứ tự):**
1. Dành chỗ cho hàng zoom khi tính khung vẽ: lề dưới của viewBox/fit (vùng `MM`/padding mà `GuestPlan` dùng để fit
   bản vẽ vào `.g-plan-draw`) cộng thêm chiều cao hàng nút zoom (~ 36 px + 8 px) — chỉ khi khung hẹp, hoặc luôn luôn
   nếu không làm bản vẽ desktop nhỏ đi rõ.
2. Hoặc ở `@media (max-width: 480px)` chuyển `.g-plan-zoom` lên góc trên phải (`top: 8px; bottom: auto`) nếu góc trên
   không đè chữ FRONT/kích thước.
Không đổi geometry, không đổi kích thước nút zoom (giữ ≥ 44 px vùng chạm nếu đang có), không bỏ dòng hint.

## C. Nhãn "Ridge"/"High side" nằm thấp trên đường của nó (cosmetic, làm sau cùng)

**Fact:** `packages/viewer3d/src/Dimensions3D.tsx:137` — `at: [peakX + LABEL_GAP, peak * 0.22, backZ]`.
Comment ngay trên (dòng ~134–136) giải thích: đặt cao hơn thì nhãn trôi lên trên mái khi nhìn từ camera mặc định
(đo được y ≈ 378 trong khi mái kết thúc ≈ 324). Vì vậy nhãn đang nằm ở 1/5 dưới của đường đo, trông "rơi xuống đất".

**Yêu cầu:** nhãn nằm gần giữa đường Ridge hơn (mục tiêu khoảng 0.35–0.45 của `peak`) **nhưng không đè lên mái**
ở camera mặc định và ở các view Front/Back/Left/Right của toolbar 3D, cho cả mái gable và skillion.
Thử vài giá trị, chụp, chọn giá trị cao nhất không đè. Nếu không giá trị nào > 0.22 đạt thì **giữ 0.22** và ghi lý do
vào report — đó là kết quả hợp lệ. Cập nhật comment cho khớp số mới. Không đổi `LABEL_GAP`, không đổi đường đo.

## D. Thành phố lớn không ra vùng gió ở chế độ suburb (bug dữ liệu)

**Fact (đã kiểm 03/12 trên `dist`):** `estimateSuburbWindRegion` trả `null` cho **Cairns, Townsville, Brisbane,
Bundaberg, Gladstone, Rockhampton (QLD)** và **Darwin (NT)** — đúng các thành phố khách hay chọn. Lý do: sách giá
(`country_surburb`) ghi tên trơn ("Cairns"), còn ABS SAL 2021 đặt tên trung tâm là "Cairns City", "Bundaberg Central"…,
và không có SAL nào tên trơn trong bang đó → không khớp tên. Bảng sinh hiện có: `CAIRNS CITY` C, `TOWNSVILLE CITY` C,
`DARWIN CITY` C, `BRISBANE CITY` B, `BUNDABERG CENTRAL` C, `GLADSTONE CENTRAL` C (QLD), `ROCKHAMPTON CITY` C.
Không trả sai vùng — chỉ trả null — nên đây là thiếu, không phải sai. `GLADSTONE` NSW/SA/TAS là nơi khác, đã có chữ A,
**không được đổi**.

**Sửa ở bước sinh bảng (`tools/wind-suburb/build.py`), không sửa hàm tra:** sau khi có `table`, `seen`, `duplicated`,
thêm bước "alias trung tâm thành phố":
- Với mỗi SAL `(state, name)` có chữ trong `table` mà `name` kết thúc bằng `" CITY"` hoặc `" CENTRAL"`: `base` = tên bỏ
  hậu tố.
- Chỉ thêm `table[state][base] = letter` khi **cả ba** đúng: (1) `(state, base)` **không có trong `seen`** (không SAL nào
  tên đó, kể cả SAL vắt ranh/trùng tên đã bị loại), (2) sách giá có dòng `country_surburb` đúng `(state, base)`,
  (3) không có hai alias khác chữ cùng trỏ về một `(state, base)` (nếu có → bỏ, để null).
- Bỏ qua tên bắt đầu bằng `"ACT REMAINDER"`. Canberra ACT vẫn null — không tự bịa.
- In danh sách alias đã thêm (state, base ← SAL name, chữ, postcode trong sách giá) và đếm vào `stats.json`
  (khoá mới `aliasCityCentral`); comment đầu file sinh và `README.md` ghi luật này.
- Chạy lại `build.py` trong `.venv` của tool (cách chạy trong `README.md`), so `stats-old.json`/`stats.json`:
  `salWithLetter` không được giảm, `bookWithLetter` tăng đúng bằng số alias.

**Test (`suburbWindRegion.test.ts`, thêm):** Cairns QLD → C, Townsville QLD → C, Darwin NT → C, Brisbane QLD → B,
Bundaberg QLD → C, Gladstone QLD → C, Rockhampton QLD → C; **giữ**: Gladstone NSW → A, Gladstone TAS → A,
Bundarra NSW → null, Canberra ACT → null, Homebush/Melbourne/Parramatta như cũ.
`tools/wind-suburb/check.ts` thêm vài thị trấn ở dạng tên trơn (Cairns, Townsville, Darwin) và vẫn 20/20 + mới đều khớp.

**Kiểm trên trang:** chế độ suburb, gõ "Cairns" → chọn Cairns QLD 4870 → hộp gió "Region C"; F5 vẫn "Region C".
Bundle: sau `pnpm --filter @sq/site-app build`, grep `BUNDARRA` trong `apps/site/.next/static` vẫn **không thấy**.
Tài liệu: thêm 1–2 dòng vào mục "Vùng gió: nguồn cho cả hai chế độ…" của reference doc về luật alias.

## Kiểm tra (chạy và dán output tóm tắt vào report)

```
pnpm --filter @sq/viewer3d build
pnpm build:inc                      # core có bảng mới
pnpm --filter @sq/core exec vitest run src/domain/__tests__/suburbWindRegion.test.ts
pnpm --filter @sq/core test
pnpm --filter @sq/site-app typecheck
pnpm --filter @sq/site-app test
pnpm --filter @sq/site-app build
pnpm test:e2e        # cần pnpm dev đang chạy
```

Console trang `/quote` không có lỗi/cảnh báo mới (đặc biệt key trùng).

## Report + ảnh (bắt buộc)

- Ảnh trước (chụp TRƯỚC khi sửa) và sau, cùng kích thước, lưu ở `qa/guest-polish-2026-12-03/{before,after}/`:
  1. `1-summary-2-doors.png` — Design summary với 2 cửa giống nhau (1440).
  2. `2-plan-390.png` — bước có bản vẽ 2D ở 390 px (thấy rõ BACK + nút zoom).
  3. `3-plan-768.png` và `4-plan-1440.png` — 2D ở tablet/desktop (để chứng minh không xấu đi).
  4. `5-3d-ridge-gable.png`, `6-3d-ridge-skillion.png` — 3D bật Dimensions, camera mặc định (1440).
  5. `7-suburb-cairns.png`, `8-suburb-cairns-f5.png` — hộp gió sau khi chọn Cairns QLD và sau F5 (1440).
- Script chụp để cạnh ảnh (`qa/guest-polish-2026-12-03/capture.mjs`).
- Report `docs/reports/2026-12-03-guest-polish.md`: mỗi mục A/B/C/D (D kèm bảng alias + so stats) ghi sửa gì (file:line), ảnh trước/sau cạnh nhau,
  output các lệnh kiểm, và mục nào không đạt/giữ nguyên + lý do.
- Nếu đổi hành vi hiển thị 2D/3D, thêm 1–2 dòng vào `docs/smartquote-quote-editor-reference.md` mục
  "### 2D trang Guest chỉ xem (03/12)" (chỉ thêm, không xoá phần vùng gió).
