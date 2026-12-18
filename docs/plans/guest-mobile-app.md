# Guest trên điện thoại kiểu app, ưu tiên khung 3D — plan

Ngày: 17/12/2026 · Phạm vi: chỉ trang Guest (`apps/site` `/quote`) · Trạng thái: **đã làm 17/12, chưa commit** (báo cáo: `docs/reports/guest-3d-cad.md` mục "Guest trên điện thoại thành khung app")

## Yêu cầu (client)

Khách dùng điện thoại nhiều, nên trang Guest phải dễ dùng trên điện thoại và có cảm giác như một app. Khung 3D được ưu tiên hiển thị, ở cả màn dọc lẫn màn ngang.

## Hiện trạng (iPhone 8, 375 × 667, step Build)

- Phía trên khung 3D có tiêu đề trang, 3 tab bước, đoạn giới thiệu và một hàng công cụ (2D/3D, layer, camera, thước, reset, danh sách). Vì vậy khi mở trang, khung 3D chỉ hiện được khoảng nửa dưới màn hình.
- Bảng chỉnh thiết kế (Size / Colours / Doors) là một ngăn kéo trượt từ bên trái, nên người dùng phải mở ra rồi đóng lại mới thấy 3D.
- Nút "AI Assistant" nổi đè lên khung 3D. Thanh "Send quote request" ở đáy luôn hiện.
- Màn ngang (cao < 500 px) đã có một khối CSS riêng (`guest.css:1563`), nhưng vẫn giữ bố cục dọc nên 3D bị nhỏ.

## Thiết kế mới

### Khung app chung cho cả 3 step (cập nhật 17/12)

Cả Start, Build và Send dùng cùng một khung, chỉ phần giữa đổi:

| Vùng | Giống nhau ở cả 3 step |
|---|---|
| Thanh trên (48 px) | Nút quay lại (step 1 là logo), tên step hoặc tên công trình kèm kích thước, dòng phụ "Step N of 3", 3 vạch tiến độ (xanh = xong, đỏ = đang ở), menu ⋮. |
| Phần giữa | Start: form từng thẻ. Build: khung 3D + ngăn kéo. Send: ảnh 3D thu nhỏ, tóm tắt kèm nút Edit, ô đồng ý. |
| Thanh đáy (dock) | Một nút chính màu đỏ cao 50 px, ghim ở đáy, trên vùng home indicator: "Continue to Build" → "Continue to Send" → "Send quote request". Ở Build có thêm nút tóm tắt nhỏ bên trái. |

Màn ngang cũng dùng một khung chung: cột trái khoảng 62% (Start: giới thiệu và ảnh mẫu; Build: 3D; Send: 3D của thiết kế), cột phải có thanh trên gọn, nội dung cuộn và nút chính ghim ở đáy.

Mockup ở kích thước thật (iPhone 13/14: 390 × 844 dọc, 844 × 390 ngang), ảnh 3D là ảnh chụp thật từ trang Guest:
`qa/guest-mobile-mockup/out/` — `p1` Start dọc, `p2a` Build thu gọn, `p2b` Build nửa màn (Size), `p2c` Build tab AI, `p3` Send dọc, `l1`/`l2`/`l3` ba step màn ngang, `all.png` gộp tất cả. Nguồn: `mockup.html`, chạy lại bằng `node qa/guest-mobile-mockup/render.mjs`.

### Màn dọc (≤ 767 px)

| Vùng | Nội dung |
|---|---|
| Thanh trên (44 px) | Nút quay lại bước trước, tên công trình kèm kích thước ("Garage 6 × 9 m"), 3 chấm tiến độ bước, menu ⋮ (tài khoản, yêu cầu đã gửi, bắt đầu lại). Thay cho tiêu đề trang, 3 tab bước và đoạn giới thiệu. |
| Khung 3D | Chiếm toàn bộ phần còn lại. Các nút công cụ nổi trên khung: 2D/3D ở góc trên trái; fullscreen, camera và thước ở góc trên phải; chip "N to check" ở góc dưới trái. |
| Ngăn kéo dưới (bottom sheet) | Có 3 mức: **thu gọn** (chỉ hiện tên nhóm, 3D chiếm khoảng 75% màn hình), **nửa màn** (3D còn khoảng 42% và vẫn xoay được), **gần đầy** (để nhập liệu dài). Kéo tay cầm hoặc bấm tab để chuyển mức. |
| Tab trong ngăn kéo | Size · Colours · Doors · AI nằm ở đầu ngăn kéo. Bấm một tab sẽ mở ngăn kéo ở nhóm đó. AI thành một tab nên không còn nút nổi đè lên 3D. Nút chính ở thanh đáy chung thay cho thanh tóm tắt hiện nay. |

