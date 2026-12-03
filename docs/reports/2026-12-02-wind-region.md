# Report — Guest wind region: 5a (giữ sau F5) và 5b (chế độ suburb), 02/12

Nguồn: `docs/plans/2026-12-02-guest-wind-region-prompt.md`. Chưa commit.
Ảnh: `qa/wind-region-2026-12-02/{before,after}/`, 1440×900, `localhost:3063/quote?step=start`, Places
stub (`**/api/sq/public/guest/places/**` và `**/api/sq/public/guest-requests`), suburb list thật từ
sách giá local. **Phiên này không xem được ảnh** — kết luận dưới đây dựa trên chữ đọc được từ DOM
(`.g-wind-title`), không dựa trên mắt.

Tóm tắt lỗi tái hiện được trước khi sửa: street = "Region A"; sau F5 = "Wind region"; suburb = "Wind
region"; suburb sau F5 = "Wind region"; tóm tắt bước Send không có vùng.

---

## 5a — Lưu lat/lng 30 ngày

| Chỗ sửa | Nội dung | Xuống dòng |
|---|---|---|
| `packages/contracts/src/guest.ts` (GuestPlaceDetails) | thêm `lat: number; lng: number;`; comment nói rõ 30 ngày và vì sao không vào design | CRLF |
| `apps/api/src/lib/guestPlaces.ts` (`toGuestPlaceDetails`) | trả `lat`/`lng`; địa chỉ không có toạ độ coi như không dùng được; comment mới | LF |
| `apps/api/src/lib/places.ts` (`ResolvedAddress`) | comment cũ "never stored or sent to a browser" → luật 30 ngày | LF |
| `apps/site/src/app/quote/siteGeo.ts` (mới) | khoá `sq.guest.siteGeo`, zod, TTL 30 ngày, key = placeId / `SUBURB\\|STATE\\|POSTCODE`, mọi đọc/ghi try/catch | LF |
| `apps/site/src/app/quote/store.ts` | `hydrate` khôi phục theo key + hạn; `setEstimate(region, coords?)` ghi khoá; `setSite` xoá khoá; comment đầu file "What is saved" | CRLF |
| `apps/site/src/app/quote/components/AddressPanel.tsx` | `pickPlace` truyền `{lat,lng}` vào `setEstimate` | CRLF |
| `apps/site/src/app/quote/siteGeo.test.ts` (mới) + `apps/site/vitest.config.ts` + `apps/site/package.json` (`test`, `vitest`, `zod`) | 10 test: khớp key, lệch key, quá 30 ngày (xoá), đúng hạn, JSON hỏng, storage ném lỗi, xoá | LF |
| `apps/api/src/__tests__/guestWindRegion.test.ts` (mới) | `toGuestPlaceDetails` trả lat/lng; thiếu toạ độ → null; `guestSiteSchema`/`guestRequestBody` **strict** nên `lat` trong `design.site` bị **từ chối** (422), không lọc bỏ ⇒ không có row để lưu | LF |

## 5b — Vùng gió theo suburb

| Chỗ sửa | Nội dung | Xuống dòng |
|---|---|---|
| `tools/wind-suburb/` (mới) | `build.py` (Python, venv riêng: pyshp + shapely), `check.ts`, `README.md`; `in/` nằm trong `.gitignore` | CRLF (py) / LF |
| `packages/core/src/domain/suburbWindRegionData.ts` (mới, **generated**) | 14 618 dòng `STATE → NAME → letter`, 346 786 B, header ghi nguồn/giấy phép/lệnh tái tạo | CRLF |
| `packages/core/src/domain/suburbWindRegion.ts` (mới) | `normaliseSuburbName`, `estimateSuburbWindRegion` | LF |
| `packages/core/src/domain/suburbs.ts` (mới) + `tsup.config.ts` + `package.json` | entry **riêng** `@sq/core/suburbs` để bảng không vào barrel `domain` | LF / CRLF |
| `packages/contracts/src/guest.ts` (GuestSuburb) | thêm `windRegion?: 'A'|'B'|'C'|'D'|null` | CRLF |
| `apps/api/src/routes/guest.ts` | `/public/guest/suburbs` điền `windRegion`; Send không có `placeId` → `estimateSuburbWindRegion` | LF |
| `apps/site/src/app/quote/components/AddressPanel.tsx` | `pickSuburb` đặt estimate từ `s.windRegion` | CRLF |
| `packages/core/src/domain/__tests__/suburbWindRegion.test.ts` (mới) | Homebush A; Melbourne A; tên có hậu tố ABS; Bundarra (vắt A/B) null; tên lạ null; state lạ null | LF |

