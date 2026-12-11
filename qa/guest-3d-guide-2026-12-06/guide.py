# -*- coding: utf-8 -*-
def fig(img, cap, legend):
    li = ''.join(f'<li><b>{n}</b><span><strong>{t}</strong> — {d}</span></li>' for n,t,d in legend)
    return f'<figure><img src="ann/{img}.png"><figcaption>{cap}</figcaption></figure><ol class="leg">{li}</ol>'

H = []
H.append('''<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Hướng dẫn các bộ phận 3D — SmartQuote Guest</title>
<style>
@page{size:A4;margin:16mm 14mm}
body{font-family:"Segoe UI",Arial,sans-serif;color:#1d2433;font-size:10.5pt;line-height:1.5}
h1{color:#14284b;font-size:26pt;margin:0 0 4px}
h2{color:#14284b;border-bottom:3px solid #c9a227;padding-bottom:3px;margin-top:0;font-size:17pt;page-break-before:always}
h3{color:#14284b;margin:14px 0 4px;font-size:12pt}
.sub{color:#5a6478;font-size:12pt;margin-bottom:18px}
.box{background:#f3f5fa;border-left:4px solid #14284b;padding:8px 12px;margin:10px 0;page-break-inside:avoid}
.warn{background:#fff7e0;border-left-color:#c9a227}
figure{margin:8px 0;page-break-inside:avoid}
figure img{width:100%;border:1px solid #cfd5e2;border-radius:4px}
figcaption{font-size:9pt;color:#5a6478;text-align:center;margin-top:2px}
ol.leg{list-style:none;padding:0;margin:6px 0 12px;columns:2;column-gap:18px}
ol.leg li{display:flex;gap:8px;margin-bottom:5px;break-inside:avoid;font-size:9.8pt}
ol.leg>li>b{flex:0 0 22px;height:22px;border-radius:50%;background:#c81e1e;color:#fff;text-align:center;line-height:22px;font-size:10pt}
table{border-collapse:collapse;width:100%;font-size:9.6pt;margin:8px 0}
th,td{border:1px solid #cfd5e2;padding:5px 7px;vertical-align:top;text-align:left}
th{background:#14284b;color:#fff}
tr{page-break-inside:avoid}
.cover{page-break-after:always;padding-top:50px}
.small{font-size:9pt;color:#5a6478}
code{background:#eef1f7;padding:0 3px;border-radius:3px}
</style></head><body>''')

H.append('''<div class="cover"><h1>Hướng dẫn các bộ phận 3D</h1>
<div class="sub">SmartQuote v2 — trang Guest · dành cho lập trình viên chưa quen ngành nhà kho thép (shed)</div>
<div class="box">Tài liệu này giải thích <b>từng bộ phận</b> bạn thấy trong khung 3D của trang Guest: nó tên gì (tiếng Việt / tiếng Anh), hình dạng ra sao,
làm bằng gì, nằm ở đâu, và <b>quy tắc</b> nào chi phối nó. Mỗi phần có ảnh chụp thật từ trang Guest, số đỏ chỉ vào đúng bộ phận.</div>
<h3>Cách đọc</h3>
<ul><li>Số đỏ trên ảnh ↔ số trong bảng chú thích ngay bên dưới ảnh.</li>
<li>Tên tiếng Anh in <i>nghiêng</i> là thuật ngữ khách hàng và nhà cung cấp thực sự dùng — hãy nhớ chúng.</li>
<li>Các con số (200 mm, 2500 mm…) lấy từ hằng số trong mã nguồn <code>packages/core/src/domain/structure3d.ts</code>, <code>openings3d.ts</code> và <code>packages/viewer3d</code>.</li></ul>
<div class="box warn"><b>Lưu ý trung thực.</b> Đây là mô hình để <i>minh hoạ và báo giá</i>, không phải bản vẽ kỹ thuật/kết cấu. Phần "ý nghĩa nghiệp vụ" của mỗi bộ phận là
giải thích kiến thức nhà kho thép phổ biến; kích thước chính xác của mô hình nằm ở các hằng số được nêu. Danh sách đầy đủ nguồn gốc từng quy tắc: <code>docs/reports/2026-12-06-3d-nguon-goc.md</code>.</div>
<h3>Mục lục</h3>
<ol><li>Một shed là gì — bố cục tổng thể và từ vựng cơ bản</li><li>Khung chính (portal frame)</li><li>Xà gồ (purlin / girt)</li>
<li>Giằng (bracing)</li><li>Tấm lợp và tấm tường (sheeting)</li><li>Phụ kiện hoàn thiện: ridge cap, barge, corner trim, gutter, downpipe</li>
<li>Nền bê tông (slab)</li><li>Cửa và cửa sổ (openings)</li><li>Ba chế độ xem 3D</li><li>Tổng hợp quy tắc · Bảng thuật ngữ</li></ol>
<p class="small">Ví dụ xuyên suốt: nhà để xe (Garage), rộng 9 m, dài 6 m, cao hiên 3 m, 2 gian (bay), mái dốc 10° — cấu hình mặc định của Guest.</p></div>''')

