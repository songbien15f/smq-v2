# Ống xả PVC hiện màu trắng (17/12/2026)

## Vấn đề
Khách yêu cầu (FOR_DUY.docx, mục 2): ống PVC Ø100 **luôn màu trắng**. Code đã đặt màu `#ffffff`
(`DOWNPIPE_PVC_COLOR`), nhưng vật liệu lại là `finish: 'metal'` (metalness 0.85). Với vật liệu này ống
phản chiếu nền xám xung quanh, nên trên 3D nhìn như ống inox màu xám.

## Sửa gì
- `packages/core/src/domain/openings3d.ts`: thêm loại vật liệu `plastic` vào `PartFinish`.
- `packages/core/src/domain/structure3d.ts`: ống PVC đổi từ `'metal'` sang `'plastic'`. Ống Steel
  100×75 vẫn giữ `'metal'` và màu theo lựa chọn.
- `packages/viewer3d/src/PartMesh.tsx`: `plastic` dùng metalness 0, roughness 0.4.

Không đổi BOM, giá hay hình học 2D. Test `@sq/core` domain đạt 711/711.

## Trước / sau (mẫu garage, chân góc tường)
| Trước | Sau |
|---|---|
| ![trước](img/pvc-white/before-base.png) | ![sau](img/pvc-white/after-base.png) |