### Ảnh, từng ca

| Ca | Trước | Sau | Kết luận |
|---|---|---|---|
| 1 street | <img src="../../qa/wind-region-2026-12-02/before/1-street.png" width="420"> | <img src="../../qa/wind-region-2026-12-02/after/1-street.png" width="420"> | Đạt — cả hai "Region A" |
| 2 street F5 | <img src="../../qa/wind-region-2026-12-02/before/2-street-f5.png" width="420"> | <img src="../../qa/wind-region-2026-12-02/after/2-street-f5.png" width="420"> | Đạt — trước "Wind region", sau **"Region A"** |
| 3 suburb | <img src="../../qa/wind-region-2026-12-02/before/3-suburb.png" width="420"> | <img src="../../qa/wind-region-2026-12-02/after/3-suburb.png" width="420"> | Đạt — trước "Wind region", sau **"Region A"** |
| 4 suburb F5 | <img src="../../qa/wind-region-2026-12-02/before/4-suburb-f5.png" width="420"> | <img src="../../qa/wind-region-2026-12-02/after/4-suburb-f5.png" width="420"> | Đạt — trước mất chữ, sau giữ "Region A" |
| 5 tóm tắt Send | <img src="../../qa/wind-region-2026-12-02/before/5-send-summary.png" width="420"> | <img src="../../qa/wind-region-2026-12-02/after/5-send-summary.png" width="420"> | **Xem ghi chú**: bước Send không in vùng gió (không bao giờ in); hộp gió nằm ở ① |
| 6 đổi địa chỉ | — | <img src="../../qa/wind-region-2026-12-02/after/6-address-changed.png" width="420"> | Đạt — đổi sang Lismore NSW 2480 → **"Region B"**, không còn A |
| 7 hết hạn 31 ngày | — | <img src="../../qa/wind-region-2026-12-02/after/7-expired-31d.png" width="420"> | Đạt — "Wind region", khoá `sq.guest.siteGeo` đã bị xoá (kiểm bằng `getItem` = null) |

## Điều khoản Google (đã mở trang chính thức)

<https://cloud.google.com/maps-platform/terms/maps-service-terms>, §15.3, mở 2026-12-02:

> **15.3 Caching.** Customer may temporarily cache latitude and longitude values from the Places API
> for up to 30 consecutive calendar days, after which Customer must delete the cached latitude and
> longitude values.

Trang này **không** nói Place ID được lưu vô thời hạn; §3 "Google ID Caching" cho phép cache `place_id`
"in accordance with its Documentation". Đã ghi vào `docs/research/wind-regions-as1170-2.md` §6.1.

## Test

| Bộ | Trước | Sau |
|---|---|---|
| `@sq/core` | 1275 | **1282** (+7 suburb) |
| `@sq/api` | 434 | **440** (+5 wind +1 khác) |
| `@sq/site-app` | (không có test) | **10** (siteGeo) — thêm vitest cho app |
| e2e `--project=guest` | — | **4/4** (bỏ 2 ca Send bằng `--grep-invert` để **không gửi request thật**) |

Đỏ trước: `apps/site/.../siteGeo.test.ts` đỏ vì module chưa tồn tại (chạy trước khi viết `siteGeo.ts`);
sau đó xanh 10/10. `guestWindRegion.test.ts` viết cùng lúc với thay đổi contract (không chạy đỏ được vì
cần `lat/lng` trong type mới biên dịch) — ghi rõ ở mục "khác plan".
`pnpm typecheck`: **14/14**. `pnpm build:inc`: OK.

## Số liệu suburb

| Số liệu | Giá trị |
|---|---|
| Dòng `country_surburb` | 15 956 |
| Khớp SAL (sau chuẩn hoá tên) | 14 749 |
| Có chữ vùng | **14 198** |
| Null vì vắt ranh giới / trùng tên | 551 |
| Không khớp tên | 1 207 |
| SAL: một chữ / ≥2 chữ / trùng tên | 14 618 / 433 / 290 |

Đối chiếu 20 thị trấn: **20/20 khớp, 0 lệch** (Brisbane B, Sydney A, Melbourne A, Perth A, Darwin C,
Cairns C, Hobart A, Adelaide A, Alice Springs A, Townsville C, Port Hedland D, Toowoomba B, Bundaberg
C, Rockhampton C, Canberra A, Bathurst A, Wagga Wagga A, Ballarat A, Kalgoorlie A, Broken Hill A).

## Bundle trang `/quote`

