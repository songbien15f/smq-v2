# Report: Guest — cửa mặc định trong DB, chip kiểm tra, màn hình làm việc rộng hơn, Full screen (05/12)

Năm việc người dùng yêu cầu:
1. Sửa loại nhà Guest trong database local, để cửa mặc định không đè cột.
2. Chip "Nothing to flag" vẫn xanh trong khi nút Doors có chấm cảnh báo.
3. Bỏ hàng "Design summary" trên stage, để màn 2D/3D rộng hơn.
4. Bỏ hàng "Suggestions for the AI assistant" ở dock.
5. Thêm nút Full screen cho màn hình làm việc.

Ảnh nằm trong `qa/guest-layout-2026-12-05/{before,after,after-issue}/`. Chụp lại bằng `node qa/guest-layout-2026-12-05/capture.mjs --label after`. Nhà garage, 1440×900, ở bước ② Building.

## Sửa gì

| Chỗ | Thay đổi |
|---|---|
| **DB local `guest_building_types`** (dữ liệu, không phải code) | Sửa `config_json.openings.defaults[0]` cho khớp với mặc định trong code (04/12), tăng `version` và cập nhật `updated_at`:<br>• garage 6 m: 2400×2100 ở offset 300 (v4)<br>• industrial 12 m: 3000×2100 ở 4500 (v2)<br>• riding_arena 15 m: 3000×2100 ở 4150 (v2)<br>• aircraft_hangar 15 m: 3000×2100 ở 4150 (v4)<br>carport và house không có cửa nên không đổi. Sau khi sửa, cả 6 loại qua `validateGuestDesign(guestDesignFromType(t), t)` mà không có lỗi. |
| `apps/site/.../DesignCheckChip.tsx` | Chip giờ gộp cả các lỗi `validateGuestDesign` (chính là thứ sinh ra chấm trên rail) thành mục `review`, xếp đầu danh sách. Bấm vào mục nào thì mở nhóm tương ứng (`groupForIssuePath` → `panelIdFor`). Chip và chấm trên rail giờ đọc cùng một nguồn. |
| `apps/site/.../Stage.tsx` | **Bỏ hàng chip** Ridge / Bays / Roof / Walls / Wind. Chỉ giữ chip Design check. Nút "Design summary" ở thanh trên vẫn còn và chứa đủ các số này.<br>**Nút Full screen** đặt ở thanh công cụ, thấy được ở cả 2D lẫn 3D. Nút đưa cả vùng làm việc `.g-design` (rail, thẻ công cụ, stage, AI) vào toàn màn hình, nhấn lần nữa hoặc Esc để thoát. Nút ẩn nếu trình duyệt không hỗ trợ (`document.fullscreenEnabled` là false, ví dụ iPhone Safari). |
| `apps/site/.../AssistantFab.tsx` | Bỏ hàng chip gợi ý nổi cạnh nút AI Assistant. Gợi ý vẫn hiện khi mở panel AI (`PanelSuggestions`). |
| `apps/site/.../icons.tsx` | Thêm `IconFullscreen` và `IconFullscreenExit`. |
| `apps/site/.../guest.css` | `--g-dock-space` giảm từ 248 xuống 172 px, vì dock không còn hàng chip. Thêm style `.g-design:fullscreen` và `::backdrop`. Trên điện thoại, nút Full screen chỉ hiện icon, cỡ 44×44. |

Không sửa: `lib/bom/*`, pricing, estimating, `ENGINE_VERSION`, 2D, `apps/client|admin|api`, contracts, `.env`, `data/`.

## Ảnh: trước | sau

| | Trước | Sau |
|---|---|---|
| 3D | ![](../../qa/guest-layout-2026-12-05/before/build-3d.png) | ![](../../qa/guest-layout-2026-12-05/after/build-3d.png) |
| 2D | ![](../../qa/guest-layout-2026-12-05/before/build-2d.png) | ![](../../qa/guest-layout-2026-12-05/after/build-2d.png) |
| Full screen | — (chưa có nút) | ![](../../qa/guest-layout-2026-12-05/after/build-fullscreen.png) |

- **Trước:** hàng Ridge / Bays / Roof / Walls / Wind và hàng gợi ý AI chiếm đáy stage. Garage mở ra với cửa 3,0 m đè cột, nên nút Doors có chấm cảnh báo trong khi chip vẫn ghi "Nothing to flag".
- **Sau:** đáy stage chỉ còn chip Design check và nút AI Assistant. Cửa mặc định đã hợp lệ, nên không còn chấm và chip ghi "Nothing to flag" là đúng.

**Chip khi có lỗi thật.** Tôi tạm đặt lại cửa cũ cho garage (3000 ở 1500) để chụp ảnh, rồi trả về 2400 ở 300 và kiểm lại là hợp lệ:

| Chip "1 to check" cùng chấm trên Doors |
|---|
| ![](../../qa/guest-layout-2026-12-05/after-issue/build-2d.png) |

Số liệu trong `notes.txt`:

