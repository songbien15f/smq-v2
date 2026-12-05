# Report: cửa trên vách hông bị cột chính đâm xuyên — đối chiếu quy tắc desktop (05/12)

Câu hỏi của anh:

1. Khung cửa đã hiện, nhưng cột thép chính vẫn đâm thẳng qua cửa. Quy tắc đặt option (kể cả cửa) ở desktop là gì?
2. Các thanh thép bằng nhau hết, hay có thép to và thép nhỏ?

Bản đầu là **phân tích + đề xuất**. Anh duyệt "Làm P1→P4", **đã sửa** — xem §5. Chưa commit.

## 1. Tái hiện

| | Hình |
|---|---|
| Garage, cửa cuốn 2400 chuyển sang vách phải (Frame) | ![](../../qa/door-frame-2026-12-05/after/side-door-frame.png) |
| Cùng cảnh, nhìn chéo | ![](../../qa/door-frame-2026-12-05/after/side-door-frame-angle.png) |

Chạy thử bằng `nearestLegalGuestOffset` và `validateGuestDesign` trong `packages/core/src/domain/guest.ts`:

| Mẫu | Bước khung | Cửa | Vị trí được nhận (mm) | Cắt qua cột ở | Số lỗi báo |
|---|---|---|---|---|---|
| garage | 3000 + 3000 | cửa cuốn 2400 | 1500, 2500, 3000, 3500 | 3000 | 0 |
| industrial | 4 × 3000 | cửa cuốn 3000 | 1500, 2500, 4500, 6000 | 3000 / 6000 / 9000 | 0 |

**Nguyên nhân:** v2 chỉ có một luật lề, cách mép tường 100 mm (`placementRules.ts:34` `WALL_MARGIN`), và khoảng cách giữa hai cửa (`:62` `DOOR_SPACING_MM = 250`). v2 **không có luật nào về cột khung trên vách hông**, nên cửa được đặt chồng lên cột mà không bị báo lỗi.

## 2. Desktop đặt cửa thế nào

**a) Vách hông chia theo từng bước khung.**
- Ở desktop, mỗi bước khung là một bức vách riêng (`IBaySideWall`), nên cửa chỉ được nằm gọn trong một bước.
- Một cửa chỉ được vắt qua cột khi có **dầm đỡ (carry beam)**. Xem `IsConflictColumnBay` trong `Layer/Bus/ServiceOption/.../Rule/RuleAdd/Providers/AddingRuleFuncs.cs:31-49`.

**b) Khoảng chừa tới cột chính.** Số liệu lấy từ `SmartQuote.Framework.Plan.Compute.Model/Base/WallDataService.cs:87-130`:

| Đại lượng | Công thức |
|---|---|
| `MainColumWidth` | bề rộng tiết diện cột trong (`cost_frame.width`), nhân 2 nếu cột đôi |
| `SpaceToColumnBayRDoor` | `(MainColumWidth + 225)` làm tròn lên bội 50 |
| `SpaceToColumnBayOtherDoor` | `(MainColumWidth + 75)` làm tròn lên bội 50 |
| `WallDepth` | độ sâu xà gồ vách (girt), làm tròn lên bội 50 |
| Lề ở đầu có vách hồi | `WallDepth + SpaceToColumnBay` (`WallSpaceServices.GetListSpaceAvailOnWall`, khoảng dòng 101-135) |
| Lề ở đầu không có vách hồi | `SpaceToColumnBay` |
| Khoảng trên đầu cửa cuốn | `(PurlinDepth + InternalRafterDepth + HeadRoom)` làm tròn lên bội 50 |

Hằng số:
- `DDesign.SideRoomRDoor = 225` và `SideRoomOtherDoor = 75`, ở `Framework/Plan/SmartQuote.Framework.Plan/Dicts/DDesign.cs:8-9`. Phần chừa này là chỗ cho trụ khung cửa và ray cuốn.
- `DRDoor.HeadRoomWallMezzanineTypeA_AA = 500`.

**c) Vách hồi** (đã có trong v2, luật R3): được thay cột infill khi vách rộng ≤ 4000 (`AddingRuleDoor.cs:45`).

**d) Tính thử cho garage 3000/3000.** Giả sử cột C150–C250 (rộng 64–71 mm), xà gồ vách TH64:

| | Cửa cuốn | Cửa khác (PA, cửa sổ) |
|---|---|---|
| Chừa tới cột | 300 | 150 |
| Chừa ở góc có vách hồi | 100 + 300 = 400 | 100 + 150 = 250 |
| Chỗ trống ở bước đầu/cuối (3000) | 3000 − 400 − 300 = **2300** | 2600 |
| Chỗ trống ở bước giữa (3000) | 3000 − 300 − 300 = **2400** | 2700 |

