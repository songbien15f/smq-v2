# Prompt: vùng gió trang Guest, 5a (giữ sau F5) + 5b (chế độ suburb)

Ngày: 02/12. Thay cho `docs/plans/2026-11-29-guest-wind-region-prompt.md`. Nội dung giữ nguyên, có thêm:
ràng buộc chỉ sửa trang Guest, BOM đóng băng, ảnh trước/sau, report trong `docs/reports/`, và sửa tên filter thành `@sq/site-app`.
Đã dò lại số dòng trong code ngày 02/12: `windRegionFor` ở `guest.ts:257`, Send ở `:329`, lưu `design` ở `:386`,
`/public/guest/suburbs` ở `:771`; `persist()` ở `store.ts:194`, `setEstimate` ở `:492`, xoá estimate ở `:508`;
`pickPlace`/`pickSuburb` ở `AddressPanel.tsx:121/151`; `GuestPlaceDetails`/`GuestSuburb` ở `packages/contracts/src/guest.ts:341/358`.
Trạng thái: chưa giao agent.

## Prompt cho agent (copy nguyên phần dưới)

````text
SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2). Sửa trang Guest (apps/site, /quote, bước ① Start).
Hai việc: 5a giữ vùng gió sau F5 (lưu lat/lng có hạn 30 ngày), 5b suy ra vùng gió khi chọn theo suburb.
Lỗi hiện tại: hộp gió hiện "Region A · 10a Enclosed · Importance Level 2" ở chế độ street, nhưng mất "Region A"
ở chế độ suburb và sau khi F5.

ĐỌC TRƯỚC (bắt buộc)
- CLAUDE.md ở gốc repo: kiến trúc, A9/A13 (@sq/core là nơi duy nhất tính toán), bẫy dist.
- docs/plans/2026-12-02-guest-wind-region-prompt.md (file này).
- packages/core/src/domain/windRegion.ts và windRegionData.ts: cách ước vùng từ toạ độ, lề 0.08°, nguồn dataset GA.
- docs/research/wind-regions-as1170-2.md.
- apps/api/src/lib/guestPlaces.ts (toGuestPlaceDetails ~:226–240).
- apps/api/src/routes/guest.ts: windRegionFor ~:257, Send ~:329, lưu design ~:386, /public/guest/suburbs ~:771.
- apps/site/src/app/quote/store.ts: persist() ~:194, setEstimate ~:492, xoá estimate khi xoá địa chỉ ~:508.
- apps/site/src/app/quote/components/AddressPanel.tsx (pickPlace ~:121, pickSuburb ~:151) và SiteEstimate.tsx.
- packages/contracts/src/guest.ts: GuestPlaceDetails ~:341, GuestSuburb ~:358.

RÀNG BUỘC
- Không commit, không push, không git stash.
- Không đụng .env, docs/note.md, data/, note_private_ignore/, .claude/.
- Dùng localhost, không dùng 127.0.0.1.
- Giữ kiểu xuống dòng của từng file. Đo theo byte bằng Python trước khi sửa.
- Chỉ sửa trang Guest và phần API/contracts/core nó cần. KHÔNG sửa apps/client (dealer), apps/admin.
- BOM đóng băng: không sửa packages/core/src/lib/**, giá, ENGINE_VERSION. Không đổi cách BOM dùng vùng gió.
  Không sửa mô hình 2D (geometry) trong core. Chỉ thêm file mới trong packages/core/src/domain/.
- Không gọi Google Places thật. Test và e2e phải stub **/api/sq/public/guest/places/** và
  **/api/sq/public/guest-requests. Không gửi quote request thật.
- Không nâng version Next, three, R3F. Giữ giao diện navy/gold.
- Server không bao giờ tin vùng gió hay toạ độ từ trình duyệt. Lúc Send, server vẫn tự tính lại như hiện nay
  (windRegionFor theo placeId; 5b thêm nhánh theo suburb).
- Không đoán vùng. Gần ranh giới hoặc không chắc → null; trang vẫn hiện "confirmed in your quote" như bây giờ.

