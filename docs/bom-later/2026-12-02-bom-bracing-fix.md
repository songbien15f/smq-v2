# Sửa BOM giằng (wind bracing) theo quy tắc khách 02/12

Ngày: 02/12. Trạng thái: **HOÃN — BOM đóng băng** (chốt 02/12: v2 giữ nguyên BOM hiện trạng cho tới khi xong 3D và
các option; xem `docs/bom-later/README.md`). Không giao agent cho tới khi mở lại BOM. **Làm SAU đợt 2 của 3D** (`docs/plans/2026-11-30-3d-fix-brief.md`, mục 9), vì
plan này dùng lại hàm `bracedBays(shed)` mà đợt 2 tạo ra. Mục tiêu: 3D vẽ giằng ở đâu thì BOM tính tiền giằng ở
đó, cùng một hàm, không lệch.

Đây là thay đổi **có đổi giá**: số cuộn giằng và khối lượng thay đổi, nên tăng `ENGINE_VERSION` và golden sẽ
lệch (khác đợt 3D, nơi golden phải rỗng).

## Quy tắc khách (02/12)

- Tường bên: mỗi tường tối thiểu 2 bay giằng, mặc định bay đầu và bay cuối. Bay có cửa thì bỏ giằng. Nhà 2 bay:
  chỉ bỏ. Nhà từ 3 bay: dời sang bay trống liền kề, nếu còn.
- Đầu hồi: mỗi đầu hồi đúng 1 ô có giằng, ở ô không có cửa; mặc định "bên trái & phải trước".
- Mái: tối thiểu 2 bay, bay đầu và bay cuối. Ô giằng mái chia theo mullion (ảnh ref-4).

## Đã kiểm (02/12)

**v2 hiện tại** — `packages/core/src/lib/bom/groups/bracing.ts`:
- Tường bên (`bracingMetres`, dòng ~85): giằng ở **mọi** bay không bị roller/sliding door chiếm
  (`braceableBays`, chỉ đếm số bay bị chặn, không biết bay nào). Đường chéo dùng bay **lớn nhất** cho mọi bay.
- Đầu hồi: một cặp đường chéo nửa nhịp (một phẳng, một theo dốc mái); bỏ cả cặp nếu đầu hồi có roller/sliding
  door. Không chia ô theo infill column.
- Mái: 1 bay, hoặc 2 nếu ≥ 4 bay; mỗi bay 2 đường chéo dài cả dốc.
- Bán theo cuộn: `ceil(metres / rollMetres)`; khối lượng theo mét thực dùng. Lỗi chia 1000 của desktop đã sửa
  (`lib/bom/deviations.ts:141`).
- Mullion đầu hồi = **infill column**, đã có trong BOM: `lib/bom/infill.ts` (`infillPositions`, port
  `arrayInfillPosition`), `buildingInfillColumns` (`lib/bom/groups/frame.ts:744`), số cột từ price book.
- `ENGINE_VERSION = '3'` (`lib/estimating/versions.ts:24`), có lịch sử ghi lý do mỗi lần tăng.

**Desktop** — `D:\Docs\OS.mr.Thi\smq-code-smartquote\Layer\Bus\ServiceBOM\SmartQuote.Bus.BOM\Entity\SkillionBuildingQuote.cs`
(TopHatQuote.cs:1525 và AwningQuote.cs:949 cùng khuôn; GableCarportQuote/SkillionCarportQuote/HorseShelterQuote
không có giằng):
- `computeBracingLengthOnSide` (:1247): tường 2 bay → chỉ **1** giằng, bay 0 nếu được, không thì bay 1.
  Tường ≥ 3 bay → quét từ trái lấy bay đầu tiên được giằng, rồi quét từ phải lấy bay đầu tiên được giằng chưa
  dùng. **Khớp ý khách "dời sang bay trống liền kề"**, trừ trường hợp 2 bay.
- `havingWindBracing(bayWall)` (:1296): bay hở (`IsOpen`) hoặc có `RDoor`/`SlidingDoor` thì không giằng.
  PA door không chặn.
- `computeEndBracing` (:~1305): ô = khoảng giữa các vị trí infill (gồm 0 và span); lấy ô **đầu tiên từ trái**
  không chứa roller door; 2 đường chéo theo chiều cao hai mép ô (có dốc mái), mỗi cái cộng **một nửa** (`num/2`).
- `computeRoofBracing` (:1356): bay đầu luôn có; bay cuối chỉ khi `bays.Count − 1 > 2` (≥ 4 bay).
  `computeBracingOnBay` (:1366): ô mái chia theo vị trí infill (thêm span/2 nếu số vị trí chẵn), **1** đường chéo
  mỗi ô.
- Nhánh không phải UNLENGTH của giằng mái lặp nhầm `sideBracing` (:~1218) — lỗi desktop, không chép.

