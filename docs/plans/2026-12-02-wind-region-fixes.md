# Vùng gió 5a/5b: sửa 3 thiếu sót sau nghiệm thu

Ngày: 02/12. Trạng thái: chưa giao agent.
Nối tiếp `docs/plans/2026-12-02-guest-wind-region-prompt.md` và `docs/reports/2026-12-02-wind-region.md`.

## Nghiệm thu đã thấy (02/12)

1. **Thiếu test cấp route.** `apps/api/src/__tests__/guestWindRegion.test.ts` chỉ test `toGuestPlaceDetails` và
   việc `guestSiteSchema` từ chối lat/lng. Chưa có test nào gọi:
   - `GET /api/v1/public/guest/suburbs`, kiểm tra kết quả có `windRegion` (`routes/guest.ts:817`);
   - `POST /api/v1/public/guest-requests` không có `placeId` (chế độ suburb), kiểm tra vùng được tính từ bảng
     offline và lưu đúng (`routes/guest.ts:335-338`).
   `guestAccount.test.ts` đã gọi `/public/guest-requests` (:166, :204, :218), nên có sẵn cách dựng app để dùng lại.
2. **Biên 2 km tính bằng độ vĩ.** `tools/wind-suburb/build.py:47-49` đặt `BUFFER_DEG = 2000 / 111_320` rồi dùng
   chung cho cả hai chiều. Ở vĩ độ Úc (−10° đến −44°), 1° kinh độ ngắn hơn 1° vĩ độ, nên theo chiều đông–tây biên
   thật chỉ còn khoảng 1,4–2,0 km (ở Sydney khoảng 1,65 km). Chú thích ghi "conservative" là sai: biên hẹp hơn thì
   ít suburb sát ranh bị để null hơn, tức là kém an toàn hơn.
3. **Chú thích lạc chỗ** ở `apps/api/src/routes/guest.ts:104`. Dòng "The suburb table is its own entry…" giải thích
   cho import ở :101 nhưng lại nằm sau import `upgradeGuestDesign` ở :103.

## Prompt cho agent (copy nguyên phần dưới)

````text
SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2): sửa 3 thiếu sót của việc vùng gió 5a/5b.
Đọc trước: CLAUDE.md ở gốc repo, docs/plans/2026-12-02-wind-region-fixes.md, docs/reports/2026-12-02-wind-region.md.