BƯỚC 0 — ẢNH TRƯỚC KHI SỬA
Chụp vào qa/wind-region-2026-12-02/before/, cửa sổ 1440×900, trang localhost:3063/quote?step=start
(cổng lấy trong start/ports.env), Places stub:
- 1-street.png: chọn địa chỉ ở chế độ street, hộp gió có "Region A".
- 2-street-f5.png: cùng địa chỉ, sau F5 (lúc này mất chữ vùng).
- 3-suburb.png: chọn một suburb cùng khu vực (lúc này không có chữ vùng).
- 4-suburb-f5.png: suburb đó, sau F5.
- 5-send-summary.png: phần tóm tắt ở bước Send.
Sau khi sửa, chụp lại cùng tên, cùng cỡ vào qa/wind-region-2026-12-02/after/, và thêm:
- 6-address-changed.png: đổi địa chỉ, hộp gió theo địa chỉ mới.
- 7-expired-31d.png: lùi savedAt 31 ngày rồi F5, không còn chữ vùng.
Tự mở ảnh ra xem. Nếu phiên không xem được ảnh thì nói rõ.

5a — LƯU LAT/LNG ĐỂ F5 KHÔNG MẤT VÙNG GIÓ
Hiện trạng:
- persist() lưu design (có site.placeId) vào localStorage nhưng không lưu estimate, nên sau F5 hộp gió mất chữ
  vùng, kể cả ở chế độ street.
- Server bỏ toạ độ sau khi tính vùng; trình duyệt không nhận lat/lng.
Điều khoản Google (phải theo):
- Place ID được lưu vô thời hạn. Lat/lng từ Places API chỉ được cache tối đa 30 ngày liên tục, sau đó phải xoá
  (Google Maps Platform Service Specific Terms, mục Places API). Mở trang điều khoản chính thức và trích mục đó vào
  docs/research/wind-regions-as1170-2.md. Nếu không mở được thì ghi "chưa kiểm", DỪNG và báo lại; đừng tự kết luận.
- design được lưu vào Postgres lúc Send (guest.ts ~:386, JSON.stringify(body.design)). Vì vậy lat/lng KHÔNG được
  nằm trong design và không được vào database.
Việc:
1. GuestPlaceDetails (contracts) thêm lat: number và lng: number; toGuestPlaceDetails trả hai trường này.
   Sửa comment ở contracts và guestPlaces.ts: bỏ câu "coordinates never leave the server", ghi lý do mới và
   giới hạn 30 ngày.
2. Store của site thêm một khoá localStorage riêng: sq.guest.siteGeo = { key, lat?, lng?, region, savedAt }.
   - key định danh địa chỉ: placeId khi chọn từ Google; "suburb|state|postcode" khi chọn suburb (dùng cho 5b).
   - region là GuestWindRegion | null; savedAt là ISO-8601.
   Quy tắc:
   - Ghi khoá khi pickPlace/pickSuburb thành công.
   - Lúc tải trang, chỉ khôi phục estimate nếu key khớp đúng địa chỉ trong design.site VÀ savedAt chưa quá 30 ngày.
     Quá 30 ngày thì xoá khoá và đặt estimate = null.
   - Đổi hoặc xoá địa chỉ thì xoá khoá, cùng chỗ với setEstimate(null) hiện có.
   - Mọi đọc/ghi bọc try/catch như persist(). Dữ liệu đọc lại phải qua zod; sai thì bỏ.
   - Sửa câu "Nothing here is sent anywhere" và mục "What is saved" ở đầu store.ts cho đúng.
3. Không đưa bảng ranh giới vùng vào bundle của trình duyệt. Trình duyệt khôi phục region đã lưu, không tự tính lại
   từ lat/lng.
Test (viết trước, chạy thấy đỏ, rồi mới sửa):
- API: toGuestPlaceDetails trả lat/lng.
- Site: khôi phục đúng khi key khớp và còn hạn; không khôi phục khi key lệch; xoá khi quá 30 ngày; xoá khi đổi
  hoặc xoá địa chỉ; khoá hỏng (JSON sai) không làm vỡ trang.