# 1
H.append('<h2>1. Một shed là gì</h2><p>Shed là nhà kho / nhà xưởng / garage <b>khung thép</b>: một bộ xương thép chịu lực, bên ngoài bọc tôn (mái và tường). Bộ xương lặp lại theo chiều dài nhà, mỗi lần lặp là một <b>khung chính</b>; khoảng giữa hai khung gọi là <b>gian</b> (<i>bay</i>).</p>')
H.append(fig('d-iso','Shed mẫu có cửa cuốn, cửa đi bộ, cửa trượt',[
 (1,'Mái (roof)','tấm tôn phủ trên cùng, dốc hai phía thành hình chữ "A".'),
 (2,'Tường bên (side wall)','tường dài chạy dọc theo chiều dài nhà.'),
 (3,'Cửa cuốn (roller door)','cửa lớn cho xe, ở tường đầu hồi.'),
 (4,'Cửa đi bộ PA (personal access door)','cửa nhỏ cho người ra vào.'),
 (5,'Cửa trượt (sliding door)','cửa lớn trượt ngang, ở tường bên.'),
 (6,'Nền bê tông (slab)','mặt sàn xám nhạt dưới chân nhà, nhỉnh ra ngoài tường một chút.'),
 (7,'Mép mái / máng nước (eave & gutter)','đường nối giữa mái và tường bên.')]))
H.append('''<h3>Từ vựng bố cục (quan trọng nhất)</h3><table><tr><th>Thuật ngữ</th><th>Nghĩa</th><th>Trong ví dụ</th></tr>
<tr><td><b>Span</b> — nhịp / bề rộng</td><td>Khoảng cách giữa hai tường bên, đo ngang. Khung chính vắt qua đúng khoảng này.</td><td>9 m</td></tr>
<tr><td><b>Length</b> — chiều dài</td><td>Chiều dài nhà, từ đầu hồi trước đến đầu hồi sau.</td><td>6 m</td></tr>
<tr><td><b>Eave height</b> — chiều cao hiên</td><td>Độ cao từ nền đến mép mái thấp nhất (chỗ tường gặp mái). Không tính phần mái nhô lên.</td><td>3 m</td></tr>
<tr><td><b>Roof pitch</b> — độ dốc mái</td><td>Góc nghiêng của mái so với phương ngang. Mái hai phía gặp nhau ở đỉnh (<i>ridge</i>) → <i>gable roof</i>.</td><td>10°</td></tr>
<tr><td><b>Bay</b> — gian</td><td>Khoảng giữa hai khung chính liên tiếp. Cửa bên hông phải nằm gọn trong một bay (xem phần 8).</td><td>2 gian × 3 m</td></tr>
<tr><td><b>Gable end</b> — đầu hồi</td><td>Hai tường ở hai đầu nhà, phía trên có hình tam giác theo mái. Cửa cuốn thường nằm đây.</td><td>trước &amp; sau</td></tr>
<tr><td><b>Side wall</b> — tường bên</td><td>Hai tường dài, mép trên thẳng ngang.</td><td>trái &amp; phải</td></tr></table>
<div class="box">Nhớ nhanh: <b>số khung chính = số gian + 1</b>. Hai gian thì có ba khung — đầu, giữa, cuối.</div>''')