| | Trước | Sau | Sau, khi có lỗi |
|---|---|---|---|
| Chip | Nothing to flag | Nothing to flag | 1 to check |
| Chấm trên rail | 1 | 0 | 1 |
| Danh sách "Design summary" | 2 | 1 (popover ở thanh trên) | 1 |
| Danh sách gợi ý AI | 2 | 1 (trong panel AI, đang đóng) | 1 |
| Full screen | không có | vào `.g-design`, thoát OK | vào và thoát OK |

## Lưu ý

1. **Chỉ sửa DB local.** Nếu DB production hoặc staging cũng đã lưu các loại nhà này, chúng vẫn giữ cửa cũ cho tới khi admin sửa trong trang admin, hoặc chạy lại cùng phép sửa đó.
2. **Ô "1 Insight" màu cam ở góc trái dưới** trong ảnh là nút dev tools của Next.js. Nó chỉ có ở `next dev`, không có ở bản build.

## Kiểm

- `tsc --noEmit` sạch ở `apps/site`.
- `npx playwright test --project guest`: **5/5**.

---

## Việc 6: báo lỗi chọn sai option thành 1 dòng ở chân màn làm việc

Yêu cầu: câu báo kiểu *"The front wall has posts every 4 m or so, and this door is wider than the gap between them…"* đang nằm trong thẻ bên trái, khó thấy. Cần chuyển xuống thành 1 dòng ở footer.

"Footer" ở đây hiểu là **chân vùng 2D/3D**, ngay cạnh chip Design check. Lý do: StepFooter của trang nằm dưới mép màn hình khi xem ở 1440×900, nên đặt ở đó thì vẫn không thấy.

| Chỗ | Thay đổi |
|---|---|
| `apps/site/src/app/quote/designAlert.ts` (mới) | Store nhỏ lưu câu từ chối kèm khoá của thiết kế lúc bị từ chối. Thiết kế đổi vì bất kỳ lý do gì (bấm tiếp, AI, Undo) thì câu tự ẩn. |
| `components/StageAlert.tsx` (mới) | Dòng báo. Ưu tiên câu từ chối của lần bấm vừa rồi; nếu không có thì hiện lỗi đầu tiên của `validateGuestDesign` kèm "+N more" (chip liệt kê đủ). Có `aria-live="polite"`. |
| `components/Stage.tsx` | Chân stage giờ là `.g-stage-foot` = chip Design check + dòng báo. |
| `components/ControlAccordion.tsx` | Bỏ dòng lỗi đỏ dưới steppers của Doors, và bỏ các `IssueList` cuối mỗi nhóm. Từ chối thì gọi `showDesignAlert`, thành công thì gọi `clearDesignAlert`. |
| `components/DesignPanel.tsx` | Không truyền `issues` vào ControlAccordion nữa. Chấm trên rail vẫn như cũ. |
| `guest.css` | Thêm style `.g-stage-foot` / `.g-stage-alert`: nền vàng cảnh báo, chữ 13px, xuống dòng khi thiếu chỗ (không cắt chữ). Trên điện thoại dòng báo nằm dưới chip. |

### Ảnh: trước | sau

Không có ảnh "trước" chụp riêng lúc bị từ chối. Ảnh trước dùng ảnh thẻ Doors từ 04/12, chỗ câu báo nằm trong thẻ trái.

| Trước (câu báo trong thẻ trái) | Sau, thẻ Doors mở |
|---|---|
| ![](../../qa/frame-ref-2026-12-04/door-after/doors-panel.png) | ![](../../qa/guest-layout-2026-12-05/after/alert-1-refused.png) |

| Sau, thẻ đóng: đúng 1 dòng | Sau, điện thoại 390 |
|---|---|
| ![](../../qa/guest-layout-2026-12-05/after/alert-1b-card-closed.png) | ![](../../qa/guest-layout-2026-12-05/after/alert-2-phone.png) |

Chụp lại bằng `node qa/guest-layout-2026-12-05/alert.mjs --label after` (garage 6 m, chọn cửa 3,6×2,4 ở tường trước → bị từ chối). Số đo trong `notes-alert.txt`:

| | Rộng | Cao | Dòng |
|---|---|---|---|
| Thẻ Doors mở | 612 px | 45 px | 2 |
| Thẻ đóng | 909 px | 32 px | 1 |
| Lỗi còn lại trong thẻ trái | — | — | 0 |

### Lưu ý

1. Khi thẻ công cụ đang mở, stage hẹp lại, nên câu dài này xuống 2 dòng. Tôi chọn cho xuống dòng thay vì cắt "…", vì phần cuối câu ("Choose a narrower door…") mới là phần chỉ cách sửa.
2. Trên điện thoại, nút nổi "AI Assistant" che nhẹ mép dưới dòng báo. Đây là vị trí nút nổi có từ trước.

### Kiểm

- `tsc --noEmit` sạch ở `apps/site`.
- `npx playwright test --project guest`: **5/5**.

Chưa commit.
