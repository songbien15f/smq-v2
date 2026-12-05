# Triển khai production: tài nguyên cần từ owner

Ngày: 2026-11-30. Không chứa bí mật; mọi khoá/mật khẩu gửi qua kênh riêng, không dán vào file này.

Cách triển khai đã chọn: domain ở GoDaddy, DNS qua **Cloudflare**, máy chủ **Vultr**, mail qua **Google Workspace**, **Google Cloud** (Places API), **Google Gemini API**.

## A. Việc owner phải làm / cung cấp

### A1. Domain (GoDaddy → Cloudflare)
- [ ] Cho phép đưa domain vào Cloudflare của bên triển khai. Hai cách, owner chọn một:
  - Đổi **nameserver** ở GoDaddy sang cặp nameserver Cloudflare (bên triển khai gửi cặp này), hoặc
  - Mời bên triển khai vào tài khoản Cloudflare của owner với quyền sửa DNS.
- [ ] Cho biết **tên miền chính thức** và 5 hostname muốn dùng (gợi ý: trang giới thiệu, `quote`, `app`, `admin`, `api`).
- Lưu ý: nếu bật proxy Cloudflare (đám mây cam) thì app phải biết dải IP Cloudflare (`TRUST_PROXY`), nếu không mọi khách sẽ có cùng một IP và giới hạn tốc độ / chỗ ngồi licence sẽ sai. Bên triển khai xử lý, owner không cần làm.

### A2. Mail (Google Workspace)
- [ ] Một hộp thư gửi đi, ví dụ `no-reply@<domain>` (dùng làm `MAIL_FROM`).
- [ ] Quản trị Workspace của owner bật **xác minh 2 bước** cho hộp thư đó và tạo **App password**, hoặc bật **SMTP relay** (cho IP của VPS). Gửi qua kênh riêng.
- [ ] Quyền thêm bản ghi **SPF / DKIM / DMARC** (Workspace Admin tạo DKIM, bản ghi dán vào DNS Cloudflare).
- [ ] Địa chỉ nhận yêu cầu báo giá (`ENQUIRY_TO`, `GUEST_NOTIFY_TO`; nhiều địa chỉ được).
- Chưa kiểm: code gửi mail hiện cấu hình sẵn cho SMTP2GO; chạy với `smtp.gmail.com:587` cần thử gửi thật trước khi công bố.

### A3. Google Cloud (Places API)
- [ ] Một project Google Cloud do owner (hoặc bên triển khai) sở hữu, **bật billing**.
- [ ] Bật **Places API (New)**; tạo API key với **giới hạn referrer** `https://<quote-domain>/*` và giới hạn API.
- [ ] Đặt **budget alert** (trang khách là trang công khai nên chi phí tăng theo lưu lượng). Hạn mức ngày của app: 2.000 autocomplete, 300 details.

### A4. Google Gemini API
- [ ] Một API key **gói trả phí (billing bật)**. Gói miễn phí cho phép Google dùng nội dung khách nhập, không phù hợp prod.
- [ ] Budget alert cho key này.

### A5. ShedSafe / SiteCheck
- [ ] Tài khoản ShedSafe của công ty (username, password) và file danh sách salesman nếu dùng.

### A6. Price book
- Price book thuộc Mart Solutions Australia (cùng chủ sở hữu với dự án), nên **không còn vướng vấn đề giấy phép bên thứ ba**.
- [ ] Owner xác nhận bản dump giá nào là bản chính thức cho prod.
- [ ] Bản dump (thư mục `tools/price-dump/out`, không nằm trong git) chuyển sang VPS qua kênh riêng, hoặc xuất lại từ nguồn.

### A7. Công ty đầu tiên và tài khoản
- [ ] Tên công ty, **company code** (mã gõ khi đăng nhập), slug.
- [ ] Username và email admin công ty; **owner tự đặt mật khẩu** (không gửi qua chat).
- [ ] Tài khoản vendor/platform admin (email, mật khẩu do owner đặt).
- [ ] Số licence seat (thiết bị) của công ty.
- [ ] Logo và mẫu tài liệu nếu khác bản hiện có.

### A8. Trang giới thiệu (intro)
- [ ] Nguồn mã chính thức của trang intro (thư mục trên máy này đang trống, không có remote).
- [ ] Nội dung pháp lý: Modern Slavery Statement, Privacy, ABN nếu muốn hiện.
- [ ] Email admin của CMS và hộp thư nhận form liên hệ / báo giá.
- [ ] Trả lời các câu hỏi nội dung đã gửi ở `docs/plans/2026-11-29-fix-brief-start-intro.md`.

## B. Vultr (cần chốt ai sở hữu và ai trả tiền)
- [ ] Tài khoản Vultr đứng tên ai (owner hay bên triển khai). Nếu đứng tên bên triển khai thì cần thoả thuận chuyển giao sau này.
- Cấu hình đề xuất: Ubuntu 24.04, **≥ 4 GB RAM**, ≥ 40 GB đĩa. Chạy 5 service cùng PostgreSQL và Chromium trên một máy.
- [ ] Bật **Automatic Backups** của Vultr (chỉ là một lớp; vẫn cần `pg_dump` ra ngoài, xem mục D).
- Firewall: chỉ mở 22, 80, 443. Cổng 3060–3065 giữ nội bộ.
- [ ] SSH public key của người triển khai.

## C. Bên triển khai tự sinh trên server (owner không phải đưa)
Mật khẩu hai role Postgres, `SESSION_SECRET`, `PAYLOAD_SECRET`, `GUEST_PLACES_SESSION_SECRET`, `VENDOR_DASHBOARD_PASSWORD`. Ghi vào `.env` mode 0600; không đưa vào git.

## D. Còn thiếu trong repo, cần bàn thêm
- Chưa có checklist prod riêng: `deploy/2026-11-20-vps-deploy.md` viết cho bản test `martechsky.com`.
- Chưa có kế hoạch sao lưu ngoài VPS (tần suất, nơi lưu, ai giữ khoá giải mã).
- Chưa có giám sát uptime và người nhận cảnh báo.
- Cần quyết: có mang dữ liệu/tài khoản bản test sang prod không (đề xuất: làm mới, không mang).
