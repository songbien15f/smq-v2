# Guest 3D — tôn vách có gân: bớt chói, mặt khuất sáng tối hơn (vật liệu, chỉ Guest)

Tiếp theo `docs/plans/2026-12-03-guest-sheeting-3d.md` (đã xong, chưa commit). Gân thật đã đúng hình; còn **độ sáng sai**:
vách Shale Grey (`#bdbfba`) hiện gần trắng, mặt khuất của gân và tường quay lưng với nắng gần sáng bằng mặt được nắng,
nên gân chỉ thành sọc mờ. Một coder, việc nhỏ.

## Ràng buộc (bắt buộc)

- **Không commit, không push.** Giữ line ending của từng file.
- **Chỉ đổi vật liệu của vách có gân** (`RibbedWall`, `RibbedGable` trong `packages/viewer3d/src/Shed3D.tsx`, chỉ chạy khi `ribbedWalls`).
  **Không đổi** đèn, environment, tone mapping trong `ShedViewer.tsx` (dùng chung với dealer), không đổi mái, khung, cửa,
  hình học gân (`ribSection.ts`, `ribGeometry.ts`), không đổi đường vẽ cũ (extrude + texture).
- Không sửa `apps/client`, `apps/admin`, `apps/api`, core, contracts. Dealer phải giữ **0 pixel khác**.
- Không đọc/in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`. Dùng `localhost`.
- Sau khi sửa: `pnpm --filter @sq/viewer3d build` (hoặc `pnpm dev` đang chạy) rồi mới chụp.

## Fact (đo 03/12, độ sáng xám 0–255 trên một hàng pixel của tường)

| Ảnh | Vùng (hàng y, x0–x1) | mean | p10 | p90 | p10/p90 |
|---|---|---|---|---|---|
| Mẫu `reference/7.png` nhìn thẳng | 300, 300–1100 | 178 | 155 | 184 | **0.84** |
| Mẫu `reference/11.png` tường được nắng | 350, 20–780 | 178 | 171 | 180 | 0.95 |
| Mẫu `reference/11.png` tường khuất | 300, 960–1400 | **137** | 134 | 144 | 0.93 |
| `after/2-front-straight.png` | 300, 280–680 | 183 | 182 | 184 | **0.99** (gân gần như mất khi nhìn thẳng) |
| `after/3-acute-side.png` | 350, 660–1040 | 199 | 177 | **220** (chói) | 0.80 |
| `after/4-closeup-corner.png` | 350, 230–640 | 193 | 176 | 213 | 0.83 |

Nguyên nhân (giả thuyết, phải kiểm bằng ảnh): vật liệu vách có gân dùng y số của tấm phẳng cũ
(`Shed3D.tsx` `RibbedWall` ~dòng 527: `roughness 0.5, metalness 0.35, envMapIntensity 1.1`, gable tương tự).
`StudioEnvironment` (RoomEnvironment) chiếu sáng đều mọi hướng → mặt khuất không tối; metalness + env phản chiếu nền trắng → pan chói.

## Việc

1. Gom vật liệu vách có gân về **một** chỗ (hằng/hàm dùng chung cho `RibbedWall` và `RibbedGable`), comment giải thích vì sao khác tấm phẳng.
2. Dò số (thứ tự gợi ý, dừng khi đạt mục tiêu): `envMapIntensity` 1.1 → khoảng 0.35–0.6; `metalness` 0.35 → 0.1–0.2;
   `roughness` 0.5 → 0.55–0.7. Nếu cần thêm, cho phép `flatShading` chỉ với profile trapezoid (Corro giữ normal mịn).
   Không dùng màu khác `config.colors.wall`, không tô tối giả bằng cách nhân màu.
3. Mỗi lần thử: build viewer3d, chạy `node qa/guest-sheeting-3d-2026-12-03/capture.mjs --label contrast-try` rồi đo.
   Viết `qa/guest-sheeting-3d-2026-12-03/measure.py` (python hệ thống có PIL + numpy; không cài gói) đo đúng các vùng trong bảng Fact,
   thêm cho `1-home.png` mean của hai tường thấy được (chọn vùng giữa mỗi tường, ghi toạ độ vào script).

## Mục tiêu (đo bằng `measure.py`, Trimdek, Shale Grey)

- `2-front-straight`: p10/p90 **≤ 0.92** (gân thấy được khi nhìn thẳng; mẫu 0.84), mean 155–190.
- `3-acute-side` và `4-closeup-corner`: p90 **≤ 205** (hết chói), p10/p90 ≤ 0.85.
- `1-home`: hai tường chênh mean **≥ 15** (tường được nắng sáng hơn tường khuất; mẫu chênh ~40).
- Không vách nào trông trắng: mean tường được nắng ≤ 195.
- Corro / Lo-Rib / TL-5 (shot 10–12) và Horizontal (shot 9) không xấu đi; màu tối (đổi Walls sang Monument trong 1 ảnh thêm
  `13-monument.png`, camera như shot 3) gân vẫn đọc được, không đen kịt.
- Dealer: chụp lại `dealer-after.png`, so `dealer-before.png` → **0 pixel khác**.

Nếu không đạt hết chỉ bằng vật liệu, dừng ở bộ số tốt nhất, ghi rõ chỉ tiêu nào hụt và vì sao — **không** đụng đèn chung.

## Kiểm tra + report

```
pnpm --filter @sq/viewer3d build
pnpm --filter @sq/viewer3d typecheck
pnpm --filter @sq/viewer3d test
pnpm --filter @sq/site-app build
pnpm test:e2e        # cần pnpm dev; Guest phải 5/5
```

- Chụp cuối: `--label after-contrast` (đủ shot 1–12 + `13-monument`). Thư mục `after/` cũ **giữ nguyên** để so.
- Thêm mục "Chỉnh độ tương phản" vào cuối `docs/reports/2026-12-03-guest-sheeting-3d.md`: số vật liệu cũ → mới (file:line),
  bảng đo trước/sau/mẫu theo `measure.py`, ảnh `after/` | `after-contrast/` | mẫu cạnh nhau cho shot 1, 2, 3, 4,
  pixel diff dealer, output lệnh kiểm, chỉ tiêu nào hụt + lý do.
