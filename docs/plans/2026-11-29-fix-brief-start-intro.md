# Plan + prompt — fix brief 28/11 (intro + bước Start)

_Ngày: 29/11/2026. Nguồn: `fix-brief-start-intro-2026-11-28.md` (2 audit sáng 28/11). File này là bản đầy đủ để giao cho agent: mỗi bước có bối cảnh đã kiểm trong code, prompt copy-paste, và nghiệm thu._

## Tổng quan

| Bước | Nơi sửa | Trạng thái | Cần owner trả lời trước? |
|---|---|---|---|
| 1. Nav bấm 1 lần là đi | intro | chưa xác định nguyên nhân (nguồn intro không có trên máy review) | không |
| 2. Số điện thoại footer | intro | | **có** — số cho dòng Modern slavery |
| 3. Modern Slavery Statement | intro | | **có** — nội dung tuyên bố (tạm làm trang draft) |
| 4. Newcastle PROJECT FACTS | intro | | **có** — số liệu thật (không có thì "available on request") |
| 5a. Vùng gió mất sau F5 | `apps/site` + `apps/api` | **đã tìm ra nguyên nhân** | không |
| 5b. Vùng gió ở chế độ suburb | `packages/core` + `apps/api` + `apps/site` | **đã tìm ra nguyên nhân** (thiết kế cố ý, nay đổi) | không |
| 6. Nút header Send | `apps/site` | **đã tìm ra nguyên nhân** | không |
| Lỗi nhỏ Start | `apps/site` | một phần đã định vị | không |
| Lỗi nhỏ intro | intro | | một phần (ABS, "Three offices") |

**Hai repo khác nhau:**
- **Intro** = `https://smartquote.martechsky.com/`, project Next.js riêng `00.smartcoaustralia.com.au` (npm riêng, DB Postgres `smartcoa`, KHÔNG thuộc pnpm workspace). Trên máy review thư mục này đang trống — agent làm intro phải mở đúng nguồn (clone/checkout) trước.
- **Start** = `https://quote-smartquote.martechsky.com/quote?step=start` = `apps/site` trong repo `02.smartquote_v2`.

**Thứ tự đề xuất:** 6 → 5a → 5b (repo v2, không chờ ai) song song với 1 (intro). 2, 3, 4 gửi câu hỏi cho owner ngay hôm nay, làm khi có trả lời. Lỗi nhỏ sau cùng.

## Ràng buộc chung (áp dụng cho mọi bước)

- Không commit, không push, không `git stash` — trừ khi human bảo rõ.
- Không đụng `.env`, `docs/note.md`, `data/`, `note_private_ignore/`, `.claude/`, `tools/price-dump/out/`.
- Dùng `localhost`, không `127.0.0.1`. Cổng lấy từ `start/ports.env`, không hard-code.
- Giữ line ending từng file, **đo theo byte bằng Python** trước khi sửa.
- Không gửi mail thật, quote request thật, hay gọi API trả phí thật. E2E/QA stub `**/api/sq/public/guest-requests` và `**/api/sq/public/guest/places/**`.
- Không nâng version Next, three, R3F. Giữ palette navy/gold (`design-system/smartquote-v2/MASTER.md`).
- **Không tự bịa nội dung**: số điện thoại, số tấn, ABN, văn bản Modern Slavery — chỉ dùng số/nội dung owner cung cấp bằng văn bản.
- Repo v2: apps đọc `@sq/core`/`@sq/contracts` từ `dist` — sửa package xong chạy `pnpm build:inc` trước khi xem site.
- Bug: tái hiện trước (lệnh hoặc thao tác lặp lại được), rồi mới sửa, rồi chạy lại đúng thao tác đó.
- Không claim đã kiểm mobile ~390px nếu không thật sự giả lập được.

---

## Bước 6 — Nút header "Send quote request" (Start)