# 2
H.append('<h2>2. Khung chính (portal frame)</h2><p>Khung chính là "bộ xương" chịu toàn bộ tải của nhà. Mỗi khung gồm hai <b>cột</b> thẳng đứng và hai <b>kèo</b> nghiêng nối lên đỉnh, tạo thành hình cổng (portal) mái chóp. Chế độ <b>Frame</b> ẩn tôn để nhìn riêng phần này.</p>')
H.append(fig('p-frame-side','Nhìn khung thép từ bên hông (chế độ Frame)',[
 (1,'Cột (column)','thanh đứng, thép tiết diện chữ I/C cỡ <b>200 mm</b> (hằng số <code>FRAME_SECTION</code>), truyền tải xuống nền.'),
 (2,'Kèo / xà ngang mái (rafter)','thanh nghiêng từ đỉnh cột lên đỉnh mái; tiết diện cao <b>250 mm</b> (<code>RAFTER_DEPTH</code>).'),
 (3,'Nút góc (knee) + bản mã (gusset)','chỗ cột gặp kèo; được gia cường bằng bản mã cạnh <b>300 mm</b> (<code>GUSSET_LEG</code>).'),
 (4,'Xà gồ tường (girt)','thanh ngang gắn vào cột để bắt tôn tường — xem phần 3.'),
 (5,'Giằng chéo (X-bracing)','đường chéo mảnh giữ cho khung không bị xô lệch — xem phần 4.')]))
H.append(fig('p-frame-knee','Cận cảnh nút góc',[
 (1,'Cột (column)','vươn lên đến nút góc.'),
 (2,'Kèo (rafter)','nghiêng theo độ dốc mái.'),
 (3,'Thanh chống góc (knee brace)','thanh chéo ngắn gia cố nút góc; mô hình mặc định dài <b>2500 mm</b> (<code>DEFAULT_KNEE_BRACE_LENGTH</code>).'),
 (4,'Giằng chéo tường','nằm giữa hai khung liên tiếp.'),
 (5,'Xà gồ mái (purlin)','thanh nhỏ chạy dọc nhà gác lên kèo.')]))
H.append(fig('p-frame-apex','Cận cảnh đỉnh khung (apex)',[
 (1,'Đỉnh mái (apex)','nơi hai kèo gặp nhau — khung đầu hồi tại đây thường có cột phụ đứng giữa.'),
 (2,'Kèo (rafter)','xuống dốc về hai phía.'),
 (3,'Xà gồ mái (purlin)','thanh phụ chạy dọc, đỡ tôn mái.'),
 (4,'Giằng mái (roof bracing)','đường chéo mảnh tối màu trong mặt phẳng mái.'),
 (5,'Cột (column)','thanh đứng của khung.')]))
H.append(fig('p-frame-top','Nhìn từ trên xuống: các khung lặp lại dọc nhà',[
 (1,'Một khung chính','mỗi khung là một "lát cắt" cột + kèo; các khung cách nhau một gian.'),
 (2,'Giằng chéo','nối giữa các khung.'),
 (3,'Đỉnh khung (apex)','đường chóp ở giữa nhà.')]))
H.append('''<div class="box"><b>Vì sao quan trọng?</b> Khoảng cách giữa các khung (bay) quyết định lượng thép và giá: bay càng rộng, tải lên mỗi khung càng lớn.
Trong mô hình, một khoảng hở <code>FRAME_GAP</code> = 100 mm được chừa giữa các chi tiết để các chi tiết không chồng khít nhau trên hình.</div>''')

