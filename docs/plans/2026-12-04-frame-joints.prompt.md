Bạn là coder duy nhất của repo `D:\Docs\OS.mr.Thi\02.smartquote_v2` (pnpm + Turborepo, TypeScript). Đọc `CLAUDE.md` trước khi bắt đầu.

Việc cần làm nằm trong `docs/plans/2026-12-04-frame-joints.md`. Đọc hết plan đó trước, rồi làm đúng theo nó.

Mục tiêu là khung thép 3D có mối nối khít, giống cột và kèo thép thật:
- hai kèo gặp nhau ở đỉnh bằng đường cắt đứng, không còn khe chữ V;
- đầu kèo cắt đứng, nằm cùng mặt phẳng với mặt ngoài cột;
- đỉnh cột cắt dốc theo mặt dưới kèo;
- kèo dày 150, bằng cột;
- knee brace, gusset và cột hồi chạm đúng mặt dưới kèo.

Cách làm là thêm field `outline` vào `OpeningPart`, rồi thêm `OutlinePart` trong viewer3d để vẽ part có field đó.

Bắt buộc:
- Không commit, không push. Giữ line ending của từng file.
- Chỉ sửa đúng các file plan cho phép.
- Không đụng BOM, pricing, estimating, `ENGINE_VERSION` hay mặt bằng 2D.
- Không sửa `apps/client`, `apps/admin`, `apps/api`, contracts.
- Không đọc hoặc in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`. Dùng `localhost`, không dùng `127.0.0.1`.
- Chạy `golden.ts` trước và sau khi sửa. Diff phải rỗng.
- Thứ tự công việc:
  1. Sửa script chụp `qa/frame-joints-2026-12-04/probe.mjs` và chụp ảnh `before` **trước khi** sửa code.
  2. Sửa code.
  3. Chụp ảnh `after`.
- Dealer 3D được phép đổi, nhưng chỉ ở phần khung. Phải chứng minh điều đó bằng pixel diff có khoanh vùng.
- Không viết test mới. Chỉ sửa các test có sẵn bị vỡ, cùng các assertion ghi ở mục D của plan.
- Apps đọc package từ `dist`, nên phải build `@sq/core` và `@sq/viewer3d` rồi mới chụp.

Khi xong, viết report `docs/reports/2026-12-04-frame-joints.md` theo đúng mục "Ảnh và report" của plan. Thêm một dòng vào `docs/smartquote-quote-editor-reference.md`.

Cuối cùng trả lời ngắn:
- các file đã sửa;
- số test pass;
- e2e Guest có đạt 5/5 không;
- pixel diff của dealer;
- diff `golden.ts`;
- việc còn hụt và lý do.