### Đã kiểm trong code
- `apps/site/src/app/quote/components/SummaryBar.tsx:86` (header) và `:146` (thanh dưới trên điện thoại) đều gọi `onSend` = `send()` ở `components/GuestQuote.tsx:113`.
- `send()` lấy `missing[0].step`. Khi đang ở Start mà Start thiếu dữ liệu, đích là `'start'`.
- `goTo('start')` (`store.ts:454`): `'start'` không bao giờ bị khoá, và `step === state.step` → `return true` ngay (dòng 463). **Không gọi `explainStart`**, nên không focus ô sai, không báo gì. Comment ở `send()` nói "`goTo` explains a refusal itself" — chỉ đúng khi đích là bước khác.
- Nút luôn mang class `g-btn-primary` (đỏ đậm), không có trạng thái "chưa sẵn sàng".

### Prompt copy-paste
> Sửa nút "Send quote request" ở header và ở thanh dưới trên điện thoại của trang Guest (`apps/site/src/app/quote`, repo `D:\Docs\OS.mr.Thi\02.smartquote_v2`). Đọc `CLAUDE.md` và mục "Ràng buộc chung" trong `docs/plans/2026-11-29-fix-brief-start-intro.md` trước.
>
> Nguyên nhân đã xác định: `send()` trong `components/GuestQuote.tsx:113` gọi `goTo('start')` khi Start thiếu dữ liệu; vì đang ở Start nên `goTo` (`store.ts:454–467`) trả `true` ngay mà không gọi `explainStart`, nên bấm nút không có phản hồi.
>
> Việc cần làm:
> 1. Tái hiện: mở `/quote?step=start` với form trống, bấm nút header — ghi lại là không có focus, không có thông báo.
> 2. Khi bước đích là bước đang đứng (thực tế là Start), `send()` gọi `explainStart(type)` để focus ô sai đầu tiên và hiện thông báo y như khi bấm tab bị khoá. Sửa comment trong `send()` cho đúng.
> 3. Khi `missing.length > 0`: nút trông rõ là chưa sẵn sàng (màu muted/xám theo token có sẵn trong `guest.css`, tương phản chữ vẫn ≥ 4.5:1), đặt `aria-disabled="true"` (KHÔNG dùng `disabled` — nút vẫn phải bấm được để dẫn khách tới ô sai), và có `aria-describedby` trỏ tới một câu ngắn kiểu "Complete your details first". Khi không còn thiếu gì: nút đỏ như cũ.
> 4. Áp dụng giống nhau cho nút header và nút thanh dưới điện thoại.
> 5. KHÔNG đổi logic khoá bước: Continue/tab vẫn khoá, gõ thẳng `?step=building` vẫn bị đẩy về Start.
> 6. Test (vitest, cạnh test site hiện có): Start thiếu → bấm Send → `startProblem` được đặt và ô tương ứng được focus; Start đủ → bấm Send → sang bước kế. Viết test trước, chạy cho đỏ, rồi sửa.
> 7. Chạy `pnpm --filter @sq/site typecheck`, test site, `pnpm test:e2e --project=guest` (cần `pnpm dev` đang chạy; stub như ràng buộc).
> 8. Chụp 2 ảnh 1919×~900 vào `docs/qa/screens/2026-11-29-start-fixes/`: nút ở trạng thái chưa sẵn sàng và sẵn sàng. Tự mở ảnh ra xem.
>
> Báo cáo tiếng Việt, ngắn: nguyên nhân, file đã sửa (kèm line ending), test đỏ→xanh, số test trước/sau, e2e, ảnh.

### Nghiệm thu
- Start thiếu → nút header xám rõ; bấm → focus ô sai đầu tiên + có thông báo.
- Start đủ → nút đỏ, bấm đi tiếp.
- Gating cũ không đổi.

---

## Bước 5a + 5b — Vùng gió (Start)