RÀNG BUỘC
- Không commit, không push. Giữ kiểu xuống dòng của từng file. Dùng localhost, không dùng 127.0.0.1.
- Không sửa apps/client, apps/admin. Không sửa packages/core/src/lib/**, không đổi giá, BOM, ENGINE_VERSION.
- Không gọi Google Places thật. Test không cần mạng.
- Không sửa tay packages/core/src/domain/suburbWindRegionData.ts. File này chỉ được sinh lại bằng build.py.
- Không đụng .env, data/, .claude/, docs/note.md.

VIỆC 1 — test cấp route (apps/api)
Thêm vào apps/api/src/__tests__/guestWindRegion.test.ts, hoặc tạo file mới guestWindRegionRoutes.test.ts.
Dựng app và DB giống guestAccount.test.ts, không tự viết cách dựng mới.
a) GET /api/v1/public/guest/suburbs?q=parramatta
   - Trả 200. Dòng "Parramatta", NSW có windRegion 'A'.
   - Mỗi dòng đều có khoá windRegion, với giá trị 'A' | 'B' | 'C' | 'D' | null.
   - Nếu route cần price book mà môi trường test không có, xem các test khác làm gì (ví dụ seed một book nhỏ).
     Không tìm được cách thì DỪNG và báo lại, không bỏ qua test.
b) POST /api/v1/public/guest-requests, design.site không có placeId (hoặc placeId ''), suburb "Parramatta", state "NSW":
   - Request được lưu. Vùng gió lưu theo bảng offline là 'A'. Đọc code để tìm cột hay trường đang giữ estimate.
   - Gửi thêm 1 request với suburb lạ ("Nowhereville", NSW): lưu được, vùng là null.
   - Gửi thêm 1 request có placeId: route phải đi nhánh windRegionFor, không đi nhánh bảng. Stub Places theo cách
     các test hiện có đang làm; nếu không có sẵn cách stub thì bỏ ý này và ghi lý do trong báo cáo.
   - Nếu browser gửi kèm một vùng sai trong design thì server bỏ qua, vì estimate luôn được tính lại ở server
     (routes/guest.ts:325-330). Chỉ thêm test này nếu schema cho phép gửi trường đó; schema strict từ chối thì thôi.
c) Chạy: pnpm --filter @sq/api exec vitest run src/__tests__/guestWindRegion.test.ts
   (và file mới nếu có). Lấy TEST_DATABASE_URL từ .env; tên DB phải chứa "test".

VIỆC 2 — biên 2 km đúng mét (tools/wind-suburb/build.py)
1. Đo khoảng cách bằng mét, không bằng độ. Chọn một trong hai cách:
   - Chiếu cả GA và SAL sang hệ mét EPSG:3577 (GDA94 / Australian Albers) bằng pyproj, rồi dùng distance <= 2000.
     Cách này được ưu tiên.
   - Hoặc giữ toạ độ độ, nhưng nới biên theo chiều kinh độ: dùng BUFFER_DEG / cos(vĩ độ tâm suburb) để không chiều
     nào dưới 2 km. Biên khi đó có thể hơi rộng hơn 2 km theo chiều nam–bắc, nhưng hẹp hơn thì không được.
   Mức simplify (0.0005°, khoảng 55 m) giữ nguyên nếu vẫn ở hệ độ. Sang hệ mét thì đổi thành 50 m.
2. Sửa chú thích :47-49 và docstring đầu file cho khớp cách mới. Không ghi "conservative" nếu không đúng.
3. Build lại: .venv/Scripts/python build.py (input in/ đã có sẵn). Nếu pyproj chưa cài thì cài vào .venv của tool,
   ghi vào README.md của tool, không cài vào máy chung.
4. So số mới với số cũ (tools/wind-suburb/out/stats.json trước khi chạy):
   salRows 15352, salWithLetter 14618, salAmbiguous 433, bookMatched 14749, bookWithLetter 14198, bookNull 551.
   Số salAmbiguous phải bằng hoặc lớn hơn 433 (biên rộng ra thì chỉ thêm suburb sát ranh). Nhỏ hơn là sai: DỪNG, báo lại.
5. Kiểm 20 thị trấn mẫu như lần trước (tools/wind-suburb/check.ts) vẫn khớp. Kiểm Bundarra NSW vẫn null.
6. Chạy pnpm --filter @sq/core test. Nếu test suburbWindRegion.test.ts lệch vì bảng đổi, chỉ sửa test khi bảng mới
   đúng luật; ghi rõ ca nào đổi và vì sao.
7. Kiểm bundle như lần trước: build site, grep "BUNDARRA" và "ACT REMAINDER" trong apps/site/.next/static
   phải không thấy.

VIỆC 3 — chú thích lạc (apps/api/src/routes/guest.ts)
Chuyển dòng chú thích ở :104 lên ngay trên import `estimateSuburbWindRegion` ở :101. Không đổi gì khác.

KIỂM TRA CHUNG
- pnpm typecheck xanh.
- pnpm --filter @sq/core test, pnpm --filter @sq/site-app test, các test API ở việc 1 đều xanh.
- git status: chỉ đổi trong apps/api/src/routes/guest.ts, apps/api/src/__tests__/, tools/wind-suburb/,
  packages/core/src/domain/suburbWindRegionData.ts, packages/core/src/domain/__tests__/ (nếu cần), docs/.

BÁO CÁO (tiếng Việt)
Thêm mục "## Sửa sau nghiệm thu (02/12)" vào cuối docs/reports/2026-12-02-wind-region.md:
- Mỗi việc: sửa gì (file:line), kết quả lệnh kiểm tra.
- Việc 2: bảng so stats.json cũ | mới, cách đo mét đã chọn, và vài suburb đổi từ chữ sang null (nếu có).
- Không cần ảnh mới: giao diện không đổi.
- Chỗ nào làm khác plan, kèm lý do.
````

## Nghiệm thu (Claude)

- Có test route cho `/public/guest/suburbs` và cho Send chế độ suburb, chạy xanh.
- `build.py` đo bằng mét, chú thích đúng. `salAmbiguous` ≥ 433, Bundarra vẫn null, 20 thị trấn mẫu vẫn khớp.
- Bảng suburb không lọt vào bundle site.
- Chú thích ở `guest.ts` nằm đúng chỗ.
