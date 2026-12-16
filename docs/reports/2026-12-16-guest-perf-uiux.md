# Đo hiệu năng + rà UI/UX trang Guest `/quote` — 16/12/2026

Chỉ đo, chưa sửa code. Bằng chứng nằm trong `qa/perf-2026-12-16/`:
- Script: `measure.mjs`, `audit.mjs`
- Số liệu thô: `result.json`, `audit.json`
- Ảnh: `start-*.png`, `design-*.png`, `mobile-design.png`

## Cách đo

- **Bản production:** `next build` rồi `next start` trên cổng 3063. API chạy dev trên cổng 3060, dùng Postgres local.
- **Công cụ:** Playwright điều khiển Chrome cài sẵn trên máy, chạy headless. Places được stub để không tốn quota.
- **Hai cấu hình:**
  - **Desktop:** 1440×900.
  - **Mobile giả lập:** 390×844, CPU chậm 4 lần, mạng 1,6 Mbps với độ trễ 150 ms, gần giống điện thoại tầm trung chạy 4G yếu.
- **Số lần đo:** bước Start đo 5 lần và lấy trung vị. Bước Build đo 1 lần: thời gian đến khi canvas 3D vẽ khung đầu, FPS khi đứng yên, khi xoay (kéo chuột 2,7 giây) và khi zoom.
- **Hạn chế:** máy dev nên TTFB rất thấp. Server thật ở xa sẽ cộng thêm thời gian mạng. Headless vẫn dùng GPU của máy này, nên FPS trên điện thoại thật sẽ thấp hơn. Khung trình duyệt trong app không đo được LCP khi bị ẩn, nên không dùng.

## Kết quả hiệu năng

| Chỉ số | Desktop | Mobile (CPU ×4, 4G yếu) | Ngưỡng "tốt" | Đánh giá |
|---|---|---|---|---|
| TTFB | 12 ms | 156 ms | < 800 ms | ✅ |
| FCP | 172 ms | 1 132 ms | < 1,8 s | ✅ |
| LCP (thẻ H1) | 328 ms | 1 320 ms | < 2,5 s | ✅ |
| **CLS** | 0,063 | **0,260** | < 0,1 | ⚠️ desktop đạt / ❌ mobile kém |
| TBT (tổng thời gian chặn) | 34 ms | 843 ms | < 200 ms | ✅ / ⚠️ |
| JS bước Start | 884 KB thô / 268 KB gzip, 9 file | như desktop | — | chấp nhận được |
| Start → Build: canvas vẽ khung đầu | 2,5 s | 3,9 s | — | ⚠️ |
| JS 3D tải lúc vào Build | 953 KB thô / 254 KB gzip | như desktop | — | đã lazy-load, đúng hướng |
| Task dài nhất khi dựng 3D | 1 257 ms + 694 ms | 772 ms + 594 ms | < 50 ms mỗi task | ❌ màn hình đứng ~1–2 s |
| FPS đứng yên / xoay / zoom | 144 / 137 / 138 | 144 / **59** / 118 | ≥ 50 | ✅ |
| Bộ nhớ JS sau khi vào 3D | 15 MB | 18 MB | — | ✅ |

**Tóm lại:** trang mở nhanh, và xoay hay zoom 3D đều mượt. Có ba điểm cần sửa:

1. **CLS 0,26 trên mobile (nặng nhất).**
   - Nguyên nhân đã xác định: trong khi chờ API, `StartPanel.tsx:305` chỉ hiện một dòng chữ "Loading building types…". Khi danh sách loại nhà về, 6 thẻ loại nhà thay vào chỗ đó và đẩy cả mục "How can we reach you?" xuống. Trình đo ghi nguồn dịch chuyển là `SECTION.g-start-section` ở giây 3,4.
   - Desktop cũng dịch 0,063, chưa vượt ngưỡng nhưng cùng nguyên nhân.
   - Hướng sửa: lúc đang tải, hiện khung thẻ giả (skeleton) có cùng chiều cao với lưới `.g-type-grid`. Đây là thay đổi nhỏ, chỉ CSS/TSX, không đụng giá.
2. **Bấm "Continue to Build" thì trang đứng khoảng 1,3 s rồi thêm 0,7 s** trên desktop. Đó là lúc dựng mesh 3D và biên dịch shader. Trên mobile, canvas mất 3,9 s mới hiện.
   - Hướng sửa: tải trước (prefetch) chunk 3D khi khách đang ở bước Start, hoặc khi đã điền xong thông tin. Hiện trạng thái "Đang dựng mô hình…" trong khung canvas. Nếu được, dựng mesh rải qua nhiều khung hình.