**Chưa kiểm:** v2 có giằng cho carport không, và v2 biểu diễn "bay hở" (không có tường) thế nào. Agent kiểm và
báo; không đổi hành vi carport trong plan này.

## Quyết định

| # | Câu hỏi | Chốt | Nguồn |
|---|---|---|---|
| Q1 | Tường 2 bay không cửa: 1 giằng (desktop) hay 2? | **2** (bay đầu và cuối) | Khách nói rõ: "tối thiểu 2 bay cho 1 side wall, default là 2 bay đầu cuối". Ghi KNOWN-DEVIATIONS vì khác desktop. |
| Q2 | Mái nhà 2–3 bay: 1 bay (desktop, v2) hay 2? | **2** | Khách nói rõ: "roof bracing cũng cần min 2 bay đầu cuối". Ghi KNOWN-DEVIATIONS. |
| Q3 | Cửa nào chặn giằng? | **Mọi loại cửa** (roller, sliding, PA); cửa sổ không | Người dùng chốt 02/12. Desktop chỉ tính roller/sliding — ghi lại. |
| Q4 | Mỗi ô giằng tính mấy thanh? | **Chốt 15/12: 2 thanh (hình X)** ở mọi ô giằng — tường bên, đầu hồi, mái (phương án A trong `Q4-so-thanh-moi-o-giang.md`) | Người dùng chốt theo ảnh ref-2 (chữ X đỏ = 2 thanh). Bước 3 bên dưới đã viết đúng theo cách này. |
| Q5 | Đầu hồi: ô dự phòng khi ô trái có cửa | **Ô ngoài cùng bên phải**, rồi ô trống khác từ trái sang | Người dùng chốt 02/12 theo cách hiểu (a) của câu khách "default là bay bên trái & phải trước". Desktop lấy ô kế tiếp bên phải. |

## Prompt cho agent (copy nguyên phần dưới)

````text
Sửa BOM giằng (wind bracing) SmartQuote v2 (repo D:\Docs\OS.mr.Thi\02.smartquote_v2) cho khớp với giằng 3D.

ĐIỀU KIỆN TRƯỚC: đợt 2 của 3D (docs/plans/2026-11-30-3d-fix-brief.md, mục 9) đã xong và có hàm thuần
`bracedBays(shed)` trong @sq/core/domain kèm test. Nếu chưa có: DỪNG, báo lại, không tự viết bản thứ hai.

Đọc trước:
- docs/plans/2026-12-02-bom-bracing-fix.md (file này): quy tắc khách, những gì đã kiểm, bảng quyết định Q1–Q5.
- packages/core/src/lib/bom/groups/bracing.ts, lib/bom/infill.ts, lib/bom/groups/frame.ts:744,
  lib/estimating/versions.ts, lib/bom/deviations.ts, docs/KNOWN-DEVIATIONS.md.
- Desktop: D:\Docs\OS.mr.Thi\smq-code-smartquote\Layer\Bus\ServiceBOM\SmartQuote.Bus.BOM\Entity\SkillionBuildingQuote.cs
  dòng 1107–1385 (computeWindBracing, computeBracingLengthOnSide, computeEndBracing, computeRoofBracing).

RÀNG BUỘC
- Chỉ sửa nhóm giằng của BOM (và hàm `bracedBays` nếu cần thêm dữ liệu). Không đổi nhóm BOM khác, giá
  cuộn, price book, UI, 2D, PDF.
- Một nguồn sự thật: BOM đọc kết quả `bracedBays(shed)`; KHÔNG viết lại quy tắc chọn bay trong bracing.ts.
  Sau khi sửa, 3D và BOM luôn chọn cùng bay/ô.
- @sq/core không import DB/HTTP. Tiền là số nguyên cent. Sửa xong chạy pnpm build:inc.
- Không commit, không push. Giữ kiểu xuống dòng. Dùng localhost, không dùng 127.0.0.1.
- Chỗ nào code/desktop khác với plan: dừng chỗ đó, báo lại, không tự đổi.

VIỆC
1. Chụp golden TRƯỚC khi sửa: cd packages/core && npx tsx scripts/golden.ts > (lưu vào
   qa/bom-bracing-2026-12-02/golden-before.txt). Nếu có file .sqd mẫu thì chạy thêm --sqd cho từng file.
2. `bracedBays(shed)` phải trả đủ cho BOM: với mỗi ô giằng — tường (front/back/left/right/roof), chỉ số bay
   hoặc mép ô (mm), và kích thước ô (rộng, cao hai mép, hoặc dài dốc). Nếu đợt 2 chỉ trả chỉ số, mở rộng kiểu
   trả về (không phá test cũ của 3D).
