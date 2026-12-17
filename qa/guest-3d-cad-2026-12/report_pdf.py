# -*- coding: utf-8 -*-
"""Dựng PDF từ một report Markdown trong docs/reports: ảnh nhúng thẳng, trước/sau cạnh nhau, có bảng thuật ngữ.

Chạy: python -I qa/guest-3d-cad-2026-12/report_pdf.py [tên-file.md]
      mặc định guest-3d-cad.md (tài liệu tham khảo sống, cập nhật mỗi lần sửa 3D Guest);
      2026-12-11-guest-3d-cad.md dựng lại report gốc ngày 11/12.
Ra:   cùng tên, đuôi .pdf, trong docs/reports.
"""
import shutil
import html, os, re, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from glossary import GROUPS, TERMS  # noqa: E402
from glossary_art import PHOTO_CAP, art_for  # noqa: E402

ROOT = HERE.parent.parent
REPORTS = ROOT / 'docs' / 'reports'
SRC = REPORTS / (sys.argv[1] if len(sys.argv) > 1 else 'guest-3d-cad.md')
OUT_HTML = SRC.with_suffix('.html')
OUT_PDF = SRC.with_suffix('.pdf')
TMP_PDF = REPORTS / '_tmp-guest-3d-cad.pdf'
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

IMG_RE = re.compile(r'!\[[^\]]*\]\(([^)]+)\)')
LINK_RE = re.compile(r'(?<!!)\[([^\]]+)\]\(([^)]+)\)')


def img_url(rel):
    return (REPORTS / rel).resolve().as_uri()


def img_label(rel):
    # img/guest-3d-cad/t3/garage-apex.png -> t3 / garage-apex
    parts = rel.split('/')
    return f'{parts[-2]} / {parts[-1].rsplit(".", 1)[0]}'


def inline(text):
    """Markdown inline -> HTML (code, bold, link; ảnh xử lý riêng)."""
    codes = []

    def keep(m):
        codes.append(f'<code>{html.escape(m.group(1))}</code>')
        return f'\x00{len(codes) - 1}\x00'

    t = _plain(re.sub(r'`([^`]+)`', keep, text))
    return re.sub(r'\x00(\d+)\x00', lambda m: codes[int(m.group(1))], t)


def _plain(t):
    t = html.escape(t, quote=False)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    t = LINK_RE.sub(lambda m: f'<i>{m.group(1)}</i>' if m.group(2).endswith('.png') else m.group(1), t)
    return t


def figure(rel, cap=None):
    return (f'<figure><img src="{img_url(rel)}"><figcaption>{html.escape(cap or img_label(rel))}'
            f'</figcaption></figure>')


# ---------- bảng
def split_row(line):
    return [c.strip() for c in line.strip().strip('|').split('|')]


def render_table(rows):
    head, body = rows[0], rows[2:]
    has_img = any(IMG_RE.search(c) for r in body for c in r)
    if has_img and len(head) == 2:
        return render_compare(head, body)
    cls = ' class="imgtab"' if has_img else ''
    h = ''.join(f'<th>{inline(c)}</th>' for c in head)
    trs = []
    for r in body:
        tds = []
        for c in r:
            m = IMG_RE.search(c)
            tds.append(f'<td>{figure(m.group(1))}</td>' if m else f'<td>{inline(c)}</td>')
        trs.append('<tr>' + ''.join(tds) + '</tr>')
    return f'<table{cls}><tr>{h}</tr>{"".join(trs)}</table>'


def render_compare(head, body):
    out = []
    for r in body:
        cells = []
        for i, c in enumerate(r):
            m = IMG_RE.search(c)
            tag = 'before' if i == 0 else 'after'
            label = inline(head[i])
            if m:
                extra = IMG_RE.sub('', c).strip()
                cap = img_label(m.group(1)) + (f' {extra}' if extra else '')
                cells.append(f'<div class="cell {tag}"><div class="tag">{label}</div>{figure(m.group(1), cap)}</div>')
            else:
                cells.append(f'<div class="cell {tag} empty"><div class="tag">{label}</div>'
                             f'<div class="none">Không có ảnh tương ứng — góc chụp mới chỉ có ở bản sau</div></div>')
        out.append('<div class="pair">' + ''.join(cells) + '</div>')
    return ''.join(out)


