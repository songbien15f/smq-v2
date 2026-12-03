Bạn sửa trang Guest của SmartQuote v2 (repo `D:\Docs\OS.mr.Thi\02.smartquote_v2`, `apps/site` `/quote`, bước ① Start). Hai việc: **5a** giữ vùng gió sau F5 (lưu lat/lng), **5b** suy ra vùng gió cho chế độ chọn suburb. Nguồn: fix brief 28/11, bước 5 — hộp gió hiện "Region A · 10a Enclosed · Importance Level 2" ở chế độ street nhưng mất "Region A" ở chế độ suburb và sau khi reload.

Đọc trước (bắt buộc):
- `CLAUDE.md` ở gốc repo: kiến trúc, A9/A13 (`@sq/core` là nơi duy nhất tính toán), trap `dist`.
- `packages/core/src/domain/windRegion.ts` và `windRegionData.ts`: cách đang ước vùng từ toạ độ, lề 0.08°, nguồn dataset GA.
- `docs/research/wind-regions-as1170-2.md`.
- `apps/api/src/lib/guestPlaces.ts` (`toGuestPlaceDetails`), `apps/api/src/routes/guest.ts` (`windRegionFor` ~dòng 257, Send ~dòng 329, `/public/guest/suburbs` ~dòng 780).
- `apps/site/src/app/quote/store.ts` (`persist()` ~dòng 194, `estimate`, xoá estimate khi xoá địa chỉ ~dòng 505), `components/AddressPanel.tsx` (`pickPlace`, `pickSuburb`), `components/SiteEstimate.tsx`.

## Ràng buộc

- Không commit, không push. Không `git stash`.
- Không đụng `.env`, `docs/note.md`, `data/`, `note_private_ignore/`, `.claude/`.
- Dùng `localhost`, không `127.0.0.1`.
- Giữ line ending từng file, **đo theo byte bằng Python** trước khi sửa.
- Không gọi Google Places thật. Test và e2e phải stub `**/api/sq/public/guest/places/**` và `**/api/sq/public/guest-requests`. Không gửi quote request thật.
- Không nâng version Next, three, R3F. Giữ giao diện navy/gold.
- **Server không bao giờ tin vùng gió hay toạ độ từ trình duyệt.** Lúc Send, server vẫn tự tính lại như hiện nay (`windRegionFor` theo `placeId`; 5b thêm nhánh theo suburb).
- **Không đoán vùng.** Gần ranh giới hoặc không chắc → `null`, trang vẫn hiện "confirmed in your quote" như bây giờ.

## 5a — Lưu lat/lng của địa chỉ để F5 không mất vùng gió

### Hiện trạng
- `persist()` lưu `design` (có `site.placeId`) vào localStorage nhưng **không lưu `estimate`**, nên sau F5 hộp gió mất chữ vùng, kể cả chế độ street.
- Server đang bỏ toạ độ sau khi tính vùng; trình duyệt không nhận lat/lng.

### Điều khoản Google (phải tuân theo)
- Place ID được lưu vô thời hạn. Lat/lng từ Places API chỉ được cache **tối đa 30 ngày liên tục**, sau đó phải xoá (Google Maps Platform Service Specific Terms, mục Places API). Mở trang điều khoản chính thức, trích dẫn mục đó vào `docs/research/wind-regions-as1170-2.md`. Nếu không mở được thì ghi "chưa kiểm" và dừng lại báo, đừng tự kết luận.
- Vì `design` được lưu vào Postgres lúc Send (`guest.ts` ~dòng 386, `JSON.stringify(body.design)`), **lat/lng không được nằm trong `design`** và không được vào database.

### Việc cần làm
1. `GuestPlaceDetails` (contracts) thêm `lat: number` và `lng: number`. `toGuestPlaceDetails` trả chúng ra. Cập nhật comment ở contracts và `guestPlaces.ts` (bỏ câu "coordinates never leave the server", ghi lý do mới và giới hạn 30 ngày).
2. Store của site thêm một khoá localStorage **riêng**, ví dụ `sq.guest.siteGeo`:
   `{ key, lat?, lng?, region, savedAt }`, trong đó `key` định danh địa chỉ (`placeId` khi chọn từ Google; `suburb|state|postcode` khi chọn suburb — dùng cho 5b), `region` là `GuestWindRegion | null`, `savedAt` là ISO-8601.
   - Ghi khi `pickPlace`/`pickSuburb` thành công.
   - Khi tải trang: chỉ khôi phục `estimate` nếu `key` khớp đúng địa chỉ trong `design.site` **và** `savedAt` còn trong 30 ngày. Quá 30 ngày → xoá khoá, `estimate = null`.
   - Đổi hoặc xoá địa chỉ → xoá khoá cùng lúc với `setEstimate(null)` hiện có.
   - Mọi đọc/ghi trong try/catch như `persist()`; dữ liệu đọc lại phải qua zod, sai thì bỏ.
   - Chỗ "Nothing here is sent anywhere" và mục "What is saved" ở đầu `store.ts` cập nhật cho đúng.
