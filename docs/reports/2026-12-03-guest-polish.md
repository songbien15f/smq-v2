# Guest polish 03/12 — báo cáo

Trang Guest `/quote` (`apps/site`, localhost:3063). Bốn mục A–D làm tuần tự. Không commit, không push.
Chỉ sửa các file trong plan; `apps/client`, `apps/admin`, `apps/api`, `packages/contracts`, `AddressPanel`,
`store.ts`, `siteGeo*`, BOM/pricing/`ENGINE_VERSION` không đổi.

## A. Key React trùng trong Design summary — PASS

- `apps/site/src/app/quote/components/SummaryBar.tsx:100`: `row.value.map((v, i) => <span key={`${i}-${v}`}>{v}</span>)`.
  Grep `apps/site/src/app/quote` không còn `key={v}` nào khác.
- Trước: thêm 2 cửa giống hệt (2 cửa sổ 0.9 × 0.9 m cùng tường Left — hai cửa cuốn cùng tường không
  đặt được vì luật đặt cửa tự dời sang tường khác) → console báo **3 lần** "Encountered two children
  with the same key". Sau: **0 lần**, cả hai dòng vẫn hiện.
- Ảnh:

| Trước | Sau |
|---|---|
| <img src="../../qa/guest-polish-2026-12-03/before/1-summary-2-doors.png" width="420"> | <img src="../../qa/guest-polish-2026-12-03/after/1-summary-2-doors.png" width="420"> |

## B. "BACK" chạm nút zoom ở 390 px — PASS

- `apps/site/src/app/quote/guest.css:1796-1806`: ở `@media (max-width: 480px)` hàng nút zoom chuyển
  sang góc **dưới-trái** (`right: auto; left: 8px`), giữ nguyên kích thước nút và dòng hint.
- Đo bằng `getBoundingClientRect` ở 390 × 844:
  - Trước: zoom `x 225–365, y 499–543`; BACK `x 184–222, y 504–519` → **cách 3 px**.
  - Sau: zoom `x 25–165, y 499–543`; BACK giữ nguyên → **cách 19 px** (≥ 8). Sàn (`g-plan-floor`)
    kết thúc ở `y 482`, nút bắt đầu `y 499` nên không đè hình; mép trái không có chữ nào.
  - Góc trên-phải đã thử: zoom `x 225–365, y 301–345` chạm FRONT (`x 180–226, y 303–318`) 1 px và
    chạm dải kích thước; nên không dùng. Cách "dành chỗ trong fit" làm bản vẽ co từ 258 xuống ~198 px,
    nên chọn đổi góc thay vì co hình.
- 768/1440: media query không áp dụng, zoom vẫn góc dưới-phải như cũ.

| Trước | Sau (390) |
|---|---|
| <img src="../../qa/guest-polish-2026-12-03/before/2-plan-390.png" width="180"> | <img src="../../qa/guest-polish-2026-12-03/after/2-plan-390.png" width="180"> |

| 768 trước | 768 sau | 1440 trước | 1440 sau |
|---|---|---|---|
| <img src="../../qa/guest-polish-2026-12-03/before/3-plan-768.png" width="200"> | <img src="../../qa/guest-polish-2026-12-03/after/3-plan-768.png" width="200"> | <img src="../../qa/guest-polish-2026-12-03/before/4-plan-1440.png" width="200"> | <img src="../../qa/guest-polish-2026-12-03/after/4-plan-1440.png" width="200"> |

## C. Nhãn Ridge/High side thấp — PASS (nâng lên 0,45)

- `packages/viewer3d/src/Dimensions3D.tsx:137`: `peak * 0.22` → `peak * 0.45`; comment sửa theo số mới.
  Không đổi `LABEL_GAP`, không đổi đường đo.
- Kiểm bằng chiếu 3D: dựng đa giác mái (gable 6 đỉnh, skillion 4 đỉnh), chiếu qua camera home và bốn
  view Front/Back/Left/Right (aspect 1390 × 688), rồi thử pill 96×23 (Ridge) / 117×23 (High side):

  | Hệ số | Gable | Skillion |
  |---|---|---|
  | 0.22 | clear | clear |
  | 0.30 | clear | clear |
  | 0.35 | clear | clear |
  | 0.40 | clear | clear |
  | **0.45** | **clear** | **clear** |

  Đo trên trang (9 × 6, home): gable pill `x 529, y 408` (cao 23) trong khi mép dưới mái tại x đó
  ≈ 320 → cách ~88 px; skillion pill `x 758, y 559` — dưới mái. Comment cũ nói "0.62 đè mái" là so
  ngược (y 378 nằm **dưới** mép mái 324); số 0.22 vì thế không cần giữ.
