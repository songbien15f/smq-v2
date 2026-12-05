# Phân tích: cửa cuốn trong chế độ Frame chưa có khung cửa (05/12)

Người dùng gửi hai ảnh để so sánh, đều ở chế độ Frame:

- **Ảnh 1, của mình:** ở tường bên có cửa cuốn, nhưng xà tường (girt) chạy thẳng qua lỗ cửa, và không có khung cửa.
- **Ảnh 2, Quotec:** lỗ cửa được chừa ra. Hai bên cửa có cột đứng, phía trên có một dầm ngang. Xà tường dừng lại ở hai cột này.

Mục 1–5 là phần phân tích. Phần sửa (người dùng duyệt: "Làm luôn") nằm ở **mục 6**.

## 1. Tái hiện

Ảnh chụp lại bằng `node qa/door-frame-2026-12-05/capture.mjs --label before`. Nhà garage mặc định, cửa 2400×2100 ở tường trước.

| Nhìn từ mặt trước, chế độ Frame |
|---|
| ![](../../qa/door-frame-2026-12-05/before/frame-front.png) |

Hai hàng xà ngang (ở khoảng 1,1 m và 2,2 m) chạy suốt chiều rộng tường. Chỗ có cửa cũng vậy. Hàng dưới cắt ngang ô cửa cao 2,1 m, nghĩa là một thanh thép nằm ngang giữa lối đi. Tường bên cũng bị y như thế (ảnh 1 của người dùng).

## 2. Nguyên nhân trong code

Mọi phần của khung 3D đều sinh ra từ `structureParts` trong `packages/core/src/domain/structure3d.ts`.

| Phần | Hàm | Có biết cửa ở đâu không |
|---|---|---|
| Xà tường bên (`girt-side`) | `purlinAndGirtParts`, quanh dòng 1566–1588 | **Không.** Mỗi hàng là một thanh dài `shed.length − 2×WALL_DEPTH`, không bị ngắt. |
| Xà tường hồi (`girt-end`) | cùng hàm, quanh dòng 1589–1605 | **Không.** Mỗi hàng là một thanh dài cả `shed.span`. |
| Cột phụ tường hồi (infill) | `endWallColumnParts`, quanh dòng 1265–1355 | **Có, nhưng chỉ một phần.** Cột nào đứng giữa ô cửa thì bị cắt: chỉ còn đoạn từ đầu cửa lên tới kèo. |
| Cột và dầm khung cửa | — | **Chưa có hàm nào.** Cả tường bên lẫn tường hồi đều không có. |

Tóm lại có hai thiếu sót:

1. **Xà tường không bị ngắt ở lỗ cửa.** Đây là chỗ khác ảnh Quotec dễ thấy nhất.
2. **Chưa có khung cửa.** Không có hai cột hai bên (mullion/jamb) và không có dầm đầu cửa (header).
   - Ở tường hồi, cột phụ bị cắt nhưng chỉ còn một khúc treo lơ lửng phía trên cửa, không có gì đỡ.
   - Ở tường bên thì không có gì cả. Cửa nằm giữa hai cột khung chính, và xà chạy xuyên qua.

Ở chế độ Solid không thấy lỗi này, vì tấm tôn tường che hết xà. Chế độ Frame (`showCladding: false`) bỏ tôn đi nên lộ ra.

## 3. Đối chiếu với desktop, price book và BOM

Kiểm theo `docs/CLAIM-DISCIPLINE.md`, trong cùng phiên:

| Nguồn | Có khung cửa cuốn không | Chỗ |
|---|---|---|
| **Price book** `fe5a7cae….db` | **Có.** Bảng `system_lookup_data` có cột `DM` (tiết diện cột cửa) và `DH` (tiết diện dầm đầu cửa). Có 4 giá trị khác nhau cho mỗi cột, phổ biến nhất là `DM = Z15024`, `DH = C15012` (1255/2752 dòng). | `system_lookup_data.DM_type, DM, DH_type, DH` |
| **BOM v2** | **Có.** Đã tính tiền dầm đầu cửa (`door_header`), cột cửa (`door_column`, 0–2 cột) và thanh treo (`door_dropper`) cho cửa từ 5,1 m. Phần này port từ desktop. | `packages/core/src/lib/bom/doorFrames.ts`, gọi từ `groups/frame.ts:811` |
| **Desktop, phần BOM** | Có. | `BOMQuoteUtil.cs:766` (`checkRDoorColumnQuantity`), `OptionQuote.cs:305, 312, 388, 444` |
| **Desktop, phần 3D** | Có vẽ khung cửa, nhưng chỉ tượng trưng: một dầm ngang và hai cột dày 30 mm (`RDOOR_FRAME_THICK = 30`) ôm sát cửa. Desktop 3D **không vẽ xà tường**, nên không phải lo cắt xà. | `Modules/PLan3D/.../Elements/RDoor3D.cs:155-158`, `GlobalStatus.cs:90` |

