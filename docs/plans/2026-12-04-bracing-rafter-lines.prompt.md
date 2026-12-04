Bạn là coder duy nhất của repo `D:\Docs\OS.mr.Thi\02.smartquote_v2` (pnpm + Turborepo, TypeScript). Đọc `CLAUDE.md` trước khi bắt đầu.

Việc cần làm nằm trong `docs/plans/2026-12-04-bracing-rafter-lines.md`. Đọc hết plan đó trước, rồi làm đúng theo nó.

Mục tiêu là giằng chéo trong 3D bám đúng khung thép mới (commit `dc969c1`, hàm `rafterLines`):
- giằng đầu hồi thành chữ X thật. Hiện hai thanh trùng nhau vì helper `straps` đảo z, mà ở đầu hồi z không đổi;
- đầu trên của giằng đầu hồi nằm ở `rafterLines.underside(x) − 40`, hai đầu nằm trong mặt cột;
- giằng mái nằm sát mặt dưới xà gồ (`purlinUnderside(x) − 6`), không chìa ra ngoài kèo đầu hồi hay mái hiên;
- giằng tường bên giữ nguyên.

Bắt buộc:
- Không commit, không push. Giữ line ending của từng file (core và test là CRLF, reference doc là LF).
- Chỉ sửa đúng các file plan cho phép: `structure3d.ts`, test có sẵn `structure3d.test.ts`, `qa/bracing-2026-12-04/`, report, và một dòng trong reference doc.
- Không đụng `bracingPlan.ts`, BOM, pricing, estimating, `ENGINE_VERSION` hay mặt bằng 2D.
- Không sửa `apps/client`, `apps/admin`, `apps/api`, contracts.
- Không đọc hoặc in `.env`, `docs/note.md`, `note_private_ignore/`. Không sửa `data/`, `.claude/`. Dùng `localhost`, không dùng `127.0.0.1`.
- Refactor `purlinUnderside` không được đổi vị trí xà gồ. Chạy `golden.ts` trước và sau khi sửa. Diff chỉ được khác dòng PID của cảnh báo node.
- Thứ tự công việc:
  1. Tạo `qa/bracing-2026-12-04/probe.mjs` (chép từ `qa/frame-joints-2026-12-04/probe.mjs`) và chụp ảnh `before` **trước khi** sửa code.
  2. Sửa code.
  3. Build `@sq/core`, rồi chụp ảnh `after`.
- Dealer 3D được phép đổi, nhưng chỉ ở phần khung. Báo pixel diff thật. Nếu diff bằng 0 vì giằng bị tôn che, ghi đúng như vậy.
- Không viết file test mới. Chỉ thêm **đúng một** `it` ghi ở mục D của plan, và sửa test nào bị vỡ.

Khi xong, viết report `docs/reports/2026-12-04-bracing.md` theo đúng mục "Ảnh và report" của plan, rồi thêm dòng "Giằng chéo (04/12)" vào mục 12.6f của `docs/smartquote-quote-editor-reference.md`.

Cuối cùng trả lời ngắn:
- các file đã sửa;
- số test pass;
- e2e Guest có đạt 5/5 không;
- pixel diff của dealer;
- diff `golden.ts`;
- việc còn hụt và lý do.
