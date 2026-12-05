# Report — Popup "+ Door" và AI đặt cửa theo bay (05/12)

Plan: [`docs/plans/2026-12-05-door-popup-ai-bay-ops.md`](../plans/2026-12-05-door-popup-ai-bay-ops.md)

## Trước / sau

| | Trước | Sau |
|---|---|---|
| Bấm "+" ở tab cửa | Thêm cửa ngay ở tường mặc định, đặt giữa, không có lựa chọn nào | Mở popup nhỏ (trên điện thoại là bottom sheet): chọn cỡ, tường, bay, vị trí (giữa / cách cột trái … m). Hệ thống kiểm tra ngay, nút "Add" tắt khi không hợp lệ |
| Cửa rộng hơn bay | Chỉ báo lỗi | Popup ghi lý do + nút "Widen bay N to X m and add" (khi bề rộng cần ≤ giới hạn bay 4 m) |
| AI đặt / dời cửa | Model phải tự tính `offset` (hay sai), thường hỏi lại "shall I?" | Lệnh mới `bay` + `fromPost`, server đổi sang offset theo luật. AI làm luôn; khách không thích thì bấm Undo trên thẻ thay đổi |
| AI thêm cửa không vừa bay | Lỗi | Server tự nới bay (chèn `setBayWidth`) rồi thêm cửa: "Done — I widened bay N to X m…" |

### Popup — desktop

| Mở popup (tự chọn chỗ vừa đầu tiên) | Cửa rộng quá bay | Gợi ý nới bay | Đã thêm |
|---|---|---|---|
| ![](../../qa/door-popup-2026-12-05/desktop/1-open.png) | ![](../../qa/door-popup-2026-12-05/desktop/2-too-wide.png) | ![](../../qa/door-popup-2026-12-05/desktop/3-widen-offer.png) | ![](../../qa/door-popup-2026-12-05/desktop/4-added.png) |

### Popup — điện thoại (bottom sheet)

| Mở | Rộng quá bay | Gợi ý nới bay | Đã thêm |
|---|---|---|---|
| ![](../../qa/door-popup-2026-12-05/phone/1-open.png) | ![](../../qa/door-popup-2026-12-05/phone/2-too-wide.png) | ![](../../qa/door-popup-2026-12-05/phone/3-widen-offer.png) | ![](../../qa/door-popup-2026-12-05/phone/4-added.png) |

Kết quả đo được: popup mở ở "Left edge 3.15 m from the front wall's left corner". Tường phải, bay 2, cửa 3000 → bị từ chối kèm lý do và nút "Widen bay 2 to 3.7 m and add". Bấm nút → bays 3000/3700, cửa `right 3000x2100@3300`.

### AI thật (Gemini, không hỏi xác nhận)

| # | Câu khách | Server áp dụng | Ảnh |
|---|---|---|---|
| 1 | Thêm cửa đi bộ (PA) tường phải, bay 1, cách cột 500 | `right` @3500 | ![](../../qa/door-popup-2026-12-05/ai-desktop/1.png) |
| 2 | Dời sang tường sau, giữa | `back` @450 | ![](../../qa/door-popup-2026-12-05/ai-desktop/2.png) |
| 3 | Xoá cửa đó | đã xoá | ![](../../qa/door-popup-2026-12-05/ai-desktop/3.png) |
| 4 | Thêm cửa cuốn 2.4 m tường trái, bay 1 | nới bay 1 → 3100, thêm @3300, "Done — I widened bay 1 to 3.1 m…" | ![](../../qa/door-popup-2026-12-05/ai-desktop/4.png) |

## Sửa gì

| File | Thay đổi |
|---|---|
| `packages/core/src/domain/guestOps.ts` | `addOpening`/`moveOpening` thêm `bay?`, `fromPost?`; `moveOpening.offset` tuỳ chọn. Mới: `bayOfSideOpening` (chuyển từ API), `guestOffsetInBay`. Lỗi rõ ràng khi bay ở tường đầu hồi / ngoài khoảng / cửa không còn nằm trong bay (kèm bề rộng cần, luật R13). Tên loại cửa dễ đọc ("roller door") |
| `packages/contracts/src/assistant.ts` | zod: `bay` (int 0–19), `fromPost` (mm) tuỳ chọn |
| `apps/api/src/lib/ai/schemas.ts` | `OPS_SCHEMA`: `bay`, `fromPost`, `moveOpening.offset` = `optionalNumber` |
| `apps/api/src/lib/guestAssistant.ts` | Prompt: tường bên dùng bay + fromPost, đầu hồi dùng offset; làm luôn, không hỏi lại. `needsConfirm` luôn `false`. `widenBayForDoors` xử lý cả `addOpening` và bay được nêu tên |
| `apps/site/.../ControlAccordion.tsx` | Nút "+" mở `AddOpeningDialog` (`<dialog>` native), `firstFit()` chọn chỗ vừa đầu tiên, kiểm tra trực tiếp bằng `applyGuestOps`, nút nới bay |
| `apps/site/.../AssistantPanel.tsx` | Thẻ thay đổi ghi ", bay N" |
| `apps/site/.../guest.css` | `.g-add-*`; vùng chạm ≥ 44 px; < 768 px là bottom sheet |
| `e2e/guestQuote.spec.ts` | Bước "Add a roller door" giờ đi qua popup |

## Kiểm tra

- Typecheck core / contracts / api / site: sạch.
- Vitest core domain: 705 passed. Vitest API (guestAssistant, aiRouter, aiGemini, guestWindRegion): 56 passed.
- E2E Guest: 5 passed.
- Console: chỉ còn lỗi có sẵn từ trước (401 kiểm tra tài khoản, 503 Places bị stub, cảnh báo THREE).

## Giới hạn / chưa làm

- Chưa có nút Undo chung cho thao tác tay; Undo chỉ có trên thẻ thay đổi của AI. Cửa thêm tay thì xoá bằng nút thùng rác.
- Kéo-thả cửa: bỏ khỏi plan, làm sau.
- Lưới an toàn "tự nới bay" chỉ chạy khi lệnh nêu bay hoặc có đổi bề rộng bay; cửa đặt bằng `offset` trên tường bên mà trượt bay thì vẫn báo lỗi để AI trả lời.
- Bề rộng bay cần vượt 4 m → không gợi ý nới, chỉ báo lỗi.
