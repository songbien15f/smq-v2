# Guest 3D: ánh sáng riêng ("daylight") để tôn có mặt khuất và gân thấy được khi nhìn thẳng

Tiếp theo `docs/plans/2026-12-03-guest-sheeting-contrast.md`. Đợt đó chỉ chỉnh vật liệu nên dừng ở giới hạn:
- vách bớt chói;
- nhìn thẳng vẫn gần như không thấy gân: p10/p90 0.976, mẫu 0.84;
- ảnh home không có tường khuất: hai tường chênh 4.6, mẫu chênh khoảng 40;
- nhìn chéo vẫn có đốm sáng: p90 217.

Agent kết luận đúng: phần còn lại là do **ánh sáng**. Đợt này cho Guest một bộ đèn riêng, bật bằng prop. Dealer không truyền prop nên giữ nguyên từng pixel.

Một coder, việc nhỏ đến vừa.

## Ràng buộc (bắt buộc)

- **Không commit, không push.** Giữ line ending của từng file.
- **Dealer phải giữ 0 pixel khác.** Prop mới mặc định là bộ đèn hiện tại; `apps/client` không được sửa.
- Không sửa `apps/admin`, `apps/api`, core, contracts.
- Không sửa hình học gân (`ribSection.ts`, `ribGeometry.ts`), camera, các preset view, hay `closeZoom`.
- Không đọc hoặc in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`. Dùng `localhost`.
- Sửa xong phải chạy `pnpm --filter @sq/viewer3d build` rồi mới chụp.

## Fact (đọc từ code ngày 04/12)

**Đèn hiện tại, dùng chung** — [ShedViewer.tsx:363-393](../../packages/viewer3d/src/ShedViewer.tsx):
- ACESFilmic, exposure 1.05
- `<StudioEnvironment />`: RoomEnvironment PMREM, gán vào `scene.environment`, cường độ 1
- `hemisphereLight ['#dcefff','#b7a992',0.55]`
- key `directionalLight` 2.4 tại `[centre[0]+26, 34, centre[2]+16]`, có đổ bóng
- fill 0.55 `#dbe7f0` tại `[centre[0]-22, 18, centre[2]-14]`

**Camera home** — `camera.ts:79` đặt camera ở `[span/2 + d·0.62, h + d·0.5, length/2 + d·0.62]`. Camera này cùng góc phần tư (+x, +z) với key light, nên hai tường thấy được trong ảnh home đều được nắng. Muốn có một tường khuất thì key light phải chiếu vào **một** trong hai mặt +x / +z và gần như song song với mặt kia. Ví dụ đặt key ở +x lớn, z nhỏ hoặc âm.

**Environment chiếm phần lớn độ sáng** — RoomEnvironment chiếu đều mọi hướng, nên mặt khuất và lòng gân không tối đi được. three 0.186.1 có `scene.environmentIntensity`, đủ để giảm environment mà không phải bỏ hẳn.

**Guest đã truyền sẵn prop** — `apps/site/src/app/quote/components/Stage.tsx:298-307` truyền `ribbedWalls` và `closeZoom`.

**Vật liệu tôn vách hiện tại** — `Shed3D.tsx:505`: `RIBBED_WALL_MATERIAL = { roughness 0.6, metalness 0.9, envMapIntensity 0.4 }`. Metalness 0.9 là để bù cho bộ đèn cũ. Comment phía trên (495-504) ghi "Less metal…", **sai so với code**.

## Việc

### A. Prop chọn bộ đèn

1. Thêm `lighting?: 'studio' | 'daylight'` vào `ShedViewerProps`, mặc định `'studio'`. Khi là `'studio'`, cây JSX phải giống y hiện tại.
2. Gom hai bộ đèn thành hai cấu hình có tên, đặt trong `ShedViewer.tsx` hoặc file mới `lighting.ts`, mỗi bộ có comment giải thích. `StudioEnvironment` nhận thêm cường độ, mặc định 1 để dealer không đổi.
3. Bộ `daylight`, giá trị gợi ý để dò:
   - Key: đổi hướng như phần Fact, ví dụ `[centre[0]+30, 30, centre[2]-8]`, intensity khoảng 2.6–3.2, giữ đổ bóng và các thông số shadow camera.
   - `scene.environmentIntensity` khoảng 0.25–0.5.
   - Hemisphere khoảng 0.35–0.5.
   - Fill yếu hơn, khoảng 0.2–0.35, đặt phía đối diện key để mặt khuất không đen kịt.
   - Exposure giữ 1.05 trừ khi đo ra cần đổi.
