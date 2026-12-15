# Report 15/12 — BOM giằng gió theo quy tắc khách (engine 4)

## Sửa gì

| | Trước (engine 3) | Sau (engine 4) |
|---|---|---|
| Chọn ô giằng | Tự đếm riêng: mọi bay không có cửa trên **front/back** (nhầm là tường dài), 1 cặp nửa nhịp mỗi đầu hồi, 1–2 bay mái | Đọc `bracedBays` (`domain/bracingPlan.ts`), đúng các ô hình 3D vẽ |
| Tường bên | mọi bay trống | bay đầu + bay cuối; cửa (roller/sliding/PA) dời vào trong, nhà 2 bay thì bỏ |
| Đầu hồi | phẳng + xiên, nửa nhịp | 1 ô giữa 2 cột (cột góc / infill), ưu tiên trái → phải |
| Mái | 1 bay (≥4 bay: 2) | bay đầu + bay cuối, mỗi dốc chia tại nóc và cột infill |
| Số thanh mỗi ô | 1 (tường), 2 (mái) | **2 (chữ X) mọi ô** — Q4 chốt 15/12 |
| Carport | vẫn giằng tường | không giằng tường, chỉ giằng mái (như 3D) |

File: `packages/core/src/lib/bom/groups/bracing.ts` (viết lại), `estimating/versions.ts` (`ENGINE_VERSION` 3 → 4),
`lib/bom/deviations.ts` (#27), `docs/KNOWN-DEVIATIONS.md` (dòng 88, sửa dòng 78),
`docs/smartquote-quote-editor-reference.md` (mục 12.6f), comment `domain/bracingPlan.ts`, 2 test trong `fixings.test.ts`.
Bán theo cuộn 30 m và tính khối lượng theo mét thật: giữ nguyên.

## Trước / sau (sách giá thật, `qa/bom-bracing-2026-12-15/probe.ts`)

| Nhà | Cuộn trước → sau | Kg | Giá vốn giằng | Building cost |
|---|---|---|---|---|
| Domestic Garage 6×6, 2 bay | 2 → 3 | 13.49 → 27.25 | $37.46 → $56.19 | $3265.11 → $3283.84 |
| Farm Machinery 12×24, 4 bay | 5 → 6 | 41.13 → 52.53 | $93.65 → $112.38 | $17074.08 → $17092.81 |
| Skillion Workshop 9×15, 3 bay | 3 → 5 | 24.67 → 42.91 | $56.19 → $93.65 | $9305.35 → $9342.81 |
| Open Carport 6×6 | 2 → 2 | 13.49 → 11.51 | $37.46 (không đổi) | $2276.37 (không đổi) |
| Aircraft Hangar 15×12, 4 bay | 4 → 5 | 37.50 → 48.41 | $74.92 → $93.65 | $11823.49 → $11842.22 |
| Garage, roller door bay 1 tường trái | 2 → 3 | 10.74 → 24.69 | $37.46 → $56.19 | $3796.98 → $3815.71 |
| Garage, roller door đầu hồi trước | 2 → 3 | 12.21 → 24.50 | $37.46 → $56.19 | $3528.86 → $3547.59 |
| Farm, roller door bay 1 tường trái | 4 → 6 | 36.03 → 52.53 | $74.92 → $112.38 | $17684.93 → $17722.39 |
| Farm, PA door bay 1 tường phải | 5 → 6 | 41.13 → 52.53 | $93.65 → $112.38 | $17344.96 → $17363.69 |

Lý do tăng: mỗi ô giờ 2 thanh. Cửa trên tường dài trước đây không chặn giằng, vì code cũ coi front/back là tường dài; giờ cửa chặn đúng tường, nhưng giằng được dời vào bay trống nên tổng gần như không giảm.

`golden.ts`: chỉ các dòng building cost / kit / mass thay đổi (Garage +$18.73, Farm +$18.73, Skillion +$18.73,
Hangar +$18.73; carport chỉ giảm khối lượng). Bản đầy đủ: `qa/bom-bracing-2026-12-15/golden-{before,after}.txt`,
`before.txt`, `after.txt`.

## Kiểm

- `@sq/core`: 85 file, 1292 test pass (thêm 2 test: 2 thanh/ô; carport không giằng tường).
- `pnpm typecheck`: 14/14.
- `pnpm build:inc`: OK.
- Chưa mở trình duyệt: thay đổi chỉ ở engine, và hình 3D không đổi.
