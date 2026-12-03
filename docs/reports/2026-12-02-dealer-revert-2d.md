# Trả editor dealer về HEAD — báo cáo (03/12)

Plan: `docs/plans/2026-12-02-dealer-revert-2d.md`. Mục đích: bỏ đợt "2D chỉ xem + 3D mặc định" làm nhầm
vào trang dealer (`apps/client`), đưa dealer về đúng bản đã commit. Không viết code mới, **không commit,
không push**.

## File đã restore (5)

`git restore` đúng 5 file, không restore gì khác:

- `apps/client/src/components/editor/PlanCanvas.tsx`
- `apps/client/src/components/editor/PlanPanel.tsx`
- `apps/client/src/components/editor/PlanView.tsx`
- `apps/client/src/components/editor/Render2D.tsx`
- `apps/client/src/store/useShedStore.ts`

## File đã xoá (3, chưa track)

- `apps/client/src/components/editor/ObjectEditorDialog.tsx`
- `apps/client/src/lib/editorFlags.ts`
- `apps/client/src/lib/webgl.ts`

## Tài liệu

- `docs/smartquote-quote-editor-reference.md`: **không** `git restore` (giữ đoạn wind region chưa
  commit). Xoá tay đúng mục `### 2D chỉ xem và 3D mặc định (02/12)` (19 dòng, từ tiêu đề tới ngay trước
  `### Vật liệu và ánh sáng`). `git diff` còn đúng đoạn "Vùng gió: nguồn cho cả hai chế độ…" (16 dòng
  thêm); `grep "2D chỉ xem và 3D mặc định"` không ra gì.
- Thêm dòng huỷ ở đầu `docs/plans/2026-12-02-2d-view-only-3d-default.md` và
  `docs/reports/2026-12-02-2d-view-only.md`:
  `> ĐÃ HUỶ 02/12: làm nhầm trang dealer, đã trả apps/client về HEAD (docs/plans/2026-12-02-dealer-revert-2d.md).`
- Giữ nguyên `qa/2d-view-only-2026-12-02/` để so sánh.

## Kết quả lệnh

| Lệnh | Kết quả |
|---|---|
| `git status --short apps/client` | **rỗng** |
| `pnpm --filter @sq/client-app typecheck` | xanh |
| `pnpm --filter @sq/client-app test` | **8 file, 66 test pass** |

## Kiểm tay ở dealer (localhost:3061, quote của tenant E2ESHEDS)

| Ý | Kết quả |
|---|---|
| 2D là view mặc định | **đạt**: nút `Plan` `aria-pressed="true"`, `3D` `"false"` |
| Kéo được cửa trên 2D | **đạt**: kéo 60 px, cửa dời, `rect.x` của vùng bắt cửa **5850 → 7946 mm** (offset tăng ~2,1 m); vùng khác của bản vẽ không đổi |
| Chuột phải chạy như trước | **đạt**: chuột phải trên nền → menu "Add door / Place on the plan / Add option"; chuột phải trên cửa → "Duplicate / Delete / Delete all doors" |
| Thẻ sửa nổi chạy như trước | **đạt**: chọn cửa → nút "Edit selected object" hiện; bấm → hộp `role="dialog"` tên **"Roller door"** với Type / Width / Height … |
| Không còn nút Edit ở các dòng | **đạt**: 0 nút có chữ/aria-label `Edit` trong trang Options |
| Console không lỗi | **đạt**: 0 lỗi sau khi vào editor (bỏ qua 401 của lần tải trang chưa đăng nhập trước đó) |

Ảnh màn 2D Options (chụp ngay khi mở bước, 1440 × 950):

<img src="../../qa/dealer-revert-2026-12-02/after-2d-options.png" width="420">

Để so sánh: ảnh "trước" là `qa/2d-view-only-2026-12-02/before/` (2D sửa được, bản HEAD) và
`qa/2d-view-only-2026-12-02/after/` (bản làm nhầm, 2D chỉ xem).

## Chỗ làm khác plan (kèm lý do)

1. **Phải sửa tạm dữ liệu của quote để vào được Options.** Quote "E2E Smoke" đang có cảnh báo chiều rộng
   bay (mỗi bay 6 000 mm, sách chỉ bán 1 000–4 000 mm) nên bước Options bị chặn (bấm "Next: the plan"
   chỉ mở danh sách lỗi). Tôi bấm nút có sẵn **"Split into 6 bays of 4000 mm"** — thao tác trong trình
   duyệt, **không lưu** — rồi mới mở được Options.
2. **Quote không có cửa nào** (`config.openings` rỗng), nên không có gì để kéo. Tôi thêm một cửa cuốn
   bằng chính menu chuột phải ("Add door → Roller door") — cũng **không lưu** — rồi dùng cửa đó để kiểm
   kéo, chuột phải và thẻ sửa nổi. Ảnh `after-2d-options.png` chụp **trước** khi thêm, đúng trạng thái
   bước Options lúc mở.
3. Script kiểm bằng Playwright chỉ chạy tạm trong `qa/dealer-revert-2026-12-02/` và đã xoá; thư mục chỉ
   còn `after-2d-options.png`.