# 3
H.append('<h2>3. Xà gồ (purlin &amp; girt)</h2><p>Xà gồ là các thanh <b>nhỏ hơn khung</b>, bắt ngang qua khung chính để có chỗ vít tôn vào. Tôn không bắt được trực tiếp lên kèo hay cột, nên cần xà gồ làm "giá đỡ".</p>')
H.append(fig('p-noroof-purlin','Chế độ No roof: nhìn xuyên xuống khung mái',[
 (1,'Kèo (rafter)','thanh lớn chạy từ đỉnh xuống mép mái.'),
 (2,'Xà gồ mái (purlin)','thanh nhỏ chạy dọc theo chiều dài nhà, nằm trên kèo; tôn mái vít vào đây.'),
 (3,'Giằng mái (roof bracing)','đường chéo tối màu, chống xô lệch mặt mái.'),
 (4,'Tôn tường','phần tường vẫn còn che bên ngoài trong chế độ này.')]))
H.append('''<table><tr><th>Loại</th><th>Vị trí</th><th>Việc của nó</th><th>Tiết diện trong mô hình</th></tr>
<tr><td><b>Purlin</b> — xà gồ mái</td><td>Trên mái, chạy dọc nhà, gác lên kèo</td><td>Đỡ tôn mái</td><td>Theo hằng số trong <code>structure3d.ts</code></td></tr>
<tr><td><b>Girt</b> — xà gồ tường</td><td>Trên tường, chạy ngang giữa các cột</td><td>Đỡ tôn tường</td><td><b>75 mm</b> (<code>GIRT_SECTION</code>)</td></tr>
<tr><td><b>Eave beam / eave purlin</b></td><td>Dọc mép mái</td><td>Đỡ máng nước và hàng tôn mái thấp nhất</td><td>—</td></tr></table>
<div class="box">Cách nhớ: <b>Purlin = mái, Girt = tường.</b> Cả hai đều chạy <i>theo chiều dài nhà</i> (vuông góc với khung).</div>''')

# 4
H.append('<h2>4. Giằng (bracing)</h2><p>Một khung thép chỉ vững theo một phương. Giằng là các thanh/dây <b>chéo</b> chống nhà bị xô lệch theo phương còn lại (gió thổi dọc nhà, động đất, xe tông).</p>')
H.append(fig('a-frame','Toàn bộ bộ xương (chế độ Frame) — các đường chéo tối màu là giằng',[
 (1,'Giằng tường (wall bracing)','chữ X trong ô tường giữa hai khung; thường là dây hoặc thanh thép mảnh chịu kéo.'),
 (2,'Giằng mái (roof bracing)','chữ X trong mặt phẳng mái; ở đầu hồi tạo thành X thật sự.'),
 (3,'Dây giằng mái (roof strap)','dưới xà gồ, kéo xuyên mặt mái.')]) .replace('<ol class="leg"><li><b>1</b>','<ol class="leg"><li><b>•</b>').replace('<li><b>2</b>','<li><b>•</b>').replace('<li><b>3</b>','<li><b>•</b>'))
H.append('''<div class="box warn"><b>Khung giằng đã được "đóng băng".</b> Cách đặt giằng nằm trong <code>bracingPlan.ts</code> và đang bị khoá (không sửa BOM/hình học khung). Hãy đọc code đó như tài liệu chuẩn thay vì sửa nó.</div>
<div class="box">Giằng chỉ có ở những chỗ <i>không có cửa</i>: nếu bạn đặt cửa lớn vào một gian thì gian đó mất giằng tường, nên luật cửa buộc cửa phải nằm gọn một gian (phần 8).</div>''')

