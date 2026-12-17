# -*- coding: utf-8 -*-
"""Ảnh minh hoạ cho Bảng thuật ngữ (đọc bởi report_pdf.py).

Mỗi thuật ngữ có một ảnh: sơ đồ SVG vẽ tại đây (bộ phận đang nói tô vàng), hoặc ảnh 3D chụp thật
trong docs/reports/img/. `art_for(term)` trả về ('svg', '<svg…>') hoặc ('img', 'img/…png').
Sơ đồ là hình minh hoạ, không đúng tỷ lệ (dốc mái vẽ dốc hơn cho dễ nhìn).
"""
import math

NAVY = '#14284b'
GOLD = '#c9a227'
RED = '#c62828'
GREY = '#8a93a6'
WALL = '#eef1f7'
ROOF = '#dde3ee'
GROUND = '#f4f1e8'
VW, VH = 240, 160

# ---------------------------------------------------------------- khung SVG
def svg(body, w=VW, h=VH):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" '
            f'font-family="Segoe UI,Arial,sans-serif">{body}</svg>')


def poly(pts, fill='none', stroke=GREY, sw=0.8, extra=''):
    p = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
    return f'<polygon points="{p}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" {extra}/>'


def line(a, b, stroke=GREY, sw=0.8, extra=''):
    return (f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="{stroke}" '
            f'stroke-width="{sw}" stroke-linecap="round" {extra}/>')


def pline(pts, stroke=GREY, sw=0.8, fill='none', extra=''):
    p = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
    return (f'<polyline points="{p}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" '
            f'stroke-linejoin="round" stroke-linecap="round" {extra}/>')


def text(x, y, s, size=9, fill=NAVY, anchor='start', weight='600'):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" '
            f'font-weight="{weight}">{s}</text>')


def label(target, at, s, anchor='start'):
    """Chú thích có đường dẫn: chấm ở `target`, chữ ở `at`."""
    return (line(target, at, NAVY, 0.6) + f'<circle cx="{target[0]:.1f}" cy="{target[1]:.1f}" r="1.6" fill="{NAVY}"/>'
            + text(at[0] + (2 if anchor == 'start' else -2), at[1] + 3, s, 10, NAVY, anchor))


def arrow(a, b, color=NAVY, sw=1.0):
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    h1 = (b[0] - 5 * math.cos(ang - 0.4), b[1] - 5 * math.sin(ang - 0.4))
    h2 = (b[0] - 5 * math.cos(ang + 0.4), b[1] - 5 * math.sin(ang + 0.4))
    return line(a, b, color, sw) + poly([b, h1, h2], color, color, 0.5)


def dim(a, b, s, off=(0, 0), size=8.5):
    """Đường kích thước có hai vạch ở đầu, chữ ở giữa."""
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    nx, ny = -math.sin(ang) * 3, math.cos(ang) * 3
    out = line(a, b, NAVY, 0.7)
    for p in (a, b):
        out += line((p[0] - nx, p[1] - ny), (p[0] + nx, p[1] + ny), NAVY, 0.7)
    mx, my = (a[0] + b[0]) / 2 + off[0], (a[1] + b[1]) / 2 + off[1]
    return out + text(mx, my, s, size, NAVY, 'middle')


# ---------------------------------------------------------------- hình chiếu trục đo
class Iso:
    """x ngang theo nhịp, y lên trên, z dọc chiều dài (đơn vị tuỳ ý)."""

    def __init__(self, s=17.0, ox=22.0, oy=128.0):
        self.s, self.ox, self.oy = s, ox, oy

    def __call__(self, x, y, z):
        return (self.ox + self.s * (0.9 * x + 0.62 * z), self.oy + self.s * (-y + 0.18 * x - 0.35 * z))


W, L, H, R = 6.0, 8.0, 3.0, 1.3      # rộng, dài, cao tường, độ cao nóc so với mái hiên
FRAMES = [0, L / 3, 2 * L / 3, L]


def _ribs(P, a, b, c, n, stroke='#c3cad8'):
    """Gân tôn: n đường song song từ cạnh a→b, kéo theo vector c."""
    out = ''
    for i in range(1, n):
        t = i / n
        p = [a[k] + (b[k] - a[k]) * t for k in range(3)]
        q = [p[k] + c[k] for k in range(3)]
        out += line(P(*p), P(*q), stroke, 0.5)
    return out