Kết luận:
- **Không có gì bị chặn.** Dữ liệu tiết diện có sẵn trong price book. Công thức chiều dài cột và dầm đã có trong `doorFrames.ts`.
- **Chỉ phần 3D đang thiếu.** BOM đã báo giá khung cửa, nên khách đang trả tiền cho thép mà hình 3D không vẽ ra.

## 4. Đề xuất sửa (đã duyệt, đã làm — xem mục 6)

Chỉ sửa phần 3D: `structure3d.ts`, và nếu cần thì thêm một file nhỏ trong `packages/core/src/domain/`. **Không động vào BOM, giá hay hình 2D**, vì các phần đó đang đóng băng.

| # | Việc | Cách làm |
|---|---|---|
| 1 | **Ngắt xà tường ở lỗ cửa** | Trong `purlinAndGirtParts`, lấy lỗ cửa của từng tường bằng `wallHolesFor`.<br>Hàng xà nào có độ cao nằm trong ô cửa (từ 0 đến đầu cửa với cửa đi; từ bậu tới đầu cửa với cửa sổ) thì chia làm hai đoạn, dừng ở mép ngoài cột khung cửa.<br>Hàng xà nằm trên đầu cửa vẫn chạy liền.<br>Lỗ trống loại `opening` cũng ngắt xà, vì đó vẫn là một lỗ trên tường. |
| 2 | **Hai cột khung cửa** | Mỗi bên cửa một cột đứng, dùng tiết diện `PURLIN_SECTION` giống xà, màu `PURLIN_COLOR`. Cột đi từ sàn lên tới dầm đầu cửa.<br>Nếu ở mép cửa đã có một cột khung chính hoặc cột phụ (trường hợp `rollerDoorColumnCount = 0`, khi cột sẵn có làm luôn khung cửa) thì không vẽ thêm cột. |
| 3 | **Dầm đầu cửa** | Một thanh ngang nối hai cột, đặt ở đầu cửa cộng khoảng chừa cho trục cuốn (cửa loại A/AA: +150 mm, loại B: +290 mm, giống `POST_ABOVE_DOOR`).<br>Cột phụ tường hồi bị cắt sẽ đứng lên dầm này, không còn treo lơ lửng. |
| 4 | **Áp dụng cho các loại cửa nào** | Cửa cuốn, cửa đi (PA) và cửa lùa: có cột và dầm.<br>Cửa sổ: có thêm thanh ngang dưới bậu (sill) và thanh ngang trên đầu (head).<br>Lỗ trống `opening`: chỉ ngắt xà, không thêm khung. |

**Lưu ý trước khi làm:**
- Trong BOM, `doorFrames.ts` tính vị trí cửa bằng `shed.span` cho mọi tường (`openingOffset`). Với cửa ở tường bên, độ dài đúng phải là `shed.length`. Có thể đây là lỗi BOM, nhưng BOM đang đóng băng nên tôi chỉ ghi lại, không sửa. Phần 3D sẽ dùng vị trí lỗ cửa thật (`wallHolesFor`).
- BOM vẫn tính xà tường đủ chiều dài, không trừ phần lỗ cửa. Điều này hợp với thực tế mua hàng: xà mua nguyên cây rồi cắt tại công trình. Nên chỗ 3D ngắt xà mà BOM không trừ là chấp nhận được. Nếu cần, ghi một dòng vào `docs/KNOWN-DEVIATIONS.md`.
- Phần 3D này dùng chung cho trang dealer (`apps/client`) qua `@sq/viewer3d`. Sửa ở `structure3d.ts` thì hình 3D của dealer cũng có khung cửa. Code dealer không bị sửa, chỉ hình thay đổi.

## 5. Kiểm sau khi sửa (dự kiến)

- Chụp lại `capture.mjs --label after` từ mặt trước, mặt bên và góc chéo, đặt cạnh ảnh Quotec.
- Chạy `structure3d.test.ts` và `guestOpeningRefit.test.ts` hiện có. Không viết test mới, vì test là opt-in.
- `tsc` ở `packages/core`, `apps/site`, `apps/client`; e2e guest.
- Chạy `golden.ts`, để chắc BOM không đổi một con số nào.

## 6. Đã sửa (05/12)

Chỉ sửa `packages/core/src/domain/structure3d.ts` (phần 3D) và hai dòng kỳ vọng trong `structure3d.test.ts` đang có. Không động vào BOM, giá, estimating, `ENGINE_VERSION` hay 2D.