# 5
H.append('<h2>5. Tấm lợp và tấm tường (sheeting)</h2><p>Lớp "da" của nhà là tôn mạ kẽm/sơn màu, dập thành <b>sóng</b> để cứng và thoát nước. Cùng một loại tôn dùng cho cả mái và tường.</p>')
H.append(fig('p-roof-top','Mái tôn nhìn từ trên cao',[
 (1,'Tấm mái (roof sheeting)','từng tấm tôn sóng chạy từ đỉnh xuống mép mái, sáng màu để thấy sóng.'),
 (2,'Úp nóc (ridge cap)','dải úp kín đường nối hai mái ở đỉnh.'),
 (3,'Mép mái / máng nước (eave &amp; gutter)','cạnh thấp của mái.'),
 (4,'Diềm đầu hồi (barge)','mép mái ở đầu hồi.'),
 (5,'Nền bê tông (slab)','phần sàn lộ ra ngoài chân tường.')]))
H.append('''<h3>Các kiểu tôn (profile) trong Guest</h3><table><tr><th>Tên</th><th>Khoảng cách giữa các sóng (rib pitch)</th><th>Đặc điểm</th></tr>
<tr><td><b>Trimdek</b></td><td>190,5 mm</td><td>sóng vuông thấp, phổ biến nhất ở Úc</td></tr>
<tr><td><b>Lo-Rib</b></td><td>204,25 mm</td><td>sóng thấp, mặt gần phẳng hơn</td></tr>
<tr><td><b>TL-5</b></td><td>152,4 mm</td><td>sóng dày hơn</td></tr>
<tr><td><b>Corro (Corrugated)</b></td><td>76,2 mm</td><td>sóng tròn nhỏ như tôn lượn cổ điển</td></tr></table>
<p class="small">Trong 3D: kiểu tôn thay đổi mặt cắt sóng và khoảng cách vạch kẻ trên tường/mái; màu tôn đổi theo bảng màu khách chọn. Mái và tường có thể khác màu.</p>''')
H.append(fig('p-corner','Tôn tường và cạnh nhà',[
 (1,'Cửa cuốn (roller door)','tấm cuốn có các vạch ngang.'),
 (2,'Khung cửa (door surround)','viền bao quanh lỗ cửa.'),
 (3,'Tôn góc (corner trim / flashing)','dải bẻ góc che chỗ hai mảng tôn tường gặp nhau.'),
 (4,'Ống thoát nước (downpipe)','ống đứng dẫn nước từ máng xuống đất.'),
 (5,'Tôn tường (wall sheeting)','các sóng thẳng đứng chạy từ nền lên mép mái.')]))

# 6
H.append('<h2>6. Phụ kiện hoàn thiện</h2><p>Những chi tiết nhỏ dưới đây không chịu lực nhưng <b>che kín mép</b>, dẫn nước và làm nhà trông hoàn chỉnh. Trong báo giá chúng là các dòng riêng (flashing).</p>')
H.append(fig('p-eave-gutter','Mép mái, máng nước và góc nhà',[
 (1,'Mái (roof sheeting)','tôn mái.'),
 (2,'Máng nước (gutter)','máng hứng nước mưa chảy xuống ở mép mái; bề rộng <b>115 mm</b> (<code>GUTTER_WIDTH</code>).'),
 (3,'Tôn góc (corner trim)','che đường nối hai tường.'),
 (4,'Diềm đầu hồi (barge)','tấm che mép mái ở đầu hồi, buông xuống <b>110 mm</b> (<code>BARGE_DROP</code>).'),
 (5,'Tôn tường (wall sheeting)','tường bên.')]))
H.append(fig('p-ridge','Đỉnh mái và đầu hồi',[
 (1,'Mái (roof)','phần tôn mái.'),
 (2,'Úp nóc (ridge cap)','dải kín đường đỉnh.'),
 (3,'Máng / mép mái (gutter &amp; eave)','dải sẫm dưới mép mái.'),
 (4,'Tường đầu hồi (gable wall)','tường trước, đỉnh hình tam giác.')]))
H.append(fig('d-window','Cửa sổ và ống thoát nước đứng cạnh nó',[
 (1,'Cửa sổ (window)','xem phần 8.'),
 (2,'Tôn tường','các sóng đứng.'),
 (3,'Ống thoát nước (downpipe)','ống đứng, dẫn nước từ máng xuống nền.')]))
