# Before/after pairs for feedback 4_DUY (19/12). `python -I qa/guest-mobile-app/fb4-montage.py` from the repo root.
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
sys.stdout.reconfigure(encoding="utf-8")
SRC = Path('qa/guest-mobile-app'); OUT = Path('docs/reports/img/guest-mobile-app')
W = 760; GAP = 16; BAR = 34; BG = (200, 205, 215)
try: FONT = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 20)
except OSError: FONT = ImageFont.load_default()
def tile(path, label):
    if not path.exists(): return None
    im = Image.open(path).convert('RGB'); im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    t = Image.new('RGB', (W, im.height + BAR), (16, 42, 77)); t.paste(im, (0, BAR))
    ImageDraw.Draw(t).text((10, 6), label, fill=(255, 255, 255), font=FONT); return t
SETS = {
  'fb4-ridge': ['1-ridge', '1b-apex'], 'fb4-eave': ['2-eave'], 'fb4-corner': ['8-corner', '8b-walltop'],
  'fb4-nooptions': ['3-nooptions'], 'fb4-gutter': ['4-nowall', '4b-noroof'], 'fb4-purlin': ['5-frame-close', '5-frame'],
}
for out, names in SETS.items():
    rows = []
    for n in names:
        b = tile(SRC / 'fb4-before' / f'{n}.png', f'TRƯỚC — {n}'); a = tile(SRC / 'fb4-after' / f'{n}.png', f'SAU — {n}')
        rows.append((b, a))
    h = sum(max(x.height for x in r if x) for r in rows) + GAP * (len(rows) - 1)
    m = Image.new('RGB', (W * 2 + GAP, h), BG); y = 0
    for b, a in rows:
        if b: m.paste(b, (0, y))
        else: ImageDraw.Draw(m).text((20, y + 20), '(không có ảnh trước — góc chụp mới)', fill=(16, 42, 77), font=FONT)
        m.paste(a, (W + GAP, y)); y += max(x.height for x in (b, a) if x) + GAP
    m.save(OUT / f'{out}.png', optimize=True); print(out, m.size)