# ---------- khối
def render_blocks(lines):
    out, i, para = [], 0, []

    def flush():
        if para:
            txt = ' '.join(para)
            imgs = IMG_RE.findall(txt)
            links = [m.group(2) for m in LINK_RE.finditer(txt) if m.group(2).endswith('.png')]
            body = IMG_RE.sub('', txt).strip()
            if body:
                out.append(f'<p>{inline(body)}</p>')
            for rel in imgs + links:
                out.append(f'<div class="single">{figure(rel)}</div>')
            para.clear()

    while i < len(lines):
        ln = lines[i]
        if not ln.strip():
            flush(); i += 1; continue
        if ln.startswith('|'):
            flush()
            rows = []
            while i < len(lines) and lines[i].startswith('|'):
                rows.append(split_row(lines[i])); i += 1
            out.append(render_table(rows)); continue
        if re.match(r'\s*- ', ln):
            flush()
            items = []
            while i < len(lines) and (re.match(r'\s*- ', lines[i]) or (lines[i].startswith('  ') and lines[i].strip())):
                m = re.match(r'(\s*)- (.*)', lines[i])
                if m:
                    items.append([len(m.group(1)) // 2, m.group(2)])
                else:
                    items[-1][1] += ' ' + lines[i].strip()
                i += 1
            out.append(render_list(items)); continue
        para.append(ln.strip()); i += 1
    flush()
    return ''.join(out)


def render_list(items):
    out, depth = [], -1
    for lvl, txt in items:
        while depth < lvl:
            out.append('<ul>'); depth += 1
        while depth > lvl:
            out.append('</li></ul>'); depth -= 1
        if out and out[-1] != '<ul>':
            out.append('</li>')
        out.append(f'<li>{inline(txt)}')
    out.append('</li>')
    while depth >= 0:
        out.append('</ul>'); depth -= 1
        if depth >= 0:
            out.append('</li>')
    return ''.join(out)


# ---------- thuật ngữ
def terms_in(text):
    low = text.lower()
    return [t for t in TERMS if any(k in low for k in t[4])]


def term_box(text):
    found = terms_in(text)
    if not found:
        return ''
    chips = ''.join(f'<span class="chip"><b>{html.escape(t[1])}</b> = {html.escape(t[2])}</span>' for t in found)
    return (f'<div class="terms"><div class="terms-h">Thuật ngữ trong phần này '
            f'<span class="small">(giải thích đầy đủ ở mục "Bảng thuật ngữ")</span></div>{chips}</div>')


def glossary_html():
    parts = ['<h2 id="glossary">Bảng thuật ngữ</h2>',
             '<p class="lead">Các từ chuyên ngành dùng trong report, xếp theo nhóm. Cột 1 là từ tiếng Anh '
             '(hoặc tên trong code), cột 2 là tên tiếng Việt, cột 3 giải thích, cột 4 là hình minh hoạ: sơ đồ vẽ tay '
             '(bộ phận đang nói <b>tô vàng</b>, không đúng tỷ lệ) hoặc ảnh 3D chụp thật từ trang Guest. Kích thước luôn tính bằng '
             '<b>mm</b>.</p>']
    cols = ('<colgroup><col style="width:15%"><col style="width:14%"><col>'
            '<col style="width:170px"></colgroup>')
    head = '<tr><th>Thuật ngữ</th><th>Tiếng Việt</th><th>Giải thích</th><th>Hình minh hoạ</th></tr>'
    for gid, title in GROUPS:
        rows = [f'<tr><td><b>{html.escape(t[1])}</b></td><td>{html.escape(t[2])}</td>'
                f'<td>{html.escape(t[3])}</td><td class="art">{art_cell(t[1])}</td></tr>'
                for t in TERMS if t[0] == gid]
        # tiêu đề nhóm + hàng đầu đi liền nhau, không để tiêu đề bảng lẻ ở cuối trang
        parts.append(f'<div class="glhead"><h3>{title}</h3><table class="gl">{cols}{head}{rows[0]}</table></div>'
                     f'<table class="gl gl-rest">{cols}{"".join(rows[1:])}</table>')
    return ''.join(parts)


def art_cell(term):
    a = art_for(term)
    if a is None:
        return ''
    kind, val = a
    if kind == 'svg':
        return val
    cap = PHOTO_CAP.get(term, '')
    return (f'<img src="{img_url(val)}">'
            + (f'<div class="artcap">{html.escape(cap)}</div>' if cap else ''))


CSS = '''
@page{size:A4 landscape;margin:11mm 12mm 12mm}
body{font-family:"Segoe UI",Arial,sans-serif;color:#1d2433;font-size:10.5pt;line-height:1.5;margin:0}
h1{color:#14284b;font-size:26pt;margin:0 0 4px}
h2{color:#14284b;border-bottom:3px solid #c9a227;padding-bottom:3px;margin:0 0 8px;font-size:17pt;page-break-before:always}
h3{color:#14284b;margin:12px 0 4px;font-size:12.5pt;page-break-after:avoid}
p{margin:5px 0}
ul{margin:4px 0;padding-left:20px} li{margin:1px 0}
code{background:#eef1f7;padding:0 3px;border-radius:3px;font-size:9.4pt;font-family:Consolas,monospace}
.lead{color:#3c465a}
.small{font-size:8.8pt;color:#5a6478;font-weight:normal}
.cover{padding-top:30px}
.sub{color:#5a6478;font-size:13pt;margin-bottom:16px}
.box{background:#f3f5fa;border-left:4px solid #14284b;padding:8px 12px;margin:10px 0;page-break-inside:avoid}
.warn{background:#fff7e0;border-left-color:#c9a227}
table{border-collapse:collapse;width:100%;font-size:9.6pt;margin:8px 0}
th,td{border:1px solid #cfd5e2;padding:4px 6px;vertical-align:top;text-align:left}
th{background:#14284b;color:#fff}
tr{page-break-inside:avoid}
table.gl td:first-child{color:#14284b}
table.gl td.art{padding:3px;vertical-align:middle;text-align:center}
table.gl{table-layout:fixed}
.glhead table.gl{margin-bottom:0}
table.gl.gl-rest{margin-top:0}
table.gl.gl-rest tr:first-child td{border-top:none}
.glhead{break-inside:avoid;page-break-inside:avoid}
table.gl td.art svg{width:160px;height:107px;display:block;margin:0 auto}
table.gl td.art img{width:160px;height:107px;object-fit:cover;display:block;margin:0 auto;border:1px solid #cfd5e2;border-radius:3px}
.artcap{font-size:7.6pt;color:#5a6478;margin-top:1px}
table.imgtab td{padding:3px}
table.imgtab td:first-child{width:13%;font-weight:600;vertical-align:middle}
figure{margin:0}
figure img{width:100%;display:block;border:1px solid #cfd5e2;border-radius:3px}
figcaption{font-size:8.4pt;color:#5a6478;text-align:center;margin-top:1px;font-family:Consolas,monospace}
.pair{display:flex;gap:10px;margin:8px 0 10px;page-break-inside:avoid}
.pair .cell{flex:1 1 0;min-width:0}
.tag{font-weight:700;font-size:9.6pt;padding:2px 8px;border-radius:3px 3px 0 0;display:inline-block}
.before .tag{background:#e6e9f0;color:#3c465a}
.after .tag{background:#c9a227;color:#14284b}
.empty .none{border:1px dashed #cfd5e2;border-radius:3px;height:120px;display:flex;align-items:center;
  justify-content:center;color:#8a93a6;font-size:9.4pt;text-align:center;padding:0 20px}
.single{width:60%;margin:8px auto;page-break-inside:avoid}
.terms{background:#f3f5fa;border:1px solid #dde3ee;border-radius:4px;padding:6px 8px;margin:6px 0 10px;page-break-inside:avoid}
.terms-h{font-weight:700;color:#14284b;font-size:9.8pt;margin-bottom:3px}
.chip{display:inline-block;background:#fff;border:1px solid #cfd5e2;border-radius:10px;padding:0 8px;margin:2px 3px;font-size:8.8pt}
.toc{columns:2;column-gap:30px}
.toc li{break-inside:avoid}
'''


def main():
    md = SRC.read_text(encoding='utf-8').splitlines()
    title = md[0].lstrip('# ').strip()
    # tách intro + các section "## "
    sections, cur = [], None
    intro = []
    for ln in md[1:]:
        if ln.startswith('## '):
            cur = [ln[3:].strip(), []]; sections.append(cur)
        elif cur is None:
            intro.append(ln)
        else:
            cur[1].append(ln)

    toc = ''.join(f'<li>{inline(s[0])}</li>' for s in sections)
    H = [f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>{html.escape(title)}</title>'
         f'<style>{CSS}</style></head><body>']
    H.append(f'''<div class="cover"><h1>{html.escape(title)}</h1>
<div class="sub">SmartQuote v2 — trang Guest (/quote) · Ảnh trước / sau theo FOR_DUY.docx và các câu hỏi bổ sung</div>
{render_blocks(intro)}
<div class="box"><b>Cách đọc so sánh.</b> Mỗi cặp ảnh đặt cạnh nhau: bên trái nhãn xám <b>Trước</b>, bên phải nhãn vàng
<b>Sau</b>; hai ảnh cùng góc máy. Dòng chữ nhỏ dưới ảnh là thư mục / tên file (ví dụ <code>baseline / garage-apex</code> =
ảnh gốc trước khi sửa, góc đỉnh hồi của mẫu garage; <code>t3</code> = ảnh sau Task 3).</div>
<div class="box"><b>Thuật ngữ.</b> Đầu mỗi Task có ô "Thuật ngữ trong phần này" ghi nhanh từ tiếng Anh = tên tiếng Việt.
Giải thích đầy đủ nằm ở mục <b>Bảng thuật ngữ</b> ngay sau trang này.</div>
<div class="box warn"><b>Phạm vi.</b> Các thay đổi chỉ đổi <b>hình 3D</b> trên trang Guest. BOM (bảng vật tư) và bản vẽ 2D
không đổi; riêng lựa chọn ống xả PVC/thép (Task 4) có ảnh hưởng tới giá.</div>
<h3>Nội dung</h3><ol class="toc"><li>Bảng thuật ngữ</li>{toc}</ol></div>''')
    H.append(glossary_html())
    for name, body in sections:
        H.append(f'<h2>{inline(name)}</h2>')
        H.append(term_box(name + '\n' + '\n'.join(body)))
        H.append(render_blocks(body))
    H.append('</body></html>')
    OUT_HTML.write_text(''.join(H), encoding='utf-8')

    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--allow-file-access-from-files',
                    '--no-pdf-header-footer', '--user-data-dir=' + str(REPORTS / '_chrome-tmp'), f'--print-to-pdf={TMP_PDF}', OUT_HTML.as_uri()],
                   check=True, capture_output=True)
    shutil.rmtree(REPORTS / '_chrome-tmp', ignore_errors=True)
    out = OUT_PDF
    try:
        os.replace(TMP_PDF, OUT_PDF)
    except PermissionError:  # the old PDF is open in a viewer: keep the new one beside it
        out = OUT_PDF.with_name(OUT_PDF.stem + '-moi.pdf')
        os.replace(TMP_PDF, out)
        print('PDF cu dang mo - ghi ban moi ra', out.name)
    OUT_HTML.unlink(missing_ok=True)
    print('written', out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