4. Thêm `lighting` vào token của `InvalidateOnViewChange`. Guest (`Stage.tsx`) truyền `lighting="daylight"`.

### B. Chỉnh lại vật liệu tôn vách cho bộ đèn mới

- Dò lại `RIBBED_WALL_MATERIAL` dưới `daylight`. Hướng về số hợp lý cho tôn sơn: metalness khoảng 0.2–0.5, roughness khoảng 0.5–0.7, envMapIntensity khoảng 0.5–1.
- Sửa comment cho **khớp số cuối cùng** và lý do đo được.
- Vẫn dùng đúng `config.colors.wall`.

### C. Đo

- Dùng `qa/guest-sheeting-3d-2026-12-03/measure.py <dir>`, giữ nguyên vùng đo hiện có.
- Mỗi lần thử: build viewer3d, rồi `node qa/guest-sheeting-3d-2026-12-03/capture.mjs --label daylight-try`, rồi đo.
- Nếu hướng key mới làm tường được nắng trong ảnh home đổi chỗ, cập nhật hai vùng đo của home trong script và ghi rõ trong report vùng nào là tường được nắng, vùng nào là tường khuất.

## Mục tiêu (Trimdek, Shale Grey, đo bằng `measure.py`)

| Chỉ tiêu | Mục tiêu | Đợt trước | Mẫu |
|---|---|---|---|
| `1-home`: mean tường được nắng − mean tường khuất | **≥ 20** | 4.6 | ≈ 40 |
| `1-home`: tường được nắng | mean 165–195 | — | — |
| `1-home`: tường khuất | mean ≥ 110, không đen | — | — |
| `2-front-straight`: p10/p90 | **≤ 0.92** | 0.976 | 0.84 |
| `2-front-straight`: mean | ≥ 120 | — | — |
| `3-acute-side`, `4-closeup-corner`: p90 | **≤ 205** | 217 / 203 | — |
| `3-acute-side`, `4-closeup-corner`: p10/p90 | ≤ 0.85 | — | — |

Ngoài bảng trên:
- **Mái Surfmist** trong ảnh home không cháy trắng: đo mean một vùng giữa mái, phải ≤ 225, ghi toạ độ vào script.
- **Shot 9–13** (Horizontal, Corro, Lo-Rib, TL-5, Monument) không xấu đi. Monument vẫn đọc được gân.
- **Các view Elevations của Guest** (front, back, left, right) không có mặt nào gần đen: mean tường ≥ 100. Chụp thêm `14-elev-back.png` và `15-elev-left.png`.
- **Dealer:** chụp `dealer-after.png` và so với `dealer-before.png`, phải **0 pixel khác**.

Nếu không đạt hết, dừng ở bộ số tốt nhất và ghi chỉ tiêu nào hụt, vì sao. Không đổi camera.

## Kiểm tra và report

```
pnpm --filter @sq/viewer3d build
pnpm --filter @sq/viewer3d typecheck
pnpm --filter @sq/viewer3d test
pnpm --filter @sq/site-app typecheck
pnpm --filter @sq/site-app build
pnpm test:e2e        # cần pnpm dev; Guest phải 5/5
```

**Ảnh:** chụp lần cuối với `--label after-daylight`, đủ shot 1–15. Giữ nguyên `after/` và `after-contrast/` để so.

**Report:** thêm mục "Ánh sáng Guest (daylight)" vào cuối `docs/reports/2026-12-03-guest-sheeting-3d.md`, gồm:
- bộ đèn `studio` và `daylight` đặt cạnh nhau, có file:line;
- vật liệu cũ → mới;
- bảng đo `after` / `after-contrast` / `after-daylight` / mẫu;
- bảng các lần thử;
- ảnh ba đợt và mẫu cạnh nhau cho shot 1–4;
- pixel diff của dealer;
- output các lệnh kiểm tra;
- chỉ tiêu nào hụt và vì sao.

Thêm một dòng vào `docs/smartquote-quote-editor-reference.md` ở phần Guest 3D: Guest dùng ánh sáng riêng, dealer giữ nguyên.
