# 3D giằng chéo: bám đúng kèo mới (mặt dưới kèo, dưới xà gồ, trong khung)

Đợt trước ([2026-12-04-frame-joints](2026-12-04-frame-joints.md), commit `dc969c1`) đã dồn mọi thanh chạm kèo về một hàm `rafterLines(shed, roof)`. Chỉ còn **giằng chéo** (`bracingParts`) dùng công thức mái cũ. Report đợt trước ghi việc này ở mục "Chưa làm".

Đợt này sửa giằng **đầu hồi** và giằng **mái** cho khớp kèo mới. Giằng **tường bên** vẫn để ngoài phạm vi (xem mục cuối).

Một coder, việc nhỏ–vừa.

## Ràng buộc (bắt buộc)

- **Không commit, không push.** Giữ line ending của từng file (`structure3d.ts` và test là CRLF, `docs/smartquote-quote-editor-reference.md` là LF).
- **Phạm vi:** chỉ sửa
  - `packages/core/src/domain/structure3d.ts`
  - test có sẵn `packages/core/src/domain/__tests__/structure3d.test.ts`
  - script QA trong `qa/bracing-2026-12-04/` (tạo mới)
  - report `docs/reports/2026-12-04-bracing.md` và một dòng trong `docs/smartquote-quote-editor-reference.md`
- **Không đụng** `domain/bracingPlan.ts`: giằng ô nào do luật khách 02/12 quyết định, đợt này chỉ đổi *hình*. Cũng không đụng `lib/bom/**`, `lib/pricing/**`, `lib/estimating/**`, `ENGINE_VERSION`, mặt bằng 2D. Viewer3d không cần sửa.
- Không sửa `apps/client`, `apps/admin`, `apps/api`, contracts. Dealer 3D đổi theo vì dùng chung core, và điều đó được chấp nhận (chỉ phần khung).
- Không đổi số đo: strap 60 × 8 mm, màu `BRACING_COLOR`, `lowY` 200, vị trí cột, kèo, xà gồ, girt. Refactor xà gồ ở mục B **không được đổi một con số nào**.
- Không đọc hoặc in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`. Dùng `localhost`.
- Test là opt-in: không tạo file test mới. Chỉ thêm **đúng một** `it` ghi ở mục D vào `describe('structureParts')` có sẵn, và sửa test nào vỡ.

## Fact (đọc code và chạy probe ngày 04/12)

Probe: `structureParts` cho `TEST_SHED` với span 9000, dài 6000 (gable, pitch 10°, eave 4200, 4 hàng xà gồ). Đầu mút strap được tính từ `position ± size[0]/2 · d`.

- **`bracingParts`** ở [structure3d.ts:1377](../../packages/core/src/domain/structure3d.ts). Gọi duy nhất từ `structureParts` (:1613). Không test nào kiểm kind `brace-end-*` / `brace-roof-*`.
- **Đầu hồi không phải chữ X.** Helper `straps(kind, a, b)` (:1388) vẽ thanh thứ hai là `[a.x, a.y, b.z] → [b.x, b.y, a.z]`: nó đảo **z**. Ở đầu hồi `a.z == b.z`, nên `-b` trùng khít `-a`. Probe: `brace-end-front-a` và `-b` cùng là `(85, 200) → (2948, 4015)`. Mỗi đầu hồi chỉ có **một** thanh chéo, vẽ hai lần.
- **Đỉnh giằng đầu hồi thấp hơn kèo.** `topAt` (:1414) = `h + min(x, span−x)·tanθ − 180 − 20`, và cả hai đầu lấy `min(topAt(x0), topAt(x1))`. Probe: ở x = 2948 đỉnh là 4015, còn `rafterLines.underside(2948)` ≈ 4527, tức hở khoảng **510 mm** dưới kèo.
- **Giằng đầu hồi bắt đầu ngoài cột góc.** Ô đầu hồi lấy biên `0` và `span` (`bracingPlan.ts:184`), nên `x0 = 0 + 85 = 85`. Cột góc nằm ở x 150–300 (tâm `FRAME_LINE + 75`). Cột hồi (mullion) rộng `FRAME_SECTION`, tâm tại x của nó.
- **Giằng đầu hồi nằm ở z = `midGap` = 100**, trong khe 50–150 giữa tôn và khung, giống giằng tường bên. Khung đầu hồi ở z 150–300 (`zFront = FRAME_LINE + 75`, :1254).
- **Giằng mái đâm ra ngoài khung.**
  - z: `z0 = lines[bay] + 85`, mà `lines[0] = 0`, nên bay đầu bắt đầu ở z = 85 (bay cuối dừng ở `length − 85`). Kèo đầu hồi chiếm z 150–300, nên strap chìa ra ngoài mặt ngoài kèo đầu hồi 65 mm.
  - x: `x0 = cell.fromMm + 60`, nên ô sát mái hiên bắt đầu ở x = 60, còn kèo bắt đầu ở `FRAME_LINE` = 150.
- **Cao độ giằng mái lệch chút so với xà gồ.** `yAt` (:1438) = đường mái cũ (`h + min(x, span−x)·tanθ`) trừ `drop` = 160. Xà gồ dùng đường khác (`eaveY + (ridgeY − eaveY)·t`, :1478). Probe: strap nằm dưới mặt dưới xà gồ từ 10 đến 40 mm, tùy chỗ. Nó không chạm xà gồ nào, nhưng vẫn ở trong chiều sâu kèo.
- **Kèo và xà gồ (để biết, không sửa):** mặt dưới xà gồ ở đỉnh mái là `ridgeY − 120`, còn mặt trên kèo là `ridgeY`. Xà gồ đang lún khoảng 100 mm vào chiều sâu kèo. Vì vậy "nằm trên kèo, dưới xà gồ" trong hình hiện tại nghĩa là **sát mặt dưới xà gồ**.
- **`braceBar` (để biết, không sửa):** theo thứ tự Euler `XYZ` của three, trục x của thanh là `(cosβ, sinα·sinβ, −cosα·sinβ)`. Thành phần z bị đảo dấu so với `to − from`. Khi `dz = 0` (đầu hồi, knee brace) thì không ảnh hưởng. Khi `dz ≠ 0` (mái, tường bên), thanh `-a` vẽ đúng đường của `-b` và ngược lại; cặp X đối xứng nên hình không đổi. Test ở mục D chỉ kiểm điều không đổi khi lật z.
- **`rafterLines`** (:965): gable `top(x) = h + (min(x, span−x) − FRAME_LINE)·slope`; skillion `top(x) = h + x·rise/span`; `underside = top − 180·hypot(1, slope)`.
- **Xà gồ skillion** (:1510): tâm ở `h + rise·x/span − 70`, tức mặt dưới bằng `top(x) − 120`.
- Tên biến `lines` trong `bracingParts` đang là **vị trí bay** (`positionsFromWidths`, :1400 và :1430), dễ nhầm với `rafterLines`.

## Việc làm

### A. Giằng đầu hồi: chữ X thật, đỉnh chạm mặt dưới kèo, hai đầu trong cột

Trong vòng `// Gable ends.`:

