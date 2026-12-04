# Guest 3D — tôn vách có sóng thật (geometry), chọn loại tôn (mặc định Trimdek), zoom gần 1.5 m

Trang: Guest `/quote` (`apps/site`, http://localhost:3063/quote). Khách gửi 5 ảnh mẫu tôn vách 3D
(`qa/guest-sheeting-3d-2026-12-03/reference/7.png, 8.webp, 9.webp, 10.webp, 11.png`) và muốn 3D Guest giống vậy:
nhìn thẳng, từ dưới lên, từ trên xuống, cận cảnh, góc nhọn, **bề ngang từng sóng tôn đúng**.
Một coder, làm tuần tự A → B → C → D. **Dealer (`apps/client`) giữ nguyên 100%.**

## Ràng buộc (bắt buộc)

- **Không commit, không push.** Mọi thay đổi để trong working tree.
- File đang dùng **CRLF**: giữ CRLF, không đổi line ending cả file. File mới cũng viết CRLF.
- **Chỉ Guest.** Mọi thay đổi trong `@sq/viewer3d` nằm sau prop mới, mặc định TẮT. Dealer không truyền prop nên
  hình dealer y như cũ (chụp kiểm ở mục E). Không sửa `apps/client`, `apps/admin`.
- `apps/api`: **không sửa code**. Chỉ chạy typecheck/test để chứng minh field mới (optional) không làm hỏng gì.
- **Không đụng**: `packages/core/src/lib/bom/**`, pricing, `ENGINE_VERSION`, geometry 2D trong core (đang đóng băng),
  `structure3d.ts`, `walls.ts`, `sheetProfile.ts` (chỉ đọc), mái (roof giữ texture như cũ).
- Không đọc/in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`.
- Dùng `localhost`, không dùng `127.0.0.1`. Places Guest luôn bật (script chụp đã stub route, không tắt env).
- Apps đọc package từ `dist`: sau khi sửa `@sq/viewer3d` / `@sq/core` / `@sq/contracts` phải build lại
  (`pnpm --filter @sq/viewer3d build`, `pnpm build:inc`, `pnpm --filter @sq/contracts build`) hoặc đang chạy `pnpm dev`, rồi mới chụp.
- Test là opt-in: **không bắt buộc viết test mới**. Sửa test cũ nếu nó vỡ vì field mới. Tự kiểm bằng lệnh ở mục "Kiểm tra".

## Đo đạc đã làm (fact, 03/12)

| | Mẫu khách | 3D Guest hiện tại |
|---|---|---|
| Bước sóng (crest → crest) | **≈ 196 mm** (FFT trên ảnh 7.png: chu kỳ 26.7 px, tường 9 m = 1225 px) | **≈ 77 mm** (Guest mặc định `Corro`, `defaults.ts:123`) |
| Mặt cắt 1 bước | ~65 % mặt phẳng sáng (pan), dải tối 15–20 % bước (30–40 mm) ở **một bên** gân | gradient đối xứng |
| Hình học | gân thật: mép trên tường là răng cưa/hình thang; mặt trong thấy gân; nhìn góc nhọn gân thành vệt đậm | phẳng: texture + bumpMap trên tấm dày 50 mm (`Shed3D.tsx:345-360`), cận cảnh như sơn vẽ, mép trên thẳng |
| Tương phản nhìn thẳng | thấp (±3 %) | ±26 % (`useSheetingTexture.ts`, `RIB_STOPS`) |

Ảnh hiện tại: `qa/guest-sheeting-3d-2026-12-03/current/` (chụp bằng `capture.mjs` của thư mục đó).

**Trimdek:** 190.5 mm/bước (`sheetProfile.ts`: 762 mm cover / 4 gân) ≈ 196 mm của mẫu → khớp nhất.
Sách giá (`material_sheeting`) **chỉ có Corro, Lo-Rib, TL-5, không có Trimdek**; desktop (`smq-code-smartquote`)
grep "trimdek" trong `*.cs` = 0 kết quả. Điều đó **không chặn** việc này vì thiết kế Guest **không được định giá ở đâu**:
`configFromGuestDesign` chỉ được gọi ở `Stage.tsx` (vẽ 3D), `designOps.ts` và `apps/api/src/lib/guestAssistant.ts:291`
(lấy chiều dài tường). Loại tôn Guest là **mong muốn ghi lại cho estimator**, giống `slab`/`kneeBrace`
(`packages/contracts/src/guest.ts:102-105`). Không thêm Trimdek vào BOM/pricing.

## A. Chọn loại tôn vách trên Guest (mặc định Trimdek)

1. `packages/contracts/src/guest.ts`: thêm `guestWallProfileSchema = z.enum(['trimdek', 'corro', 'lo-rib', 'tl-5'])`
   và trong `guestBuildingSpecSchema` (dòng ~94-108): `wallProfile: guestWallProfileSchema.optional()` kèm comment
   "Recorded for the estimator and drawn in 3D; never priced (the book has no Trimdek)". **Optional** để draft/request cũ
   (`design_json` đã lưu, localStorage) vẫn parse. Export type `GuestWallProfile`.
2. `packages/core/src/domain/guest.ts`:
   - `GuestBuildingSpec` (dòng ~78) thêm `wallProfile?: GuestWallProfile` (type tự khai báo trong core hoặc dùng chuỗi
     cùng 4 giá trị — core không import contracts nếu hiện tại chưa import; theo cách file đang làm với `GuestCladding`).
   - `guestDesignFromType` (dòng ~325): `wallProfile: 'trimdek'`.
   - `upgradeGuestDesign` (dòng ~671 và ~704): giữ giá trị nếu thuộc 4 giá trị, ngược lại `'trimdek'`.
   - `configFromGuestDesign` (dòng 583): thêm `wallProfile: PROFILE_NAME[building.wallProfile ?? 'trimdek']` với
     `PROFILE_NAME = { trimdek: 'Trimdek', corro: 'Corro', 'lo-rib': 'Lo-Rib', 'tl-5': 'TL-5' }`. `roofProfile` giữ của preset.
3. `apps/site/src/app/quote/components/ControlAccordion.tsx`: cạnh nhóm chip "cladding" (dòng ~238, `name="g-cladding"`)
   thêm nhóm chip **"Wall sheeting"** cùng component/kiểu chip, id `g-wall-profile`, 4 lựa chọn theo thứ tự:
   `Trimdek` · `Corrugated` · `Lo-Rib` · `TL-5`. Dưới nhóm một dòng hint nhỏ (class hint đang dùng trong panel):
   "Drawn for the look — your dealer confirms the profile they supply." Ghi vào store qua `setBuilding({ wallProfile })`.
4. `apps/site/src/app/quote/summary.ts` (`summaryRows`, dòng 116): thêm "Wall sheeting: <tên>" vào hàng building/cladding
   (theo định dạng hàng hiện có). `SendPanel.tsx:149` dùng chung `summaryRows` nên phần gửi đi tự có.
5. Không thêm op cho trợ lý AI (`apps/api/src/lib/ai/schemas.ts`) — ghi vào report là việc để sau.

**Kiểm A:** đổi 4 chip → 3D đổi bước sóng ngay; F5 vẫn giữ lựa chọn; design cũ trong localStorage không có field →
hiện Trimdek, không lỗi console. `pnpm --filter @sq/api typecheck` + `pnpm --filter @sq/api test` (cần `TEST_DATABASE_URL`) xanh.

## B. Gân tôn thật bằng geometry (viewer3d, chỉ khi bật prop)

**Prop:** `ShedViewer` và `Shed3D` thêm `ribbedWalls?: boolean` (mặc định `false`). Guest `Stage.tsx` (dòng ~298) truyền `ribbedWalls`.
Khi `false`: code cũ chạy y nguyên (extrude 50 mm + texture). Không đổi chữ ký export nào khác.

**File mới `packages/viewer3d/src/ribSection.ts`** (thuần, không React):

```ts
export type RibAxis = 'x' | 'y';            // x = gân dọc (cladding vertical), y = gân ngang (horizontal)
export interface RibSection {
  pitchMm: number;
  depthMm: number;                          // độ cao gân
  shape: 'trapezoid' | 'sine';
  /** Điểm gãy trong 1 bước, u ∈ [0, pitch): [u, depth 0..depthMm]. Trapezoid: pan → flank lên → crest → flank xuống. */
  points: Array<[number, number]>;
}
export function ribSection(profile: string): RibSection;
export function ribDepthAt(section: RibSection, u: number): number;   // u bất kỳ (mm), tuần hoàn theo pitch
export interface RibQuad { a: [number, number]; b: [number, number]; c: [number, number]; d: [number, number] } // (u, v) mm trong mặt tường
export function ribQuads(outline: Array<[number, number]>, holes: Array<{ u: number; v: number; w: number; h: number }>,
                         section: RibSection, axis: RibAxis): RibQuad[];
export function ribGeometry(outline, holes, section, axis): THREE.BufferGeometry; // có thể để trong file khác nếu muốn ribSection.ts không import three
```

Số liệu mặt cắt (**tỷ lệ vẽ, không phải số catalogue** — bước sóng lấy từ `sheetRibProfile(profile).pitchMm`, crest = `ribWidthMm`):

| Profile | Shape | Depth | Flank (mỗi bên) | Ghi chú |
|---|---|---|---|---|
| Trimdek | trapezoid | 29 mm | 0.55 × depth | pan ≈ 60 % bước — gần mẫu (~65 %) |
| Lo-Rib | trapezoid | 27 mm | 0.55 × depth | |
| TL-5 | trapezoid | 24 mm | 0.55 × depth | |
| Corro | sine | 16 mm | — | `depth/2·(1−cos 2πu/P)`, 12 mẫu/bước |
| không rõ | như Trimdek | | | khớp `FALLBACK_RIB_PROFILE` |

Thêm 1 dòng vào `docs/KNOWN-DEVIATIONS.md` (cạnh dòng 74 về gân): độ sâu/flank là tỷ lệ vẽ, chưa đối chiếu catalogue, chỉ ảnh hưởng hình.

**Thuật toán `ribQuads` (strip mesher)** — outline là đa giác **lồi** (tường chữ nhật; gable tam giác; skillion tam giác vuông),
lỗ là chữ nhật thẳng trục:
1. Trục profile `p` = u nếu axis `x`, = v nếu axis `y`; trục chéo `q` là trục còn lại.
2. Tập điểm cắt dọc `p`: mọi điểm gãy của mặt cắt lặp theo pitch (Corro: 12 mẫu/bước) ∪ cạnh lỗ ∪ đỉnh outline, trong [pMin, pMax], sắp xếp, bỏ trùng (<0.01 mm).
3. Với mỗi dải [p0, p1]: khoảng `[lo(p), hi(p)]` của outline theo `q` tuyến tính trong dải (không đỉnh nào nằm trong dải).
   Lỗ hoặc phủ hết dải hoặc không chạm (vì cạnh lỗ là điểm cắt) → trừ các khoảng `q` hằng của lỗ.
   Mỗi đoạn còn lại = 1 quad 4 góc (p0,qa0),(p0,qb0),(p1,qb1),(p1,qa1). Bỏ quad có diện tích < 1 mm².
4. z mỗi đỉnh = `ribDepthAt(section, p)` (trapezoid: tuyến tính trong dải vì điểm gãy là điểm cắt).

**Quy ước chiều (phải tự kiểm, đừng tin mù):** mặt ngoài tấm 50 mm hiện tại nằm ở local z = 0 (front wall ở z=0, nhà nằm phía +z).
Crest (đỉnh gân) đặt ở mặt ngoài, pan lùi vào trong `depthMm`. Kiểm bằng ảnh: từ camera bên ngoài gân phải **nhô về phía camera**,
mép trên tường nhìn từ trên thấy răng cưa. Nếu ngược, đảo dấu z — ghi vào report.

**Normals:** trapezoid → flat normal mỗi quad (không chia đỉnh giữa các mặt); Corro → normal giải tích từ đạo hàm
`(−dz/dp, 0, 1)` chuẩn hoá theo trục p (để mặt sóng mịn). Material `side: DoubleSide` (mặt trong thấy gân như ảnh 9/10).

**Áp vào `Shed3D.tsx`** khi `ribbedWalls`:
- 4 tường (dòng ~337-365): thay `<extrudeGeometry>` bằng `ribGeometry(outline chữ nhật wall.width × wall.height, wall.holes, section, axis)`;
  material giữ color/roughness/metalness/envMap, **bỏ `map`/`bumpMap`**. `section = ribSection(config.wallProfile)`, memo theo wall + profile.
- Gable (`gable-end-*`, part có `triangle`, vẽ ở `PartMesh.tsx` `TrianglePart`): khi `ribbedWalls`, vẽ bằng ribGeometry với outline tam giác
  (cân: (0,0),(base,0),(base/2,rise); vuông: theo `rightAngle`/`corner` như `PartMesh.tsx:131`) để sóng liên tục từ tường lên đỉnh hồi.
  Chuyển cờ qua prop của `AnyPart`/`PartMesh` (mặc định false); part khác giữ nguyên.
- `axis`: `'x'`. Nếu config có option `horizontal_cladding` phủ **cả** chiều cao tường đó (Guest luôn vậy: `claddingOptions`, `guest.ts:564`)
  → tường đó (và gable cùng đầu) dùng `axis 'y'` và **không vẽ hộp option `horizontal_cladding`** (`Shed3D.tsx:160`) của tường đó.
  Option cao một phần (chỉ dealer có) → giữ đường cũ.
- Mái, sheet part `roof-*`, phụ kiện cửa: giữ nguyên. `wallTexture` vẫn tạo (part khác còn dùng).
- Hiệu năng: tường 9 m Corro ≈ 1 400 dải — vẫn nhỏ. Ghi số tam giác tổng của scene trước/sau vào report (`renderer.info.render.triangles` qua JS).

## C. Zoom gần 1.5 m, camera không xuống dưới đất (Guest)

`ShedViewer.tsx` thêm prop `closeZoom?: boolean` (mặc định false). Khi bật:
- `minDistance = 1.5` (m) thay `Math.max(4, frame.extent * 0.35)` (dòng 391); bật `zoomToCursor` của OrbitControls để zoom vào
  chỗ con trỏ chỉ (không thì 1.5 m quanh tâm nhà là ở **trong** nhà).
- Camera `near` (dòng 318, đang 0.5) → 0.05 khi `closeZoom` để cận 1.5 m không cắt mất tường.
- Giữ `maxPolarAngle` hiện có; thêm chặn: trong `onChange` của controls, `target.y ≥ 0` và `camera.position.y ≥ 0.3` (m). Không nhìn từ dưới đất.
- Reset view / Elevations của toolbar vẫn về đúng khung cũ.
Guest `Stage.tsx` truyền `closeZoom`. Dealer không đổi.

## D. Ảnh trước/sau (bắt buộc) — chụp TRƯỚC khi sửa

Script có sẵn: `qa/guest-sheeting-3d-2026-12-03/capture.mjs` (Garage, Ballarat, span 9 m, 1440×900, camera cố định qua `window.__sqQaCamera`).
- `node qa/guest-sheeting-3d-2026-12-03/capture.mjs --label before` **trước khi sửa** (ảnh `current/` của tôi chỉ để tham khảo).
- Sau khi sửa: `--label after`, và thêm vào script (giữ 6 shot cũ, chỉ thêm, không đổi camera cũ):
  `7-closeup-1m5` (zoom gần tối đa vào góc tường), `8-from-below` (camera thấp `[10.6,0.35,-1.6]` nhìn lên mép mái),
  `9-horizontal-cladding` (chọn cladding Horizontal, camera như shot 3), `10-corro` / `11-lo-rib` / `12-tl-5` (đổi chip, camera như shot 2).
  Với `before`, các shot mới chụp được thì chụp, không có control thì bỏ qua (ghi "n/a").
- Dealer: chụp 1 ảnh 3D dealer trước và sau (`apps/client`, quote bất kỳ, camera mặc định) → `qa/guest-sheeting-3d-2026-12-03/dealer-{before,after}.png`
  để chứng minh dealer không đổi (pixel diff ≈ 0, ghi số).

## E. Kiểm tra (chạy, dán output tóm tắt vào report)

```
pnpm --filter @sq/contracts build
pnpm build:inc
pnpm --filter @sq/viewer3d build
pnpm --filter @sq/viewer3d typecheck
pnpm --filter @sq/viewer3d test
pnpm --filter @sq/core test
pnpm --filter @sq/site-app typecheck
pnpm --filter @sq/site-app test
pnpm --filter @sq/site-app build
pnpm --filter @sq/api typecheck
TEST_DATABASE_URL=postgres://…/smartquote_test pnpm --filter @sq/api test
pnpm test:e2e        # cần pnpm dev đang chạy; ghi số pass/fail, so với trước (dealer có fail cũ, không thuộc việc này)
```

Tự kiểm mesher (script tạm trong `qa/guest-sheeting-3d-2026-12-03/check-mesher.mjs`, chạy từ `dist`): tường 9000×2700 có 1 lỗ 2400×2100
→ tổng diện tích chiếu các quad = 9000·2700 − 2400·2100 (sai < 0.1 %); tam giác gable cũng khớp diện tích; không quad nào nằm trong lỗ.
Console `/quote` không lỗi/cảnh báo mới (`notes.json` của script).

## Report (bắt buộc) — `docs/reports/2026-12-03-guest-sheeting-3d.md`

- Mỗi mục A/B/C: sửa gì (file:line), quyết định nào khác plan và lý do.
- Bảng ảnh **trước | sau | mẫu khách** cạnh nhau cho shot 2 (↔ 7.png), 3 (↔ 11.png), 5 (↔ 9/10.webp), 4 và 6 (cận cảnh, mép trên).
- Đo lại bước sóng trên ảnh `after/2-front-straight.png` (Trimdek, mục tiêu 190.5 mm ± 5 %) và nêu cách đo.
- Số tam giác trước/sau; ảnh dealer trước/sau + số pixel khác.
- Output các lệnh kiểm; mục nào không đạt + lý do; việc để sau (op AI cho loại tôn, mái có gân thật, hiển thị loại tôn trong admin).
- Thêm 2–3 dòng vào `docs/smartquote-quote-editor-reference.md` (mục 3D trang Guest): Guest chọn loại tôn vách (mặc định Trimdek,
  chỉ để vẽ + ghi cho estimator, không định giá), vách Guest vẽ gân thật, zoom gần 1.5 m.
