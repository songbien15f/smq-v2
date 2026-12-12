# 3D Guest — chi tiết theo bản vẽ CAD của khách (FOR_DUY.docx)

Trạng thái: **spec chờ duyệt** (2026-12-11). Nguồn: `FOR_DUY.docx` của khách (5 mục, 6 ảnh). Plan: [../plans/guest-3d-chi-tiet-cad.md](../plans/guest-3d-chi-tiet-cad.md). Cỡ: *large*, chia 8 lát dọc.

## Mục tiêu

Mô hình 3D phải đọc như một nhà thép thật: dựng đúng tiết diện (cột C, girt top-hat, máng xối 3 mặt), đặt đúng vị trí trên slab, chi tiết tôn và flashing đúng kích thước, và có thêm 2 chế độ xem.

Chỉ đổi **hình vẽ 3D**. Không sửa code BOM, không sửa hình học 2D (đang đóng băng). Ngoại lệ là hai ô chọn mới trên trang Guest (profile tôn mái, loại downpipe): chúng đổi *đầu vào* của mô hình nên giá có thể đổi. Xem câu hỏi Q6.

## Phạm vi

- **Có:**
  - `packages/core/src/domain/structure3d.ts` và `openings3d.ts` (phần vị trí tôn).
  - `packages/viewer3d` (`Shed3D.tsx`, `PartMesh.tsx`, `ribGeometry.ts`).
  - Trang Guest `apps/site/src/app/quote` (menu chế độ xem, 2 ô chọn).
  - `packages/contracts/src/guest.ts` và `packages/core/src/domain/guest.ts` (2 trường mới).
- **Không:**
  - `lib/bom/*`, `placementRules.ts` và hình học 2D.
  - Admin.
  - UI editor dealer. Nhưng dealer **dùng chung** `structure3d` và `Shed3D`, nên 3D của dealer sẽ đổi theo. Xem Q8.

## Yêu cầu (mã R dùng trong plan)

### Mặt cắt chân tường và mép mái (mục 1, ảnh 1)

| Mã | Yêu cầu | Hiện tại |
|---|---|---|
| R1 | Mặt ngoài cột cách mép slab **100** | `FRAME_LINE` = 150 tính từ mặt ngoài tôn |
| R2 | Slab cao 100 tính từ mặt đất. Mép slab trùng mặt ngoài girt | Slab dày 100, kích thước đúng nhịp × dài |
| R3 | Tôn tường nằm **ngoài** slab và phủ xuống **50** dưới mặt slab | Tôn nằm trên slab, trong khoảng z ∈ [0, 50] |
| R4 | Girt dạng **top-hat**: sâu 100, cao 100, chân 30, mép gấp 20, dày 1 | Hộp đặc 75×75 |
| R5 | Cột chữ **C 200×100**, mép gấp 20, dày **2** | Hộp đặc 200×200 |
| R6 | Tôn mái có sóng thật như tôn tường, chọn được profile | Hộp đặc 40 + texture |
| R7 | Máng xối **3 mặt** (đáy, mặt ngoài, mặt áp tường) + **2 nắp** đầu; rộng 150, mặt ngoài cao 150, mặt áp tường cao 100; dày 1 | Hộp đặc 115×100 |
| R8 | Tôn mái chìa vào máng **50** | Chìa 105 (`EAVE_SIDE`) |
| R9 | Mọi tấm gấp (máng, flashing, girt) dày **1**; cột dày 2 | `FLASHING_THICK` = 3 |

### Góc nhà, downpipe, đỉnh cột (mục 2, ảnh 2)

| Mã | Yêu cầu | Hiện tại |
|---|---|---|
| R10 | Flashing góc: mỗi cánh **100**, dày 1 | Cánh 60, dày 5 |
| R11 | Downpipe cách góc **100** | Cách 500 (`DOWNPIPE_INSET`) |
| R12 | PVC: ống tròn **Ø100**, luôn **màu trắng** | Ø90, sơn theo màu downpipe |
| R13 | Thép: 100×75, **mặt 100 áp vào tôn**, màu do khách chọn | Mặt 100 vuông góc với tường |
| R14 | Guest chọn được PVC hoặc thép | Chưa có ô chọn |
| R15 | Bỏ "cái bát" ở đầu cột (`gussetPart`, tam giác 300) | Vẽ khi không có knee brace hoặc knee brace chạm cửa |
| R16 | Đỉnh tường là thanh **C 200×100** (eave Cee), không dùng girt | Purlin 75×75 ở `FRAME_LINE` |

### Barge và ridge (mục 3)

| Mã | Yêu cầu | Hiện tại |
|---|---|---|
| R17 | Barge: mỗi cánh 100, dày 1, chạy **hết chiều dài** tôn mái | Cánh 100, chân 110, dày 3; dừng ở chỗ bắt đầu ridge |
| R18 | Ridge: mỗi cánh **150**, dày 1, **đè lên** barge | Cánh 175, nối đầu với barge |

