# 3D khung thép: mối nối cột – kèo – đỉnh mái phải khít

Người dùng chụp màn hình Guest 3D ở chế độ Frame (04/12) và thấy các mối nối khung không khớp. Ảnh cận cảnh trong `qa/frame-joints-2026-12-04/before/` xác nhận hai lỗi:

- **Đỉnh mái hở chữ V** ([5-ridge-top.png](../../qa/frame-joints-2026-12-04/before/5-ridge-top.png)). Hai kèo là hai khối hộp cắt vuông góc với trục, nên mặt trên hở một khe khoảng `2·90·sinθ`, còn mặt dưới thì lồng vào nhau.
- **Đầu cột lệch bậc** ([3-knee-left-top.png](../../qa/frame-joints-2026-12-04/before/3-knee-left-top.png)). Đầu kèo cắt vuông và nghiêng theo dốc mái, nên góc trên chìa ra ngoài mặt cột. Kèo dày 90 còn cột dày 150, nên đỉnh cột lộ một gờ 30 mm ở mỗi bên. Ngoài ra kèo còn đâm xuyên vào thân cột.

Đợt này làm cho khung khít như cột/kèo thép thật: **đầu kèo cắt đứng (plumb cut)**, **đầu cột cắt theo mặt dưới kèo**, và mọi thanh chạm mặt dưới kèo đúng chỗ.

Một coder, việc vừa.

## Ràng buộc (bắt buộc)

- **Không commit, không push.** Giữ line ending của từng file.
- **Phạm vi:** chỉ sửa
  - `packages/core/src/domain/structure3d.ts`
  - `packages/core/src/domain/openings3d.ts`, chỉ để thêm field vào `OpeningPart`
  - `packages/viewer3d/src/PartMesh.tsx`, cùng chỗ export trong `packages/viewer3d/src/index.ts` nếu cần
  - test có sẵn `packages/core/src/domain/__tests__/structure3d.test.ts`
- **Không đụng** `packages/core/src/lib/bom/**`, `lib/pricing/**`, `lib/estimating/**`, `ENGINE_VERSION`, mặt bằng 2D (`plan.ts`, `planPage.ts`, `elevation.ts`). BOM và 2D đang đóng băng. `bom/build.ts` chỉ import *type* `FrameRowLayout` từ `structure3d.ts` nên không bị ảnh hưởng; **đừng đổi type đó**.
- Không sửa `apps/client`, `apps/admin`, `apps/api`, contracts.
- **Dealer 3D đổi theo, và điều đó được chấp nhận.** Người dùng đã đồng ý ngày 04/12. Khung là core dùng chung, `DemoBuilding` trong `apps/client` dùng `AnyPart` của viewer3d nên tự đổi theo mà không phải sửa file. Pixel diff của dealer chỉ được nằm ở khung; tôn, mái và cửa phải y nguyên.
- Không đổi số đo: `FRAME_SECTION` 150, `RAFTER_DEPTH` 180 (đo vuông góc trục kèo), `FRAME_LINE`, vị trí cột, vị trí xà gồ (purlin) và girt.
- Không đọc hoặc in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`. Dùng `localhost`.
- Viết test mới: không. Chỉ **sửa các test có sẵn** bị vỡ vì đổi hình. Được thêm assertion vào đúng test đang sửa, theo mục D.

## Fact (đọc từ code ngày 04/12)

- **Kiểu part:** `StructurePart = OpeningPart` ([openings3d.ts:50-86](../../packages/core/src/domain/openings3d.ts)).
  - Shape chỉ có `box | cylinder | torus`.
  - Có `triangle` cho lăng trụ tam giác; viewer vẽ nó bằng `TrianglePart` + `extrudeGeometry` ([PartMesh.tsx:107-166](../../packages/viewer3d/src/PartMesh.tsx)).
  - `TrianglePart` tự đặt vật liệu riêng (metalness 0.35, roughness 0.5), **không** đi qua `finish` như `PartMesh`.
- **Cột** ([structure3d.ts:~990](../../packages/core/src/domain/structure3d.ts)): box `[150, colHeight, 150]` ở `x = FRAME_LINE + 75` (hoặc đối xứng), cao từ 0 đến `shed.height`. Bên cao của skillion cao `height + rise`.
- **Kèo gable** (`rafter-left` / `rafter-right`, ~1030):
  - box `[hypot(apexX − FRAME_LINE, rise), 180, 90]`, xoay `atan2(rise, leftDx)`;
  - tâm đặt ở `((FRAME_LINE + apexX)/2, (h + ridgeY)/2 − 90)`;
  - hai đầu cắt vuông.
  - Mặt trên chạy gần như trùng đường thẳng nối `(FRAME_LINE, h)` với `(span/2, ridgeY)`, lệch `90/cosθ − 90`, khoảng 1–2 mm.
- **Kèo skillion** (`rafter-single`, ~1060): mặt trên đi theo `h + rise·x/span`, từ frame line bên này sang frame line bên kia, hai đầu cắt vuông.
- **Knee brace / gusset** dùng `rafterUnderside(x) = h − 180 + min(x, span−x)·tanθ` (~985).
  - Công thức đo x từ 0 chứ không từ `FRAME_LINE`, và trừ 180 theo phương đứng thay vì `180/cosθ`.
  - Kết quả: đầu brace đâm lố vào trong kèo, gusset lệch.
- **Cột hồi** (`endWallColumnParts`, ~1215): đỉnh `= (h + min(x, span−x)·tanθ) − RAFTER_DEPTH − 20`.
  - Đỉnh bằng phẳng, hở 20 mm cộng phần chênh của mặt dưới kèo dốc.
- **Ai dùng các part này:** `Shed3D` và `DemoBuilding`, cả hai qua `AnyPart` / `PartMesh` / `TrianglePart`.
  - Các test kèo hiện đọc `size` và `rotation` ([structure3d.test.ts:720-745](../../packages/core/src/domain/__tests__/structure3d.test.ts)).
  - Test frame line đọc `position` và `size` của cột (~793).

## Thiết kế

### A. Part dạng "mặt cắt đùn" (outline)

Thêm vào `OpeningPart`:

```ts
/**
 * Mặt cắt đa giác trong mặt phẳng XY cục bộ của part (mm, tính từ `position`), xếp ngược chiều kim
 * đồng hồ, đùn dọc trục z cục bộ đúng `size[2]`, căn giữa. `size` vẫn là hộp bao để code đọc
 * bounding box không vỡ.
 */