- API: nếu body Send có lat/lng lọt vào design.site thì bị loại (kiểm schema hiện tại strip hay strict, ghi rõ),
  và không có trong row lưu xuống DB.

5b — VÙNG GIÓ CHO CHẾ ĐỘ CHỌN SUBURB
Hiện trạng:
- Danh sách suburb lấy từ bảng country_surburb của price book (/public/guest/suburbs). Bảng chỉ có tên, postcode,
  state, KHÔNG có toạ độ. pickSuburb đặt estimate = null.
- Lúc Send ở chế độ suburb không có placeId, nên windRegionFor trả null.
Cách làm (đã chốt): dựng sẵn OFFLINE một bảng tra "state + tên suburb → vùng", từ ranh giới suburb của ABS và
dataset vùng gió đầy đủ của GA. Không gọi API nào lúc chạy.
1. Dữ liệu nguồn: tải vào tools/wind-suburb/in/ và thêm thư mục này vào .gitignore. Ghi tên file, URL, kích thước,
   ngày tải vào README của tool.
   - ABS ASGS Edition 3, Suburbs and Localities (SAL) 2021, shapefile GDA2020 (SAL_2021_AUST_GDA2020_SHP.zip),
     trang "Digital boundary files" của abs.gov.au. Giấy phép CC BY 4.0.
   - GA "1170.2 Wind Regions for Australia" (as1170windzones.shp),
     https://data.gov.au/data/dataset/1170-2-wind-regions-for-australia. Đây đúng là dataset windRegionData.ts đã rút gọn.
   - Nếu file nào quá 500 MB, hoặc URL khác với mô tả trên, thì DỪNG và báo trước khi tải.
2. Script tools/wind-suburb/: Python trong venv riêng (pyshp + shapely) hoặc Node, tuỳ bạn chọn. KHÔNG thêm
   dependency vào bất kỳ package nào trong workspace. Script phải chạy lại ra cùng kết quả và có README.
   - Gộp chữ như windRegionData.ts: A0–A5 → A; B1/B2 → B; C; D.
   - Nới (buffer) mỗi polygon SAL 2 km. Nếu phần nới chỉ chạm đúng MỘT chữ vùng thì ghi chữ đó (bỏ qua phần ngoài
     mọi vùng, tức biển). Chạm từ hai chữ trở lên → null. Lý do: suburb vùng quê rất rộng và dataset GA chỉ là
     "interpretation", nên giữ lề an toàn như chế độ street.
   - Khớp tên: viết hoa, trim, bỏ hậu tố phân biệt của ABS như " (Vic.)", " (NSW)". Hai tên trùng nhau trong cùng
     một state sau chuẩn hoá → null cho tên đó.
   - Chỉ xuất các suburb có chữ (bỏ null) ra một file TS sinh tự động. Đầu file ghi: nguồn, giấy phép, ngày, lệnh tái
     tạo, và "generated — do not edit".
3. Đặt bảng ở @sq/core (A13): packages/core/src/domain/suburbWindRegionData.ts, kèm hàm
   estimateSuburbWindRegion(suburb, state): GuestWindRegion | null, dùng cùng bước chuẩn hoá tên.
   - Bảng KHÔNG được lọt vào bundle của apps/site; chỉ API import nó.
   - Đo kích thước bundle /quote của site trước và sau, ghi vào báo cáo.
4. API:
   - GuestSuburb thêm windRegion: GuestWindRegion | null; /public/guest/suburbs điền trường này.
   - Send không có placeId → tính bằng estimateSuburbWindRegion(site.suburb, site.state).
   - Send có placeId → giữ nguyên cách cũ.
