# Popup "+ Door" và lệnh AI đặt cửa theo bay (05/12)

**Mục tiêu:** khách (nhất là trên điện thoại) thêm cửa qua một popup nhỏ, và nói với AI để xoá / đổi / dời cửa
theo "tường + bay + khoảng cách" mà AI không phải tự tính offset.

Quyết định của người dùng (05/12):
1. Bấm "+" là khách chủ động → không cần AI. Hiện popup nhỏ chọn option cho cửa; quản lý sau đó vẫn ở tab cửa.
2. Không thêm bước "xem trước / xác nhận" cho AI — AI làm luôn, khách không thích thì bấm Undo.
3. Duyệt: lệnh AI mới đặt/dời theo tường + bay + khoảng cách; server đổi sang offset theo luật.
4. Kéo-thả: **bỏ khỏi plan** (làm sau).

## Thiết kế

### Core (`packages/core/src/domain/guestOps.ts`)
- `addOpening` và `moveOpening` thêm `bay?` (0 = bay ở phía trước) và `fromPost?` (mm tính từ cột bên trái của
  bay, nhìn từ ngoài vào). `moveOpening.offset` thành tuỳ chọn.
- Thứ tự ưu tiên: `bay` → offset trong bay (thiếu `fromPost` = giữa bay); không có `bay` → `offset`; không có
  gì → giữa tường.
- `bay` trên tường đầu hồi (front/back) hoặc ngoài khoảng → lỗi rõ ràng.
- Sau khi kẹp vào chỗ hợp lệ, nếu cửa không còn nằm trong bay đã chọn → lỗi kèm bề rộng bay cần (luật R13).
- `bayOfSideOpening` và `guestOffsetInBay` chuyển vào core; API import lại.

### Contracts + API
- `packages/contracts/src/assistant.ts`: thêm `bay`, `fromPost` (tuỳ chọn); `moveOpening.offset` tuỳ chọn.
- `apps/api/src/lib/ai/schemas.ts` `OPS_SCHEMA`: `bay`, `fromPost` = `optionalNumber`; `moveOpening.offset` = `optionalNumber`.
- Prompt: tường bên dùng `bay` + `fromPost`; tường đầu hồi dùng `offset`; làm ngay khi khách mô tả rõ
  (xoá / đổi cỡ / dời), không hỏi lại — có Undo.
- `describeOp` trong AssistantPanel ghi "bay N" khi có.

### Guest (`apps/site`)
- Nút "+" mở `<dialog class="g-dialog">` (dạng bottom sheet trên điện thoại): cỡ, tường, bay (tường bên),
  vị trí = Giữa / cách cột trái … m (tường bên) hoặc cách góc trái … m (đầu hồi).
- Kiểm tra trực tiếp bằng `applyGuestOps` của core; lỗi hiện ngay dưới form, nút "Add" tắt khi không hợp lệ.
- "Add" dùng `updateDesign` → Undo hoạt động. Tab cửa giữ nguyên.

## Kiểm tra
- typecheck core / contracts / api / site; build lại dist.
- Vitest API (guestAssistant, aiRouter, aiGemini, guestWindRegion).
- Gọi AI thật: thêm cửa cuốn tường phải bay 2 cách cột 500; dời sang tường sau giữa; xoá cửa đi bộ.
- Ảnh popup desktop + mobile; e2e guest (cập nhật bước bấm "Add a roller door" vì giờ mở popup).
- Report: `docs/reports/2026-12-05-door-popup-ai.md`.