### Màn ngang (cao ≤ 500 px)

- Khung 3D chiếm khoảng 64% chiều rộng bên trái, cao hết màn hình. Thanh trên được bỏ; nút quay lại và 2D/3D nổi trên khung.
- Bên phải là thanh nhóm dọc (Size / Colours / Doors / AI) và nội dung của nhóm đang chọn, cuộn bên trong. Nút Send ghim ở đáy cột phải.
- Có tôn trọng safe-area (tai thỏ) ở cạnh trái và cạnh phải.

### Step 1 (Start) và step 3 (Send)

Dùng đúng khung chung ở trên. Form một cột, ô nhập cao ≥ 44 px. Step 3 có ảnh 3D thu nhỏ của thiết kế và nút "View 3D".

### Không đổi

- Máy tính và iPad (≥ 1024 px) giữ nguyên bố cục 3 cột hiện tại.
- Geometry 2D không đổi. 2D trên Guest chỉ để xem.
- Không đổi logic thiết kế, danh sách kiểm tra hay API AI. Chỉ đổi cách bố trí trên điện thoại.

## Cách làm (các lát dọc, mỗi lát build được và chụp ảnh được)

1. **Thanh trên kiểu app và khung 3D cao hết phần còn lại.** Thanh trên dùng `GuestHeader` + `StepTabs` ở chế độ gọn khi ≤ 767 px. Các công cụ của `Stage` nổi trên khung 3D.
2. **Thanh đáy chung và tab trong ngăn kéo.** Dock chung thay `PhoneSummaryBar` và `StepFooter` trên điện thoại; tab AI thay `AssistantFab`. Bỏ `useDockAway` vì nút nổi không còn nữa.
3. **Ngăn kéo dưới** (`DesignPanel` `.g-design-controls` trên điện thoại): 3 mức chiều cao, kéo bằng pointer events trên tay cầm, nhớ mức đang mở. Chỉ tay cầm nhận thao tác kéo, nên không xung đột với thao tác xoay 3D.
4. **Màn ngang.** Viết lại khối `@media (max-height: 499px) and (orientation: landscape)` thành bố cục 2 cột.
5. **Step 1 và step 3.** Dùng khung chung (thanh trên + dock); Send thêm ảnh 3D thu nhỏ.

File chính: `GuestQuote.tsx`, `GuestHeader.tsx`, `StepTabs.tsx`, `SummaryBar.tsx`, `DesignPanel.tsx`, `Stage.tsx`, `AssistantFab.tsx`, `StepFooter.tsx`, `guest.css`. Không cần package nào khác (sheet tự viết, không thêm thư viện).

## Kiểm tra

- Mở rộng `qa/iphone-2026-12-17/phone.mjs` để chụp iPhone SE, iPhone 8 và iPhone 16 Pro Max ở cả màn dọc lẫn màn ngang, cho từng step và từng mức ngăn kéo.
- Đo cho mỗi ảnh: trang không rộng hơn màn hình, tỉ lệ diện tích 3D so với màn hình, và không phần tử nổi nào che lên phần tử khác.
- Typecheck site và `next build` (vẫn nhắm Safari 15).
- Viết báo cáo trước/sau vào `docs/reports/guest-3d-cad.md` và build lại PDF.

## Rủi ro

- Thanh địa chỉ của Safari co và giãn khi cuộn, nên dùng `100dvh` và tránh dùng `vh`.
- Khi bàn phím mở ở màn ngang, cột phải bị thu nhỏ còn khoảng 150 px. Lúc đó cần cuộn tới ô đang nhập.
- Kéo ngăn kéo trên iOS có thể kích hoạt cử chỉ kéo trang. Đặt `overscroll-behavior: contain` và `touch-action: none` trên tay cầm.
- Các e2e đang dò nút "AI Assistant" và thanh tóm tắt có thể phải sửa bộ chọn phần tử.

## Cần chốt

1. AI là một tab ở thanh dưới, thay cho nút nổi? (đề xuất: có)
2. Màn dọc mở lên ở mức ngăn kéo thu gọn để 3D lớn nhất? (đề xuất: có. Lần đầu vào có thể hiện gợi ý "Kéo lên để chỉnh")
3. ~~Chỉ step Build trước?~~ Đã chốt 17/12: làm cả 3 step cùng một khung cho đồng bộ.
