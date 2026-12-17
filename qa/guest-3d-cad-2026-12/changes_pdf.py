# -*- coding: utf-8 -*-
"""PDF dễ đọc cho 2 thay đổi 3D ngày 17/12: ống PVC trắng + 2 xà gồ nóc (bỏ girt đầu hồi) / tiết diện top-hat.

Chạy: python qa/guest-3d-cad-2026-12/changes_pdf.py
Ra:   docs/reports/2026-12-17-thay-doi-3d.pdf
"""
import subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REP = ROOT / 'docs' / 'reports'
HTML = REP / '_tmp-thay-doi-3d.html'
PDF = REP / '2026-12-17-thay-doi-3d.pdf'
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def img(rel):
    return (REP / rel).resolve().as_uri()


def pair(before, after, cap_b='TRƯỚC', cap_a='SAU'):
    return f'''<div class="pair">
  <figure><div class="tag b">{cap_b}</div><img src="{img(before)}"></figure>
  <figure><div class="tag a">{cap_a}</div><img src="{img(after)}"></figure>
</div>'''


def hat_svg(points, title, band, note):
    # points: section in mm, x = 0 column face, x = 98 sheet side; y = -80..80
    s = 1.6
    pts = ' '.join(f'{40 + x * s:.1f},{175 - y * s:.1f}' for x, y in points)
    return f'''<svg viewBox="0 0 300 330" width="260">
  <rect x="10" y="20" width="30" height="300" fill="#d9dde3"/>
  <text x="25" y="324" font-size="11" text-anchor="middle">cột</text>
  <rect x="{40 + 100 * s}" y="20" width="8" height="300" fill="#9fb3c8"/>
  <text x="{44 + 100 * s}" y="324" font-size="11" text-anchor="middle">tôn</text>
  <polyline points="{pts}" fill="none" stroke="#1f3a5f" stroke-width="4" stroke-linejoin="round"/>
  <line x1="{40 + 100 * s + 14}" y1="{175 - band / 2 * s}" x2="{40 + 100 * s + 14}" y2="{175 + band / 2 * s}" stroke="#c0392b" stroke-width="2"/>
  <text x="{40 + 100 * s + 20}" y="179" font-size="13" fill="#c0392b">{band}</text>
  <text x="150" y="24" font-size="14" font-weight="bold" text-anchor="middle">{title}</text>
  <text x="150" y="40" font-size="11" text-anchor="middle" fill="#555">{note}</text>
</svg>'''


OLD_HAT = [(20, 80), (0, 80), (0, 50), (98, 50), (98, -50), (0, -50), (0, -80), (20, -80)]
NEW_HAT = [(0, 50), (0, 30), (98, 15), (98, -15), (0, -30), (0, -50)]


def gable_svg(rows, title, total):
    # rows: list of (top, bottom) mm below the sheet underside; scale 0.4 px/mm
    s = 0.4
    r = ''.join(
        f'<rect x="60" y="{50 + t * s:.1f}" width="200" height="{(b - t) * s:.1f}" fill="#1f3a5f"/>'
        f'<text x="268" y="{54 + (t + b) / 2 * s:.1f}" font-size="11">hàng {i + 1}</text>'
        for i, (t, b) in enumerate(rows))
    return f'''<svg viewBox="0 0 330 330" width="300">
  <text x="165" y="18" font-size="14" font-weight="bold" text-anchor="middle">{title}</text>
  <rect x="40" y="40" width="240" height="10" fill="#9fb3c8"/>
  <text x="290" y="49" font-size="11">tôn mái</text>
  {r}
  <line x1="40" y1="50" x2="40" y2="{50 + total * s:.1f}" stroke="#c0392b" stroke-width="2"/>
  <text x="34" y="{54 + total * s / 2:.1f}" font-size="13" fill="#c0392b" text-anchor="end">{total}</text>
</svg>'''