3. Không thêm bảng ranh giới vùng vào bundle của trình duyệt: trình duyệt khôi phục `region` đã lưu, không tự tính lại từ lat/lng.

### Test (viết trước, cho đỏ, rồi sửa)
- API: `toGuestPlaceDetails` trả `lat`/`lng`.
- Site: khôi phục đúng khi key khớp và còn hạn; không khôi phục khi key lệch; xoá khi quá 30 ngày; xoá khi đổi/xoá địa chỉ; khoá hỏng (JSON sai) không làm vỡ trang.
- API: body Send có `lat`/`lng` lọt vào `design.site` thì bị loại (schema hiện tại có strip/strict không — kiểm và ghi rõ) và **không có trong row lưu xuống DB**.

## 5b — Vùng gió cho chế độ chọn suburb

### Hiện trạng
- Danh sách suburb đến từ bảng `country_surburb` của price book (`/public/guest/suburbs`), chỉ có tên, postcode, state — **không có toạ độ**. `pickSuburb` đặt `estimate = null`.
- Lúc Send ở chế độ suburb không có `placeId`, nên `windRegionFor` trả `null`.

### Cách làm (đã chốt)
Dựng sẵn **offline** một bảng tra `state + tên suburb → vùng`, từ ranh giới suburb của ABS và dataset vùng gió **đầy đủ** của GA. Không gọi API nào lúc chạy.

1. **Dữ liệu nguồn** (tải về `tools/wind-suburb/in/`, thêm thư mục này vào `.gitignore`; ghi tên file, URL, kích thước, ngày tải vào README của tool):
   - ABS ASGS Edition 3, **Suburbs and Localities (SAL) 2021**, shapefile GDA2020 (`SAL_2021_AUST_GDA2020_SHP.zip`), trang "Digital boundary files" của abs.gov.au. Giấy phép CC BY 4.0.
   - GA *1170.2 Wind Regions for Australia* (`as1170windzones.shp`), https://data.gov.au/data/dataset/1170-2-wind-regions-for-australia — đúng dataset `windRegionData.ts` đã rút gọn.
   - Nếu file nào quá 500 MB hoặc URL khác mô tả trên thì dừng lại báo trước khi tải.
2. **Script** `tools/wind-suburb/` (Python trong venv riêng, pyshp + shapely; hoặc Node — bạn chọn, nhưng **không thêm dependency vào bất kỳ package nào trong workspace**). Script tái lập được, có README.
   - Quy tắc gộp chữ giống `windRegionData.ts`: `A0`–`A5` → `A`, `B1`/`B2` → `B`, `C`, `D`.
   - Mỗi polygon SAL được **nới (buffer) 2 km**. Nếu phần nới đó chỉ chạm **đúng một** chữ vùng (bỏ qua phần nằm ngoài mọi vùng, tức biển) → ghi chữ đó. Chạm từ hai chữ trở lên → `null`. Lý do nới: suburb quê rất rộng và dataset GA chỉ là "interpretation", nên giữ tinh thần lề an toàn như chế độ street.
   - Khớp tên: chuẩn hoá chữ hoa, trim, bỏ hậu tố phân biệt của ABS như `" (Vic.)"`, `" (NSW)"`. Tên trùng trong cùng một state sau chuẩn hoá → `null` cho tên đó.
   - Xuất **chỉ các suburb có chữ** (bỏ `null`) ra file TS sinh tự động, đầu file ghi nguồn, giấy phép, ngày, lệnh tái tạo, và "generated — do not edit".
