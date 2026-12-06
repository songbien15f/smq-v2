# Report — Giằng chéo và thanh knee brace không cắt qua cửa đầu hồi (06/12)

## Lỗi
Trên tường đầu hồi (front/back) có cửa cuốn, 3D vẽ hai thanh cắt ngang cửa:
1. **Giằng chéo (X)** nằm trong ô có cửa. Nguyên nhân: toạ độ cửa tính từ góc trái *nhìn từ ngoài*; tường sau và tường trái bị đảo chiều so với mô hình, nên bộ chọn ô giằng so sánh sai phía.
2. **Knee brace** của khung đầu hồi (2500 mm) chạy xiên qua cửa nằm sát cột góc.

## Trước / sau
| | Trước | Sau |
|---|---|---|
| Giằng X tường sau / tường trái | Chọn ô chứa cửa | Đọc cửa theo đúng chiều của tường (`openingPlanSpan`), chọn ô trống |
| Knee brace khung đầu hồi | Luôn vẽ, cắt qua cửa gần góc | Nếu cắt cửa thì vẽ gusset (tam giác 300 mm) ở phía đó |

Ảnh "trước" là hai ảnh người dùng chụp ngày 06/12 (chưa lưu vào repo; không dùng git stash để dựng lại bản cũ).
Ảnh "sau" (Frame view, cửa cuốn rộng 2.4 m cách góc trái 0.2 m ở tường sau; tường trước đã có sẵn 1 cửa):

| Trước nhìn thẳng | Sau nhìn thẳng | Iso |
|---|---|---|
| ![](../../qa/bracing-door-2026-12-06/after/frame-front.png) | ![](../../qa/bracing-door-2026-12-06/after/frame-back.png) | ![](../../qa/bracing-door-2026-12-06/after/frame-iso.png) |

(Cột 1 = tường trước, cột 2 = tường sau.)

## Sửa gì
| File | Thay đổi |
|---|---|
| `packages/core/src/domain/bracingPlan.ts` | Xuất `isDoor`, thêm `openingPlanSpan` (đảo chiều cho tường sau/trái); `hasDoorBetween` dùng nó |
| `packages/core/src/domain/structure3d.ts` | `frameParts`: khung đầu hồi bỏ knee brace → `gussetPart` khi `kneeBraceHitsDoor` |
| `packages/core/src/domain/__tests__/bracingPlan.test.ts` | 4 test cũ vốn mã hoá lỗi (offset tường trái tính từ phía trước) chuyển sang tường phải; thêm test tường trái và tường sau |
| `packages/core/src/domain/__tests__/structure3d.test.ts` | Test knee brace ↔ gusset (cửa sát góc trước/sau, cửa giữa, tường cao 4200) |

BOM **không đổi**: đây chỉ là phần vẽ; BOM vẫn đếm knee brace như cũ (BOM/2D đóng băng).

## Kiểm tra
- Vitest `packages/core` domain: 708 passed. Typecheck core sạch. Core đã build lại.
- Chụp Guest 3D trên localhost: không còn thanh nào cắt cửa trên tường trước và sau.
- Console: không lỗi mới.

## Chưa làm / lưu ý
- Chưa có ảnh "trước" chụp từ bản cũ trong repo.
- Chưa thêm dòng KNOWN-DEVIATIONS về knee brace 2500 (v2) so với 3500 (desktop).
- Chưa commit.