Next 16 (Turbopack) không in bảng "First Load JS", nên đo tổng byte `.next/static/**/*.js` và tìm chuỗi
`BUNDARRA` (chỉ có trong bảng) trong chunk:

- Khi export bảng qua barrel `@sq/core/domain`: **2 203 638 B** JS.
- Sau khi tách entry `@sq/core/suburbs` (chỉ API import): **1 978 919 B** JS — **−224 719 B (−10,2 %)**;
  không chunk nào chứa `BUNDARRA`.

## Khác plan / chưa làm

1. **Bảng bị lọt bundle lần đầu** khi tôi export qua barrel `domain` (đúng như plan cảnh báo). Đã tách
   entry riêng `@sq/core/suburbs`; số đo ở trên. Đây là chỗ plan chỉ nói "không được lọt" — cách sửa là
   thêm subpath, ngoài các file plan liệt kê (`tsup.config.ts`, `package.json` của core).
2. **Lề 2 km làm bằng phép đo khoảng cách** (`polygon.distance(region) <= 2 km`) thay vì `buffer(2 km)`
   rồi giao: buffer từng polygon chạy >25 phút CPU và chưa xong; phép đo tương đương về lựa chọn (một
   điểm cách ≤2 km thì buffer 2 km chạm tới) và chạy vài giây. Đã ghi trong header file sinh và README.
3. **`toGuestPlaceDetails` đòi toạ độ**: Places Details luôn trả `geometry.location`; một place không có
   toạ độ bị coi như "type it yourself" thay vì trả thiếu trường mà contract yêu cầu.
4. **Ca 5 (tóm tắt Send)**: bước Send không hiển thị vùng gió ở bất kỳ bản nào — `SiteEstimate` chỉ nằm ở
   ①. Ảnh 5 chụp đúng màn đó; "khớp với hộp gió ở ①" được bảo đảm bởi cùng một giá trị `estimate` trong
   store (design check ở ② đọc cùng biến), không phải bởi một dòng chữ ở ③.
5. **`guestWindRegion.test.ts` không chạy đỏ trước** được (xem trên). Test site thì đỏ trước thật.
6. **Chưa kiểm**: một địa chỉ street thật qua Google (stub toàn bộ); suburb ở vùng C/D trên UI (chỉ test
   bảng: Cairns C, Port Hedland D khớp); điện thoại thật.
7. `docs/plans/2026-12-02-guest-wind-region-prompt.md` được giữ nguyên; ảnh BEFORE chụp trước mọi thay
   đổi code.


## Sửa sau nghiệm thu (02/12)

### Việc 1 — test cấp route

Thêm `apps/api/src/__tests__/guestWindRegionRoutes.test.ts` (4 test), dựng app và sách giá theo đúng
`cataloguesRoute.test.ts` (publish `tools/price-dump/out` vào `PRICE_BOOKS` tạm rồi `publishAndActivate`):

- `GET /api/v1/public/guest/suburbs?q=parramatta` → 200; dòng **Parramatta / NSW có `windRegion: 'A'`**;
  **mọi** dòng có khoá `windRegion`, giá trị ∈ {null, A, B, C, D}.
- `POST /api/v1/public/guest-requests` với `design.site` **không có `placeId`**, suburb Parramatta →
  202; `site_estimate_json` lưu trong `guest_requests` có `region: 'A'` (cột `site_estimate_json`,
  GHI Ở `routes/guest.ts:389`).
- Cùng đường với `Nowhereville`, NSW → lưu được, `region: null`.
- Gửi kèm `placeId` (suburb vẫn Parramatta) → `region: null`, tức **đã đi nhánh `windRegionFor`**, không
  dùng bảng (bảng sẽ trả `A`). Không cần stub Google: `testConfig` để `guestPlaces.enabled = false`, nên
  `placesTransport()` là `null` và `windRegionFor` trả null mà không gọi mạng.