1. Bỏ `topAt` và `tanPitch`, nếu không còn chỗ nào dùng. Lấy `const rafter = rafterLines(shed, roof)` một lần ở đầu hàm, và bỏ `void roof`.
2. Mép ô theo mặt cột:
   - `left = cell.fromMm <= 0 ? FRAME_LINE + FRAME_SECTION : cell.fromMm + FRAME_SECTION / 2`;
   - `right = cell.toMm >= shed.span ? shed.span − FRAME_LINE − FRAME_SECTION : cell.toMm − FRAME_SECTION / 2`;
   - `x0 = left + 10`, `x1 = right − 10`. Giữ điều kiện bỏ qua `x1 − x0 < 200`.
3. Hai thanh **vẽ thẳng bằng `braceBar`**, không qua `straps` (vì `straps` đảo z):
   - `brace-end-${wall}-a`: `(x0, lowY, z) → (x1, rafter.underside(x1) − 40, z)`;
   - `brace-end-${wall}-b`: `(x1, lowY, z) → (x0, rafter.underside(x0) − 40, z)`.
   - Khoảng hở 40 mm để mép strap rộng 60 không cắt vào kèo. Đặt nó thành một hằng cục bộ có tên, ví dụ `BRACE_UNDER_RAFTER = 40`.
4. z giữ nguyên `midGap`. Kind giữ nguyên `brace-end-front-a/-b` và `brace-end-back-a/-b`.