def shed(hl=(), extra='', walls=True, kind='gable'):
    """Nhà kho trục đo. `hl` là tập bộ phận tô vàng."""
    P = Iso()
    g = lambda k: k in hl
    out = ''
    # sàn
    sl = [P(-0.4, 0, -0.4), P(W + 0.4, 0, -0.4), P(W + 0.4, 0, L + 0.4), P(-0.4, 0, L + 0.4)]
    out += poly(sl, GOLD if g('slab') else GROUND, GOLD if g('slab') else '#c8c0a8', 1.4 if g('slab') else 0.8,
                'fill-opacity="0.55"' if g('slab') else '')
    hr = H + R
    if kind == 'skillion':
        hi, lo = H + 2.0, H
        front = [(0, 0, 0), (W, 0, 0), (W, lo, 0), (0, hi, 0)]
        side = [(W, 0, 0), (W, 0, L), (W, lo, L), (W, lo, 0)]
        roofs = [[(0, hi, 0), (W, lo, 0), (W, lo, L), (0, hi, L)]]
    else:
        front = [(0, 0, 0), (W, 0, 0), (W, H, 0), (W / 2, hr, 0), (0, H, 0)]
        side = [(W, 0, 0), (W, 0, L), (W, H, L), (W, H, 0)]
        roofs = [[(0, H, 0), (W / 2, hr, 0), (W / 2, hr, L), (0, H, L)],
                 [(W / 2, hr, 0), (W, H, 0), (W, H, L), (W / 2, hr, L)]]
    if walls:
        fs = g('endwall')
        out += poly([P(*p) for p in side], GOLD if g('sidewall') else WALL, GOLD if g('sidewall') else GREY,
                    1.6 if g('sidewall') else 0.8, 'fill-opacity="0.5"' if g('sidewall') else '')
        out += _ribs(P, (W, 0, 0), (W, 0, L), (0, H if kind != 'skillion' else H, 0), 22)
        out += poly([P(*p) for p in front], GOLD if fs else WALL, GOLD if fs else GREY, 1.6 if fs else 0.8,
                    'fill-opacity="0.5"' if fs else '')
        for i in range(1, 16):
            x = W * i / 16
            top = (H + (R * (1 - abs(x - W / 2) / (W / 2))) if kind != 'skillion'
                   else (H + 2.0) - 2.0 * x / W)
            out += line(P(x, 0, 0), P(x, top, 0), '#c3cad8', 0.5)
    else:  # carport: cột ở mỗi khung
        for z in FRAMES:
            for x in (0, W):
                if x == 0 and z == 0:
                    pass
                out += line(P(x, 0, z), P(x, H, z), NAVY if not g('column') else GOLD, 2.2)
    for i, rf in enumerate(roofs):
        hlr = g('roof') or (g('roof-r') and i == len(roofs) - 1)
        out += poly([P(*p) for p in rf], GOLD if hlr else ROOF, GOLD if hlr else GREY, 1.6 if hlr else 0.8,
                    'fill-opacity="0.55"' if hlr else '')
        out += _ribs(P, rf[0], rf[3], (rf[1][0] - rf[0][0], rf[1][1] - rf[0][1], 0), 26)
    if not walls:  # cột phía trước phải vẽ đè lên mái cho thấy rõ
        for x in (0, W):
            out += line(P(x, 0, 0), P(x, H, 0), GOLD if g('column') else NAVY, 2.2)
    # các nét bộ phận
    hi_y = (H + 2.0) if kind == 'skillion' else H
    if 'gutter' in hl:
        out += line(P(W + 0.15, H - 0.1, -0.1), P(W + 0.15, H - 0.1, L + 0.1), GOLD, 4)
    if 'downpipe' in hl:
        out += line(P(W + 0.15, H - 0.1, 0.35), P(W + 0.15, 0, 0.35), GOLD, 3.4)
        out += line(P(W + 0.15, H - 0.1, -0.1), P(W + 0.15, H - 0.1, L + 0.1), GREY, 2.2)
    if 'barge' in hl:
        pts = [P(0, hi_y, 0), P(W / 2, H + R, 0), P(W, H, 0)] if kind != 'skillion' else [P(0, hi_y, 0), P(W, H, 0)]
        out += pline(pts, GOLD, 3.2)
    if 'ridge' in hl:
        out += line(P(W / 2, H + R, 0), P(W / 2, H + R, L), GOLD, 3.4)
    if 'apex' in hl:
        c = P(W / 2, H + R, 0)
        out += f'<circle cx="{c[0]:.1f}" cy="{c[1]:.1f}" r="4" fill="{GOLD}" stroke="{NAVY}" stroke-width="0.8"/>'
    if 'corner' in hl:
        out += line(P(W, 0, 0), P(W, H, 0), GOLD, 3.4)
    if 'base' in hl:
        out += pline([P(0, 0.05, 0), P(W, 0.05, 0), P(W, 0.05, L)], GOLD, 3)
    if 'eave' in hl:
        out += line(P(W, H, 0), P(W, H, L), GOLD, 3.4)
    if 'roller' in hl or 'door' in hl:
        c = GOLD if 'roller' in hl else WALL
        d = [P(1.4, 0, 0), P(4.6, 0, 0), P(4.6, 2.3, 0), P(1.4, 2.3, 0)]
        out += poly(d, c, NAVY if 'roller' in hl else GREY, 1.2, 'fill-opacity="0.75"' if 'roller' in hl else '')
        for k in range(1, 9):
            out += line(P(1.4, 2.3 * k / 9, 0), P(4.6, 2.3 * k / 9, 0), '#9aa3b5', 0.5)
    if 'pa' in hl:
        d = [P(W, 0, 5.4), P(W, 0, 6.2), P(W, 2.0, 6.2), P(W, 2.0, 5.4)]
        out += poly(d, GOLD, NAVY, 1.2, 'fill-opacity="0.8"')
        k = P(W, 1.0, 6.05)
        out += f'<circle cx="{k[0]:.1f}" cy="{k[1]:.1f}" r="1.2" fill="{NAVY}"/>'
    if 'skylight' in hl:
        sk = [P(W / 2 + 0.3, H + R - 0.065 * 1, 3.2), P(W - 0.3, H + 0.065, 3.2), P(W - 0.3, H + 0.065, 4.4),
              P(W / 2 + 0.3, H + R - 0.065, 4.4)]
        out += poly(sk, '#bfe3f2', NAVY, 1.2, 'fill-opacity="0.9"')
    if 'bay' in hl:
        for z in FRAMES[1:-1]:
            out += line(P(W, 0, z), P(W, H, z), NAVY, 1.2, 'stroke-dasharray="3 2"')
        b = [P(W, 0, FRAMES[1]), P(W, 0, FRAMES[2]), P(W, H, FRAMES[2]), P(W, H, FRAMES[1])]
        out += poly(b, GOLD, GOLD, 1.6, 'fill-opacity="0.45"')
    return svg(out + extra(P) if callable(extra) else out + extra)


