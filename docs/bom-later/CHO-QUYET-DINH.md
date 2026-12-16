# BOM — 5 mục chờ quyết định (từ 15/12)

Đây là 5 mục mà nếu sửa BOM thì **giá sẽ đổi**, nên mỗi mục cần người dùng chốt trước khi làm. Chưa mục nào được sửa.
Khi chốt một mục: ghi lựa chọn vào cột "Chốt", làm theo, rồi tăng `ENGINE_VERSION`, thêm một dòng KNOWN-DEVIATIONS và viết report trước/sau.

| # | Mục | Hiện trạng | Lựa chọn | Đề xuất | Chốt |
|---|---|---|---|---|---|
| 1 | **Knee brace đầu hồi** (KNOWN-DEVIATIONS dòng 82) | Desktop cắt 3500, trừ khung TH64/TH96; v2 cắt 2500 cho mọi khung, nên giá thấp hơn | (a) Theo desktop: 3500, trừ TH64/TH96 · (b) Giữ 2500 | (a), vì desktop là chuẩn giá | |
| 2 | **Thanh mép mái** (eave Cee C200, dòng 84) | 3D vẽ thanh C200 ở mép mái; BOM không tính | (a) Thêm dòng giá C200 · (b) Không tính, coi là hàng xà gồ biên | (b), cho tới khi có bản vẽ kỹ thuật xác nhận | |
| 3 | **Hàng đà tường** (dòng 87) | 3D đặt hàng ở 200, 2100, rồi cứ 1200 mm; BOM đếm số hàng theo khoảng cách trong sách giá | (a) BOM đếm theo luật của 3D · (b) Giữ theo sách giá | (a), để giá khớp với hình | |
| 4 | **Base trim** | 3D có vẽ; desktop không có profile, sách giá không có mã | (a) Thêm dòng giá (cần mã và đơn giá) · (b) Chỉ vẽ, không tính | (b), cho tới khi có mã trong sách giá | |
| 5 | **Mái Trimdek cho Guest** (dòng 86) | Sách giá không có Trimdek, nên Guest không có giá cho mái này | (a) Bổ sung Trimdek vào sách giá · (b) Tạm tính theo profile gần nhất, ghi "indicative" · (c) Giữ như hiện tại | (a), cần bảng giá từ nhà cung cấp | |

## Đã xong hoặc không cần sửa

- **Giằng gió:** xong ngày 15/12, engine 4, commit `bc92cf0`. Report: `docs/reports/2026-12-15-bom-bracing.md`.
- **Máng xối 115 Quad, không knee brace thì không có gusset, tường carport:** BOM không phải sửa; chi tiết trong [2026-12-14-danh-sach-gom.md](2026-12-14-danh-sach-gom.md).