### B. Giằng mái: sát mặt dưới xà gồ, không ra ngoài kèo đầu hồi và mái hiên

1. **Một nguồn cho mặt dưới xà gồ.** Thêm hàm export `purlinUnderside(shed, roof): (x: number) => number` ngay trên `purlinAndGirtParts`:
   - gable: `eaveY + (roof.ridgeY − eaveY)·max(0, t) − ROOF_SHEET / 2 − PURLIN_SECTION`, với `eaveY = h − roof.eaveDrop` và `t = (min(x, span−x) − FRAME_LINE) / (span/2 − FRAME_LINE)`;
   - skillion: `h + skillionRiseMm(shed)·x/span − ROOF_SHEET / 2 − PURLIN_SECTION`.
   - Sửa `purlinAndGirtParts` để tâm xà gồ là `purlinUnderside(x) + PURLIN_SECTION / 2`. Số phải giống hệt trước. Test hiện có cùng `golden.ts` là chốt chặn.
   - Một cảnh báo: vòng gable hiện tính `t` từ `dx` (hàng bên trái) rồi dùng cùng `y` cho `x = span − dx`. Hàm mới tính theo `min(x, span−x)` nên kết quả bằng nhau. Kiểm lại hàng ở nóc (`x = span/2`).
2. Trong vòng `// Roof plane.`:
   - đổi tên mảng vị trí bay thành `bayLines` (cả ở vòng tường bên, chỉ đổi tên);
   - z: `zAt = (line) => clamp(line, FRAME_LINE + FRAME_SECTION/2, length − FRAME_LINE − FRAME_SECTION/2)`, rồi `z0 = zAt(bayLines[bay] ?? 0) + clear`, `z1 = zAt(bayLines[bay+1] ?? length) − clear`. Như vậy bay đầu bắt đầu ở z = 310, cách mặt trong kèo đầu hồi 10 mm. Bay giữa không đổi.
   - x: `x0 = cell.fromMm <= 0 ? FRAME_LINE + FRAME_SECTION/2 : cell.fromMm + 60`, và đối xứng cho `x1`. Đầu sát mái hiên nằm trên tâm cột; đầu ở nóc hoặc cột hồi giữ ±60 như cũ;
   - y: `yAt = (x) => purlinUnderside(x) − 6`. Đó là nửa bề dày strap (4) cộng 2 mm hở. Bỏ `drop`.
   - Vẫn vẽ qua `straps` (đảo z là đúng cho mặt mái). Kind giữ nguyên.
3. Skillion và carport không cần nhánh riêng: `rafterLines`, `purlinUnderside` và ô mái đã xử lý cả hai.

### C. Không làm

- Không đổi giằng tường bên (`brace-side-*`), kể cả `z0 = 0 + 85` ở bay đầu (xem "Ngoài phạm vi").
- Không sửa `braceBar` hay `straps`, ngoài việc đầu hồi không gọi `straps` nữa.

### D. Test (chỉ thêm một `it`, trong `describe('structureParts')`)

`it('lays the wind bracing on the frame: gable X under the rafter, roof X under the purlins')`:

- Dựng `shed({ span: 9000, length: 6000 })` với `frameRows: { purlinRows: 4, purlinSpanMm: 900, girtRows: 3, girtSpanMm: 1200 }`. Làm lại với `structureType: 'skillion'`.
- Helper cục bộ trong `it`: `ends(part)` trả hai điểm `position ± size[0]/2 · (cosβ, sinα·sinβ, −cosα·sinβ)` với `[α, β] = part.rotation`.
- Gọi `R = rafterLines(s, roofGeometry(s))` và `P = purlinUnderside(s, roofGeometry(s))`. Kiểm:
  1. `brace-end-front-a` và `-b` **khác nhau**: đầu cao của `-a` ở `x1`, đầu cao của `-b` ở `x0` (±0.5), và hai x đó khác nhau quá 200.
  2. Mọi `brace-end-*`: đầu thấp có `y = 200`, đầu cao có `y = R.underside(x) − 40` (±0.5); `FRAME_LINE + FRAME_SECTION < x < span − FRAME_LINE − FRAME_SECTION`.
  3. Mọi `brace-roof-*`: mỗi đầu có `y = P(x) − 6` (±0.5), `y < R.top(x)`, `y > R.underside(x)`; `FRAME_LINE ≤ x ≤ span − FRAME_LINE`; `FRAME_LINE + FRAME_SECTION ≤ z ≤ length − FRAME_LINE − FRAME_SECTION`.