def frame(hl=(), extra=None, kind='gable'):
    """Khung thép trục đo (chế độ Frame)."""
    P = Iso()
    g = lambda k: k in hl
    col = lambda k, base=NAVY: GOLD if g(k) else base
    wid = lambda k, base=1.4: 3.0 if g(k) else base
    out = poly([P(-0.4, 0, -0.4), P(W + 0.4, 0, -0.4), P(W + 0.4, 0, L + 0.4), P(-0.4, 0, L + 0.4)],
               GROUND, '#c8c0a8', 0.8)
    hr = H + R
    roof_y = lambda x: H + R * (1 - abs(x - W / 2) / (W / 2))
    lines = []  # (key, a, b, base_color, base_width)
    # xà gồ mái + xà gồ mép mái
    for x in (0.9, 2.0, 4.0, 5.1):
        lines.append(('purlin', (x, roof_y(x) + 0.05, 0), (x, roof_y(x) + 0.05, L), '#5b6b8c', 1.0))
    lines.append(('purlin', (W / 2, hr + 0.05, 0), (W / 2, hr + 0.05, L), '#5b6b8c', 1.0))
    for x in (0, W):
        lines.append(('eavecee', (x, H, 0), (x, H, L), '#5b6b8c', 1.4))
    # girt tường bên
    for x in (0, W):
        for y in (1.0, 2.0):
            lines.append(('girt', (x, y, 0), (x, y, L), '#5b6b8c', 1.0))
    # giằng X: mái gian 1 phải, tường bên gian 1
    z0, z1 = FRAMES[0], FRAMES[1]
    lines.append(('bracing', (W / 2, hr, z0), (W, H, z1), '#7d8aa6', 0.8))
    lines.append(('bracing', (W, H, z0), (W / 2, hr, z1), '#7d8aa6', 0.8))
    lines.append(('bracing', (W, 0, z0), (W, H, z1), '#7d8aa6', 0.8))
    lines.append(('bracing', (W, H, z0), (W, 0, z1), '#7d8aa6', 0.8))
    # khung chính
    for i, z in enumerate(FRAMES):
        key = 'portal' if i == 1 else 'portal-other'
        lines.append(('column' if i else 'column0', (0, 0, z), (0, H, z), NAVY, 1.8))
        lines.append(('column' if i else 'column0', (W, 0, z), (W, H, z), NAVY, 1.8))
        lines.append(('rafter', (0, H, z), (W / 2, hr, z), NAVY, 1.8))
        lines.append(('rafter', (W / 2, hr, z), (W, H, z), NAVY, 1.8))
        if i == 1:
            lines[-4] = ('col-p', *lines[-4][1:])
            lines[-3] = ('col-p', *lines[-3][1:])
            lines[-2] = ('raf-p', *lines[-2][1:])
            lines[-1] = ('raf-p', *lines[-1][1:])
        # chống góc
        lines.append(('knee', (0, H - 0.7, z), (0.7, H + 0.15, z), NAVY, 1.0))
        lines.append(('knee', (W, H - 0.7, z), (W - 0.7, H + 0.15, z), NAVY, 1.0))
    # đầu hồi trước: cột đầu hồi + girt theo dốc
    for x in (W / 3, 2 * W / 3):
        lines.append(('mullion', (x, 0, 0), (x, roof_y(x), 0), NAVY, 1.4))
    for d in (0.55, 1.1):
        lines.append(('gablegirt', (0.15, H - d + 0.1, 0), (W / 2, hr - d, 0), '#5b6b8c', 1.0))
        lines.append(('gablegirt', (W / 2, hr - d, 0), (W - 0.15, H - d + 0.1, 0), '#5b6b8c', 1.0))
    for key, a, b, c, w in lines:
        on = g(key) or (key in ('col-p', 'raf-p') and (g('portal') or g('column' if key == 'col-p' else 'rafter'))) \
            or (key == 'column0' and g('column'))
        if not on:
            out += line(P(*a), P(*b), c, w)
    for key, a, b, c, w in lines:
        on = g(key) or (key in ('col-p', 'raf-p') and (g('portal') or g('column' if key == 'col-p' else 'rafter'))) \
            or (key == 'column0' and g('column'))
        if on:
            out += line(P(*a), P(*b), GOLD, 3.4)
    if extra:
        out += extra(P)
    return svg(out)


# ---------------------------------------------------------------- hình 2D
def elevation(hl=(), extra=''):
    """Mặt đứng đầu hồi (2D)."""
    x0, y0, w, h, r = 40, 135, 160, 70, 34
    out = line((10, y0), (230, y0), '#c8c0a8', 1.2)
    pts = [(x0, y0), (x0 + w, y0), (x0 + w, y0 - h), (x0 + w / 2, y0 - h - r), (x0, y0 - h)]
    out += poly(pts, WALL, GREY, 1)
    for i in range(1, 20):
        x = x0 + w * i / 20
        top = y0 - h - r * (1 - abs(x - x0 - w / 2) / (w / 2))
        out += line((x, y0), (x, top), '#c3cad8', 0.5)
    return svg(out + extra)


def section_box(body, title=None):
    return svg(body + (text(120, 152, title, 8, GREY, 'middle', '400') if title else ''))


def c_profile(cx, cy, s=0.55, color=NAVY, fill='#dfe6f3', hl=None):
    """Thép C 200×100×20 (mm) vẽ theo tỷ lệ s, gốc ở tâm."""
    h, b, l, t = 200 * s, 100 * s, 20 * s, max(2.2, 2 * s * 2)
    x0, y0 = cx - b / 2, cy - h / 2
    outer = [(x0 + b, y0 + l), (x0 + b, y0), (x0, y0), (x0, y0 + h), (x0 + b, y0 + h), (x0 + b, y0 + h - l)]
    out = pline(outer, color, t + 1.2)
    if hl == 'web':
        out += line((x0, y0), (x0, y0 + h), GOLD, t + 2.4)
    if hl == 'flange':
        out += line((x0, y0), (x0 + b, y0), GOLD, t + 2.4) + line((x0, y0 + h), (x0 + b, y0 + h), GOLD, t + 2.4)
    if hl == 'lip':
        out += line((x0 + b, y0), (x0 + b, y0 + l), GOLD, t + 2.4) + line((x0 + b, y0 + h), (x0 + b, y0 + h - l), GOLD, t + 2.4)
    return out, (x0, y0, b, h, l)


def tophat(cx, cy, s=1.0, color=NAVY):
    pts = [(-30, 0), (-14, 0), (-10, -28), (10, -28), (14, 0), (30, 0)]
    return pline([(cx + x * s, cy + y * s) for x, y in pts], color, 2.6)


def wave(x0, y0, w, kind, amp=8, color=NAVY, sw=1.6):
    pts = []
    if kind == 'corro':
        for i in range(0, 161):
            x = x0 + w * i / 160
            pts.append((x, y0 - amp / 2 * math.sin(2 * math.pi * (i / 160) * 8)))
    else:
        pitch = {'trimdek': w / 4, 'lorib': w / 6, 'tl5': w / 3}[kind]
        hgt = {'trimdek': amp * 1.6, 'lorib': amp * 0.8, 'tl5': amp * 2.2}[kind]
        top, bot = pitch * 0.22, pitch * 0.12
        x = x0
        while x < x0 + w - 1:
            pts += [(x, y0), (x + pitch - top - 2 * bot, y0), (x + pitch - top - bot, y0 - hgt),
                    (x + pitch - bot, y0 - hgt), (x + pitch, y0)]
            x += pitch
    return pline(pts, color, sw)


# ---------------------------------------------------------------- từng thuật ngữ
def _span():
    def ex(P):
        return (dim(P(0, 0, -1.0), P(W, 0, -1.0), 'Nhịp (span)', (0, 12)) +
                line(P(0, 0, 0), P(0, 0, -1.1), NAVY, 0.4) + line(P(W, 0, 0), P(W, 0, -1.1), NAVY, 0.4))
    return shed(extra=ex)


def _length():
    def ex(P):
        return (dim(P(W + 1.0, 0, 0), P(W + 1.0, 0, L), 'Chiều dài', (14, 10)) +
                line(P(W, 0, 0), P(W + 1.1, 0, 0), NAVY, 0.4) + line(P(W, 0, L), P(W + 1.1, 0, L), NAVY, 0.4))
    return shed(extra=ex)


