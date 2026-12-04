# Khung thép 3D: mối nối khít (04/12)

Plan: [`docs/plans/2026-12-04-frame-joints.md`](../plans/2026-12-04-frame-joints.md). Chỉ hình 3D của khung đổi.
BOM, giá, estimating, `ENGINE_VERSION` và 2D giữ nguyên (`golden.ts` không đổi, xem mục dưới).

## Đã sửa gì

| Trước | Nay | Ở đâu |
|---|---|---|
| Kèo là hộp cắt vuông, xoay theo dốc. Ở nóc hở một khe chữ V; ở chân kèo, góc hộp lòi ra ngoài cột | Kèo là đa giác cắt đứng ở **nóc** (`x = span/2`) và ở **đường khung** (`FRAME_LINE`, bằng mặt ngoài cột) | [structure3d.ts:1100-1119](../../packages/core/src/domain/structure3d.ts) |
| Kèo dày 90, cột dày 150, nên đầu cột lộ gờ hai bên | Kèo dày 150 (`FRAME_SECTION`), bằng cột | như trên |
| Cột là hộp cao tới `h` (skillion phải là `h + rise`), nên kèo cắm vào đầu cột | Đỉnh cột cắt dốc, nằm đúng **mặt dưới kèo** | `columnPart` [structure3d.ts:1016](../../packages/core/src/domain/structure3d.ts), gọi ở :1078 |
| Knee brace, bát và mullion mỗi thứ tính mặt dưới kèo một kiểu (`h − 180 + …`, mullion còn trừ thêm 20). Cả ba đều không khớp kèo đang vẽ | Dùng chung một hàm `rafterLines(shed, roof)`: `top(x)` và `underside(x) = top − 180/cosθ` | [structure3d.ts:965](../../packages/core/src/domain/structure3d.ts); brace :1129, bát :1132, mullion :1253 và :1307 |
| — | Thêm field `outline` vào `OpeningPart`: đa giác CCW trong mặt XY của part, đùn theo z. `size` vẫn là hộp bao | [openings3d.ts:89](../../packages/core/src/domain/openings3d.ts) |
| — | Thêm `OutlinePart` (ExtrudeGeometry, không bevel). Material dùng chung `PartMaterial` với `PartMesh`. `AnyPart` xét theo thứ tự triangle → outline → box | [PartMesh.tsx:36, :189, :226](../../packages/viewer3d/src/PartMesh.tsx) |

Mullion đứng ngay dưới nóc được thêm đỉnh nóc làm một góc của đa giác, nên đỉnh nó cũng cắt chữ V ngược theo hai mặt kèo.

Phần do Sonnet làm: script chụp `qa/frame-joints-2026-12-04/probe.mjs`, `capture-dealer.mjs`, ảnh `before`, và `OutlinePart` trong viewer3d. Tôi đã đọc lại và kiểm tra cả ba.

## Ảnh trước / sau (Guest, span 9 m, dài 6 m, 2 bay, eave 3.0 m)

| Shot | Trước | Sau |
|---|---|---|
| 4 — nóc, nhìn từ dưới | ![](../../qa/frame-joints-2026-12-04/before/4-ridge-mid.png) | ![](../../qa/frame-joints-2026-12-04/after/4-ridge-mid.png) |
| 5 — nóc, nhìn từ trên | ![](../../qa/frame-joints-2026-12-04/before/5-ridge-top.png) | ![](../../qa/frame-joints-2026-12-04/after/5-ridge-top.png) |
| 2 — chân kèo trái | ![](../../qa/frame-joints-2026-12-04/before/2-eave-left-mid.png) | ![](../../qa/frame-joints-2026-12-04/after/2-eave-left-mid.png) |
| 3 — đầu cột trái, từ trên | ![](../../qa/frame-joints-2026-12-04/before/3-knee-left-top.png) | ![](../../qa/frame-joints-2026-12-04/after/3-knee-left-top.png) |
| 8 — khung đầu hồi | ![](../../qa/frame-joints-2026-12-04/before/8-mullion.png) | ![](../../qa/frame-joints-2026-12-04/after/8-mullion.png) |
| 9 — chân kèo skillion | ![](../../qa/frame-joints-2026-12-04/before/9-skillion-eave.png) | ![](../../qa/frame-joints-2026-12-04/after/9-skillion-eave.png) |

Đủ 9 shot trong `qa/frame-joints-2026-12-04/{before,after}/`.

## Dealer

Ảnh `dealer-before.png` và `dealer-after.png` (editor 3D mặc định, nhà có tôn) khác nhau **0 pixel** (ngưỡng 8/255). Khung nằm sau tôn nên không lộ ra. Dealer không có chế độ xem chỉ khung, nên ảnh này **không** chứng minh được khung dealer đã đổi. Khung dealer dùng chung `frameParts`, nên nó đổi giống Guest; điều này đã được chấp nhận từ trước.

## Số liệu BOM / giá

Chạy `golden.ts` trước và sau, so `golden-before.txt` với `golden-after.txt`: chỉ khác 1 dòng, là PID trong cảnh báo `ExperimentalWarning` của node. Không số nào đổi.

## Test và kiểm tra

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @sq/core build` / `typecheck` | xanh |
| `vitest run src/domain/__tests__/structure3d.test.ts` | 68/68 |
| `pnpm --filter @sq/core test` | 1284 pass, 16 skip (85 file) |
| `pnpm --filter @sq/viewer3d build` / `typecheck` / `test` | xanh, 16/16 |
| `pnpm --filter @sq/site-app typecheck` | xanh |
| `pnpm --filter @sq/site-app build` | compile xanh (6 route), rồi Next 16.4.3 dừng với `SecurityFatalError`: phiên bản Next có lỗ hổng đã biết. Lỗi này không liên quan đợt này. |
| `pnpm test:e2e` | **Guest 5/5**, vendor 3/3. `auth.setup` và teardown của dealer đỏ vì "Every seat in this company is in use". `pnpm seats:release` không thu hồi được ghế nào, vì các device đều mới. |

Test sửa: `meets the two gable rafters at the ridge, inside the walls` ([structure3d.test.ts:721](../../packages/core/src/domain/__tests__/structure3d.test.ts)) giờ đọc `outline` + `position` và kiểm:
- mỗi kèo có 2 góc ở `x = span/2` và 2 góc ở đường khung (±0.5);
- góc trên của mọi cột nằm trên `underside(x)` (±0.5);
- góc dưới-ngoài của kèo không thấp hơn đỉnh cột (−0.5).

Không thêm test mới.

## Chưa làm / còn hụt

- **Giằng chéo** (`bracingParts`) vẫn dùng công thức mặt dưới kèo cũ (`h − 180 − 20`). Plan để giằng ra ngoài phạm vi, làm chung với girt sau.
- `next build` của site dừng vì cảnh báo bảo mật của Next 16.4.3. Muốn hết thì phải nâng Next, việc đó là một đợt riêng.
- e2e của dealer chỉ đỏ vì hết ghế licence. Cần giải phóng một device trong Team → Devices hoặc chờ quá hạn idle.
- Shot 8 không thấy rõ mullion đứng tới sàn. Vị trí của mullion được kiểm bằng test hộp bao có sẵn, không kiểm bằng ảnh.