H.append('''<table><tr><th>Phụ kiện</th><th>Nằm ở đâu</th><th>Để làm gì</th></tr>
<tr><td><b>Ridge cap</b> — úp nóc</td><td>Đỉnh mái</td><td>Che khe hở giữa hai mái, không cho nước và gió lùa vào.</td></tr>
<tr><td><b>Barge</b> — diềm đầu hồi</td><td>Dọc mép mái ở hai đầu hồi</td><td>Che mép tôn mái, trông gọn; buông xuống 110 mm.</td></tr>
<tr><td><b>Corner trim / flashing</b> — tôn góc</td><td>Bốn góc đứng của nhà</td><td>Che chỗ hai mảng tôn tường gặp nhau.</td></tr>
<tr><td><b>Gutter</b> — máng nước</td><td>Dọc hai mép mái thấp (tường bên)</td><td>Hứng nước mưa; rộng 115 mm.</td></tr>
<tr><td><b>Downpipe</b> — ống xuống</td><td>Cạnh góc nhà</td><td>Dẫn nước từ máng xuống đất.</td></tr></table>''')

# 7
H.append('<h2>7. Nền bê tông (slab)</h2>')
H.append(fig('d-wallA','Nền bê tông ở chân nhà',[
 (1,'Cửa PA','cửa đi bộ.'),
 (2,'Cửa trượt (sliding door)','cửa lớn.'),
 (3,'Mái','mái nhìn từ phía trước.'),
 (4,'Nền bê tông (slab)','tấm bê tông xám dưới đáy nhà, dày <b>100 mm</b> (<code>SLAB_THICK</code>), nhô ra một chút so với tường.'),
 (5,'Tôn tường','sóng đứng.')]))
H.append('<p>Slab là <b>sàn bê tông</b> của nhà. Khung thép được bắt xuống nền bằng bản đế (<i>base plate</i>) và bu-lông. Slab nằm ngoài phạm vi khung thép nhưng được vẽ để khách hình dung toàn cảnh.</p>')

# 8
H.append('<h2>8. Cửa và cửa sổ (openings)</h2><p>Có bốn loại, đều đặt qua nút <b>"+" ở tab Doors</b> (popup chọn cỡ, tường, gian, vị trí). Khung viền của mọi lỗ cửa dày <b>150 mm</b> (<code>OPENING_SECTION</code>).</p>')
H.append(fig('o-front','Đầu hồi có cửa cuốn',[
 (1,'Diềm đầu hồi (barge)','mép dốc của mái.'),
 (2,'Đỉnh mái (ridge)','điểm cao nhất.'),
 (3,'Tường đầu hồi (gable wall)','tôn tường hình ngũ giác.'),
 (4,'Cửa cuốn (roller door)','cửa kéo cuốn lên, thường 2,4–3,6 m rộng.')]))
H.append(fig('d-pa','Cửa đi bộ PA',[
 (1,'Cánh cửa PA (personal access door)','cánh cửa đơn cho người, <b>820 × 2040 mm</b>.'),
 (2,'Khung cửa','viền lỗ cửa.'),
 (3,'Ống thoát nước','đứng cạnh cửa.')]))
H.append(fig('d-slide','Cửa trượt',[
 (1,'Cánh cửa trượt (sliding door)','tấm lớn trượt ngang dọc tường; cỡ 2,4 × 2,4 m hoặc 1,8 × 2,1 m.'),
 (2,'Phần khung hở','nhìn thấy cột và giằng phía sau khi cửa trượt.'),
 (3,'Tôn tường','phần tường liền kề.')]))