- Ảnh:

| Gable trước | Gable sau |
|---|---|
| <img src="../../qa/guest-polish-2026-12-03/before/5-3d-ridge-gable.png" width="420"> | <img src="../../qa/guest-polish-2026-12-03/after/5-3d-ridge-gable.png" width="420"> |

| Skillion trước | Skillion sau |
|---|---|
| <img src="../../qa/guest-polish-2026-12-03/before/6-3d-ridge-skillion.png" width="420"> | <img src="../../qa/guest-polish-2026-12-03/after/6-3d-ridge-skillion.png" width="420"> |

## D. Vùng gió cho tên thành phố trơn — PASS

- `tools/wind-suburb/build.py:195-228`: bước "city-centre aliases" sau khi có `table`/`seen`/`duplicated`.
  Với mỗi SAL có chữ, tên kết thúc `" CITY"`/`" CENTRAL"`: `base` = bỏ hậu tố; chỉ thêm
  `table[state][base] = letter` khi **cả ba**: (1) `(state, base)` không có trong `seen`, (2) sách giá
  có đúng `(state, base)`, (3) mọi alias của base cùng một chữ. `ACT REMAINDER*` bị bỏ qua.
  Hàm tra `suburbWindRegion.ts` không đổi; dữ liệu chỉ sinh lại bằng `build.py`.
- `tools/wind-suburb/build.py:298` ghi `aliasCityCentral`; README và comment đầu file ghi luật mới.
- Danh sách alias đã thêm (12):

| Bang | Tên trơn ← ABS | Chữ | Postcode trong sách giá |
|---|---|---|---|
| NT | DARWIN ← DARWIN CITY | C | 800, 801 |
| NT | PALMERSTON ← PALMERSTON CITY | C | 830, 831 |
| QLD | BRISBANE ← BRISBANE CITY | B | 4000, 4001, 9000–9020 |
| QLD | BUNDABERG ← BUNDABERG CENTRAL | C | 4670 |
| QLD | CAIRNS ← CAIRNS CITY | C | 4870 |
| QLD | CHARTERS TOWERS ← CHARTERS TOWERS CITY | A | 4820 |
| QLD | GLADSTONE ← GLADSTONE CENTRAL | C | 4680 |
| QLD | ROCKHAMPTON ← ROCKHAMPTON CITY | C | 4700 |
| QLD | SAPPHIRE ← SAPPHIRE CENTRAL | A | 4702 |
| QLD | TOOWOOMBA ← TOOWOOMBA CITY | B | 4350 |
| QLD | TOWNSVILLE ← TOWNSVILLE CITY | C | 4810 |
| VIC | BALLARAT ← BALLARAT CENTRAL | A | 3350, 3353 |

- So stats (`tools/wind-suburb/out/`): `stats-old.json` là bản cũ; "baseline" là lần sinh ngay trước khi
  thêm alias trong đợt này; "sau" là `stats.json` hiện tại.

| Khoá | stats-old | baseline | sau | sau − baseline |
|---|---|---|---|---|
| salRows | 15352 | 15352 | 15352 | 0 |
| salWithLetter | 14618 | 14617 | **14629** | **+12** |
| aliasCityCentral | — | — | **12** | +12 |
| salAmbiguous | 433 | 434 | 434 | 0 |
| salNoRegion | 0 | 0 | 0 | 0 |
| salDuplicateName | 290 | 290 | 290 | 0 |
| bookRows | 15956 | 15956 | 15956 | 0 |
| bookMatched | 14749 | 14749 | 14749 | 0 |
| bookWithLetter | 14198 | 14197 | **14209** | **+12** |
| bookNull | 551 | 552 | 552 | 0 |
| bookMissing | 1207 | 1207 | **1195** | **−12** |

  Ghi chú: `stats-old` lệch baseline đúng 1 dòng ở `salWithLetter`/`bookWithLetter` (và 1 ở `bookNull`)
  — do lần sinh trước, không phải đợt này. So baseline → sau: `salWithLetter` +12, `bookWithLetter` +12
  (đúng bằng số alias), `bookMissing` −12, `bookNull` không đổi. So stats-old → sau: `salWithLetter`
  **không giảm** (14618 → 14629) và `bookWithLetter` +11 vì mất 1 dòng có sẵn từ trước.
- Test `packages/core/src/domain/__tests__/suburbWindRegion.test.ts:49-67`: Cairns/Townsville/Darwin C,
  Brisbane B, Bundaberg C, Gladstone QLD C, Rockhampton C; Gladstone NSW/TAS A, Bundarra null,
  Canberra null, Homebush/Melbourne/Parramatta A. **9/9 test trong file pass**.
