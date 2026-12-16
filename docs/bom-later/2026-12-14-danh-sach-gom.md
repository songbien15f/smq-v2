# Danh sách gom cho lượt cập nhật BOM (từ 14/12)

Người dùng chốt lại 14/12: **đang làm 3D và các chi tiết, tạm thời chưa sửa BOM; khi 3D hoàn chỉnh thì cập nhật BOM một lượt.**
File này gom mọi chỗ 3D đã đi trước BOM, để lượt cập nhật đó không sót. Mỗi dòng ghi kèm nguồn; dòng nào chưa đối chiếu với BOM thì ghi "chưa kiểm".

| # | Chi tiết | 3D hiện vẽ | BOM cần xem | Nguồn |
|---|---|---|---|---|
| 1 | Giằng theo quy tắc khách 02/12 | `bracedBays` | **Xong 15/12** (engine 4, `bc92cf0`) | [2026-12-02-bom-bracing-fix.md](2026-12-02-bom-bracing-fix.md), [Q4](Q4-so-thanh-moi-o-giang.md) |
| 2 | Chiều dài knee brace theo họ khung | KNOWN-DEVIATIONS dòng 82 | Chờ quyết định — CHO-QUYET-DINH #1 | `docs/KNOWN-DEVIATIONS.md` |
| 3 | Máng xối `115 Quad`, mái chìa 50 | dòng 83 | Chỉ ảnh hưởng hình vẽ, BOM không phải sửa | như trên |
| 4 | Thanh eave là purlin | dòng 84 | Chờ quyết định — CHO-QUYET-DINH #2 | như trên |
| 5 | Không knee brace → gusset tam giác (3D đã bỏ gusset) | dòng 85 | BOM chưa từng tính gusset, không phải sửa | như trên |
| 6 | Profile tôn mái của Guest (`roofProfile`) | dòng 86 | Chờ quyết định — CHO-QUYET-DINH #5 | như trên |
| 7 | Hàng girt 200 / 2100 / mỗi 1200 mm | dòng 87 | Chờ quyết định — CHO-QUYET-DINH #3 | như trên |
| 8 | Base trim | 3D có vẽ | Chờ quyết định — CHO-QUYET-DINH #4 | `docs/state/3d-trim-flush.md` |
| 9 | Carport không có tường (3D sửa 14/12, `ff04b6e`) | không tôn tường | Đã kiểm: BOM không tính tôn tường/girt cho carport; giằng tường đã bỏ ở engine 4 | `docs/reports/2026-12-14-guest-carport-walls.md` |

Khi 3D thêm chi tiết mới khác BOM: ghi KNOWN-DEVIATIONS như cũ và thêm một dòng vào bảng này.