Theo luật desktop, garage mặc định chỉ có hai bước, đều là bước đầu/cuối. Vì vậy cửa cuốn 2400 **không đặt được trên vách hông** khi có vách hồi, trừ khi có dầm đỡ hoặc nới bước khung lên ≥ 3100.

Chưa kiểm: bước khung ở desktop tính từ tim cột hay từ mép cột. Bảng trên giả định tính từ tim cột.

## 3. Thép to hay thép nhỏ

**Ngoài thực tế (bảng giá), khác nhau rõ.** Số đếm là số dòng trong `system_lookup_data`:

| Cấu kiện | Tiết diện hay gặp | Sâu × rộng (mm) |
|---|---|---|
| Cột chính C1 | C25024 / C30024 / C20024 / C15024 | 254×71 / 300×96 / 203×76 / 152×64 |
| Kèo R1 | C25024 / C15019 / C30024 | 254×71 / 152×64 / 300×96 |
| Cột infill vách hồi M1 | C15024 / C20024 | 152×64 / 203×76 |
| Trụ cửa DM | Z15024 | 152×65 |
| Đầu cửa DH | C15012 | 152×64 |
| Xà gồ mái/vách (`devided.purlin_material`) | Z15012…Z15024, TH64075, TH64100 | Z: 152 sâu; TopHat: 64 sâu |

Như vậy cột và kèo là thép to (C200–C300). Trụ và đầu cửa cỡ 150. Xà gồ là thép nhỏ (TopHat 64, hoặc Z150 mỏng).

**Desktop 3D không vẽ theo bảng giá:**
- Cột vẽ cố định 200×150. Kèo 200×250. Cột infill 200×320. Dầm đỡ 150×100. Trụ cửa PA 30. Xem `Modules/PLan3D/SmartQuote.Module.Plan3D/Elements/GlobalStatus.cs:62-90`.
- Desktop 3D **không vẽ xà gồ**. Không có đoạn vẽ girt hay purlin nào trong `Modules/PLan3D`.

**v2 3D hiện tại** (`structure3d.ts`):
- Cột và kèo vẽ cùng 150 (`FRAME_SECTION`).
- Xà gồ, trụ cửa và đầu cửa vẽ cùng 100 (`PURLIN_SECTION`).
- Đã có to/nhỏ, nhưng chênh lệch ít hơn thực tế (thực tế: 254 so với 64).

## 4. Đề xuất (đã duyệt, đã làm — §5)

| # | Việc | Ở đâu | Ghi chú |
|---|---|---|---|
| P1 | **Luật bước khung cho vách hông.** Cửa phải nằm gọn trong một bước, cách mỗi cột chính `(rộng cột + 225)` làm tròn lên bội 50 với cửa cuốn, `(+75)` với cửa khác. Ở đầu có vách hồi, cộng thêm `WallDepth`. `nearestLegalGuestOffset` sẽ đẩy cửa vào giữa bước gần nhất. Nếu không bước nào đủ chỗ thì từ chối và nói lý do. | `packages/core/src/domain/placementRules.ts` (+ `guest.ts`) | Code dùng chung core nên **trang dealer cũng đổi theo**. Không đụng BOM hay giá. |
| P2 | Kích thước cột lấy từ đâu. Guest chưa có lookup thật lúc kéo cửa, nên đề xuất dùng hằng số an toàn (rộng cột 100 → chừa 350 với cửa cuốn, 200 với cửa khác). Nếu có tiết diện thật thì dùng tiết diện thật. | core | Hằng số này ghi vào `KNOWN-DEVIATIONS.md` |
| P3 | **Sửa mặc định Guest cho khớp.** Garage 3000/3000 với cửa cuốn 2400 trên vách hông sẽ không đặt được. Hai hướng: (a) khi chuyển cửa sang vách hông thì tự giảm cỡ cửa, hoặc báo "cần bước ≥ 3100"; (b) đổi bước khung mặc định. Em đề xuất **(a)**, vì (b) làm đổi giá. | `guest.ts`, UI site | |
| P4 | **3D vẽ to/nhỏ rõ hơn.** Cột và kèo khoảng 200–250. Trụ và đầu cửa 150. Xà gồ 64–100. | `structure3d.ts` | Chỉ là hình. Không đụng hình học 2D hay BOM. |

Thứ tự đề xuất: P1 + P2 → P3 → P4. Mỗi bước có ảnh trước/sau.

## 5. Đã sửa (05/12)

### P1 — Luật bước khung vách hông (R13)

`packages/core/src/domain/placementRules.ts`:
- Hàm mới `bayColumnClearanceMm`, `isSideWall`, `sideWallRangesMm`, `sideWallNoBayReason`.
- `placeOpening` kiểm R13 **trước** R1: cửa trên vách hông phải nằm gọn trong một bước, cách cột chính 300 (cửa cuốn) / 150 (cửa khác), ở góc cộng thêm 100 (độ sâu vách hồi). Vi phạm → đề xuất tối đa 2 vị trí gọn trong bước gần nhất; không bước nào đủ → từ chối kèm lý do, ví dụ:
  > A 2400 mm roller door on the right wall has to fit between two frame posts, 300 mm clear of each. No bay here is wide enough: it needs a bay of 3100 mm at the end of the shed, or 3000 mm in the middle. …
