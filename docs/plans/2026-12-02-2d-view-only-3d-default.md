> ĐÃ HUỶ 02/12: làm nhầm trang dealer, đã trả apps/client về HEAD (docs/plans/2026-12-02-dealer-revert-2d.md).

# 2D chỉ xem + 3D mặc định (editor)

Ngày: 02/12. Trạng thái: agent đã làm, nghiệm thu đạt 02/12 (docs/reports/2026-12-02-2d-view-only.md). Người dùng chốt 02/12:
1. Mô hình 2D **không can thiệp nữa**, chỉ để xem. Hiện tại editor cho sửa trực tiếp trên ảnh 2D (kéo cửa/option,
   menu chuột phải, thẻ sửa nổi, ⋮ của cửa). Tạm thời thêm **một thuộc tính** để 2D thành view-only; chưa xoá code
   sửa 2D (để bật lại được).
2. **3D là chế độ mặc định** khi mở editor.
3. BOM đang đóng băng (`docs/bom-later/README.md`) — việc này không đụng BOM.

## Đã kiểm (02/12)

- Editor: `apps/client/src/store/useShedStore.ts:285` `view: '2d' as ViewMode` → đang mặc định 2D. `setView` ở :699.
- `apps/client/src/components/editor/PlanView.tsx`: nút chuyển Plan/3D (:102), prop `interactive` (:32, :43) —
  `QuoteEditor.tsx:1240` truyền `interactive={step === 'options'}`; khi false thì cả khung `pointer-events-none`
  (chặn luôn xoay 3D) và hiện câu "Place doors and options on the Options step". Dòng hướng dẫn 2D (:206–212):
  "Drag a door or an option to move it, or use the lists beside the plan".
- Sửa trên 2D nằm ở `Render2D.tsx` (kéo: `onDragEnd` :1119, `onOptionDragEnd` :1129, menu chuột phải :1124, nút
  cờ-lê "Edit selected object" :1147, thẻ sửa nổi `SelectionPopover` :1180, ⋮ của cửa :780) và `ControlSheet.tsx`
  (bảng sửa trên điện thoại, mount trong PlanView). Kéo bằng một ngón ở stage là **pan**, không phải sửa.
- Trang Guest (`apps/site/src/app/quote/components/Stage.tsx:80–92`) đã tự chuyển sang 3D khi WebGL chạy; 2D ở đó
  không có kéo-thả sửa. Không cần đổi Guest.
- Chưa kiểm: mọi thao tác sửa trên 2D đã có đường thay thế ở panel bên cạnh chưa (PlanPanel, CategoryDock, …).

## Prompt cho agent (copy nguyên phần dưới)

````text
Editor SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2): 2D chỉ xem, 3D là mặc định.
Đọc trước: docs/plans/2026-12-02-2d-view-only-3d-default.md (phần "Đã kiểm").

RÀNG BUỘC
- Chỉ sửa apps/client (editor). Không đổi BOM, giá, @sq/core, 2D geometry/model (domain/plan*, elevation),
  PDF, Guest site.
- Không xoá code sửa 2D: chỉ tắt bằng một thuộc tính, để sau bật lại bằng một dòng.
- Không commit, không push. Giữ kiểu xuống dòng. Dùng localhost, không dùng 127.0.0.1.
- Không sửa packages/viewer3d, packages/core/src/domain (3D vừa nghiệm thu, commit 2917f23).