def _bay():
    def ex(P):
        a = P(W, 0, FRAMES[1]); b = P(W, 0, FRAMES[2])
        return label(P(W, H / 2, (FRAMES[1] + FRAMES[2]) / 2), (b[0] + 10, b[1] + 16), '1 gian')
    return shed({'bay'}, ex)


def _pitch():
    x0, y0, w, h, r = 40, 135, 160, 70, 34
    ang = math.degrees(math.atan(r / (w / 2)))
    ex = (pline([(x0 - 6, y0 - h + 3), (x0 + w / 2, y0 - h - r)], GOLD, 3) +
          line((x0, y0 - h), (x0 + 70, y0 - h), NAVY, 0.7, 'stroke-dasharray="3 2"') +
          f'<path d="M {x0 + 50} {y0 - h} A 50 50 0 0 0 {x0 + 50 * math.cos(math.radians(ang)):.1f} '
          f'{y0 - h - 50 * math.sin(math.radians(ang)):.1f}" fill="none" stroke="{RED}" stroke-width="1.4"/>' +
          text(x0 + 56, y0 - h - 5, 'độ dốc (°)', 9, RED))
    return elevation(extra=ex)


def _overhang():
    # mặt cắt mép mái: tôn tường, xà gồ, tôn mái thò ra, máng
    o = ''
    o += line((150, 40), (150, 150), GREY, 2.4)                     # tôn tường
    o += text(156, 140, 'tôn tường', 8, GREY, 'start', '400')
    o += pline([(60, 70), (150, 52), (175, 47)], NAVY, 2.6)         # tôn mái
    o += pline([(150, 52), (175, 47)], GOLD, 4)
    o += pline([(165, 60), (165, 88), (205, 88), (205, 52)], GREY, 1.8)  # máng
    o += dim((150, 30), (175, 25), '50', (2, -4))
    o += label((168, 49), (180, 110), 'mái chìa')
    o += text(185, 100, 'máng', 8, GREY, 'start', '400')
    return section_box(o, 'mặt cắt mép mái')


def _soffit():
    o = line((20, 60), (200, 60), NAVY, 3) + line((40, 60), (40, 150), GREY, 2.4)
    o += poly([(40, 60), (200, 60), (200, 66), (40, 66)], GOLD, GOLD, 1, 'fill-opacity="0.6"')
    o += text(120, 52, 'mái chìa', 9, NAVY, 'middle')
    o += f'<circle cx="150" cy="128" r="6" fill="none" stroke="{NAVY}" stroke-width="1.2"/>'
    o += line((150, 134), (150, 150), NAVY, 1.2)
    o += arrow((150, 120), (150, 72), RED, 1.2)
    o += text(158, 100, 'nhìn lên: soffit', 9, RED)
    o += text(46, 110, 'tường', 8, GREY, 'start', '400')
    return section_box(o)


def _wallline():
    o = poly([(20, 110), (220, 110), (220, 150), (20, 150)], '#e9e4d6', '#c8c0a8', 1)   # slab
    o += text(120, 140, 'slab (sàn bê tông)', 8, GREY, 'middle', '400')
    o += line((40, 20), (40, 116), GREY, 2.6)                      # tôn tường
    o += poly([(40, 30), (52, 30), (52, 100), (40, 100)], '#9aa8c4', NAVY, 0.8)   # girt
    o += poly([(52, 20), (100, 20), (100, 110), (52, 110)], '#dfe6f3', NAVY, 1)   # cột
    o += line((40, 8), (40, 110), RED, 1.4, 'stroke-dasharray="4 2"')
    o += text(44, 14, 'đường tường = mép slab', 8.5, RED)
    o += line((52, 8), (52, 110), NAVY, 0.6, 'stroke-dasharray="2 2"')
    o += text(106, 60, 'cột', 8.5, NAVY)
    o += text(56, 66, 'girt', 7.5, NAVY)
    return section_box(o)


def _frameline():
    o = poly([(20, 110), (220, 110), (220, 150), (20, 150)], '#e9e4d6', '#c8c0a8', 1)
    o += line((40, 20), (40, 116), GREY, 2.6)
    o += poly([(40, 30), (70, 30), (70, 100), (40, 100)], '#9aa8c4', NAVY, 0.8)
    o += poly([(70, 20), (130, 20), (130, 110), (70, 110)], '#dfe6f3', NAVY, 1)
    o += line((70, 10), (70, 110), RED, 1.4, 'stroke-dasharray="4 2"')
    o += dim((40, 124), (70, 124), '100', (0, 12))
    o += text(74, 16, 'mặt ngoài cột (FRAME_LINE)', 8.5, RED)
    o += text(46, 66, 'girt', 7.5, NAVY)
    o += text(100, 66, 'cột', 8.5, NAVY, 'middle')
    return section_box(o)


def _axes():
    def ex(P):
        o0 = P(0, 0, 0)
        return (arrow(o0, P(2.8, 0, 0), RED, 1.6) + text(*P(3.0, -0.5, 0), 'x', 11, RED) +
                arrow(o0, P(0, 2.4, 0), '#1e7d34', 1.6) + text(*P(-0.5, 2.5, 0), 'y', 11, '#1e7d34') +
                arrow(o0, P(0, 0, 3.4), '#1565c0', 1.6) + text(*P(-0.7, 0, 3.5), 'z', 11, '#1565c0'))
    return shed(extra=ex)


def _gusset():
    o = poly([(40, 150), (70, 150), (70, 40), (40, 40)], '#dfe6f3', NAVY, 1)
    o += poly([(40, 40), (220, 10), (220, 40), (70, 62)], '#dfe6f3', NAVY, 1)
    o += poly([(70, 62), (70, 110), (125, 54)], GOLD, NAVY, 1.2, 'fill-opacity="0.8"')
    o += label((86, 80), (130, 100), 'bản mã (gusset)')
    o += text(48, 140, 'cột', 8, NAVY)
    o += text(170, 34, 'kèo', 8, NAVY)
    return section_box(o, 'Task 7 bỏ chi tiết này')


def _knee():
    o = poly([(40, 150), (70, 150), (70, 40), (40, 40)], '#dfe6f3', NAVY, 1)
    o += poly([(40, 40), (220, 10), (220, 40), (70, 62)], '#dfe6f3', NAVY, 1)
    o += line((70, 120), (140, 52), GOLD, 5)
    o += label((105, 86), (130, 110), 'thanh chống góc')
    o += text(48, 140, 'cột', 8, NAVY)
    o += text(170, 34, 'kèo', 8, NAVY)
    return section_box(o)