H.append('''<table><tr><th>Loại</th><th>Tên Anh</th><th>Dùng để</th><th>Cỡ mẫu</th><th>Tối đa</th></tr>
<tr><td>Cửa cuốn</td><td><i>Roller door</i></td><td>Xe vào ra</td><td>3,0×2,1 · 2,4×2,1 · 3,6×2,4 m</td><td>3</td></tr>
<tr><td>Cửa đi bộ</td><td><i>PA door (personal access)</i></td><td>Người vào ra</td><td>0,82×2,04 m</td><td>2</td></tr>
<tr><td>Cửa trượt</td><td><i>Sliding door</i></td><td>Lối vào lớn, tiết kiệm chỗ</td><td>2,4×2,4 · 1,8×2,1 m</td><td>2</td></tr>
<tr><td>Cửa sổ</td><td><i>Window</i></td><td>Ánh sáng, thông gió</td><td>0,9×0,9 · 1,2×0,9 m</td><td>4</td></tr></table>
<h3>Quy tắc đặt cửa</h3>
<ul><li><b>Cửa bên hông phải nằm gọn trong một gian (R13).</b> Cửa không được cắt ngang cột của khung, vì cột nằm ở ranh giới gian; có chừa khoảng hở đến cột chính.</li>
<li><b>Cửa ở đầu hồi không được đè lên cột đầu hồi khi nhà rộng hơn 4000 mm (R3).</b> Nhà rộng hơn 4 m có cột phụ đứng giữa đầu hồi; cửa phải né nó.</li>
<li>Cửa rộng hơn gian: popup báo lý do và gợi ý <b>"nới gian"</b> (widen bay) khi bề rộng cần ≤ 4 m; vượt quá thì chỉ báo lỗi.</li>
<li>Vị trí tính theo "tường + gian + cách cột trái"; hệ thống tự đổi sang offset.</li></ul>''')

# 9
H.append('<h2>9. Ba chế độ xem 3D</h2><p>Nút <b>View mode</b> trên thanh công cụ đổi cách hiển thị để bạn nhìn từng lớp.</p>')
H.append('<table><tr><th>Full</th><th>No roof</th><th>Frame</th></tr><tr>'
 '<td><img src="ann/a-full.png" style="width:100%"></td><td><img src="ann/a-noroof.png" style="width:100%"></td><td><img src="ann/a-frame.png" style="width:100%"></td></tr>'
 '<tr><td>Cả nhà: tôn mái, tôn tường, cửa, nền. Dùng để khách xem kết quả cuối.</td><td>Bỏ mái; thấy xà gồ, kèo, giằng mái bên trong nhưng vẫn giữ tường.</td><td>Chỉ còn bộ xương thép (<code>showCladding:false</code>). Dùng để hiểu kết cấu.</td></tr></table>')
H.append('<p>Mỗi bộ phận có một <b>lớp hoàn thiện (finish)</b> riêng quyết định vật liệu 3D: <code>sheet</code> (tôn sóng), <code>door</code> (cánh cửa), <code>trim</code> (tôn góc/diềm), <code>metal</code> (thép), <code>galvanised</code> (thép mạ kẽm), <code>glass</code> (kính cửa sổ), <code>concrete</code> (bê tông).</p>')