### Đã kiểm trong code
- **5a (F5 mất vùng):** `store.ts:194` `persist()` lưu `design` (có `site.placeId`) nhưng không lưu `estimate`. Sau reload hộp gió mất chữ vùng ở cả chế độ street. Lúc Send, server tự tính lại từ `placeId` (`apps/api/src/routes/guest.ts:257`, `:329`), nên tóm tắt Send có thể vẫn có chữ.
- **5b (suburb mất vùng):** danh sách suburb lấy từ bảng `country_surburb` của price book (`guest.ts:~780`), không có toạ độ; `pickSuburb` (`AddressPanel.tsx`) cố ý đặt `estimate = null`. Lúc Send ở chế độ suburb không có `placeId` → server cũng `null`.
- Dataset đang dùng cho chế độ street: GA *1170.2 Wind Regions for Australia* (https://data.gov.au/data/dataset/1170-2-wind-regions-for-australia), bản rút gọn ở `packages/core/src/domain/windRegionData.ts`, lề an toàn 0.08° trong `windRegion.ts`.
- Đã chốt với human: **lưu lat/lng** (5a) và **tra vùng theo suburb** (5b).

### Prompt copy-paste
> Toàn bộ prompt nằm ở `docs/plans/2026-11-29-guest-wind-region-prompt.md` — giao nguyên file đó. Điểm chính:
> - 5a: `GuestPlaceDetails` trả thêm `lat`/`lng`; site lưu `{ key, lat?, lng?, region, savedAt }` ở một khoá localStorage riêng, **không nằm trong `design`** (vì `design` được lưu vào Postgres lúc Send), tự xoá sau **30 ngày** (giới hạn cache lat/lng của Google Places — agent phải trích dẫn điều khoản chính thức).
> - 5b: script offline (`tools/wind-suburb/`) dựng bảng `state + tên suburb → vùng` từ ABS SAL 2021 + dataset GA đầy đủ; suburb (nới 2 km) chạm đúng một vùng thì có chữ, vắt ranh giới thì `null`; bảng nằm ở `@sq/core`, chỉ API import; `/public/guest/suburbs` trả `windRegion`; Send chế độ suburb dùng bảng.
> - Server không bao giờ tin vùng/toạ độ từ trình duyệt.

### Nghiệm thu
- Cùng một khu vực: street và suburb đều hiện "Region A · 10a Enclosed · Importance Level 2".
- F5 vẫn giữ; đổi địa chỉ thì đổi theo; quá 30 ngày thì mất chữ.
- Tóm tắt Send khớp hộp gió ở Start.
- DB không chứa lat/lng.

---

## Bước 1 — Nav intro bấm 1 lần là đi (blocker)

### Bối cảnh
- Audit: tải trang mới, bấm Capabilities lần 1 không chuyển, lần 2 mới đi. Process, Projects, Products, Team, Contact tương tự. Quality thì bình thường.
- Chưa kiểm được nguyên nhân trong code (nguồn intro không có trên máy review). Giả thuyết cần kiểm, theo thứ tự khả năng: (a) click đầu tiên rơi vào lúc chưa hydrate xong, handler của một menu/mega-menu chặn `preventDefault`; (b) lần click đầu chỉ mở/đóng một dropdown (hover-menu trên thiết bị không hover) thay vì điều hướng; (c) một overlay/focus-trap (cookie banner, mobile menu) nuốt click đầu. Quality khác các mục kia ở điểm nào là manh mối chính.

### Prompt copy-paste
> Fix the main nav of the intro site (https://smartquote.martechsky.com/, Next.js project `00.smartcoaustralia.com.au` — a separate npm project, not part of the `02.smartquote_v2` workspace). Open the real source first; if the local folder is empty, stop and ask where the source is.
>
> 1. Reproduce on `next dev` (port `INTRO_PORT` from `02.smartquote_v2/start/ports.env`) and on a production build (`next build && next start`): fresh load, click Capabilities ONCE. Record whether it navigates. Repeat for Process, Projects, Products, Team, Contact, Quality. Write the exact repro steps down.
> 2. Find why the first click is swallowed. Compare Quality (works) with the others (fail) — what differs in markup/handlers (dropdown/mega-menu, `onClick` with `preventDefault`, hover-only menu, overlay, hydration timing)? Check with real clicks, not only `element.click()`.
> 3. Fix the cause, not a workaround (no "click twice programmatically", no timeouts). Do not change any link target.
> 4. If the item has a submenu, the top-level label must still navigate on first click (or, if it is meant to open a submenu, it must visibly open on the first click — say which one you chose and why).
> 5. Verify: 3 fresh loads × 7 nav items, each navigates on the first click, on both dev and production build. Also keyboard: Tab to each item + Enter navigates.
> 6. No commit, no push. Keep line endings (measure bytes with Python before editing).
>
> Report (Vietnamese, short): root cause with file:line, the fix, the 3×7 verification table, files changed.

### Nghiệm thu
- 3 lần tải mới × 6 mục nav (+ Quality), mục nào cũng đi ngay lần bấm đầu, cả dev và production build.

---

## Bước 2 — Thống nhất số điện thoại (intro, blocker)

### Câu hỏi cho owner (gửi trước)
> Footer dòng "Modern slavery concerns" đang ghi **+61 412 898 866** — số này không xuất hiện ở đâu khác trên site. Các số đã khớp: AU chính +61 412 239 259, VN +84 908 275 404, WA +61 427 710 479. Dòng đó nên dùng số nào (hay bỏ số, chỉ để email)?

### Prompt copy-paste (chạy sau khi owner trả lời)
> On the intro site (`00.smartcoaustralia.com.au`), unify phone numbers. Confirmed: AU main +61 412 239 259, VN +84 908 275 404, WA +61 427 710 479. The footer "Modern slavery concerns" line shows +61 412 898 866. The owner's answer for that line is: «ĐIỀN CÂU TRẢ LỜI CỦA OWNER».
>
> 1. Search the WHOLE source (components, content/JSON/MDX, DB seed, metadata, JSON-LD/schema.org, `tel:` links, sitemap, OG tags) for every phone number, in every format (`+61 412…`, `0412…`, `61412…`, with/without spaces). List each occurrence with file:line.
> 2. If numbers come from the `smartcoa` database rather than code, say so and change them through the site's own admin/seed path, not by ad-hoc SQL — ask first if unsure.
> 3. Apply the owner's answer. Every displayed number and every `tel:` href must be one of the confirmed numbers, formatted consistently.
> 4. Do not invent or guess a number. If the owner answer is missing, stop.
> 5. Verify: grep source + crawl the built site pages (header, footer, Contact, Privacy, every project page) — only confirmed numbers remain.
>
> Report (Vietnamese, short): the occurrence list before/after, files changed.

### Nghiệm thu
- Tìm toàn site chỉ còn các số đã chốt; +61 412 898 866 chỉ còn nếu owner xác nhận bằng văn bản.

---

## Bước 3 — Modern Slavery Statement (intro)

### Câu hỏi cho owner (gửi trước)
> Link "Modern Slavery Statement" ở footer đang mở email. Trang Quality nói công ty đã có chính sách công bố. Anh/chị gửi giúp văn bản tuyên bố (hoặc file PDF). Nếu chưa có, bọn em làm tạm một trang ghi rõ "Draft — statement being prepared" và liệt kê nội dung cần có.

### Prompt copy-paste
> On the intro site, make the footer "Modern Slavery Statement" link open a real page instead of `mailto:`.
>
> 1. Create a route `/modern-slavery-statement` using the site's existing page layout and styles.
> 2. If the owner has supplied the statement text/PDF («ĐÍNH KÈM NẾU CÓ»), publish it verbatim (PDF linked from the page if supplied as PDF).
> 3. If not supplied: the page is a clearly marked draft — heading "Modern Slavery Statement", a visible "Draft — statement being prepared" notice, the contact email for concerns, and NO invented policy content. Add `noindex` while it is a draft. List for the owner the sections a statement normally contains (structure/operations/supply chain, risks, actions, effectiveness, approval) as a separate note in your report — not on the page.
> 4. Point the footer link (and any other link to the statement, e.g. on Quality) to the new route. Make the Quality page wording match what actually exists (draft vs published).
> 5. Add the page to the sitemap only when it is not a draft.
>
> Report (Vietnamese, short): route, draft or published, files changed, the owner checklist.

### Nghiệm thu
- Bấm link footer mở trang/PDF; Quality và footer nói khớp nhau; không có nội dung bịa.

---

## Bước 4 — Newcastle PROJECT FACTS (intro)

### Câu hỏi cho owner (gửi trước)
> Dự án Newcastle: anh/chị có số liệu đã kiểm chứng (số tấn thép, số cấu kiện, số chuyến xe) để đưa vào PROJECT FACTS không? Nếu không, bọn em ghi "Detailed figures available on request". Ngoài ra con số "2,000+" là của cá nhân Lionel Trotman, đúng không?

### Prompt copy-paste
> On the intro site, fix PROJECT FACTS on the 6 project pages.
>
> 1. List each project page and what PROJECT FACTS shows now (file:line or DB row).
> 2. Newcastle: if the owner supplied verified figures («ĐIỀN SỐ CỦA OWNER HOẶC 'KHÔNG CÓ'»), add them. Otherwise add the line "Detailed figures available on request". NEVER reuse 1,200t / 2,800t / 3,900t or any other figure from earlier versions; grep the whole source and DB content for those numbers and remove any left.
> 3. All 6 pages: PROJECT FACTS has the same set of fields; a field without a verified value shows "Available on request", not a blank and not a guess.
> 4. The "2,000+" figure: wherever it appears, it must read as Lionel Trotman's personal track record (e.g. "Lionel Trotman — 2,000+ projects over his career"), never as a company total. Grep for every occurrence.
> 5. Keep the site-wide 20–10,000 t range wording consistent.
>
> Report (Vietnamese, short): before/after per page, occurrences of the old tonnage and "2,000+", files changed.

### Nghiệm thu
- Mỗi trang dự án có PROJECT FACTS đủ trường; Newcastle có số thật hoặc "available on request"; không còn số tấn tự điền; "2,000+" gắn với Lionel Trotman.

---

## Lỗi nhỏ — bước Start (repo v2)

### Đã định vị
- **Cảnh báo Carport bị cụt:** chuỗi tạo ở `apps/site/src/app/quote/summary.ts:84–89` `reviewNote()`: `Needs estimator check: a bay wider than the book`. Thiếu mạo từ/ngữ cảnh nên đọc như bị cắt.
- **Header tóm tắt 1919px bị cắt "2 bays":** `SummaryBar.tsx` dòng tóm tắt + `text-overflow: ellipsis` trong `guest.css` (khoảng dòng 2335/2756/4066 — xác định đúng selector).
- **Dropdown gợi ý địa chỉ che ô First name:** combobox trong `AddressPanel.tsx` đặt trên các ô liên hệ của `StartPanel.tsx`.
- **Tìm suburb chậm hơn tìm đường:** `/public/guest/suburbs` (`apps/api/src/routes/guest.ts:~780`) chạy `LIKE` trên biểu thức `substr(...)`/`trim(...)` của bảng `country_surburb` trong file SQLite price book, mỗi lần gọi `ensureBookOnDisk` + `openBookDatabase` — không có index dùng được.

### Prompt copy-paste
> Fix four small issues on the Guest page Start step (`apps/site/src/app/quote`, repo `D:\Docs\OS.mr.Thi\02.smartquote_v2`). Read `CLAUDE.md` and "Ràng buộc chung" in `docs/plans/2026-11-29-fix-brief-start-intro.md` first. Do bước 6 and 5a/5b first if they are not done; do not mix them into this change.
>
> 1. **Review note wording** (`summary.ts` `reviewNote()`): rewrite so it reads as a complete sentence, e.g. "An estimator will check this design: one bay is wider than our price book covers." Keep one phrase per flag (pitch / bay / span), all three rewritten in the same style. Update every test and snapshot that pins the old text, and `docs/smartquote-quote-editor-reference.md` if it quotes it.
> 2. **Summary line truncation at 1919px**: at 1919×900 with Garage 6×6, 2 bays, the header summary hides "2 bays" behind an ellipsis. Make the most useful facts (type, size, bays) always visible at ≥1280px — reorder, shorten labels, or let the bar use the free space; the full text stays in the summary popover. No horizontal scroll at any width ≥ 360px.
> 3. **Address dropdown covers First name**: while the suggestion list is open it overlays the contact fields. Either keep the list inside its own area (push content down) or make sure it closes on blur/Escape/selection and never traps clicks meant for First name. Keyboard and screen-reader behaviour of the combobox must not regress.
> 4. **Suburb search latency**: measure `/public/guest/suburbs?q=homeb` and the street autocomplete (stubbed) 20 times each, report p50/p95. If suburb is slow, cache the opened book handle per hash and/or build an in-memory index of `country_surburb` once per book hash (the book is read-only and content-addressed, so a cache keyed by hash never goes stale). Do not change result ordering or the 10-row limit. Re-measure.
>
> Tests: vitest for (1) and (4) (ordering/limit unchanged). E2E guest project must pass (stubbed). Screenshots before/after of (2) and (3) into `docs/qa/screens/2026-11-29-start-fixes/`; open them yourself.
>
> Report (Vietnamese, short): per item what changed, files + line endings, test counts, latency numbers, screenshots.

---

## Lỗi nhỏ — intro

### Câu hỏi cho owner (gửi cùng bước 2–4)
> - Trang chủ ghi "Three offices", trang Contact ghi "Two offices + WA line". Cách nói nào đúng?
> - Có muốn hiện ABN trên site không? Nếu có, ABN là gì?

### Prompt copy-paste
> Fix small issues on the intro site (`00.smartcoaustralia.com.au`):
>
> 1. Contact page EMAIL card breaks `info@smartsolutionsaustralia.com.au` across two lines. Show it on one line at ≥ 768px (adjust card width / font-size / `white-space: nowrap` with a sensible fallback); on narrow screens allow breaking only after `@` (`<wbr>` after `@`), never mid-word.
> 2. Hero/project images show an empty navy/white box for seconds: check image sizes and formats, use `next/image` with correct `sizes`, AVIF/WebP, `priority` on the hero only, lazy-load the rest, and a low-quality placeholder or dominant-colour background. Report image weights before/after and LCP from a production build (Lighthouse desktop).
> 3. "Price a Similar Project" on project pages points to `smartquote.martechsky.com/quote`; the main CTA uses `https://quote-smartquote.martechsky.com/quote?step=start&src=intro`. Use the main CTA URL everywhere (one constant, not repeated strings).
> 4. "Three offices" vs "Two offices + WA line": apply the owner's answer «ĐIỀN» consistently on every page. If no answer yet, leave as is and say so.
> 5. ABN: add only if the owner supplied it «ĐIỀN». Never invent it.
>
> No commit, no push. Report (Vietnamese, short): per item what changed, files, numbers.

---

## Ngoài phạm vi (không làm trong đợt này)

- Watch It Rise, How It Works / 5 bước, What We Fabricate, Our Clients, Testimonials, dải CTA cuối trang chủ, logo khách, case study, FAQ, tài liệu tải xuống, bảo hành/bảo hiểm, thời gian trả báo giá — cần nội dung thật từ owner.
- Deep-link `?step=building` không chạy sau khi tải mới vì reload xoá thông tin liên hệ: hành vi cố ý (thông tin liên hệ không lưu localStorage, xem đầu `store.ts`). Không sửa trừ khi owner yêu cầu.
- Mobile ~390px: chưa kiểm — không claim.
- Bản tin gửi client Shed Quoting: quyết định của human.

## Nghiệm thu tổng (sau khi xong hết)

- Repo v2: `pnpm typecheck`, `pnpm test` (với `TEST_DATABASE_URL`), `pnpm test:e2e --project=guest` đều xanh.
- Intro: production build chạy; 6 mục nav đi ngay lần bấm đầu; chỉ còn số điện thoại đã chốt; link Modern Slavery mở trang; PROJECT FACTS không có số bịa.
- Audit lại theo đúng kịch bản 28/11 (Garage 6×6, dữ liệu test giả, dừng trước Send) và ghi kết quả vào `docs/qa/`.