def _strap():
    o = text(60, 24, 'thanh vuông 30 (cũ)', 8.5, GREY, 'middle')
    o += poly([(45, 60), (75, 60), (75, 90), (45, 90)], '#cfd5e2', GREY, 1)
    o += dim((45, 100), (75, 100), '30', (0, 11))
    o += text(170, 24, 'dây đai 50 × 1 (mới)', 8.5, NAVY, 'middle')
    o += poly([(145, 73), (195, 73), (195, 77), (145, 77)], GOLD, NAVY, 0.8)
    o += dim((145, 90), (195, 90), '50', (0, 11))
    o += label((195, 75), (205, 55), '1 mm')
    return section_box(o, 'mặt cắt ngang thanh giằng')


def _section():
    o, (x0, y0, b, h, l) = c_profile(55, 80, 0.5)
    o += tophat(130, 100, 1.1)
    o += pline([(190, 50), (190, 110), (230, 110)], NAVY, 2.6)
    o += text(55, 145, 'chữ C', 8.5, NAVY, 'middle') + text(130, 145, 'top-hat (Ω)', 8.5, NAVY, 'middle')
    o += text(205, 145, 'chữ L', 8.5, NAVY, 'middle')
    return svg(o)


def _cee():
    o, (x0, y0, b, h, l) = c_profile(110, 80, 0.55)
    o += dim((x0 - 14, y0), (x0 - 14, y0 + h), '', (0, 0))
    o += text(x0 - 18, y0 + h / 2 + 3, '200', 8.5, NAVY, 'end')
    o += dim((x0, y0 - 9), (x0 + b, y0 - 9), '100', (0, -4))
    o += dim((x0 + b + 10, y0), (x0 + b + 10, y0 + l), '', (0, 0))
    o += text(x0 + b + 14, y0 + l / 2 + 3, '20', 8.5, NAVY)
    o += label((x0 + 1, y0 + h * 0.7), (x0 + 74, y0 + h * 0.72), 'dày 2')
    return svg(o)


def _webflange():
    o, (x0, y0, b, h, l) = c_profile(80, 80, 0.55)
    o += line((x0, y0), (x0, y0 + h), GOLD, 5)                               # bụng
    o += line((x0, y0), (x0 + b, y0), '#e3b341', 5) + line((x0, y0 + h), (x0 + b, y0 + h), '#e3b341', 5)  # cánh
    o += line((x0 + b, y0), (x0 + b, y0 + l), RED, 5) + line((x0 + b, y0 + h), (x0 + b, y0 + h - l), RED, 5)  # mép gấp
    o += label((x0, y0 + h / 2), (x0 + 75, y0 + h / 2), 'bụng (web)')
    o += label((x0 + b / 2, y0), (x0 + 95, y0 - 8), 'cánh (flange)')
    o += label((x0 + b, y0 + l / 2), (x0 + 95, y0 + 22), 'mép gấp (lip)')
    o += label((x0 + b / 2, y0 + h), (x0 + 95, y0 + h + 4), 'cánh')
    return svg(o)


def _tophat():
    o = poly([(60, 112), (180, 112), (180, 140), (60, 140)], '#dfe6f3', NAVY, 1)
    o += text(120, 130, 'cột', 8.5, NAVY, 'middle')
    o += tophat(120, 112, 2.2, GOLD)
    o += line((40, 50), (200, 50), GREY, 2.4)
    o += text(120, 42, 'tôn tường bắt vào đỉnh mũ', 8.5, GREY, 'middle', '400')
    o += label((80, 112), (20, 96), 'chân', 'start')
    return svg(o)


def _angle():
    o = pline([(80, 30), (80, 120), (170, 120)], GOLD, 4)
    o += dim((66, 30), (66, 120), '', (0, 0)) + text(62, 80, '100', 8.5, NAVY, 'end')
    o += dim((80, 134), (170, 134), '100', (0, 11))
    o += label((80, 70), (110, 70), 'dày 1 mm')
    return svg(o)


def _sheeting():
    return shed({'roof', 'sidewall'}, lambda P: label(P(W, 1.5, L * 0.6), (200, 150), 'tôn tường')
                + label(P(W * 0.75, H + R / 2, L * 0.6), (170, 20), 'tôn mái'))


def _profiles():
    o = ''
    names = [('corro', 'Corrugated'), ('trimdek', 'Trimdek'), ('lorib', 'Lo-Rib'), ('tl5', 'TL-5')]
    for i, (k, n) in enumerate(names):
        y = 34 + i * 34
        o += wave(80, y, 150, k, 7)
        o += text(8, y - 1, n, 9, NAVY)
    return svg(o)


def _corro():
    o = wave(20, 100, 200, 'corro', 18, NAVY, 2.2)
    o += text(120, 40, 'sóng tròn lượn đều', 9, NAVY, 'middle')
    return svg(o)


def _trapez():
    o = wave(20, 70, 200, 'trimdek', 10, NAVY, 2)
    o += text(20, 50, 'Trimdek', 8.5, NAVY)
    o += wave(20, 135, 200, 'tl5', 10, NAVY, 2)
    o += text(20, 98, 'TL-5', 8.5, NAVY)
    return svg(o)


def _rib():
    o = wave(20, 110, 200, 'trimdek', 12, NAVY, 2)
    pitch = 50
    o += poly([(20 + pitch - 11 - 12, 110), (20 + pitch - 11 - 6, 110 - 19), (20 + pitch - 6, 110 - 19), (20 + pitch, 110)],
              GOLD, GOLD, 1, 'fill-opacity="0.6"')
    o += label((20 + pitch - 9, 92), (90, 50), 'một gân (rib)')
    return svg(o)


def _flashing():
    o = line((60, 30), (60, 140), GREY, 2.4) + line((60, 140), (200, 140), GREY, 2.4)
    o += text(64, 40, 'tôn tường A', 8, GREY, 'start', '400') + text(150, 132, 'tôn tường B', 8, GREY, 'middle', '400')
    o += pline([(50, 60), (50, 150), (170, 150)], GOLD, 3.4)
    o += label((50, 100), (8, 96), 'nẹp', 'start')
    o += label((56, 150), (100, 110), 'cách tôn 1 mm')
    return section_box(o, 'nhìn từ trên xuống, góc nhà')