| Chỗ | Thay đổi |
|---|---|
| `openingFrames(shed, side)` (mới) | Tính khung cho từng lỗ trên một tường: mép trái/phải, đáy khung, độ cao dầm đầu cửa, đỉnh khung.<br>• Cửa cuốn: dầm đặt trên đầu cửa thêm khoảng chừa trục cuốn (A/AA +150, B +290, giống `POST_ABOVE_DOOR` của BOM). Dầm luôn nằm dưới mái (eave ở tường bên, mặt dưới kèo ở tường hồi).<br>• Cửa đi, cửa lùa, cửa sổ: dầm ngay trên đầu cửa.<br>• Cửa sổ có thêm thanh dưới bậu.<br>• Lỗ trống `opening`: không có khung (`framed: false`). |
| `girtRuns` (mới) + `purlinAndGirtParts` | Xà tường bên và tường hồi giờ chia thành nhiều đoạn. Hàng xà nào cắt qua vùng khung thì dừng ở mép ngoài cột cửa. Với lỗ trống thì dừng đúng mép lỗ. Hàng nằm trên dầm đầu cửa vẫn chạy liền. |
| `openingFrameParts` (mới) | Vẽ hai cột cửa (`opening-jamb-*`) từ sàn (hoặc dưới bậu) lên dầm, dầm đầu cửa (`opening-header-*`) và thanh dưới bậu cửa sổ (`opening-sill-*`). Tiết diện 100 mm như xà, cùng mặt phẳng với xà, màu xà.<br>Nếu ngay mép cửa đã có cột khung chính hoặc cột phụ thì không vẽ thêm cột cửa ở bên đó. |
| `endWallColumnParts` | Cột phụ tường hồi bị cửa cắt giờ đứng lên dầm đầu cửa, không còn treo lơ lửng. Ở cửa sổ, đoạn dưới dừng ở thanh dưới bậu. |
| `structure3d.test.ts` | Hai kỳ vọng của test cửa sổ đổi theo: đoạn trên bắt đầu ở 1900 (đầu cửa 1800 + thanh 100), đoạn dưới dừng ở 800 (bậu 900 − 100). |

### Ảnh: trước | sau

Chụp bằng `node qa/door-frame-2026-12-05/capture.mjs --label after`. Garage mặc định, cửa cuốn 2400×2100.

| | Trước | Sau |
|---|---|---|
| Nhìn từ ngoài vào cửa, Frame | ![](../../qa/door-frame-2026-12-05/before/frame-front.png) | ![](../../qa/door-frame-2026-12-05/after/door-front-frame.png) |
| Góc chéo, Frame | ![](../../qa/door-frame-2026-12-05/before/frame.png) | ![](../../qa/door-frame-2026-12-05/after/frame.png) |

Ảnh "trước" của góc nhìn thẳng chụp từ phía sau nhà, nên cửa ở tường phía xa. Ở cả hai ảnh, hàng xà dưới đều chạy qua ô cửa trước khi sửa.

**Cửa ở tường bên** (giống ảnh 1 của người dùng). Script chuyển cửa sang tường Right rồi chụp:

| Frame, nhìn thẳng | Frame, góc chéo | Full (có tôn) |
|---|---|---|
| ![](../../qa/door-frame-2026-12-05/after/side-door-frame.png) | ![](../../qa/door-frame-2026-12-05/after/side-door-frame-angle.png) | ![](../../qa/door-frame-2026-12-05/after/side-door-solid.png) |

Ở chế độ Full, cột và dầm cửa nằm sau tôn, nên nhìn từ ngoài không thay đổi (`after/door-front-solid.png`).

### Kiểm

- `tsc --noEmit` sạch ở `packages/core`, `apps/site`, `apps/client`, `packages/viewer3d`.
- Toàn bộ test `@sq/core`: 1286 passed, 16 skipped.
- BOM không thể đổi: `lib/bom`, `lib/estimating` chỉ import kiểu `FrameRowLayout` từ `structure3d.ts`, `lib/documents` chỉ dùng `downpipeStations`. Cả hai đều không bị sửa. `golden.ts` chạy xong (exit 0). Không có bản "trước" để so từng số, nhưng các hàm golden dùng không nằm trong phần đã sửa.
- `npx playwright test --project guest`: **5/5**.

### Lưu ý

1. Trang dealer dùng chung `structureParts`, nên hình 3D của dealer cũng có khung cửa. Code dealer không bị sửa.
2. Chưa xem từ trong nhà chỗ dầm đầu cửa cuốn gặp trục cuốn. Dầm nằm trong mặt phẳng xà (cách mặt ngoài 50–150 mm), và cao hơn đầu cửa ít nhất 150 mm.
3. BOM vẫn tính xà đủ chiều dài, không trừ phần lỗ cửa (xem mục 4). Chưa thêm dòng nào vào `KNOWN-DEVIATIONS.md`.

Chưa commit.