- Có carry beam thì được vắt qua cột (giữ như desktop).
- `guest.ts` `nearestLegalGuestOffset` thử các vị trí được đề xuất.

### P2 — Rộng cột giả định

`ASSUMED_COLUMN_WIDTH_MM = 75` → chừa **300 / 150** (không phải 350 / 200 như đề xuất ban đầu). Lý do: bảng giá cho C15024–C25024 rộng 64–71 mm, 75 phủ hết; dùng 100 sẽ chặn oan cỡ phổ biến. C30024 (96 mm) thì thiếu 50 mm — ghi ở `KNOWN-DEVIATIONS.md` dòng 80.

### P3 — Guest tự giảm cỡ cửa

`apps/site/src/app/quote/designOps.ts` `setOpeningWall`: chuyển cửa sang vách hông mà không vừa → thử các cỡ nhỏ hơn (từ lớn xuống), vừa thì đổi và báo ở footer:
> The 3.0 × 2.1 m roller door is too wide for a bay on the right wall, so it is now 2.4 × 2.1 m.

Không cỡ nào vừa → giữ nguyên cửa và báo lý do R13 (cần bước bao nhiêu). `ControlAccordion.tsx` hiện thông báo qua `showDesignAlert`.

### P4 — 3D to/nhỏ rõ hơn (chỉ hình)

`packages/core/src/domain/structure3d.ts`: cột/kèo 150 → **200**, kèo sâu 180 → **250**; trụ/đầu/bậu cửa **150** (`OPENING_SECTION`); girt/purlin **75** (`GIRT_SECTION`). `PURLIN_SECTION = 100` giữ nguyên vì 2D dealer (đóng băng) và `infillPositions` dùng làm decrement. `KNOWN-DEVIATIONS.md` dòng 81.

### Ảnh trước / sau

| | Trước | Sau |
|---|---|---|
| Garage, Frame | ![](../../qa/door-frame-2026-12-05/after/frame.png) | ![](../../qa/door-bay-2026-12-05/after/frame.png) |
| Nhìn mặt trước | ![](../../qa/door-frame-2026-12-05/after/frame-front.png) | ![](../../qa/door-bay-2026-12-05/after/frame-front.png) |
| Nhìn hông | ![](../../qa/door-frame-2026-12-05/after/frame-side.png) | ![](../../qa/door-bay-2026-12-05/after/frame-side.png) |
| Cửa trước, Frame | ![](../../qa/door-frame-2026-12-05/after/door-front-frame.png) | ![](../../qa/door-bay-2026-12-05/after/door-front-frame.png) |
| Cửa cuốn sang vách phải | ![](../../qa/door-frame-2026-12-05/after/side-door-frame.png) — cột đâm qua cửa | ![](../../qa/door-bay-2026-12-05/after/garage-right-refused.png) — garage 3000/3000 bị từ chối, footer nói cần bước 3100 |
| Riding Arena, cửa vách hông | — | ![](../../qa/door-bay-2026-12-05/after/arena-side-door-frame.png) cửa nằm gọn giữa hai cột |
| Arena, nhìn chéo | — | ![](../../qa/door-bay-2026-12-05/after/arena-side-door-frame-angle.png) |
| Arena, Full | — | ![](../../qa/door-bay-2026-12-05/after/arena-side-door-solid.png) |

Script chụp: `qa/door-bay-2026-12-05/capture.mjs`.

### Kiểm tra

- `@sq/core` vitest: **1286 passed** (9 test cũ đặt cửa vắt qua cột được sửa kỳ vọng; không thêm file test).
- Typecheck core / site / viewer3d sạch; `pnpm build:inc` xong.
- Guest e2e (`playwright --project guest`): **5/5 passed**.
- Console: chỉ còn lỗi có sẵn (401 kiểm session, 503 Places bị stub, cảnh báo THREE).

### Hệ quả cần biết

- Bước khung Guest tối đa 4000 → cửa cuốn ≥ 3600 **luôn** bị từ chối trên vách hông (4000 − 2×300 = 3400).
- Garage mặc định 3000/3000 **không nhận cửa cuốn vách hông** nào (bước đầu/cuối cần rộng cửa + 700); PA door / cửa sổ vẫn đặt được.
- Code ở core nên **trang dealer cũng áp R13**. Góc luôn cộng 100, chưa phân biệt đầu hở của dealer.
- Không đụng BOM, giá, `ENGINE_VERSION`, hình học 2D, `bracingPlan.ts`.