def _endcap():
    o = poly([(70, 40), (170, 40), (170, 140), (70, 140)], 'none', GREY, 0.8, 'stroke-dasharray="3 2"')
    o += poly([(70, 140), (170, 140), (170, 40), (70, 73)], GOLD, NAVY, 1.4, 'fill-opacity="0.7"')
    o += text(176, 90, 'mặt ngoài 150', 8.5, NAVY)
    o += text(64, 110, 'sát tường 100', 8.5, NAVY, 'end')
    o += dim((70, 152), (170, 152), '150', (0, 11))
    return section_box(o)


def _gutter():
    o = line((40, 20), (40, 150), GREY, 2.4)
    o += pline([(48, 52), (48, 102), (148, 102), (148, 2 + 0)], NAVY, 2.6)
    o += pline([(48, 52), (48, 102), (148, 102), (148, 2)], GOLD, 1.4)
    o += dim((60, 116), (136, 116), '150', (0, 11))
    o += dim((162, 2), (162, 102), '', (0, 0)) + text(166, 56, '150', 8.5, NAVY)
    o += dim((30, 52), (30, 102), '', (0, 0))
    o += text(26, 80, '100', 8.5, NAVY, 'end')
    o += text(98, 80, 'nước', 8.5, '#1565c0', 'middle', '400')
    o += line((52, 90), (144, 90), '#90caf9', 3)
    return section_box(o, 'mặt cắt máng hở 3 mặt, tôn 1 mm')


def _dia():
    o = f'<circle cx="120" cy="80" r="50" fill="#f6f8fc" stroke="{NAVY}" stroke-width="3"/>'
    o += f'<circle cx="120" cy="80" r="45" fill="none" stroke="{GREY}" stroke-width="0.8"/>'
    o += arrow((120, 80), (70, 80), RED, 1.2) + arrow((120, 80), (170, 80), RED, 1.2)
    o += text(120, 74, 'Ø100', 11, RED, 'middle')
    return svg(o)


def _opening():
    def ex(P):
        o = ''
        # khung cửa cắt girt trên tường bên
        o += poly([P(W, 0, 3.2), P(W, 0, 5.0), P(W, 2.4, 5.0), P(W, 2.4, 3.2)], '#ffffff', GOLD, 2.6)
        return o
    return frame(set(), ex)


def _options():
    def ex(P):
        return (poly([P(0, 0, L / 2), P(W, 0, L / 2), P(W, H, L / 2), P(W / 2, H + R, L / 2), P(0, H, L / 2)],
                     GOLD, GOLD, 1.6, 'fill-opacity="0.5"') +
                label(P(W / 2, H / 2, L / 2), (190, 20), 'vách ngăn'))
    return frame(set(), ex)


def _mesh():
    o = ''
    pts = [(30, 120), (80, 40), (130, 110), (170, 50), (215, 115), (110, 145)]
    tris = [(0, 1, 2), (1, 3, 2), (2, 3, 4), (0, 2, 5), (2, 4, 5)]
    for a, b, c in tris:
        o += poly([pts[a], pts[b], pts[c]], '#dfe6f3', NAVY, 1.2)
    o += poly([pts[1], pts[3], pts[2]], GOLD, NAVY, 1.4, 'fill-opacity="0.7"')
    o += label((130, 70), (150, 22), 'một tam giác')
    return svg(o)


def _extrude():
    # outline C (phẳng) -> mũi tên -> thanh đùn
    o, _ = c_profile(35, 80, 0.3)
    o += text(35, 130, 'outline', 8.5, NAVY, 'middle')
    o += arrow((62, 80), (92, 80), RED, 1.4)
    dx, dy = 110, -40
    front = [(110, 52), (110, 108)]
    o += poly([(110, 52), (110 + dx, 52 + dy), (110 + dx, 108 + dy), (110, 108)], '#dfe6f3', NAVY, 1)
    o += poly([(110, 52), (125, 52), (125 + dx, 52 + dy), (110 + dx, 52 + dy)], '#c7d1e6', NAVY, 1)
    o2, _ = c_profile(117.5, 80, 0.28, NAVY, hl=None)
    o += o2
    o += text(170, 130, 'đùn theo chiều dài', 8.5, NAVY, 'middle')
    return svg(o)


def _mitre():
    o = poly([(40, 40), (180, 40), (180, 60), (60, 60)], '#dfe6f3', NAVY, 1.2)
    o += poly([(40, 40), (60, 60), (60, 150), (40, 150)], '#dfe6f3', NAVY, 1.2)
    o += line((40, 40), (60, 60), RED, 2.4)
    o += label((50, 50), (100, 100), 'cắt chéo 45°')
    return svg(o)


def _normal():
    o = poly([(40, 120), (150, 130), (210, 80), (100, 70)], '#dfe6f3', NAVY, 1.2)
    o += arrow((125, 100), (118, 28), RED, 1.8)
    o += text(126, 32, 'pháp tuyến', 9, RED)
    o += text(60, 118, 'mặt mái', 8.5, GREY, 'start', '400')
    return svg(o)


def _roll():
    o = poly([(40, 95), (190, 55), (200, 70), (50, 110)], '#dfe6f3', NAVY, 1.2)
    o += f'<ellipse cx="200" cy="62" rx="14" ry="26" fill="none" stroke="{RED}" stroke-width="1.4"/>'
    o += arrow((212, 46), (206, 39), RED, 1.4)
    o += text(140, 130, 'xoay quanh trục của thanh (roll)', 8.5, RED, 'middle')
    return svg(o)


def _bbox():
    o, (x0, y0, b, h, l) = c_profile(120, 80, 0.5)
    o += poly([(x0 - 3, y0 - 3), (x0 + b + 3, y0 - 3), (x0 + b + 3, y0 + h + 3), (x0 - 3, y0 + h + 3)],
              'none', RED, 1.2, 'stroke-dasharray="4 2"')
    o += text(x0 + b + 8, y0 + 8, 'hộp bao', 9, RED)
    return svg(o)


def _zfight():
    o = ''
    for i in range(12):
        c = '#c9a227' if (i * 7 % 3) else '#8a93a6'
        o += poly([(30 + i * 15, 40), (45 + i * 15, 40), (45 + i * 15, 120), (30 + i * 15, 120)], c, 'none', 0)
    o += text(120, 30, 'hai mặt trùng nhau → hình chớp', 8.5, RED, 'middle')
    o += text(120, 140, 'cách nhau 1 mm → hết chớp', 8.5, '#1e7d34', 'middle')
    return svg(o)