CSS = '''
@page { size: A4; margin: 14mm 13mm; }
body { font-family: "Segoe UI", Arial, sans-serif; color: #1b2430; font-size: 11.5pt; line-height: 1.45; }
h1 { color: #1f3a5f; font-size: 20pt; margin: 0 0 4px; }
h2 { color: #1f3a5f; border-bottom: 3px solid #c9a227; padding-bottom: 3px; margin-top: 18px; }
h3 { margin: 14px 0 4px; }
.sub { color: #555; margin-bottom: 10px; }
.box { background: #f3f6fa; border-left: 4px solid #1f3a5f; padding: 8px 12px; margin: 8px 0; }
.ok { background: #eef7ef; border-left-color: #2e7d32; }
.pair { display: flex; gap: 8px; margin: 6px 0 4px; }
.pair figure { flex: 1; margin: 0; position: relative; }
.pair img { width: 100%; border: 1px solid #ccd; border-radius: 4px; }
.one img { width: 100%; border: 1px solid #ccd; border-radius: 4px; }
.tag { position: absolute; top: 6px; left: 6px; color: #fff; font-weight: bold; padding: 2px 10px; border-radius: 3px; font-size: 10pt; }
.tag.b { background: #c0392b; } .tag.a { background: #2e7d32; } .tag.r { background: #6b4fa0; }
.cap { color: #555; font-size: 10pt; margin: 2px 0 10px; }
.diag { display: flex; justify-content: space-around; align-items: flex-start; margin: 6px 0; }
table { border-collapse: collapse; width: 100%; margin: 6px 0; font-size: 10.5pt; }
td, th { border: 1px solid #ccd; padding: 5px 7px; vertical-align: top; }
th { background: #1f3a5f; color: #fff; text-align: left; }
.pb { page-break-before: always; }
.refs { display: flex; gap: 10px; align-items: flex-start; }
.refs figure { margin: 0; position: relative; }
'''

def ridge_svg(xs, title):
    """Mặt cắt nóc mái: hai mái dốc gặp ở đỉnh, xà gồ là ô vuông dưới tôn; xs = khoảng cách dọc dốc tới đỉnh."""
    import math
    cx, cy, L, a = 160, 40, 150, math.radians(14)
    def at(d, side):
        return cx + side * d * math.cos(a), cy + d * math.sin(a)
    out = [f'<svg viewBox="0 0 320 150" width="300"><text x="160" y="16" font-size="13" text-anchor="middle" font-weight="700">{title}</text>']
    for side in (-1, 1):
        x2, y2 = at(L, side)
        out.append(f'<line x1="{cx}" y1="{cy}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#9fb3c8" stroke-width="6"/>')
    for d, side in xs:
        x, y = at(d * 0.55, side)
        out.append(f'<rect x="{x - 9:.1f}" y="{y + 4:.1f}" width="18" height="18" fill="#1f3a5f"/>')
    if len(xs) == 2:
        x, y = at(150 * 0.55, 1)
        out.append(f'<line x1="{cx}" y1="{cy - 12}" x2="{x:.1f}" y2="{cy - 12 + (y - cy):.1f}" stroke="#c0392b" stroke-width="1.5"/>')
        out.append(f'<text x="{cx + 45}" y="{cy - 14}" font-size="12" fill="#c0392b">150</text>')
    out.append(f'<text x="160" y="140" font-size="11" text-anchor="middle" fill="#555">{"1 thanh ngay trên đỉnh" if len(xs) == 1 else "2 thanh, tâm cách đỉnh 150"}</text></svg>')
    return ''.join(out)

