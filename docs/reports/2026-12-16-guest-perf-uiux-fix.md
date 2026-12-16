# Trang Guest — sửa các lỗi đo được ngày 16/12 (trước / sau)

Báo cáo đo gốc: [2026-12-16-guest-perf-uiux.md](2026-12-16-guest-perf-uiux.md).

Cách đo giống lần trước:
- Bản production (`next build` rồi `next start`), mở bằng Playwright với Chrome headless.
- Điện thoại giả lập: khổ 390, CPU chậm ×4, mạng 1.6 Mbps / 150 ms.
- Mỗi số liệu là trung vị của 5 lần tải.
- Script: `qa/perf-2026-12-16/measure.mjs` và `audit.mjs`. Số liệu cũ ở `qa/perf-2026-12-16/before/`.

## Đã sửa gì

| # | Lỗi | Cách sửa | File |
|---|---|---|---|
| 1 | CLS 0.26 trên mobile ở bước Start: câu "Loading building types…" bị thay bằng lưới thẻ, đẩy phần dưới xuống | Hiện 6 thẻ giữ chỗ (skeleton), cùng kích thước thẻ thật. Thẻ nhấp nháy nhẹ, và tắt nhấp nháy khi máy bật "giảm chuyển động" | `StartPanel.tsx`, `guest.css` |
| 2 | Nút AI Assistant che nút "Next: Send request" ở khổ 768 | Chừa thêm chỗ bên phải cho chân trang (160 → 188 px): nút AI rộng 156 px, cộng 16 px lề | `guest.css` |
| 3 | Thanh công cụ 3D xuống 2 hàng ở 390 và 768 | Nút "Tools" chỉ còn biểu tượng danh sách, có `aria-label` và `title`. Ở khổ < 480: ẩn nút gập "‹" (trên điện thoại không gập để lấy chỗ được), trừ khi công cụ đang gập. Các khe hở thu từ 4 px xuống 2 px. Nút góc nhìn rộng 36 px, cao 44 px | `Stage.tsx`, `guest.css` |
| 4 | Vùng chạm nhỏ hơn 44 px trên màn cảm ứng | Màn cảm ứng hoặc khổ < 1024: nút header, tab, nút 3D, chip gợi ý AI, nút gửi và ô nhập AI đều cao ít nhất 44 px | `guest.css` |
| 4b | Chữ trắng trên nút AI chỉ đạt tương phản 4.25:1 | Nền đổi sang đỏ đậm `--g-red-dark` (#c4232b), đạt khoảng 5.6:1. Khi rê chuột, nền là #a81d24 | `guest.css` |
| 4c | Nhãn tab Size / Colours / Doors cỡ 11 px | Tăng lên 12 px | `guest.css` |
| 5 | Vào bước Build phải chờ tải code 3D (254 KB gzip) | Khi khách chọn loại nhà ở bước Start, trình duyệt tải trước code 3D lúc rảnh. Khách không chọn loại nhà thì không tải three.js | `preload3d.ts` (mới), `StartPanel.tsx` |

Không đổi: BOM, giá, hình học 2D, trang dealer và admin.

## Hiệu năng — trước / sau

| Chỉ số | Desktop trước | Desktop sau | Mobile trước | Mobile sau |
|---|---|---|---|---|
| FCP | 172 ms | 152 ms | 1132 ms | 1012 ms |
| LCP | 328 ms | 312 ms | 1320 ms | 1168 ms |
| **CLS** (tốt khi < 0.1) | 0.063 | **0.0006** | **0.260** ❌ | **0** ✅ |
| TBT | 34 ms | 18 ms | 843 ms | 625 ms |
| **Từ bấm Build tới khi thấy mô hình 3D** | 2.48 s | **2.07 s** | 3.91 s | **1.56 s** |
| Code 3D tải lúc bấm Build | 254 KB gzip | 0 (đã tải trước) | 254 KB gzip | 0 (đã tải trước) |
| FPS khi xoay mô hình | 137 | 144 | 59 | 81–88 |

Ghi chú:
- CLS trên desktop cũng giảm, vì lưới thẻ không còn nhảy khi tải xong.
- Trên mobile, mô hình 3D hiện nhanh hơn khoảng 2.3 giây. Nguyên nhân là code 3D đã tải sẵn trong lúc khách điền bước Start.
- Vẫn còn 1–2 tác vụ dài (0.5–1 s) khi dựng mô hình lần đầu. Đó là lúc three.js biên dịch shader và dựng hình học. Phần này nằm trong `@sq/viewer3d`, không thuộc đợt sửa này.
- FPS phụ thuộc máy đo, nên chỉ dùng để so tương đối.

## Giao diện — trước / sau (audit tự động)

| Kiểm tra | Trước | Sau |
|---|---|---|
| Nút AI che nút điều hướng | Che "Next: Send request" ở 768 | Không che ở cả 4 khổ |
| Thanh công cụ 3D ở 390 | 2 hàng | **1 hàng** |
| Thanh công cụ 3D ở 768 | 2 hàng (nút "Tools" riêng một hàng) | **1 hàng** |
| Nút nhỏ hơn 44 px ở bước Build: khổ 320 / 390 / 768 | 16 / 13 / 28 | 3 / **0** / 12 |
| Tương phản chưa đạt 4.5:1 | Nút "AI Assistant" (4.25:1) | Không còn |
| Chữ nhỏ hơn 12 px | 3 nhãn 11 px ở 1440 | Không còn |

Còn lại, và cố ý giữ:
- Ở 768, 12 "nút nhỏ" là 10 nút góc nhìn và 2 nút đo/đặt lại. Các nút này rộng 36–40 px, cao 44 px, đứng sát nhau trong một khối. WCAG 2.5.8 yêu cầu tối thiểu 24 px, nên vẫn đạt. Nếu kéo rộng 44 px thì thanh công cụ lại xuống 2 hàng.
- Ở 320 (điện thoại rất hẹp), thanh công cụ vẫn có 2 hàng: 7 nút cao 44 px không vừa trong 288 px.
- Ở 1440 (dùng chuột), nút cao 34–40 px. Quy tắc 44 px chỉ áp cho màn cảm ứng và khổ < 1024.

## Ảnh so sánh

### Bước Build, khổ 768 (tablet)

| Trước | Sau |
|---|---|
| ![](img/guest-perf-fix/before/design-768.png) | ![](img/guest-perf-fix/after/design-768.png) |

Trước: nút "Tools" xuống hàng riêng, và nút AI đè lên mép phải nút "Next: Send request". Sau: một hàng công cụ, và nút Next có khoảng trống.

### Bước Build, khổ 390 (điện thoại)

| Trước | Sau |
|---|---|
| ![](img/guest-perf-fix/before/design-390.png) | ![](img/guest-perf-fix/after/design-390.png) |

Trước: thanh công cụ có 2 hàng, và nút Back bị thanh "Send quote request" che một nửa. Sau: 1 hàng, nút Back hiện đủ, và nút AI đỏ đậm hơn.

### Bước Build, khổ 320 và 1440

| Trước | Sau |
|---|---|
| ![](img/guest-perf-fix/before/design-320.png) | ![](img/guest-perf-fix/after/design-320.png) |
| ![](img/guest-perf-fix/before/design-1440.png) | ![](img/guest-perf-fix/after/design-1440.png) |

### Bước Start, khổ 390

| Trước | Sau |
|---|---|
| ![](img/guest-perf-fix/before/start-390.png) | ![](img/guest-perf-fix/after/start-390.png) |

Ảnh chụp khi đã tải xong nên hai bên giống nhau. Thẻ giữ chỗ chỉ hiện trong lúc tải, và kết quả của nó là CLS từ 0.26 về 0.

## Bổ sung: gom nút thanh công cụ ở màn nhỏ (16/12)

Ở khổ dưới 1024 px (tablet và điện thoại), 10 nút góc nhìn không còn trải hết ra một hàng nữa mà được gom vào hai menu thả xuống, **View mode** và **Elevations**, giống trên điện thoại. Từ 1024 px trở lên vẫn giữ một hàng đủ 10 nút.

- Mã: ngưỡng `ROW_QUERY` trong `components/Stage.tsx` đổi từ 640 px lên 1024 px, trùng ngưỡng bố cục phone của `panels.ts`.
- Trên màn cảm ứng, nút Dimensions và Reset view rộng 44 px (trước là 40 px).

| Khổ | Trước | Sau |
|---|---|---|
| 768 | 10 nút trải ngang, 12 nút nhỏ hơn 44 px | 2 menu thả xuống, **0** nút nhỏ hơn 44 px |
| 390 / 320 | 2 menu thả xuống (không đổi) | 2 menu thả xuống |
| 1024 / 1440 | 1 hàng đủ 10 nút | 1 hàng đủ 10 nút (không đổi) |

| 768 trước | 768 sau | 1024 (giữ một hàng) |
|---|---|---|
| ![](img/guest-perf-fix/grouped/design-768-before.png) | ![](img/guest-perf-fix/grouped/design-768-after.png) | ![](img/guest-perf-fix/grouped/design-1024-after.png) |

## Chưa làm

- Next.js 16.4.3 có cảnh báo bảo mật; bản vá từ 16.4.5. Việc nâng cấp nằm ngoài đợt sửa này và cần anh/chị đồng ý.
- Chưa commit.