def _fps():
    vals = [14, 15, 14, 16, 15, 14, 22, 15, 14, 15, 16, 14, 30, 15, 14, 15]
    o = line((30, 130), (225, 130), GREY, 1) + line((30, 20), (30, 130), GREY, 1)
    for i, v in enumerate(vals):
        x = 36 + i * 11.8
        hgt = v * 3.2
        o += poly([(x, 130), (x + 8, 130), (x + 8, 130 - hgt), (x, 130 - hgt)], GOLD if v > 20 else '#9aa8c4', 'none', 0)
    o += line((30, 130 - 21 * 3.2), (225, 130 - 21 * 3.2), RED, 1, 'stroke-dasharray="4 2"')
    o += text(225, 130 - 21 * 3.2 - 4, 'p95', 9, RED, 'end')
    o += text(128, 150, 'thời gian vẽ mỗi khung hình (ms)', 8, GREY, 'middle', '400')
    return svg(o)


def _box(x, y, w, h, title, lines_, hl=False):
    o = poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], '#fff7e0' if hl else '#f6f8fc', GOLD if hl else NAVY, 1.2)
    o += poly([(x, y), (x + w, y), (x + w, y + 16), (x, y + 16)], NAVY, NAVY, 1)
    o += text(x + 6, y + 11.5, title, 8.5, '#ffffff')
    for i, s in enumerate(lines_):
        o += text(x + 6, y + 30 + i * 13, s, 8.5, NAVY, 'start', '400')
    return o


def _terminal(lines_):
    o = poly([(20, 25), (220, 25), (220, 135), (20, 135)], '#1d2433', '#1d2433', 1)
    for i, (s, c) in enumerate(lines_):
        o += f'<text x="30" y="{48 + i * 18}" font-size="9" fill="{c}" font-family="Consolas,monospace">{s}</text>'
    return svg(o)


def _bom():
    return svg(_box(30, 20, 180, 120, 'Bảng vật tư (BOM)',
                    ['Cột C200 × 8 cây', 'Xà gồ mái × 14 cây', 'Tôn mái Corro × 46 m²', 'Máng xối × 24 m',
                     'Ống xả × 4 ống', '… → tính ra giá']))


def _pricebook():
    o = f'<ellipse cx="80" cy="40" rx="45" ry="12" fill="#dfe6f3" stroke="{NAVY}" stroke-width="1.2"/>'
    o += f'<path d="M35 40 V115 A45 12 0 0 0 125 115 V40" fill="#dfe6f3" stroke="{NAVY}" stroke-width="1.2"/>'
    o += f'<path d="M35 65 A45 12 0 0 0 125 65 M35 90 A45 12 0 0 0 125 90" fill="none" stroke="{NAVY}" stroke-width="0.8"/>'
    o += text(80, 140, 'SQLite', 9, NAVY, 'middle')
    o += _box(140, 30, 90, 90, 'giá', ['Corro: có', 'Lo-Rib: có', 'TL-5: có', 'Trimdek: không'])
    return svg(o)


def _missing():
    o = poly([(20, 50), (220, 50), (220, 110), (20, 110)], '#fdecea', RED, 1.4)
    o += text(34, 74, '⚠ Không tính được giá', 10, RED)
    o += text(34, 94, 'SHEETING_PRICE_MISSING: Trimdek', 8.5, NAVY, 'start', '400')
    return svg(o)


def _doc(title, rows):
    return svg(_box(40, 15, 160, 130, title, rows))


def _contract():
    o = _box(10, 50, 70, 60, 'Trang web', ['gửi thiết kế'])
    o += _box(160, 50, 70, 60, 'Máy chủ API', ['nhận, kiểm'])
    o += _box(88, 15, 64, 50, 'contract', ['cùng 1 khuôn'], True)
    o += arrow((80, 95), (158, 95), NAVY, 1.2) + arrow((158, 103), (80, 103), NAVY, 1.2)
    return svg(o)


def _sanitise():
    o = poly([(50, 30), (190, 30), (135, 90), (135, 120), (105, 120), (105, 90)], '#dfe6f3', NAVY, 1.2)
    o += text(70, 24, 'màu: "xanh" ✓', 8.5, '#1e7d34') + text(150, 24, 'màu: "abc" ✗', 8.5, RED)
    o += text(120, 140, 'chỉ giữ giá trị hợp lệ', 8.5, NAVY, 'middle')
    return svg(o)


def _localstorage():
    o = poly([(20, 20), (220, 20), (220, 140), (20, 140)], '#f6f8fc', NAVY, 1.2)
    o += poly([(20, 20), (220, 20), (220, 36), (20, 36)], '#dfe6f3', NAVY, 1)
    o += text(30, 31, 'localhost/quote', 8, NAVY, 'start', '400')
    o += _box(110, 60, 100, 70, 'localStorage', ['thiết kế đã lưu', 'mở lại không mất'], True)
    return svg(o)


def _dealer():
    o = _box(10, 30, 105, 100, 'Khách — Guest', ['/quote', 'không tài khoản', 'không hiện giá'])
    o += _box(125, 30, 105, 100, 'Đại lý — Dealer', ['trình soạn báo giá', 'có đăng nhập', 'có giá, BOM'], True)
    return svg(o)


def _summary():
    return svg(_box(40, 15, 160, 130, 'Design summary',
                    ['Loại: Garage', 'Kích thước: 9 × 12 m', 'Mái: gable 10°', 'Tôn: Corro', 'Cửa: 1 cửa cuốn']))


def _spec():
    return _doc('Spec', ['R1 … yêu cầu 1', 'R6 … yêu cầu 6', 'Q1 → khách trả lời', 'Q6 → khách trả lời'])


def _render():
    o = f'<polygon points="30,110 70,80 110,100 70,130" fill="#dfe6f3" stroke="{NAVY}" stroke-width="1"/>'
    o += f'<polygon points="30,110 30,60 70,30 70,80" fill="#eef1f7" stroke="{NAVY}" stroke-width="1"/>'
    o += f'<polygon points="70,80 70,30 110,50 110,100" fill="#c7d1e6" stroke="{NAVY}" stroke-width="1"/>'
    o += arrow((120, 80), (150, 80), RED, 1.4)
    o += poly([(156, 40), (226, 40), (226, 115), (156, 115)], '#ffffff', NAVY, 1.2)
    o += text(191, 132, 'màn hình', 8.5, NAVY, 'middle')
    o += text(70, 148, 'mô hình 3D', 8.5, NAVY, 'middle')
    o += poly([(170, 95), (190, 80), (212, 92), (192, 108)], '#dfe6f3', NAVY, 0.8)
    return svg(o)