### Đầu hồi và giằng (mục 4)

| Mã | Yêu cầu | Hiện tại |
|---|---|---|
| R19 | 2 hàng girt chạy theo dốc mái, cách mép trên **150**, ở tường đầu hồi (giống Quotec) | Tam giác đầu hồi không có girt |
| R20 | Giằng gió là dây đai bản **50**, dày **1** | Thanh 30×30 (`BRACE_ROD`) |

### Chế độ xem (mục 5)

| Mã | Yêu cầu | Hiện tại |
|---|---|---|
| R21 | Thêm **No Wall**: bỏ tôn tường (cả tam giác đầu hồi, flashing góc, cửa), giữ mái, khung, máng | Có `full`, `no-roof`, `frame` |
| R22 | Thêm **No Options**: nhà chính đầy đủ, ẩn mọi option (mái hiên, skylight, mezzanine...) | — |

## Ràng buộc chung

- **Chống nhấp nháy:** hai mặt không được trùng nhau. Tấm 1 mm đặt cách tấm bên cạnh ít nhất 1 mm, như các hằng `*_GAP` đang làm.
- **Độ dày nhìn thấy được:** dày 1 mm ở khoảng cách camera mặc định chỉ hiện như một đường. Vẫn dựng đúng 1 mm, không phóng to.
- **Hiệu năng:** tôn mái có sóng thật làm tăng số tam giác. Nhà 30×60 m phải giữ ≥ 30 fps trên máy dev, đo trước và sau.
- Mỗi độ lệch so với price book hoặc desktop ghi một dòng trong `docs/KNOWN-DEVIATIONS.md`. Đã biết trước:
  - máng 150 (book: 115 Quad);
  - PVC Ø100 (book: 90 RND);
  - eave Cee thay cho purlin đỉnh tường;
  - bỏ gusset.
- Mỗi lát có ảnh trước/sau trong `docs/reports/2026-12-xx-guest-3d-cad.md`.

## Câu hỏi mở (mặc định đề xuất dùng nếu khách không trả lời)

| # | Câu hỏi | Mặc định |
|---|---|---|
| Q1 | R19: "vị trí này" có phải tam giác đầu hồi dưới kèo không? | Có: 2 hàng song song với kèo, hàng trên cách mặt dưới tôn mái 150, hàng dưới cách thêm 1 khoảng girt |
| Q2 | Hai dấu ✗ trong ảnh 2 chỉ vào thanh nào? | Girt trên cùng của tường đầu hồi (thay bằng R19) và tấm gusset (R15) |
| Q3 | Máng: mặt ngoài 150, mặt áp tường 100, hay ngược lại? | Ngoài 150, áp tường 100, đúng như ảnh 1 |
| Q4 | "Cách góc 100" tính tới mép ống hay tâm ống? | Tới **mép** ống gần góc, đo từ mặt ngoài tôn tường đầu hồi |
| Q5 | Bỏ gusset hẳn hay thay chi tiết khác? | Bỏ hẳn (desktop không có) |
| Q6 | Ô chọn profile mái và loại downpipe đổi giá Guest (vì `roofProfile`/`downpipeType` vào BOM). Chấp nhận không? | Chấp nhận. Giá chỉ là ước tính; code BOM không đổi. Các giá trị `downpipeType` có trong book: **chưa kiểm tra** — lát 3 kiểm tra trước |
| Q7 | Nhịp danh định đo tới đâu? | Tới **mép slab = mặt ngoài girt**. Tôn nằm ngoài, nên kích thước phủ bì lớn hơn nhịp 2 × độ sâu sóng |
| Q8 | Dealer 3D đổi theo có được không? | Được. Một engine chung, không tách nhánh |

## Tiêu chí chấp nhận

1. Nhìn ngang từ đầu hồi (camera `front`):
   - mép slab cách mặt ngoài cột 100;
   - tôn tường nằm ngoài slab và xuống dưới mặt slab 50;
   - girt hiện tiết diện top-hat;
   - máng có lòng hở, tôn mái chìa vào máng 50.
2. Downpipe cách góc 100.
   - PVC: tròn Ø100, trắng dù khách chọn màu downpipe khác.
   - Thép: mặt 100 áp vào tôn.
3. Không còn tấm tam giác ở đầu cột trong mọi cấu hình knee brace.
4. Barge chạy tới đỉnh mái, ridge 150 đè lên barge, không nhấp nháy khi xoay.
5. Menu 3D Guest có 5 mục: Full, No roof, No wall, No options, Frame. Mỗi mục ẩn đúng phần ở R21/R22.
6. Guest chọn được profile tôn mái. Sóng thật hiện trên mái và đúng bước sóng của profile.
7. `pnpm --filter @sq/core test`, `pnpm typecheck` và `pnpm build` đều qua. `structure3d.test.ts` được cập nhật theo kích thước mới, không xóa test.