outline?: readonly (readonly [number, number])[];
```

Viewer3d:
- Thêm `OutlinePart` vẽ `THREE.Shape` từ `outline`, rồi `extrudeGeometry({ depth: size[2], bevelEnabled: false })` dịch `−depth/2` theo z.
- Vật liệu **giống hệt `PartMesh` theo `finish`**. Tách phần chọn vật liệu của `PartMesh` thành một helper dùng chung; đừng chép số như `TrianglePart`.
- Có `castShadow` và `receiveShadow`.
- `AnyPart` chọn theo thứ tự: `triangle` → `TrianglePart`; `outline` → `OutlinePart`; còn lại → `PartMesh`.
- `TrianglePart` giữ nguyên, không di chuyển sang outline đợt này.

### B. Đường kèo dùng chung

Trong `structure3d.ts`, thêm hàm nội bộ:

```ts
function rafterLines(shed: DimensionedShed, roof: RoofGeometry): {
  top: (x: number) => number;        // mặt trên kèo tại x
  underside: (x: number) => number;  // = top(x) − RAFTER_DEPTH / cosθ
};
```

- **Gable:** `top` là đường thẳng qua `(FRAME_LINE, h)` và `(span/2, ridgeY)`, đối xứng qua `span/2`. Mặt trên giữ trong 2 mm so với hiện tại, nên xà gồ không cần dời.
- **Skillion:** `top(x) = h + rise·x/span`, đúng như hiện tại.
- `θ` là góc của chính đường `top`. Mặt dưới hạ `RAFTER_DEPTH / cosθ` theo phương đứng, để chiều dày đo **vuông góc trục** vẫn là 180.

`frameParts`, `kneeBraceParts`, `gussetPart`, `endWallColumnParts` **đều dùng hàm này**. Xoá công thức `rafterUnderside` cũ và công thức đỉnh cột hồi cũ.

### C. Hình mới của từng thanh

| Thanh | Outline (toạ độ thế giới, trừ `position` khi lưu) | Dày z |
|---|---|---|
| `rafter-left` | `(FL, top(FL))` → `(span/2, ridgeY)` → `(span/2, underside(span/2))` → `(FL, underside(FL))`. Đầu ở đỉnh là **đường đứng tại `span/2`**, đầu ngoài là đường đứng tại `FL`. | **150** (bằng cột, hết gờ 30 mm) |
| `rafter-right` | đối xứng qua `span/2` | 150 |
| `rafter-single` | từ `FL` đến `span − FL`, hai đầu đứng | 150 |
| `column` | `(xOut, 0)` → `(xIn, 0)` → `(xIn, underside(xIn))` → `(xOut, underside(xOut))`, đỉnh **cắt dốc theo mặt dưới kèo** | 150 |
| cột hồi (mullion) | cùng kiểu cột, đỉnh = `underside` của kèo hồi, **bỏ khe −20** | 150 |

- `FL` = `FRAME_LINE`. `xOut` / `xIn` là mặt ngoài / mặt trong của cột.
- Kết quả: mặt ngoài cột và đầu kèo nằm cùng mặt đứng `x = FL`. Hai kèo gặp nhau đúng ở mặt đứng `x = span/2`, không còn khe V.
- Hai thanh chỉ chạm mặt, **không chồng thể tích**, nên mặt trước của cột và kèo (cùng z ± 75) chỉ nằm cạnh nhau. Không có z-fight. Đây là lý do phải bỏ kiểu lồng box như hiện tại.
- Giữ `kind`, `color`, `finish`. `position` là tâm hộp bao. `size` là hộp bao `[rộng x, cao y, 150]`. Không còn `rotation` trên các thanh này.
- **Knee brace:** đầu trên ở `(endX, underside(endX))`. Đầu dưới giữ như cũ.
- **Gusset:** đỉnh tại `underside(innerX)`.
- Base plate không đổi.
- Carport đi cùng đường code với gable và skillion. Kiểm cả `gable_carport` và `skillion_carport`.

### D. Test có sẵn

- Sửa `meets the two gable rafters at the ridge, inside the walls` để đọc `outline` + `position`, và thêm assertion trong chính test đó:
  - **Đỉnh khép kín:** đầu đỉnh của mỗi kèo có hai điểm cùng x = `span/2` (±0.5).
  - **Chân kèo khít cột:** đầu ngoài có hai điểm cùng x = `FL` (±0.5).
  - **Đỉnh cột chạm mặt dưới kèo:** hai điểm trên của cột trùng `underside` tại cùng x (±0.5).
  - **Kèo không chui vào cột:** điểm dưới-ngoài của kèo có y ≥ điểm trên-ngoài của cột − 0.5.
- Các test khác vỡ chỉ vì đọc `size` hay `rotation` thì đổi sang hộp bao hoặc outline, **không nới tolerance** để cho qua.

## Kiểm tra

```
pnpm --filter @sq/core build
pnpm --filter @sq/core typecheck
pnpm --filter @sq/core exec vitest run src/domain/__tests__/structure3d.test.ts
pnpm --filter @sq/viewer3d build
pnpm --filter @sq/viewer3d typecheck
pnpm --filter @sq/viewer3d test
pnpm --filter @sq/site-app typecheck
pnpm --filter @sq/site-app build
pnpm test:e2e        # cần pnpm dev; Guest phải 5/5
cd packages/core && npx tsx scripts/golden.ts   # số liệu BOM/giá phải y nguyên
```

- `golden.ts` chạy **trước và sau** khi sửa, rồi `diff` hai output. Kỳ vọng không khác dòng nào. Nếu khác, nghĩa là đã lỡ chạm vào BOM: dừng lại.
- Chạy `pnpm --filter @sq/core test` đầy đủ nếu có `TEST_DATABASE_URL`. Không có thì ghi rõ là chưa chạy.

## Ảnh và report

Script chụp: `qa/frame-joints-2026-12-04/probe.mjs`. Script này đã chụp `before/` gồm 6 shot. Shot 2 và 6 đặt camera bên trong nhà nên không dùng được.

1. **Trước khi sửa code**, sửa script:
   - nhận `--label <dir>`;
   - đặt lại camera của shot 2 và 6 nhìn từ ngoài, khoảng 30° từ trên xuống, mỗi mối nối chiếm ít nhất ¼ khung hình;
   - thêm `7-eave-front` (mối cột – kèo ở khung đầu hồi, nhìn chéo);
   - thêm `8-mullion` (đỉnh cột hồi chạm kèo hồi);
   - thêm `9-skillion-eave` (đổi Structure sang skillion trong setup, hoặc một lần chạy riêng).
   - Chạy `--label before` để có đủ ảnh trước. Ghi trong report vì sao script in `problems 5`.
2. Sửa xong thì chạy `--label after`.
3. Dealer: chụp 3D mặc định trước và sau (`dealer-before.png` / `dealer-after.png`), đo pixel diff, và khoanh vùng khác để chứng minh chỉ khung đổi.

**Report:** `docs/reports/2026-12-04-frame-joints.md`, gồm:
- lỗi và nguyên nhân, có file:line;
- hình mới của từng thanh (bảng C) với file:line cuối;
- ảnh `before` | `after` đặt cạnh nhau cho mọi shot;
- pixel diff của dealer và nó nằm ở đâu;
- diff `golden.ts` (phải rỗng);
- output các lệnh kiểm tra;
- việc chưa làm.

Thêm một dòng vào `docs/smartquote-quote-editor-reference.md` ở phần 3D khung: kèo cắt đứng ở đỉnh và ở chân, cột cắt theo mặt dưới kèo, kèo dày bằng cột (150).

## Không làm đợt này

- **Giằng chéo tường** (`bracingParts`): nằm trong khe 100 mm giữa tôn và cột, nên ở chế độ Frame trông như treo lơ lửng. Khe đó để dành cho girt theo yêu cầu khách ngày 02/12, nên giằng sẽ được xử lý cùng girt sau.
- Xà gồ, girt, mái, máng xối, và hình học gân tôn.
