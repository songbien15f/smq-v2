# Carport 3D dựng tường kín như nhà kho — 14/12

## Lỗi

Agent QA báo: mẫu **Carport** trên trang Guest vẽ 4 tấm tường tôn kín như nhà kho, không thấy cột, không hở phía nào. Trang Start lại ghi rõ "An open gable carport — a roof on posts, no walls".

Đã xác nhận lỗi là thật. Dữ liệu đúng: mẫu `carport` ở `packages/core/src/domain/guest.ts:470` dùng kết cấu `gable_carport` / `skillion_carport`, chỉ có mái (`roof_only`). Phần lõi cũng đúng: `wallHasCladding` (`packages/core/src/domain/structure3d.ts:507`) trả về "không tường" cho carport, nên tam giác đầu hồi, viền chân tường và viền góc vốn đã được bỏ.

Chỗ sai nằm ở phần vẽ 3D `packages/viewer3d/src/Shed3D.tsx`: nó lấy cả 4 mặt tường từ `buildWallGeometries` và phủ tôn lên tất cả, không hỏi `wallHasCladding`.

## Sửa gì

- `packages/viewer3d/src/Shed3D.tsx`: danh sách tường đem đi vẽ tôn được lọc qua `wallHasCladding(config, wall.side)`. Carport không còn tấm tường nào; mặt tường được đánh dấu để hở cũng không bị phủ tôn nữa.
- Không đụng `buildWallGeometries` (dùng chung với bản vẽ 2D đang đóng băng), không đụng BOM hay giá.
- Khung (cột, kèo, xà gồ, giằng) đã có sẵn, nên sau khi bỏ tường thì cột và giằng hiện ra đúng như một carport.
- `packages/viewer3d` dùng chung cho trình soạn báo giá của dealer, nên dealer cũng đổi theo; đây là sửa đúng, không phải tác dụng phụ.

## Kiểm tra

- `pnpm --filter @sq/viewer3d typecheck` sạch, `test` 16/16 qua, `build` xong.
- `pnpm --filter @sq/site-app typecheck` sạch.
- Chụp lại trên trang Guest thật: carport mái gable và mái skillion đã hở 4 phía; garage đối chứng vẫn đủ tường như cũ. Không có lỗi trang.

## Ảnh trước / sau

Ảnh chụp bằng `node qa/guest-carport-walls-2026-12-14/probe.mjs --label before|after`.

Carport mái gable — chế độ Full:

| Trước | Sau |
|---|---|
| ![](img/guest-carport-walls/before/carport-gable-full.png) | ![](img/guest-carport-walls/after/carport-gable-full.png) |

Carport mái gable — chế độ No roof:

| Trước | Sau |
|---|---|
| ![](img/guest-carport-walls/before/carport-gable-noroof.png) | ![](img/guest-carport-walls/after/carport-gable-noroof.png) |

Carport mái skillion — chế độ Full:

| Trước | Sau |
|---|---|
| ![](img/guest-carport-walls/before/carport-skillion-full.png) | ![](img/guest-carport-walls/after/carport-skillion-full.png) |

Garage (đối chứng, phải giữ nguyên) — chế độ Full:

| Trước | Sau |
|---|---|
| ![](img/guest-carport-walls/before/garage-full.png) | ![](img/guest-carport-walls/after/garage-full.png) |
