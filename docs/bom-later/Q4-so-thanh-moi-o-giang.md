# Q4: mỗi ô giằng tính mấy thanh trong BOM?

Trạng thái: **đã chốt 15/12 — phương án A: mọi ô giằng = 2 thanh (hình X)**, ở tường bên, đầu hồi và mái. Người dùng chốt theo ảnh `docs/plans/2026-12-02-3d-frame-ref-2.png` (chữ X đỏ trong một ô = 2 thanh chéo). Ngày ghi câu hỏi: 02/12.

**Nguồn:** câu hỏi này do Claude **tự suy luận** khi đọc code desktop. Khách **không** yêu cầu gì về cách tính vật
tư giằng; khách chỉ gửi ảnh 3D có nét giằng (`docs/plans/2026-12-02-3d-frame-ref-2.png` … `ref-4.png`). Đây là
quyết định nội bộ (người dùng / anh Thi), không cần hỏi khách.

## Vì sao phải hỏi

3D (đợt 2) vẽ mỗi ô giằng thành hình **X = 2 thanh chéo**. Nhưng desktop tính vật tư không đồng nhất:

| Vị trí | Desktop tính | Chỗ trong code desktop |
|---|---|---|
| Tường bên | 1 đường chéo mỗi bay được chọn | `SkillionBuildingQuote.cs:1247` `computeBracingLengthOnSide` |
| Đầu hồi | 2 đường chéo nhưng mỗi cái chỉ cộng **một nửa** (`num/2`) | `SkillionBuildingQuote.cs:~1305` `computeEndBracing` |
| Mái | **1** đường chéo mỗi ô | `SkillionBuildingQuote.cs:1366` `computeBracingOnBay` |

(Đường dẫn: `D:\Docs\OS.mr.Thi\smq-code-smartquote\Layer\Bus\ServiceBOM\SmartQuote.Bus.BOM\Entity\`.
TopHatQuote.cs và AwningQuote.cs cùng khuôn.)

v2 hiện tại (`packages/core/src/lib/bom/groups/bracing.ts`) lại tính khác nữa: 1 đường chéo mỗi bay tường bên,
1 cặp nửa nhịp mỗi đầu hồi, 2 đường chéo mỗi bay mái.

Chưa kiểm: `num/2` ở đầu hồi là lỗi của desktop hay có chủ ý (vd giằng dạng dải chỉ tính nửa vì hai ô dùng chung).

## Các lựa chọn

| | Cách tính | Ưu | Nhược |
|---|---|---|---|
| A (đề xuất) | Mọi ô = 2 thanh đầy đủ (hình X), đúng như 3D vẽ | BOM khớp hình 3D; dễ giải thích | Nhiều thép hơn desktop → giá giằng cao hơn |
| B | Theo đúng desktop (tường 1, đầu hồi nửa, mái 1) | Giá giống desktop | 3D vẽ X nhưng tính tiền 1 thanh — lệch hình |
| C | Mọi ô = 1 thanh | Rẻ nhất | Không khớp ảnh khách (X) |

## Khi chốt

Sửa dòng Q4 trong `2026-12-02-bom-bracing-fix.md` và bước 3 của prompt trong file đó cho khớp.