3. Viết lại `bracingMetres(shed, frame)` từ kết quả đó:
   - Tường bên: mỗi ô = 2 × diagonal(bề rộng THẬT của bay đó, chiều cao tường đó). Skillion: tường cao/thấp
     dùng chiều cao của chính nó.
   - Đầu hồi: ô giữa hai cột liền kề (cột góc, infill column từ `infillPositions` với cùng count/decrement
     BOM dùng). Không có infill: ô = nửa nhịp. Mỗi ô = diagonal(rộng ô, cao mép trái) + diagonal(rộng ô,
     cao mép phải), chiều cao mép tính cả dốc mái như desktop computeEndBracing.
   - Mái: bay đầu và bay cuối (1 bay nếu nhà 1 bay). Mỗi dốc chia ô theo vị trí infill chạm kèo (thêm đỉnh
     mái nếu cần, như computeBracingOnBay). Mỗi ô = 2 × diagonal(dài bay đó, rộng ô / cos(pitch)).
     Skillion: một dốc cả nhịp.
   - Áp Q1–Q5 theo bảng mặc định trong plan.
4. Giữ cách bán theo cuộn và khối lượng như cũ.
5. ENGINE_VERSION: '3' → '4', thêm mục lịch sử: giằng theo bay/ô thật (đầu–cuối, dời khi có cửa, 1 ô mỗi đầu
   hồi chia theo infill, mái 2 bay), cùng nguồn với 3D; dẫn KNOWN-DEVIATIONS.
6. Cập nhật comment đầu bracing.ts cho đúng quy tắc mới (comment cũ nói "mọi bay").

TEST (packages/core, file test mới cho bracing hoặc thêm vào build.test.ts)
- Tính số ô và tổng mét bằng tay cho từng trường hợp, assert với sai số 1 mm:
  a) 2 bay, không cửa → mỗi tường bên 2 ô (Q1); mái 2 bay (Q2).
  b) 2 bay, roller door bay 1 tường front → front chỉ bay 2; back bay 1 và 2.
  c) 4 bay, cửa bay 1 → bay 2 và 4. d) 4 bay, cửa bay 1 và 2 → bay 3 và 4.
  e) 3 bay, cửa cả 3 bay một tường → tường đó 0 ô.
  f) bay không đều (vd 4000/4000/6000) → mỗi ô dùng bề rộng bay của chính nó.
  g) đầu hồi span 9000 có 2 infill → 1 ô, ô trái; cửa ở ô trái → ô phải (Q5); cửa mọi ô → 0.
  h) PA door ở bay đầu → bay đó bị bỏ (Q3).
  i) nhà 1 bay → mái 1 bay; skillion → một dốc.
- Test hiện có phải qua; test nào đổi số vì quy tắc mới thì sửa số kèm comment lý do, không xoá test.
- Thêm test khẳng định 3D và BOM dùng cùng kết quả bracedBays (vd số ô 3D == số ô BOM cho vài cấu hình).

KIỂM TRA CUỐI
- pnpm --filter @sq/core test ; pnpm --filter @sq/api test (cần TEST_DATABASE_URL) ; pnpm typecheck
- golden SAU: lưu qa/bom-bracing-2026-12-02/golden-after.txt, diff với before. Mọi dòng khác phải chỉ thuộc nhóm
  bracing (và tổng giá/khối lượng kéo theo). Có dòng khác ngoài nhóm bracing: dừng, báo.
- Mở editor (pnpm dev), một quote 4 bay có roller door bay 1: BOM hiện số cuộn mới, console không lỗi.

TÀI LIỆU
- docs/KNOWN-DEVIATIONS.md: một dòng mới — quy tắc giằng theo khách 02/12; khác desktop ở Q1 (2 bay → 2 giằng),
  Q2 (mái 2–3 bay → 2 bay), Q3 (PA door chặn), Q4 (X đủ 2 thanh ở đầu hồi và mái), Q5 (ô dự phòng đầu hồi).
  Xoá/sửa dòng "giằng 3D khác BOM" mà đợt 2 đã thêm.
- lib/bom/deviations.ts: thêm mục tương ứng cho trang /deviations.
- docs/smartquote-quote-editor-reference.md: phần BOM giằng (tiếng Việt), sửa cùng lần với code.
- lib/documents/assumptions.ts: kiểm câu "wind bracing is allowed for..." còn đúng không; chỉ sửa nếu sai.

BÁO CÁO (tiếng Việt)
- Bảng: việc 1–6, trạng thái, file:line.
- Từng test case a–i: số ô, mét, đạt/chưa.
- Diff golden: mỗi building mẫu, số cuộn giằng trước → sau, tổng giá trước → sau.
- Carport và "bay hở": v2 đang làm gì (chưa đổi).
- Chỗ khác với plan và lý do; việc chưa làm.
````
