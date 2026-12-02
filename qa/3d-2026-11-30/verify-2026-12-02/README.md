# Nghiệm thu 3D đợt 1 (plan 30/11, mục 1–5), ngày 02/12

Chạy trên trang Guest `http://localhost:3063/quote?step=design`, thiết kế giống `../after/cameras.json`
(gable 9×6 m, cao 3 m, 2 bay, cửa cuốn phía trước, cửa sổ 900×900 tường trái). Đặt camera bằng
`window.__sqQaCamera` (chỉ có ở bản dev). Ảnh chụp từ khung xem của trình duyệt trong app, độ phân giải thấp.

| Mục | Kết quả | Ảnh |
|---|---|---|
| 1. Gân tôn | Đạt. Tường có gân đều. Gân mái chạy theo chiều dốc. Cửa và kính không có gân | B/C, `C2-roof-rib-direction.png`, `F1` |
| 3. Bỏ mái chìa | Đạt. Mái dừng ở máng và barge, không còn tấm mỏng chìa 300 mm | `A-overview.png`, `D2-eave-corner.png` |
| 2. Máng, ống xuống | Đạt theo mắt. Máng là dải hộp dưới mép mái; ống đi thẳng xuống, không cút. Độ phân giải chưa đủ để thấy khe 2 mm | `D-gutter-pipe.png`, `E-gutter-back-right.png` |
| 5. Chân ống, bệ | Đạt. Bệ xám lộ quanh nhà, ống dừng ở mặt bệ, không còn shoe thò xuống, không còn dải đỏ chân tường | `G-pipe-foot-slab.png` |
| 4. Cửa sổ | Đạt. Khung mỏng, kính lớn, có đố giữa ở 900, viền theo màu khung | `F1-window-front.png`, `F2-window-oblique.png` |

Kiểm tra code:
- `pnpm --filter @sq/core test`: 1244 qua, 16 bỏ qua.
- Typecheck `@sq/core`, `@sq/viewer3d`, `@sq/client-app`, `@sq/site-app`: không lỗi.
- BOM và giá không đổi: `packages/core/src/lib/**` không có diff. `lib/` chỉ dùng `downpipeStations`
  (PDF) và type `FrameRowLayout` từ `structure3d.ts`, cả hai không đổi.
  Chưa chạy golden trước/sau.

Còn mở:
- Màu viền cửa sổ (mục 4) vẫn chờ khách. Đang theo mặc định là màu khung.
- `checks/results.json` của agent ghi "canvas has content" với `mean: 0`. Kiểm tra đó đọc canvas WebGL
  không được, nên không chứng minh được gì. Ảnh chụp ở đây thay cho nó.
- Bệ nhô 100 mm (`SLAB_LIP`) sẽ bị đợt 2 thay bằng bệ đúng kích thước nhà.