5. Site: pickSuburb đặt estimate từ windRegion của suburb đã chọn, và ghi khoá siteGeo (5a, không có lat/lng).
6. Giấy phép: ghi công ABS (CC BY 4.0) ở docs/KNOWN-DEVIATIONS.md, cạnh mục giấy phép GA đã có.
Test (viết trước, chạy thấy đỏ):
- Core:
  - Một suburb rõ ràng ở Region A trả "A" (ví dụ Homebush NSW 2140; lấy tên đúng từ country_surburb).
  - Một suburb vắt qua ranh giới A/B trả null (chọn từ kết quả script, ghi tên vào test).
  - Tên có hậu tố ABS vẫn khớp.
  - Tên không có trong bảng trả null.
- API: /public/guest/suburbs trả windRegion; Send ở chế độ suburb lưu đúng vùng.
- Site: chọn suburb thì hộp gió hiện đúng chữ như chế độ street ở cùng khu vực.
Số liệu cần ghi vào báo cáo:
- Số suburb trong country_surburb; số khớp được với SAL; số có chữ vùng; số null vì vắt ranh giới; số null vì
  không khớp tên.
- Đối chiếu 20 thị trấn trong comment của windRegionData.ts: chữ lấy từ bảng suburb phải trùng chữ của
  estimateWindRegion tại toạ độ thị trấn, trừ khi một bên là null. Liệt kê từng ca.

KIỂM TRA
- pnpm --filter @sq/core test
- pnpm --filter @sq/api test (cần TEST_DATABASE_URL trỏ tới DB có chữ "test" trong tên)
- pnpm --filter @sq/site-app typecheck, pnpm --filter @sq/api typecheck, pnpm build:inc
- Kiểm packages/core/dist đã có code mới trước khi chạy site.
- pnpm test:e2e --project=guest (pnpm dev đang chạy), có stub như phần ràng buộc.
- Thử tay trên localhost:3063/quote?step=start với Places stub:
  1. Street mode: hộp gió có "Region A"; F5 vẫn còn.
  2. Suburb mode cùng khu vực: "Region A"; F5 vẫn còn.
  3. Đổi địa chỉ: hộp gió theo địa chỉ mới, không còn chữ cũ.
  4. Sửa savedAt trong localStorage lùi 31 ngày, F5: không còn chữ, khoá đã bị xoá.
  5. Tóm tắt ở bước Send khớp với hộp gió ở Start.
  Console không có lỗi.

TÀI LIỆU
- docs/smartquote-quote-editor-reference.md (tiếng Việt), mục hộp gió ở trang Guest: nguồn vùng cho street và
  suburb, lưu 30 ngày.
- docs/research/wind-regions-as1170-2.md: trích điều khoản Google, nguồn ABS, quy tắc nới 2 km, số liệu khớp.
- docs/KNOWN-DEVIATIONS.md: giấy phép ABS.

BÁO CÁO (tiếng Việt)
Ghi vào docs/reports/2026-12-02-wind-region.md:
- 5a và 5b: sửa gì (file:line), kiểu xuống dòng của từng file.
- Bảng ảnh trước | sau cho từng ca 1–5, dạng
  <img src="../../qa/wind-region-2026-12-02/before/1-street.png" width="420">; ca 6–7 chỉ có ảnh sau.
  Mỗi ca ghi kết luận đạt hay chưa.
- Test nào đỏ trước, xanh sau; số test trước/sau; kết quả e2e.
- Trích điều khoản Google về lat/lng (hoặc "chưa kiểm").
- Số liệu khớp suburb và kết quả đối chiếu 20 thị trấn.
- Kích thước bundle /quote trước/sau.
- Chỗ nào làm khác prompt, kèm lý do. Việc chưa làm hoặc chưa kiểm được.
````

## Nghiệm thu (Claude sẽ làm khi agent báo xong)

- `git status --short apps/client apps/admin packages/core/src/lib` rỗng.
- Bảng suburb không có trong bundle site (tìm tên bảng trong `apps/site/.next`).
- Row `guest_requests` lưu xuống không có `lat`/`lng`.
- Thử tay 5 ca; report có đủ ảnh trước/sau.