- `tools/wind-suburb/check.ts:38-40`: thêm Cairns/Townsville/Darwin dạng tên trơn.
  Kết quả: **23 towns, 23 compared both ways, 0 mismatch** (20 cũ vẫn khớp).
- Trang: chọn Cairns QLD 4870 → hộp gió "**Region C**"; F5 → vẫn "Region C".
- Bundle: sau `pnpm --filter @sq/site-app build`, `grep -rl BUNDARRA apps/site/.next/static` → **0 file**.

| Cairns (suburb) trước | Cairns sau | Sau F5 |
|---|---|---|
| <img src="../../qa/guest-polish-2026-12-03/before/7-suburb-cairns.png" width="280"> | <img src="../../qa/guest-polish-2026-12-03/after/7-suburb-cairns.png" width="280"> | <img src="../../qa/guest-polish-2026-12-03/after/8-suburb-cairns-f5.png" width="280"> |

## Kết quả lệnh

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @sq/viewer3d build` | xanh |
| `pnpm build:inc` | xanh (contracts + core) |
| `pnpm --filter @sq/core exec vitest run src/domain/__tests__/suburbWindRegion.test.ts` | **9/9 pass** |
| `pnpm --filter @sq/core test` | **85 file pass / 1 skip; 1284 test pass / 16 skip** |
| `pnpm --filter @sq/site-app typecheck` | xanh |
| `pnpm --filter @sq/site-app test` | **10/10 pass** |
| `pnpm --filter @sq/site-app build` | xanh; `BUNDARRA` trong `.next/static`: **0** |
| `cd packages/core && npx tsx ../../tools/wind-suburb/check.ts` | **23/23, 0 mismatch** |
| `pnpm test:e2e` | lần 1 **30 passed / 25 failed** (phiên dealer trong `e2e/.auth` hết ghế); sau `pnpm seats:release -- --all`, lần 2 **32 passed / 23 failed** — **Guest 5/5 pass**, 23 test dealer (`chrome`) hỏng ngoài phạm vi (locator trùng tên, ví dụ hai nút "Delivery"; fixture/ShedSafe), không có test nào của trang Guest hỏng |
| `git status --short apps/client` | **rỗng** |

## File đã sửa

- `apps/site/src/app/quote/components/SummaryBar.tsx` (A)
- `apps/site/src/app/quote/guest.css` (B)
- `packages/viewer3d/src/Dimensions3D.tsx` (C)
- `tools/wind-suburb/{build.py,check.ts,README.md}` (D)
- `packages/core/src/domain/suburbWindRegionData.ts` (sinh lại bằng build.py) (D)
- `packages/core/src/domain/__tests__/suburbWindRegion.test.ts` (D)
- `docs/smartquote-quote-editor-reference.md` (mục vùng gió + 2 dòng mục 2D Guest)
- `docs/reports/2026-12-03-guest-polish.md`, `qa/guest-polish-2026-12-03/` (report + ảnh + capture.mjs)

## Chỗ làm khác plan (kèm lý do)

1. **B chọn góc dưới-trái** thay vì góc trên-phải: góc trên-phải chạm FRONT/dải kích thước (đo 1 px),
   còn dành chỗ trong fit làm bản vẽ co mạnh (258 → ~198 px). Đây là biến thể của phương án 2; yêu cầu
   (BACK và dải dưới cách nút ≥ 8 px) đạt với 19 px.
2. **A dùng hai cửa sổ giống nhau** thay vì hai cửa cuốn: luật đặt cửa tự dời cửa thứ hai sang tường
   khác, nên hai cửa cuốn không thể cùng tường/cùng cỡ; hai cửa sổ cùng tường cho đúng chuỗi summary
   trùng và tái hiện cảnh báo (3 lần) trước khi sửa.
3. **C giữ 0,45** (cao nhất trong khoảng mục tiêu 0.35–0.45). Phép chiếu cho thấy mọi giá trị đã thử
   đều không đè mái; comment cũ so ngược chiều nên đã sửa. Không đổi `LABEL_GAP`/đường đo.
4. **D thêm 12 alias**, không chỉ 7 thành phố được nêu: cùng luật ba điều kiện sinh thêm Palmerston,
   Charters Towers, Sapphire, Toowoomba, Ballarat — tất cả đều có trong sách giá và không có SAL tên trơn.
5. **stats-old lệch baseline 1 dòng** như bảng trên; đợt này không làm mất dòng nào (baseline → sau
   đúng +12 alias).
