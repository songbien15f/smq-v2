# Report: Guest — thanh công cụ 2D/3D gọn thành icon, có nút thu gọn, Full screen ra góc phải (05/12)

Yêu cầu: thanh "2D plan · 3D model · View mode · Elevations · Dimensions · Reset view · Full screen" làm thành icon, bớt chữ cho gọn, có nút thu gọn. Full screen nằm riêng ở góc trên bên phải.

Chụp lại bằng `node qa/guest-toolbar-2026-12-05/capture.mjs --label after`: garage, 1440×900 và điện thoại 390×844, ở bước ② Building.

## Sửa gì

| Chỗ | Thay đổi |
|---|---|
| `apps/site/.../components/Stage.tsx` | Tab hiện chữ "2D" / "3D". Tên đầy đủ "2D plan" / "3D model" vẫn có trong `aria-label` và tooltip.<br>Dimensions và Reset view chỉ còn icon.<br>Thêm nút chevron `#g-stage-collapse` ("Hide 3D tools" / "Show 3D tools", có `aria-expanded`). Nút này gập 4 công cụ lại, chỉ để 2 tab. Trạng thái gập giữ trong lúc trang còn mở.<br>Full screen rời thanh công cụ, chuyển vào góc trên bên phải của khung xem, có ở cả 2D lẫn 3D. |
| `components/StageMenu.tsx` | Nút View mode và Elevations chỉ còn icon và một chevron nhỏ. Tên vẫn nằm ở `aria-label` và `title`. |
| `guest.css` | Thêm khối "Compact stage toolbar":<br>• nút công cụ rộng 40 px (44 px trên điện thoại), icon 18 px;<br>• nút gập không viền;<br>• Full screen là nút vuông 44 px có bóng, nằm ở góc khung xem, tránh panel AI khi panel mở (`--g-float-r`);<br>• từ 1024 px trở lên, ở tab 2D các công cụ 3D được bỏ hẳn, không còn để lại một ô trắng trống. Điện thoại vẫn giữ chỗ, để hàng nút không nhảy khi đổi tab (E6). |

Các tên dùng cho trình đọc màn hình và cho e2e không đổi: "View mode", "Elevations", "Dimensions", "Reset view", "Full screen", tab "2D plan" và "3D model".

## Ảnh: trước | sau

| | Trước | Sau |
|---|---|---|
| Thanh công cụ 3D | ![](../../qa/guest-toolbar-2026-12-05/before/desk-3d-toolbar.png) | ![](../../qa/guest-toolbar-2026-12-05/after/desk-3d-toolbar.png) |
| Đã gập | — (chưa có) | ![](../../qa/guest-toolbar-2026-12-05/after/desk-3d-collapsed-toolbar.png) |
| Tab 2D | thanh vẫn rộng như ở 3D, chỗ trống | ![](../../qa/guest-toolbar-2026-12-05/after/desk-2d-top.png) |
| Toàn màn 3D | ![](../../qa/guest-toolbar-2026-12-05/before/desk-3d.png) | ![](../../qa/guest-toolbar-2026-12-05/after/desk-3d.png) |
| Điện thoại 390 | ![](../../qa/guest-toolbar-2026-12-05/before/phone-3d.png) | ![](../../qa/guest-toolbar-2026-12-05/after/phone-3d.png) |

Số đo trong `notes.txt`:

| | Trước | Sau |
|---|---|---|
| Rộng thanh công cụ 3D (1440) | 842 px | 335 px |
| Rộng khi gập | — | 139 px |
| Nút Full screen | trong thanh, 123×40 | góc phải trên, 44×44 |

## Lưu ý

1. Trên điện thoại, thanh công cụ vẫn có 2 hàng, vì còn nút "Tools" (ở điện thoại chỉ có nút này mở được ngăn công cụ). Full screen ở điện thoại nằm ở góc khung 3D.
2. Ở tab 2D, nút "Fit" (dưới phải) có icon giống icon Full screen. Hai icon này giống nhau từ trước, lần này tôi chưa đổi.

## Kiểm

- `tsc --noEmit` sạch ở `apps/site`.
- `npx playwright test --project guest`: **5/5**.

Chưa commit.