3. **TBT 843 ms ở bước Start trên mobile** do hydrate và chạy bundle khoảng 884 KB. Mức này chấp nhận được, chỉ ưu tiên thấp.

## Rà UI/UX

Đã rà ở 4 khổ màn hình: 320, 390, 768 và 1440. Bộ quy tắc dùng: tương phản 4,5:1, vùng chạm ≥ 44 px, nhãn cho input và nút, focus khi dùng bàn phím, không cuộn ngang.

**Đạt:**
- Không cuộn ngang ở cả 4 khổ.
- Có `lang="en-AU"`; viewport cho phép phóng to đến 5×.
- Mọi input đều có nhãn. Ảnh đều có alt (logo có alt "Smart Solutions Australia"; script báo nhầm logo, đã kiểm lại).
- Tab bằng bàn phím luôn thấy viền focus 3 px.
- Nút chính đều đủ lớn: thẻ loại nhà, Send quote request, Back.
- Desktop 1440 gọn: một hàng toolbar, cột Size/Colours/Doors bên trái, nút AI không che gì (`design-1440.png`).

**Cần sửa, xếp theo mức ảnh hưởng:**

| # | Vấn đề | Ở đâu | Bằng chứng | Mức |
|---|---|---|---|---|
| U1 | Nút nổi **AI Assistant che một phần nút "Next: Send request"** | Khổ 768 (tablet), bước Build | `design-768.png`, góc dưới phải | Cao: che nút điều hướng chính |
| U2 | Thanh công cụ 3D **xuống 2 hàng**: nút "Tools" bị đẩy xuống hàng riêng | Khổ 390 | `mobile-design.png` | Trung bình: lệch với yêu cầu "một hàng nhóm nút" |
| U3 | Ở khổ 390, nút AI Assistant nằm đè lên dải nút Back / Undo phía trên thanh "Send quote request" | Khổ 390 | `mobile-design.png` | Trung bình |
| U4 | Vùng chạm nhỏ hơn 44 px trên màn hình cảm ứng (xem danh sách dưới) | 320/390/768 | `audit.json` | Trung bình |
| U5 | Chữ trắng trên nền đỏ của nút AI Assistant chỉ đạt **4,25:1** (cỡ 15 px cần 4,5:1) | Mọi khổ | `audit.json` | Thấp: chỉ cần đậm màu đỏ thêm một chút |
| U6 | Nhãn "Size / Colours / Doors" ở cột trái chỉ **11 px** | 1440 | `audit.json` | Thấp: nên ≥ 12 px |

Các vùng chạm nhỏ trong U4:
- "Sign in": 80×40
- Tab nhóm Size/Colours/Doors: 40 px cao
- 2D/3D: 46×40
- Các nút lớp hiển thị (Full / No roof / No wall…): 36×34
- Chip "Nothing to flag": 32 px cao
- Nút ẩn gợi ý: 48×40

Các nút trên đều nằm trong khoảng 32–40 px.

## Không thuộc UI nhưng phát hiện khi build

- **Next.js 16.4.3 có lỗ hổng bảo mật đã công bố.** Bản vá là ≥ 16.4.5. `next build` dừng lại để cảnh báo, chạy lại lần hai thì build xong. `pnpm audit --prod` cũng xác nhận. Lỗi áp dụng cho cả site, client và admin, nên được khuyến nghị nâng lên 16.4.5.
- `pnpm audit --prod` báo tổng cộng 37 mục: 1 critical, 9 high, 26 moderate, 1 low. Phần lớn nằm ở nodemailer, cross-spawn, ws và unzipper (phía API và công cụ), không nằm trong bundle trang Guest. Nên xử lý trong một đợt riêng.

## Đề xuất thứ tự làm (chưa làm gì)

1. Khung thẻ giả cho lưới loại nhà, để CLS mobile từ 0,26 về dưới 0,1.
2. Sửa U1 và U3: chừa chỗ cho nút AI, hoặc thu nó thành nút tròn chỉ có icon khi màn hình hẹp hơn 1024.
3. Tải trước chunk 3D và hiện trạng thái "Đang dựng mô hình…" để giảm cảm giác bị đứng khi sang Build.
4. Sửa U2, U4, U5, U6: chỉnh CSS kích thước, màu và cỡ chữ.
5. Nâng Next.js lên 16.4.5 (cả 3 app).
