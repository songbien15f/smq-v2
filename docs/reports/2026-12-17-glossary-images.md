# Bảng thuật ngữ có hình minh hoạ — 17/12/2026

Report `docs/reports/2026-12-11-guest-3d-cad.pdf`: mỗi thuật ngữ trong bảng thuật ngữ có thêm một hình bên cạnh lời giải thích.

## Sửa gì

- Bảng thuật ngữ có thêm cột 4, **Hình minh hoạ**. Cột này có hai loại hình:
  - **Sơ đồ vẽ:** phần đang nói tới được tô vàng. Hình không theo tỉ lệ. Hình nhà (tường, mái, máng, nẹp), khung thép, mặt cắt thép, kiểu sóng tôn, kích thước…
  - **Ảnh 3D thật** của trang Guest, cắt sát vào ngôi nhà: Garage, Baseline, Guest, Preset, View mode.
- Tiêu đề mỗi nhóm (A–E) luôn đi liền với hàng đầu tiên của nhóm, không còn bị lẻ ở cuối trang.
- Hình vẽ nằm trong `qa/guest-3d-cad-2026-12/glossary_art.py`, mỗi thuật ngữ một hàm. Bảng `ART` khớp đủ 100% thuật ngữ trong `glossary.py`. Ảnh đã cắt nằm trong `docs/reports/img/glossary/`.
- PDF dài từ 41 lên 51 trang, vì mỗi hàng có thêm hình.

## Trước / sau

| Trước (chỉ có chữ) | Sau (có hình) |
|---|---|
| ![trước](img/glossary-images/before-p3.png) | ![sau](img/glossary-images/after-p3.png) |

Nhóm khung thép (sau):

![khung thép](img/glossary-images/after-p7.png)

## Chạy lại

```
PYTHONIOENCODING=utf-8 python qa/guest-3d-cad-2026-12/report_pdf.py
```

Nếu PDF cũ đang mở trong trình xem, script ghi ra `2026-12-11-guest-3d-cad-moi.pdf`. Đóng trình xem rồi chạy lại thì file gốc được ghi đè.
