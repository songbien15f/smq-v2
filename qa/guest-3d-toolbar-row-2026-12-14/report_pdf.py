# -*- coding: utf-8 -*-
"""PDF cho docs/reports/2026-12-14-guest-3d-toolbar-row.md, dùng lại bộ dựng của report 11/12.

Chạy: python qa/guest-3d-toolbar-row-2026-12-14/report_pdf.py
"""
import html, os, shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'guest-3d-cad-2026-12'))
import report_pdf as base  # noqa: E402

REPORTS = base.REPORTS
SRC = REPORTS / '2026-12-14-guest-3d-toolbar-row.md'
OUT_HTML = REPORTS / '2026-12-14-guest-3d-toolbar-row.html'
OUT_PDF = REPORTS / '2026-12-14-guest-3d-toolbar-row.pdf'
TMP_PDF = REPORTS / '_tmp-toolbar-row.pdf'
CSS = base.CSS + ('h2{page-break-before:auto;margin-top:14px}\n'
                  '.pair{align-items:flex-start}\n'
                  '.pair .cell img{height:68mm;object-fit:contain;object-position:left top;background:#f6f7fa}\n'
                  'p{page-break-after:avoid}\n')


def main():
    md = SRC.read_text(encoding='utf-8').splitlines()
    title = md[0].lstrip('# ').strip()
    sections, cur, intro = [], None, []
    for ln in md[1:]:
        if ln.startswith('## '):
            cur = [ln[3:].strip(), []]; sections.append(cur)
        elif cur is None:
            intro.append(ln)
        else:
            cur[1].append(ln)
    H = [f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>{html.escape(title)}</title>'
         f'<style>{CSS}</style></head><body>',
         f'<h1>{html.escape(title)}</h1><div class="sub">SmartQuote v2 — trang Guest (/quote) · '
         f'toolbar khung 3D · report so sánh trước / sau</div>', base.render_blocks(intro)]
    for i, (name, body) in enumerate(sections):
        cls = ' style="page-break-before:always"' if name.startswith('Ảnh') else ''  # giữ tiêu đề cùng ảnh
        H.append(f'<h2{cls}>{base.inline(name)}</h2>')
        H.append(base.render_blocks(body))
    H.append('</body></html>')
    OUT_HTML.write_text(''.join(H), encoding='utf-8')
    tmp_profile = REPORTS / '_chrome-tmp'
    subprocess.run([base.CHROME, '--headless=new', '--disable-gpu', '--allow-file-access-from-files',
                    '--no-pdf-header-footer', '--user-data-dir=' + str(tmp_profile),
                    f'--print-to-pdf={TMP_PDF}', OUT_HTML.as_uri()], check=True, capture_output=True)
    shutil.rmtree(tmp_profile, ignore_errors=True)
    out = OUT_PDF
    try:
        os.replace(TMP_PDF, OUT_PDF)
    except PermissionError:
        out = OUT_PDF.with_name(OUT_PDF.stem + '-moi.pdf')
        os.replace(TMP_PDF, out)
    OUT_HTML.unlink(missing_ok=True)
    print('written', out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