3. **Đặt bảng ở `@sq/core`** (A13), ví dụ `packages/core/src/domain/suburbWindRegionData.ts` + hàm `estimateSuburbWindRegion(suburb, state): GuestWindRegion | null` dùng cùng bước chuẩn hoá tên. **Bảng không được lọt vào bundle của `apps/site`**: chỉ API import nó. Đo kích thước bundle `/quote` của site trước và sau, ghi vào báo cáo.
4. **API:**
   - `GuestSuburb` thêm `windRegion: GuestWindRegion | null`; `/public/guest/suburbs` điền nó.
   - Send: không có `placeId` → tính bằng `estimateSuburbWindRegion(site.suburb, site.state)`. Có `placeId` → giữ nguyên cách cũ.
5. **Site:** `pickSuburb` đặt `estimate` từ `windRegion` của suburb đã chọn và ghi khoá `siteGeo` (5a, không có lat/lng).
6. **Giấy phép:** ghi ghi công ABS (CC BY 4.0) ở `docs/KNOWN-DEVIATIONS.md` cạnh mục giấy phép GA đã có.

### Test (viết trước, cho đỏ)
- Core: một suburb rõ ràng ở Region A trả `A` (ví dụ Homebush NSW 2140 hoặc suburb thuộc postcode 2127 — lấy tên đúng từ `country_surburb`); một suburb vắt qua ranh giới A/B trả `null` (chọn từ kết quả script, ghi tên trong test); tên có hậu tố ABS khớp được; tên không có trong bảng trả `null`.
- API: `/public/guest/suburbs` trả `windRegion`; Send chế độ suburb lưu đúng vùng.
- Site: chọn suburb → hộp gió hiện đúng chữ như chế độ street cho cùng khu vực.

### Kiểm số liệu, ghi vào báo cáo
- Số suburb trong `country_surburb`, số khớp được với SAL, số có chữ vùng, số `null` vì vắt ranh giới, số `null` vì không khớp tên.
- Đối chiếu: 20 thị trấn trong comment của `windRegionData.ts` — chữ từ bảng suburb phải trùng chữ từ `estimateWindRegion` ở toạ độ thị trấn (trừ khi một bên `null`; liệt kê từng ca).

## Kiểm tra chung

- `pnpm --filter @sq/core test`, `pnpm --filter @sq/api test` (cần `TEST_DATABASE_URL` trỏ DB tên có `test`), `pnpm --filter @sq/site typecheck`, `pnpm --filter @sq/api typecheck`, `pnpm build:inc`.
- Kiểm `packages/core/dist` đã có code mới trước khi chạy site.
- `pnpm test:e2e --project=guest` với `pnpm dev` đang chạy, stub như ràng buộc.
- Thử tay trên `http://localhost:<SITE_PORT>/quote?step=start` (cổng trong `start/ports.env`), với Places stub:
  1. Street mode → hộp gió có "Region A". F5 → vẫn có.
  2. Suburb mode cùng khu vực → "Region A". F5 → vẫn có.
  3. Đổi địa chỉ → hộp gió theo địa chỉ mới, không còn chữ cũ.
  4. Sửa `savedAt` trong localStorage lùi 31 ngày → F5 → không còn chữ, khoá bị xoá.
  5. Tóm tắt ở bước Send khớp hộp gió ở Start.
- Chụp ảnh từng ca vào `docs/qa/screens/2026-11-29-wind-region/`. **Tự mở ảnh ra xem**; nếu phiên không xem được ảnh thì nói rõ.

## Tài liệu

- `docs/smartquote-quote-editor-reference.md` (tiếng Việt): mục hộp gió ở trang Guest — nguồn vùng của street và suburb, lưu 30 ngày.
- `docs/research/wind-regions-as1170-2.md`: điều khoản Google (trích dẫn), nguồn ABS, quy tắc nới 2 km, số liệu khớp.
- `docs/KNOWN-DEVIATIONS.md`: giấy phép ABS.

## Báo cáo (tiếng Việt, ngắn)

- 5a và 5b: làm gì, file nào, line ending từng file.
- Test nào đỏ trước, xanh sau; số test trước/sau; kết quả e2e.
- Trích dẫn điều khoản Google về lat/lng (hoặc "chưa kiểm").
- Số liệu khớp suburb và kết quả đối chiếu 20 thị trấn.
- Kích thước bundle `/quote` trước/sau.
- Danh sách ảnh, mỗi ảnh một câu.
- Việc chưa làm hoặc chưa kiểm được.
