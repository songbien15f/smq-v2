# Report: Guest áp luật cửa đè cột đầu hồi (R3 desktop) — 04/12

Người dùng thấy cột giữa ở đầu hồi "lơ lửng" trong Guest 3D. Nguyên nhân: Guest cho đặt cửa cuốn đè lên cột infill. 3D cắt cột ngay trên đầu cửa, và không có dầm đầu cửa nào đỡ đoạn cột còn lại.

Desktop có luật cho trường hợp này, nhưng trước đây chỉ BOM của dealer áp dụng:
- R3: nhà rộng hơn 4000 mm thì cửa không được đè cột.
- R5: nhà ≤ 4000 mm thì dời cột quanh cửa cuốn.

Người dùng chọn hai việc:
- "R3 + đổi mặc định": Guest từ chối hoặc tự dời cửa đè cột, và cửa mặc định chuyển vào khe giữa các cột.
- Bỏ qua R5: Guest không có cột đầu hồi khi span ≤ 4000, nên R5 không có tác dụng gì ở Guest.

Ảnh nằm trong `qa/frame-ref-2026-12-04/door-after/`. Chụp lại bằng `node qa/frame-ref-2026-12-04/door-probe.mjs --label door-after`.

## Sửa gì

| File | Thay đổi |
|---|---|
| `packages/core/src/domain/guest.ts` | **`guestEndColumns(shed)`:** các cột mà Guest 3D vẽ (`endWallColumnPositions(shed, null)`).<br>**`nearestLegalGuestOffset`:** truyền `infillPositionsMm` vào `placeOpening`. Nếu vị trí muốn đặt bị R3 từ chối thì tìm tiếp ±50 mm tới khe gần nhất. Không có khe nào vừa thì báo lỗi `GUEST_NO_GAP_REASON`.<br>**`validateGuestDesign`:** cũng kiểm R3, với câu dễ hiểu cho khách: "covers a post in the … wall".<br>**Cửa mặc định:** garage 6 m dùng 2400×2100 ở offset 300 (trước là 3000 ở 1500). Industrial 12 m dùng 3000×2100 ở 4500 (trước là 5100×3600 ở 3450). Arena/hangar 15 m dùng 3000×2100 ở 4150 (trước là 5100×3600 ở 4950). |
| `packages/core/src/domain/__tests__/guestOpeningRefit.test.ts` | **Sửa:** cửa sổ đặt giữa tường sau 15 m giờ trượt từ 6900 sang 6150, vì 6900–8100 đè cột 7500.<br>**Thêm ý vào test có sẵn:** (1) thiết kế khởi đầu của mọi loại nhà đều hợp lệ; (2) đổi cửa đầu hồi 15 m sang 5100 bị từ chối với câu "wider than the gap". Mô tả fixture được cập nhật theo. |
| `docs/smartquote-quote-editor-reference.md` §R3 | Thêm đoạn "Guest áp R3 (04/12)". |

Không sửa: `lib/bom/*`, pricing, estimating, `ENGINE_VERSION`, 2D, `structure3d.ts`, `apps/client|admin|api`, contracts, `.env`, `data/`.

## Ảnh: trước | sau

Nhà garage 9000 × 6000, tường trước (đầu hồi). Cột đầu hồi ở 3033 và 5967.

| | Trước — cửa 3,0 m đè cột | Sau — khách chọn 2,4 m, cửa tự dời vào khe |
|---|---|---|
| Khung | ![](../../qa/frame-ref-2026-12-04/door-after/door-frame-z-plus.png) | ![](../../qa/frame-ref-2026-12-04/door-after/door-frame-24-z-plus.png) |
| Có tôn | ![](../../qa/frame-ref-2026-12-04/door-after/door-gable-z-minus.png) | ![](../../qa/frame-ref-2026-12-04/door-after/door-solid-24-z-minus.png) |
| Panel Doors | ![](../../qa/frame-ref-2026-12-04/door-after/doors-panel.png) | — (chấm cảnh báo trên nút Doors biến mất) |

Ảnh khung chụp từ phía sau, nhìn xuyên qua nhà tới tường trước:
- Trước: còn đoạn cột lơ lửng ở giữa, và panel báo "The roller door covers a post in the front wall…".
- Sau: cột liền từ nền tới kèo.

Ảnh "trước" vẫn chụp trên code mới, vì cửa 3,0 m cũ đến từ loại nhà lưu trong database chứ không từ code (xem lưu ý 1). Nó cho thấy cùng lúc hình lỗi cũ và câu báo lỗi mới.

## Lưu ý

1. **Loại nhà Guest đã lưu trong database giữ cửa cũ.** API (`routes/guest.ts:170`) chỉ dùng `GUEST_DEFAULT_TYPES` khi database chưa có dòng nào. Database local đã có, nên garage vẫn mở với cửa 3,0 m ở 1500. Khách thấy cảnh báo ngay từ đầu cho tới khi admin sửa cửa mặc định trong trang admin. Tôi không sửa dữ liệu. *(05/12: đã sửa DB local, xem `2026-12-05-guest-layout.md`.)*
2. **Cửa 5,1 m không còn đặt được ở đầu hồi 12 m và 15 m.** Khe rộng nhất ở đó khoảng 3,6 m, nên khách phải đặt cửa này ở tường hông. Đây là đúng luật desktop: BOM cũng báo `DOOR_DISPLACES_INFILL_COLUMN` cho cửa như vậy.
3. **Chip "Nothing to flag" vẫn xanh** dù nút Doors có chấm cảnh báo (ảnh "trước"). Chip đó đọc phần đánh giá, không đọc lỗi vị trí. Đây là chuyện có từ trước, không phải do đợt này. *(05/12: đã sửa, chip giờ đếm cả các lỗi này.)*
4. Đoạn cột lơ lửng vẫn được vẽ cho cửa đè cột trái luật, chủ yếu ở dealer. `structure3d.ts` không đổi.

## Kiểm

- `pnpm --filter @sq/core test`: 1286 passed, 16 skipped.
- `tsc --noEmit` sạch ở `packages/core` và `apps/site`.
- `npx playwright test --project guest`: **5/5**.

Chưa commit.
