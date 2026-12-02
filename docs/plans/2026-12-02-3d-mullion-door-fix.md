# Sửa 3D: mullion đầu hồi đâm qua cửa

Ngày: 02/12. Trạng thái: agent đã làm, nghiệm thu đạt 02/12 (`qa/3d-2026-12-02/verify/README.md`). Phát hiện khi nghiệm thu đợt 2 (`qa/3d-2026-12-02/verify/README.md`).

## Lỗi

Gable 9×6, cửa cuốn rộng 3000 ở tường trước, offset 1500 (x = 1,5–4,5 m). Mullion ở x = 3 m chạy từ
sàn lên kèo, ngay giữa ô cửa. Ảnh: `qa/3d-2026-12-02/verify/3-door-1500-mullion-through-door.jpg`.
Với offset 3000, hai cột trùng hai mép cửa nên không thấy lỗi.

Nguyên nhân: `endWallColumnParts` (`packages/core/src/domain/structure3d.ts:1190`) vẽ mọi cột từ
`y = 0` lên kèo và không xét cửa. BOM vẫn tính cột ở vị trí thiết kế khi span > 4000
(`INFILL_RESPACE_MAX_SPAN`). Đây là việc của BOM, đang đóng băng, không sửa.

## Prompt cho agent (copy nguyên phần dưới)

````text
SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2): sửa 3D, mullion đầu hồi không được đâm qua cửa.
Đọc trước: docs/plans/2026-12-02-3d-mullion-door-fix.md và qa/3d-2026-12-02/verify/README.md.

RÀNG BUỘC
- BOM đóng băng: KHÔNG sửa packages/core/src/lib/** (kể cả lib/bom/infill.ts), giá, ENGINE_VERSION.
- Không sửa model/geometry 2D. Không đổi số cột hay vị trí cột (vẫn lấy từ endWallColumnPositions).
- Không commit, không push. Giữ kiểu xuống dòng. Dùng localhost, không dùng 127.0.0.1.

VIỆC
1. Trong endWallColumnParts (packages/core/src/domain/structure3d.ts:1190): cột nào có x nằm trong bề rộng
   một cửa (mọi loại cửa: roller door, PA door, sliding…, KHÔNG tính cửa sổ) trên CÙNG tường hồi
   (front/back) thì chỉ vẽ đoạn từ đầu cửa (đỉnh ô cửa, cộng phần header/khung cửa nếu openings3d có vẽ)
   lên tới mặt dưới kèo. Cột không trùng cửa giữ nguyên như hiện tại. Cửa sổ: cột đi qua cửa sổ thì cũng
   cắt (đoạn dưới bệ cửa sổ và đoạn trên đầu cửa sổ), nếu thấy phức tạp thì báo lại, chưa làm phần cửa sổ.
   - "Trong bề rộng": tính cả nửa bề dày cột (FRAME_SECTION/2), để cột không chạm mép cửa thì vẫn
     đứng nguyên. Cột trùng đúng mép cửa (như offset 3000) thì vẫn đứng nguyên vì đó là cột khung cửa.
   - Toạ độ cửa trên tường hồi: dùng ĐÚNG quy ước mà openings3d.ts và bracingPlan.ts đang dùng (cả
     tường back, chiều offset có thể bị lật). Tách hoặc dùng lại helper sẵn có, không viết bản thứ hai.
   - endWallColumnParts cần biết openings: thêm tham số, sửa chỗ gọi ở ~:1469.
2. Ghi thêm vào docs/KNOWN-DEVIATIONS.md mục #77: 3D cắt cột trên đầu cửa, BOM vẫn tính cột đủ chiều cao.
3. Test (packages/core/src/domain/__tests__/structure3d.test.ts):
   - gable 9×6, roller door 3000 front offset 1500 → cột x=3000 front có đáy ≥ đỉnh cửa; cột x=6000 front
     và cả hai cột back vẫn từ y=0.
   - offset 3000 → cả hai cột front vẫn từ y=0.
   - cửa ở tường back: cột back bị cắt, cột front không.

KIỂM TRA
- pnpm --filter @sq/core test; pnpm typecheck.
- Golden không cần chạy (không đụng lib), nhưng `git diff packages/core/src/lib` phải rỗng so với hiện tại.
- Trang Guest localhost:3063/quote?step=design, gable 9×6, Hide roof, camera bên trong nhìn ra tường trước
  (window.__sqQaCamera([4.5,2.0,5.6],[4.5,1.6,0])): offset 1500 → không còn cột giữa cửa, chỉ còn đoạn trên
  đầu cửa; offset 3000 → như cũ. Thử cả cửa ở tường back. Console không lỗi.
- Chụp ảnh vào qa/3d-2026-12-02/fix-mullion-door/.

BÁO CÁO (tiếng Việt): file:line đã sửa, kết quả test/typecheck, đường dẫn ảnh, chỗ khác plan và lý do.
````
