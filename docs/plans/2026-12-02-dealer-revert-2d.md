# Trả editor dealer về bản đã commit (bỏ "2D chỉ xem" làm nhầm)

Ngày: 02/12, cập nhật 03/12. Trạng thái: giao agent 03/12. Làm **trước** plan Guest 2D chỉ xem (`docs/plans/2026-12-02-guest-2d-view-only.md`).

## Vì sao

Plan `docs/plans/2026-12-02-2d-view-only-3d-default.md` nhắm nhầm vào editor dealer (`apps/client`, `localhost:3061`).
Người dùng chốt 02/12: **dealer phải sửa được 2D** như trước. Phần đã làm nằm chưa commit, nên chỉ cần bỏ đi,
không viết code mới. Ngoài việc này, tạm thời không sửa gì ở dealer/admin.

Việc "2D trang Guest chỉ xem" là plan riêng (`docs/plans/2026-12-02-guest-2d-view-only.md`), người dùng bật lại 03/12,
giao sau khi việc này xong. Plan này không đụng `apps/site`.

## Hiện trạng (đã kiểm, 02/12)

Mọi thay đổi chưa commit trong `apps/client` đều là của đợt làm nhầm (`git diff --stat`):

- Sửa: `components/editor/PlanCanvas.tsx`, `PlanPanel.tsx`, `PlanView.tsx`, `Render2D.tsx`; `store/useShedStore.ts`
  (đổi `view: '2d'` thành `'3d'`).
- Thêm mới: `components/editor/ObjectEditorDialog.tsx`, `lib/editorFlags.ts`, `lib/webgl.ts`.
- `docs/smartquote-quote-editor-reference.md` (kiểm lại 03/12): diff chưa commit có **hai** đoạn. Đoạn
  "**Vùng gió: nguồn cho cả hai chế độ, và lưu 30 ngày (2026-12-02).**" (~:143) là việc wind region, **phải giữ**.
  Chỉ mục "### 2D chỉ xem và 3D mặc định (02/12)" (~:1443, 19 dòng) là của đợt làm nhầm.
  Vì vậy **không được `git restore` file này**. Mục toolbar 3D đã vào commit 2cf9ef7.

## Prompt cho agent (copy nguyên phần dưới)

````text
SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2): trả editor dealer (apps/client) về đúng bản đã commit (HEAD).
Đọc trước: docs/plans/2026-12-02-dealer-revert-2d.md.

RÀNG BUỘC
- Không commit, không push. Giữ kiểu xuống dòng của từng file.
- Chỉ đụng các file kể dưới. Không sửa apps/site, apps/admin, apps/api, packages/*.

VIỆC
1. Chạy `git status --short apps/client` và `git diff --stat`. Trong apps/client chỉ được có thay đổi ở đúng 5 file sau:
   - apps/client/src/components/editor/PlanCanvas.tsx
   - apps/client/src/components/editor/PlanPanel.tsx
   - apps/client/src/components/editor/PlanView.tsx
   - apps/client/src/components/editor/Render2D.tsx
   - apps/client/src/store/useShedStore.ts
   cùng 3 file mới chưa track ở bước 3. Nếu file nào khác trong apps/client đã bị sửa, DỪNG và báo lại.
2. Chạy `git restore` cho đúng 5 file trên (không restore gì khác).
2b. docs/smartquote-quote-editor-reference.md: KHÔNG git restore (file còn đoạn wind region chưa commit phải giữ).
   Xoá bằng tay đúng mục "### 2D chỉ xem và 3D mặc định (02/12)": từ dòng tiêu đề đó tới ngay trước
   "### Vật liệu và ánh sáng". Sau đó `git diff` file này chỉ còn đúng đoạn "Vùng gió: nguồn cho cả hai chế độ...".
3. Xoá 3 file mới (chưa track):
   - apps/client/src/components/editor/ObjectEditorDialog.tsx
   - apps/client/src/lib/editorFlags.ts
   - apps/client/src/lib/webgl.ts
4. Thêm 1 dòng ở đầu docs/plans/2026-12-02-2d-view-only-3d-default.md và ở đầu docs/reports/2026-12-02-2d-view-only.md:
   "> ĐÃ HUỶ 02/12: làm nhầm trang dealer, đã trả apps/client về HEAD (docs/plans/2026-12-02-dealer-revert-2d.md)."
   Không xoá thư mục ảnh qa/2d-view-only-2026-12-02/.

KIỂM TRA
- `git status --short apps/client` phải rỗng.
- `git diff docs/smartquote-quote-editor-reference.md` chỉ còn đoạn wind region; grep "2D chỉ xem và 3D mặc định" không ra gì.
- `pnpm --filter @sq/client-app typecheck` và `pnpm --filter @sq/client-app test` đều xanh.
- Chạy api + client (`pnpm dev` hoặc start\start-306.bat). Mở localhost:3061, mở một báo giá, sang bước Options:
  - 2D là view mặc định như trước.
  - Kéo được cửa trên 2D. Chuột phải và thẻ sửa nổi chạy như trước.
  - Không còn nút Edit ở các dòng trong danh sách.
  - Console không có lỗi.
- Chụp 1 ảnh màn 2D Options sau khi revert vào qa/dealer-revert-2026-12-02/after-2d-options.png.

BÁO CÁO (tiếng Việt)
- Ghi vào docs/reports/2026-12-02-dealer-revert-2d.md:
  - Danh sách file đã restore và đã xoá.
  - Kết quả của `git status --short apps/client`, typecheck và test.
  - Ảnh: <img src="../../qa/dealer-revert-2026-12-02/after-2d-options.png" width="420">. Để so sánh,
    ảnh "trước" là qa/2d-view-only-2026-12-02/before/ (2D sửa được) và after/ (bản làm nhầm).
  - Chỗ nào làm khác plan, kèm lý do.
````

## Nghiệm thu (Claude)

- `git status --short apps/client` rỗng.
- Dealer 2D kéo được cửa, view mặc định là 2D, giống ảnh `qa/2d-view-only-2026-12-02/before/`.
