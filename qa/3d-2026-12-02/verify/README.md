# Nghiệm thu 3D đợt 2 (plan 30/11, mục 6–9), ngày 02/12

Người kiểm: Claude (phiên chính), xem ảnh bằng mắt. Agent không xem được ảnh nên phần đối chiếu
ảnh ở đây thay cho phần agent bỏ trống.

## Kiểm code

- `pnpm --filter @sq/core test`: 1271 qua, 16 bỏ qua (chạy lại, khớp báo cáo agent).
- `pnpm typecheck`: 14/14.
- BOM: agent **có sửa** `packages/core/src/lib/bom/infill.ts`, dù BOM đang đóng băng. Thay đổi chỉ là
  chuyển `infillPositions` sang `domain/infill.ts` rồi re-export. Thân hàm giống hệt từng dòng, nên số
  liệu BOM không đổi (agent báo golden trước/sau không khác; mình chưa chạy lại phần "trước").
  Chấp nhận được, nhưng là một lần vượt ràng buộc cần ghi nhận.

## Đối chiếu ảnh

| Mục | Kết quả | Ảnh |
|---|---|---|
| 6. Bệ, khoảng hở khung | Đạt. Bệ xám lộ ở chân tường, đúng mép nhà; khung đứng lùi vào trong | `after/1-gable-9x6-C-wall-foot.png` |
| 7. Knee brace / bát góc | Đạt. Có thanh chéo cột–kèo; ở biến thể "không knee brace" thanh biến mất (ảnh bát góc chụp xa, bát nhỏ khó thấy) | `detail/brace-knee-brace.png`, `detail/gusset-gusset.png` |
| 8. Mullion đầu hồi | **Chưa đạt, 1 lỗi.** Tường hồi không cửa: 2 cột ở 3 m và 6 m, cao tới kèo, giống ref-1. Nhưng nếu cửa che vị trí cột, **cột đâm thẳng qua ô cửa cuốn**, từ sàn lên kèo | `verify/1-back-wall-mullions.jpg`, `verify/2-…`, **`verify/3-door-1500-mullion-through-door.jpg`** |
| 9. Giằng chéo | Đạt theo mắt. Giằng X ở mái bay đầu/cuối, tường bên và đầu hồi, giống ref-2 | `after/1-gable-9x6-A-overview-noroof.png` |

Ảnh `detail/brace-end-mullions.png` của agent chụp từ **ngoài** tường nên không thấy cột nào. Ảnh
`verify/1` thay cho nó.

## Lỗi mục 8

Cấu hình: gable 9×6, cửa cuốn rộng 3000 ở tường trước, offset 1500 (x = 1,5–4,5 m). Mullion ở x = 3 m
nằm giữa cửa. Với offset 3000 (mặc định), hai cột rơi đúng hai mép cửa nên trông giống khung cửa.
Lỗi chỉ hiện khi dời cửa.

Agent ghi đúng là BOM vẫn tính cột ở vị trí thiết kế khi span > 4000 (`INFILL_RESPACE_MAX_SPAN`) và
ghi lệch ở KNOWN-DEVIATIONS #77. Nhưng ngoài thực tế không có cột đứng giữa cửa.

Hướng sửa đề xuất (chỉ 3D, không đụng BOM): cột rơi trong bề rộng một cửa trên cùng tường thì
chỉ vẽ **đoạn từ đầu cửa (door head) lên kèo**. Số cột và vị trí giữ như BOM. Ghi thêm vào #77.

## Sửa lỗi mục 8 (02/12, theo `docs/plans/2026-12-02-3d-mullion-door-fix.md`): **đạt**

- Mình chạy lại: core test 1275 qua, 16 bỏ qua; typecheck 14/14; diff `packages/core/src/lib` chỉ còn
  phần chuyển `infillPositions` của đợt 2.
- Ảnh `fix-mullion-door/1-door-1500-mullion-cut.png`: cột ở 3 m dừng ở đầu cửa, không còn đoạn giữa ô cửa.
  Phần trên đầu cửa chạy sau tang cuốn, nhìn vẫn hợp lý.
- Ảnh `fix-mullion-door/3-door-back-1500.png`: cửa ở tường sau thì hai cột tường trước vẫn nguyên chiều cao.
- Agent làm khác plan ở 3 chỗ, mình đồng ý cả 3:
  - Đọc `shed.openings`, không thêm tham số.
  - Chỉ cắt khi tâm cột nằm trong lòng cửa. Plan ghi hai ý mâu thuẫn ở chỗ này, agent chọn đúng.
  - Cửa sổ thì tách cột thành hai đoạn.

**Kết luận: đợt 2 (mục 6–9) đạt, sẵn sàng commit.**

## Còn mở

- Màu viền cửa sổ vẫn chờ khách (từ đợt 1).
- Editor màn báo giá chưa mở thử (agent không đăng nhập). Chỉ có typecheck và `/demo`.