- Import thêm `purlinUnderside`. Không thêm `it` nào khác.

## Kiểm tra (theo thứ tự)

1. Trước khi sửa:
   - chạy golden: `cd packages/core && npx tsx scripts/golden.ts > ../../qa/bracing-2026-12-04/golden-before.txt`;
   - chụp ảnh `before` (mục "Ảnh và report").
2. Sửa A và B. Sau đó:
   - `pnpm --filter @sq/core typecheck`;
   - `pnpm --filter @sq/core exec vitest run src/domain/__tests__/structure3d.test.ts`.
3. Thêm test D, chạy lại file test đó, rồi `pnpm --filter @sq/core test`.
4. `pnpm --filter @sq/core build` (apps đọc `dist`). Viewer3d không đổi, không cần build lại.
5. Golden sau, rồi `diff golden-before.txt golden-after.txt`: chỉ được khác dòng PID của `ExperimentalWarning`.
6. Chụp ảnh `after`, rồi `pnpm --filter @sq/site-app typecheck`.
7. `pnpm test:e2e` (cần `pnpm dev` đang chạy): Guest phải 5/5. Nếu dealer đỏ vì hết ghế licence, ghi lại đúng lỗi, đừng sửa.

## Ảnh và report

- Tạo `qa/bracing-2026-12-04/probe.mjs` bằng cách chép `qa/frame-joints-2026-12-04/probe.mjs` (cùng luồng Guest, `--label before|after`, `QA_LEN` / `QA_H`, chế độ **Frame**, hook `window.__sqQaCamera(pos, target)` tính bằng mét). Đổi danh sách shot thành:
  1. `1-gable-front`: nhìn thẳng đầu hồi trước, thấy cả hai thanh chéo và kèo;
  2. `2-gable-top-corner`: cận đầu cao của giằng đầu hồi dưới kèo;
  3. `3-gable-low-corner`: cận chân giằng cạnh cột góc;
  4. `4-roof-above`: từ trên xuống bay đầu (khung không mái), thấy chữ X giữa các kèo;
  5. `5-roof-eave-end`: cận góc mái hiên / kèo đầu hồi, nơi strap từng chìa ra;
  6. `6-roof-under-purlin`: nhìn ngang mái, thấy strap sát dưới xà gồ;
  7. `7-skillion-gable`: bấm chip Roof → skillion, nhìn đầu hồi.
- Ảnh vào `qa/bracing-2026-12-04/{before,after}/`.
- Dealer: chạy `qa/frame-joints-2026-12-04/capture-dealer.mjs` (chép sang thư mục mới nếu phải đổi đường dẫn) trước và sau. Báo pixel diff thật. Nếu bằng 0 vì giằng bị tôn che, ghi đúng như vậy.
- Report `docs/reports/2026-12-04-bracing.md`, theo khuôn [2026-12-04-frame-joints](../reports/2026-12-04-frame-joints.md):
  - bảng "Trước | Nay | Ở đâu" có file:line;
  - bảng ảnh trước/sau;
  - dealer;
  - golden;
  - lệnh test và kết quả;
  - "Chưa làm / còn hụt".
- Thêm một dòng "**Giằng chéo (04/12):** …" vào cuối mục 12.6f của `docs/smartquote-quote-editor-reference.md`, ngay dưới dòng "Mối nối khung (04/12)". Ghi ba ý: đầu hồi là chữ X tới mặt dưới kèo − 40; mái nằm sát dưới xà gồ, trong kèo đầu hồi; tường bên chưa đổi.

## Ngoài phạm vi

- **Giằng tường bên** (`brace-side-*`): nằm trong khe 100 mm giữa tôn và cột. Khe đó để dành cho girt theo yêu cầu khách ngày 02/12, nên phần này làm chung với girt.
- **Xà gồ lún vào chiều sâu kèo** khoảng 100 mm. Đây là cao độ xà gồ / tôn mái, ghi lại để làm đợt khác.
- **Dấu z trong `braceBar`**: hình không đổi vì cặp X đối xứng. Sửa thì phải sửa luôn test so công thức của nó, nên để đợt khác.