- Test "browser gửi vùng sai trong design" **không thêm**: `guestSiteSchema` là `strict()` và không có
  trường vùng, nên request đó bị 422 chứ không phải "server bỏ qua" — đúng như plan dặn ("schema strict
  từ chối thì thôi"). Điều đó đã có test ở `guestWindRegion.test.ts`.

Kết quả: `pnpm --filter @sq/api exec vitest run src/__tests__/guestWindRegion*.test.ts` → **9/9 passed**
(5 unit + 4 route), với `TEST_DATABASE_URL` (DB tên có "test").

### Việc 2 — biên 2 km đúng mét

- `tools/wind-suburb/build.py`: chiếu **cả GA và SAL sang EPSG:3577** (GDA94 / Australian Albers) bằng
  `pyproj.Transformer` (`always_xy`), simplify **50 m** trong hệ mét, rồi `distance <= 2000` mét.
  Bỏ `BUFFER_DEG = 2000 / 111_320` (biên đông–tây chỉ còn 1,4–2,0 km ở vĩ độ Úc). Docstring và chú
  thích đầu file, header file sinh và `README.md` (thêm `pyproj` vào venv của tool) đã sửa theo.
- `pyproj 3.7.2` cài **trong `.venv` của tool**, không cài vào máy chung.
- So stats (`tools/wind-suburb/out/stats-old.json` → `stats.json`):

| Khoá | Cũ (độ) | Mới (mét) |
|---|---|---|
| salRows | 15352 | 15352 |
| salWithLetter | 14618 | 14617 |
| **salAmbiguous** | **433** | **434** (≥ 433 ✔) |
| salNoRegion | 0 | 0 |
| salDuplicateName | 290 | 290 |
| bookRows | 15956 | 15956 |
| bookMatched | 14749 | 14749 |
| bookWithLetter | 14198 | 14197 |
| bookNull | 551 | 552 |
| bookMissing | 1207 | 1207 |

Suburb đổi từ chữ sang **null** (SAL, so từng polygon giữa hai cách đo): **Boondooma (QLD)** B → A+B và
**Boulder Creek (QLD)** B → B+C; cả hai giờ không có trong bảng (và là dòng `country_surburb` mất chữ:
14 198 → 14 197). Không suburb nào đổi theo chiều ngược lại.

Kiểm tiếp:

- `tools/wind-suburb/check.ts`: **20/20 thị trấn khớp, 0 lệch** (chạy lại sau khi sinh bảng mới).
- **Bundarra NSW vẫn null**; Parramatta A, Homebush A.
- `pnpm --filter @sq/core test`: **1282 passed** — `suburbWindRegion.test.ts` không phải sửa (các ca của
  nó không nằm trong hai suburb vừa đổi).
- Bundle: `pnpm --filter @sq/site-app build`, grep `BUNDARRA` và `ACT REMAINDER` trong
  `apps/site/.next/static` → **không thấy**; tổng JS vẫn **1 978 919 B** (không đổi so với trước).

### Việc 3 — chú thích lạc

`apps/api/src/routes/guest.ts`: dòng "The suburb table is its own entry…" chuyển lên **ngay trên**
`import { estimateSuburbWindRegion } from '@sq/core/suburbs';` (trước đây nằm sau import
`upgradeGuestDesign`). Không đổi gì khác.

### Kiểm tra chung

- `pnpm typecheck`: **14/14**.
- `@sq/core` 1282, `@sq/site-app` 10, hai file test wind của API 9/9.

### Khác plan / lưu ý

- Test route dùng **sách giá thật** `tools/price-dump/out` (có trên máy) và `describe.skipIf(!hasDump)`
  như `cataloguesRoute.test.ts` — nếu thiếu dump thì suite skip chứ không xanh giả; lần chạy này **đã
  chạy thật** (4 test có mặt trong kết quả).
- Nhánh `placeId` được chứng minh bằng **Places tắt** (`testConfig`) thay vì stub `fetch`: cùng kết quả
  (route đi `windRegionFor`, trả null) mà không cần mạng.
- `git status` còn các file của đợt 5a/5b trước (chưa commit) cùng các đợt 3D/2D trước đó; trong phạm vi
  lần này chỉ `apps/api/src/routes/guest.ts`, `apps/api/src/__tests__/`, `tools/wind-suburb/`,
  `packages/core/src/domain/suburbWindRegionData.ts`, `docs/` bị đổi.
### Sửa test route khi thiếu dump (02/12)

`apps/api/src/__tests__/guestWindRegionRoutes.test.ts` (khoảng :45–130): `beforeAll`/`afterAll` cùng
`ctx`, `booksDir`, `originalBooks` và ba helper đã dời **vào trong** `describe.skipIf(!hasDump)`, như
`cataloguesRoute.test.ts`; `ctx`/`booksDir` khởi tạo `null` và `afterAll` chỉ đóng/xoá khi đã tạo. Lại
`guestWindRegion*.test.ts` với `TEST_DATABASE_URL`: **9/9 passed**; đổi tên `tools/price-dump/out` thành
`out.bak` rồi chạy riêng file route: **1 file / 4 test skipped, 0 failed**, sau đó đổi tên lại và kiểm
`tools/price-dump/out` có đủ file. `pnpm --filter @sq/api typecheck`: xanh.