# 10
H.append('''<h2>10. Tổng hợp quy tắc &amp; Bảng thuật ngữ</h2><h3>Hằng số chính</h3><table><tr><th>Hằng số</th><th>Giá trị</th><th>Nghĩa</th></tr>
<tr><td><code>FRAME_SECTION</code></td><td>200 mm</td><td>tiết diện cột/khung</td></tr><tr><td><code>RAFTER_DEPTH</code></td><td>250 mm</td><td>chiều cao kèo</td></tr>
<tr><td><code>FRAME_GAP</code></td><td>100 mm</td><td>khe hở giữa chi tiết</td></tr><tr><td><code>GIRT_SECTION</code></td><td>75 mm</td><td>tiết diện xà gồ tường</td></tr>
<tr><td><code>OPENING_SECTION</code></td><td>150 mm</td><td>khung viền lỗ cửa</td></tr><tr><td><code>GUTTER_WIDTH</code></td><td>115 mm</td><td>bề rộng máng nước</td></tr>
<tr><td><code>SLAB_THICK</code></td><td>100 mm</td><td>độ dày nền</td></tr><tr><td><code>BARGE_DROP</code></td><td>110 mm</td><td>diềm đầu hồi buông xuống</td></tr>
<tr><td><code>GUSSET_LEG</code></td><td>300 mm</td><td>cạnh bản mã</td></tr><tr><td><code>DEFAULT_KNEE_BRACE_LENGTH</code></td><td>2500 mm</td><td>thanh chống góc mặc định</td></tr></table>
<h3>Bảng thuật ngữ A–Z</h3><table><tr><th>Anh</th><th>Việt</th><th>Giải nghĩa ngắn</th></tr>
<tr><td>Apex</td><td>Đỉnh khung</td><td>chỗ hai kèo gặp nhau</td></tr><tr><td>Barge</td><td>Diềm đầu hồi</td><td>che mép mái ở đầu hồi</td></tr>
<tr><td>Base plate</td><td>Bản đế</td><td>tấm thép dưới chân cột, bắt bu-lông xuống nền</td></tr><tr><td>Bay</td><td>Gian</td><td>khoảng giữa hai khung chính</td></tr>
<tr><td>Bracing</td><td>Giằng</td><td>thanh/dây chéo chống xô lệch</td></tr><tr><td>Cladding / Sheeting</td><td>Tôn bao</td><td>tôn phủ mái và tường</td></tr>
<tr><td>Column</td><td>Cột</td><td>thanh thép đứng</td></tr><tr><td>Corner trim</td><td>Tôn góc</td><td>dải che góc đứng</td></tr>
<tr><td>Downpipe</td><td>Ống thoát nước</td><td>ống đứng dẫn nước</td></tr><tr><td>Eave</td><td>Mép mái / hiên</td><td>cạnh thấp của mái</td></tr>
<tr><td>Flashing</td><td>Tôn che/bẻ mép</td><td>các dải che khe hở</td></tr><tr><td>Gable</td><td>Đầu hồi</td><td>tường hai đầu hình tam giác trên</td></tr>
<tr><td>Girt</td><td>Xà gồ tường</td><td>thanh ngang đỡ tôn tường</td></tr><tr><td>Gusset</td><td>Bản mã</td><td>tấm thép gia cường mối nối</td></tr>
<tr><td>Gutter</td><td>Máng nước</td><td>hứng nước mưa ở mép mái</td></tr><tr><td>Knee</td><td>Nút góc</td><td>chỗ cột gặp kèo</td></tr>
<tr><td>Knee brace</td><td>Thanh chống góc</td><td>thanh chéo gia cố nút góc</td></tr><tr><td>PA door</td><td>Cửa đi bộ</td><td>personal access door</td></tr>
<tr><td>Portal frame</td><td>Khung cổng</td><td>cột + kèo tạo khung chính</td></tr><tr><td>Purlin</td><td>Xà gồ mái</td><td>thanh ngang đỡ tôn mái</td></tr>
<tr><td>Rafter</td><td>Kèo</td><td>thanh nghiêng của mái</td></tr><tr><td>Ridge cap</td><td>Úp nóc</td><td>dải che đỉnh mái</td></tr>
<tr><td>Roller door</td><td>Cửa cuốn</td><td>cửa kéo cuốn cho xe</td></tr><tr><td>Slab</td><td>Nền bê tông</td><td>sàn bê tông</td></tr>
<tr><td>Span</td><td>Nhịp / bề rộng</td><td>khoảng cách hai tường bên</td></tr></table>
<p class="small">Tài liệu tạo ngày 06/12/2026 từ trang Guest bản dev. Ảnh chụp ở thư mục <code>qa/guest-3d-guide-2026-12-06/</code>.</p>''')

H.append('</body></html>')
open('guide.html','w',encoding='utf-8').write('\n'.join(H))
print('written')