def _pvc():
    o = poly([(70, 20), (110, 20), (110, 150), (70, 150)], '#ffffff', NAVY, 1.4)
    o += line((80, 24), (80, 146), '#dfe3ea', 3)
    o += f'<ellipse cx="170" cy="80" rx="34" ry="34" fill="#ffffff" stroke="{NAVY}" stroke-width="5"/>'
    o += text(170, 84, 'Ø100', 10, NAVY, 'middle')
    o += text(90, 14, 'ống PVC', 9, NAVY, 'middle')
    o += text(170, 132, 'luôn màu trắng', 9, NAVY, 'middle')
    return svg(o)


def _texture():
    o = poly([(15, 30), (115, 30), (115, 110), (15, 110)], '#cfd5e2', NAVY, 1)
    for i in range(1, 10):
        o += line((15 + i * 10, 30), (15 + i * 10, 110), '#8a93a6', 1.4)
    o += text(65, 128, 'ảnh dán (phẳng)', 9, NAVY, 'middle')
    o += wave(130, 95, 100, 'trimdek', 9, NAVY, 2)
    o += text(180, 128, 'gân hình khối', 9, NAVY, 'middle')
    o += text(65, 22, 'trước Task 9', 8.5, GREY, 'middle', '400') + text(180, 22, 'sau Task 9', 8.5, GREY, 'middle', '400')
    return svg(o)


# term (cột 1) -> nguồn ảnh
ART = {
    'Span': _span, 'Length': _length, 'Bay': _bay,
    'Gable roof': lambda: shed({'roof'}),
    'Gable / End wall': lambda: shed({'endwall'}),
    'Side wall': lambda: shed({'sidewall'}),
    'Skillion roof': lambda: shed({'roof'}, kind='skillion'),
    'Carport': lambda: shed({'column'}, walls=False),
    'Garage': 'img/glossary/garage.png',
    'Pitch': _pitch,
    'Eave': lambda: shed({'eave'}, lambda P: label(P(W, H, L * 0.55), (200, 30), 'mép mái')),
    'Ridge / Apex': lambda: shed({'ridge', 'apex'}, lambda P: label(P(W / 2, H + R, 0), (14, 30), 'đỉnh hồi')
                                 + label(P(W / 2, H + R, L * 0.6), (150, 14), 'nóc')),
    'Overhang': _overhang, 'Soffit': _soffit,
    'Slab': lambda: shed({'slab'}),
    'Wall line': _wallline, 'Frame line (FRAME_LINE)': _frameline,
    'Toạ độ x / y / z': _axes,
    'Portal frame': lambda: frame({'portal'}, lambda P: label(P(W, H / 2, L / 3), (196, 150), '1 khung')),
    'Column': lambda: frame({'column'}),
    'Rafter': lambda: frame({'rafter'}),
    'Mullion / End-wall column': lambda: frame({'mullion'}),
    'Purlin': lambda: frame({'purlin'}),
    'Girt': lambda: frame({'girt'}),
    'Gable girt (girt-gable-1/2)': lambda: frame({'gablegirt'}),
    'Eave Cee / Eave purlin': lambda: frame({'eavecee'}),
    'Knee brace': _knee, 'Gusset': _gusset,
    'Bracing / Wind bracing': lambda: frame({'bracing'}),
    'Strap': _strap, 'Section': _section, 'C-section (Cee)': _cee, 'Web / Flange / Lip': _webflange,
    'Top-hat': _tophat, 'Angle': _angle,
    'Sheeting / Cladding': _sheeting, 'Profile': _profiles, 'Corrugated (Corro)': _corro,
    'Trimdek / Lo-Rib / TL-5': _trapez, 'Rib': _rib, 'Flashing': _flashing,
    'Barge (barge flashing)': lambda: shed({'barge'}),
    'Ridge cap': lambda: shed({'ridge'}),
    'Corner flashing / trim': lambda: shed({'corner'}),
    'Base trim': lambda: shed({'base'}),
    'Gutter': _gutter, 'End cap': _endcap,
    'Downpipe': lambda: shed({'downpipe'}, lambda P: label(P(W + 0.15, 1.2, 0.35), (205, 150), 'ống xả', 'end')),
    'PVC': _pvc,
    'Ø': _dia,
    'Skylight': lambda: shed({'skylight'}),
    'Roller door': lambda: shed({'roller'}),
    'PA door (Personal Access)': lambda: shed({'pa'}),
    'Opening': _opening, 'Options / Extras': _options,
    'Baseline': 'img/glossary/baseline-garage.png',
    'Guest': 'img/guest-perf-fix/after/design-1440.png',
    'Dealer': _dealer,
    'Preset': 'img/glossary/skillion-preset.png',
    'BOM (Bill of Materials)': _bom, 'Price book': _pricebook, 'SHEETING_PRICE_MISSING': _missing,
    'KNOWN-DEVIATIONS': lambda: _doc('KNOWN-DEVIATIONS.md', ['1 dòng = 1 chỗ cố ý khác', 'bản desktop', '— lý do', '— số liệu']),
    'Spec R… / Q…': _spec,
    'View mode': 'img/glossary/view-mode-no-roof.png',
    'Render': _render,
    'Texture': _texture,
    'Mesh / Geometry': _mesh, 'Outline / Extrude': _extrude, 'Mitre': _mitre, 'Normal': _normal,
    'Roll / Euler': _roll, 'Bounding box (bbox)': _bbox, 'Z-fighting': _zfight, 'fps / p95': _fps,
    'Typecheck / Build': lambda: _terminal([('$ pnpm typecheck', '#cfd5e2'), ('✓ không lỗi kiểu', '#7bd88f'),
                                            ('$ pnpm build', '#cfd5e2'), ('✓ đóng gói xong', '#7bd88f')]),
    'Test (vitest)': lambda: _terminal([('$ pnpm test', '#cfd5e2'), ('✓ 1290 qua', '#7bd88f'),
                                        ('↓ 16 bỏ qua', '#f0c674'), ('✗ 0 lỗi', '#cfd5e2')]),
    'Contract': _contract, 'Sanitise': _sanitise, 'localStorage': _localstorage,
    'Design summary': _summary,
}

# chú thích nhỏ dưới ảnh chụp thật
PHOTO_CAP = {
    'Garage': 'ảnh 3D thật: garage 9 × 12 m',
    'Baseline': 'ảnh baseline (trước khi sửa)',
    'Guest': 'trang /quote (máy tính)',
    'Preset': 'ảnh 3D thật: mẫu skillion',
    'View mode': 'ảnh 3D thật: chế độ No roof',
}


def art_for(term):
    a = ART.get(term)
    if a is None:
        return None
    if isinstance(a, str):
        return ('img', a)
    return ('svg', a())