body = f'''
<h1>Thay đổi 3D trang Guest — 17/12/2026</h1>
<div class="sub">Các chỉnh sửa theo phản hồi của khách (FOR_DUY.docx). Chỉ thay đổi hình 3D — <b>BOM, giá và bản vẽ 2D giữ nguyên</b>.</div>

<table>
<tr><th>#</th><th>Thay đổi</th><th>Tóm tắt</th></tr>
<tr><td>1</td><td>Ống xả PVC màu trắng</td><td>Trước đây ống trông xám như inox vì dùng vật liệu kim loại bóng. Nay ống dùng vật liệu nhựa, hiện màu trắng.</td></tr>
<tr><td>2</td><td>2 xà gồ nóc cách đỉnh 150</td><td>Thay 1 xà gồ trên đỉnh bằng 2 thanh, mỗi mái một thanh, tâm cách đỉnh 150, giống Quotec. Bỏ 2 hàng girt đầu hồi (trước đó hiểu nhầm).</td></tr>
<tr><td>3</td><td>Tiết diện girt (top-hat) đúng CAD</td><td>Trước đây vẽ ngược. Nay đế rộng 100 áp cột, đỉnh hẹp 30 hướng ra tôn.</td></tr>
</table>

<h2>1. Ống xả PVC luôn màu trắng</h2>
<div class="box"><b>Vấn đề:</b> code đã đặt màu trắng cho ống, nhưng vật liệu lại là <i>kim loại bóng</i>. Kim loại bóng phản chiếu nền xám xung quanh, nên ống trông như inox xám.<br>
<b>Sửa:</b> thêm loại vật liệu <b>nhựa</b> (không phản chiếu, hơi bóng) cho ống PVC. Ống thép 100×75 vẫn là kim loại và giữ màu theo lựa chọn.</div>
{pair('img/pvc-white/before-base.png', 'img/pvc-white/after-base.png')}
<div class="cap">Chân ống xả ở góc nhà garage. Bên phải: ống trắng đúng như yêu cầu.</div>

<h2 class="pb">2. Nóc mái: 2 xà gồ cách đỉnh 150</h2>
<div class="box"><b>Khách yêu cầu</b> (FOR_DUY mục 4): “vị trí này có 2 hàng girt cách đỉnh 150mm (tham khảo Quotec 3D)”. Ảnh khách đánh dấu là <b>nóc mái</b>, hai vạch đỏ chạy <b>dọc nhà</b> hai bên đỉnh → đó là <b>2 thanh xà gồ</b> (khách gọi là girt).<br>
<b>Trước:</b> chỉ <b>1 xà gồ</b> nằm ngay trên đường nóc. Ngoài ra trước đó mình hiểu nhầm thành “2 hàng girt trên tường đầu hồi” nên có vẽ thêm 2 dải girt chạy theo kèo đầu hồi.<br>
<b>Sau:</b> <b>2 xà gồ</b>, mỗi mái một thanh, tâm cách đỉnh <b>150</b> đo dọc mặt dốc. <b>Bỏ</b> 2 dải girt đầu hồi; girt tường đầu hồi dừng dưới kèo như tường hông.</div>

<div class="diag">
{ridge_svg([(0, 0)], 'TRƯỚC')}
{ridge_svg([(150, -1), (150, 1)], 'SAU')}
</div>
<div class="cap">Mặt cắt ngang qua nóc mái (sơ đồ, không theo tỉ lệ).</div>

<h3>Ảnh Quotec khách gửi để tham khảo</h3>
<div class="one"><img src="{img('img/ref-khach/quotec-noc.png')}" style="width:70%"></div>
<div class="cap">Quotec: hai thanh sát nóc, mỗi bên đỉnh một thanh.</div>

<h3 class="pb">Nhìn dọc nóc mái</h3>
{pair('img/guest-3d-cad/ridge-before/garage-ridge.png', 'img/guest-3d-cad/ridge-after/garage-ridge.png')}
<div class="cap">Bên trái: một thanh ở giữa đỉnh. Bên phải: hai thanh song song hai bên đỉnh.</div>

<h3>Nhìn thẳng mặt đầu hồi</h3>
{pair('img/guest-3d-cad/ridge-before/garage-front.png', 'img/guest-3d-cad/ridge-after/garage-front.png')}
<div class="cap">Bên trái: 2 dải girt chạy theo kèo đầu hồi (cách hiểu cũ). Bên phải: đã bỏ; thấy hai đầu xà gồ nhô lên hai bên đỉnh.</div>

<h2 class="pb">3. Tiết diện girt (top-hat) vẽ đúng bản CAD</h2>
<div class="box"><b>Bản CAD của khách</b> (hình dưới, chi tiết màu xanh ở giữa): đế rộng <b>100</b> có hai cánh <b>20</b> áp vào cột, hai vách vát vào đỉnh hẹp <b>30</b> áp vào tôn, sâu <b>100</b>.<br>
<b>Trước:</b> code vẽ ngược. Mặt rộng 100 áp tôn, hai chân 30 áp cột, nên thanh girt cao tới 160.<br>
<b>Sau:</b> vẽ đúng CAD, thanh girt cao 100.</div>
<div class="refs">
<figure><div class="tag r">CAD KHÁCH</div><img src="{img('img/ref-khach/cad-girt.png')}" style="width:210px"></figure>
<div>
<div class="diag">
{hat_svg(OLD_HAT, 'TRƯỚC (ngược)', 160, 'mặt rộng áp tôn')}
{hat_svg(NEW_HAT, 'SAU (đúng CAD)', 100, 'đế rộng áp cột, đỉnh hẹp ra tôn')}
</div>
<div class="cap">Mặt cắt ngang thanh girt, đơn vị mm. Bên trái là cột, bên phải là tôn tường.</div>
</div>
</div>

<h3>Ảnh 3D ở góc nhà (girt tường)</h3>
{pair('img/guest-3d-cad/gable-before/garage-girt-end.png', 'img/guest-3d-cad/gable-after/garage-girt-end.png')}
<div class="cap">Đầu thanh girt ở góc: sau khi sửa, đế rộng nằm sát cột và đỉnh hẹp hướng ra ngoài.</div>

<h2>Những gì không đổi</h2>
<div class="box ok">
• Cao độ girt tường vẫn theo quy tắc khách đưa: <b>200 → 2100 → cứ thêm 1200</b>.<br>
• BOM, giá và bản vẽ 2D không đổi.<br>
• Kèo vẫn vẽ khối đặc, giống Quotec.<br>
• Kiểm tra: 1294 test của engine đạt (711/711 phần hình học). Ảnh “sau” được chụp trên trang Guest thật.
</div>
'''

HTML.write_text(f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>', encoding='utf-8')
subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files',
                f'--print-to-pdf={PDF}', HTML.as_uri()], check=True, capture_output=True, timeout=120)
HTML.unlink()
print(PDF, PDF.stat().st_size)