VIỆC
1. Thuộc tính view-only:
   - Thêm hằng export `PLAN_2D_EDITABLE = false` ở một chỗ (vd apps/client/src/lib/editorFlags.ts), chú thích:
     "02/12: 2D chỉ xem; sửa qua panel bên cạnh hoặc 3D. Đổi true để bật lại sửa trên 2D."
   - Truyền xuống Render2D một prop `readOnly` (= !PLAN_2D_EDITABLE). Khi readOnly:
     KHÔNG kéo cửa/option, KHÔNG menu chuột phải, KHÔNG nút cờ-lê / SelectionPopover / ⋮ của cửa,
     ControlSheet không mở trình sửa. VẪN cho: pan, zoom, Reset view, Save image, hover/tooltip nếu có.
   - Bấm vào cửa/option trên 2D: được chọn để highlight thì giữ, nhưng không mở trình sửa. Nếu chọn gây
     side-effect khó tách: tắt chọn luôn, ghi lại.
   - Dòng hướng dẫn dưới 2D (PlanView.tsx ~:232) đổi thành câu cho chế độ chỉ xem, vd
     "Plan view is read-only. Add and move doors and options with the lists beside the plan."
     (giữ tiếng Anh như UI hiện tại).
2. Trước khi tắt: liệt kê MỌI thao tác hiện chỉ làm được trên 2D (kéo vị trí, duplicate, delete, đổi kích
   thước, thêm option qua menu chuột phải…) và chỉ ra panel nào làm được việc tương đương. Thao tác nào KHÔNG
   có đường thay thế: DỪNG, báo lại danh sách, chưa tắt thao tác đó.
3. 3D mặc định: useShedStore.ts:285 `view: '3d'`. Nếu WebGL không chạy, rơi về 2D như trang Guest làm
   (hàm webglAvailable, apps/site/src/app/quote/components/Stage.tsx:41) — dùng lại cách kiểm WebGL đó nếu tách được, không chép tay hai bản. Mở quote đã lưu,
   reset/new quote, chuyển bước: vẫn mặc định 3D (trừ khi người dùng đã chọn 2D trong phiên).
4. Kiểm `interactive={step === 'options'}`: bước không phải Options đang chặn cả xoay 3D. Giữ nguyên hành vi đó,
   chỉ báo lại cho người dùng biết (không tự đổi).

KIỂM TRA
- pnpm --filter @sq/client-app typecheck (hoặc pnpm typecheck); test client hiện có (nếu có) phải qua.
- pnpm dev, mở editor bằng localhost: vào editor → thấy 3D trước; chuyển Plan → kéo cửa không di chuyển,
  chuột phải không có menu, không có thẻ sửa; pan/zoom/Save image vẫn chạy; thêm/sửa cửa qua panel vẫn chạy
  và 2D/3D cập nhật theo. Console không lỗi. Thử thêm khổ điện thoại (ControlSheet).
- ẢNH TRƯỚC/SAU (bắt buộc): TRƯỚC khi sửa gì, chụp các màn dưới đây vào qa/2d-view-only-2026-12-02/before/;
  sau khi sửa, chụp lại ĐÚNG màn đó, cùng quote, cùng khổ cửa sổ, vào .../after/, cùng tên file:
  1-editor-open (vừa vào editor: trước là 2D, sau là 3D), 2-plan-drag-door (đang kéo cửa trên Plan),
  3-plan-right-click (chuột phải trên Plan), 4-plan-door-selected (bấm vào cửa: cờ-lê/popover hay không),
  5-plan-hint (dòng hướng dẫn dưới Plan), 6-mobile-controlsheet (khổ điện thoại).
- REPORT: viết docs/reports/2026-12-02-2d-view-only.md. Mỗi mục VIỆC 1–4 gồm: sửa gì (1–2 câu, file:line),
  bảng | Trước | Sau | với ảnh nhúng `<img src="../../qa/2d-view-only-2026-12-02/before/….png" width="420">`,
  và tự đánh giá đạt/chưa. Mẫu: docs/reports/2026-12-02-3d.md.

TÀI LIỆU
- docs/smartquote-quote-editor-reference.md: 2D chỉ xem (cờ PLAN_2D_EDITABLE), 3D mặc định.

BÁO CÁO (tiếng Việt)
- Danh sách thao tác 2D đã tắt và đường thay thế của từng cái (bước 2).
- file:line đã sửa; kết quả typecheck/test; đường dẫn report docs/reports/2026-12-02-2d-view-only.md.
- Chỗ không làm được / khác plan và lý do.
````
