"""
Contrast measurements for the Guest's ribbed walls (plan 03/12, contrast round).

    python qa/guest-sheeting-3d-2026-12-03/measure.py [dir]

`dir` defaults to `after` (the pre-contrast shots). Prints mean/p10/p90 and p10/p90 for the regions in
the plan's Fact table, the two wall means in 1-home.png, and the same for shots 9–13. Uses PIL + numpy
only — the system Python already has both.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
DIR = HERE / (sys.argv[1] if len(sys.argv) > 1 else 'after')

# The plan's Fact regions: (file, row y, x0, x1). A single row keeps it comparable to the sample's own
# measurement; the wall fills those rows.
REGIONS = [
    ('reference/7.png', 300, 300, 1100),
    ('reference/11.png', 350, 20, 780),
    ('reference/11.png', 300, 960, 1400),
    ('2-front-straight.png', 300, 280, 680),
    ('3-acute-side.png', 350, 660, 1040),
    ('4-closeup-corner.png', 350, 230, 640),
]

# 1-home: a 60 × 60 block in the middle of each visible wall. The home camera stands at +x, +z, so the
# back wall (z = length) and the right wall (x = span) are what the photograph shows. Coordinates were
# projected from `cameraFrameFor` and checked to land on the grey sheeting, not the door or the roof.
HOME_WALLS = {
    'back (x=4.5,z=6)': (581, 388),
    'right (x=9,z=3)': (875, 424),
}
HOME_BOX = 30
# A 40 × 40 block on the Surfmist roof in 1-home.png (projected point 4.5, 3.4, 3). The roof must not
# blow out to white under the new key light.
ROOF = (695, 242)
ROOF_BOX = 20


def grey(path: Path) -> np.ndarray:
    return np.asarray(Image.open(path).convert('L'), dtype=np.float64)


def stats(values: np.ndarray) -> dict[str, float]:
    p10 = float(np.percentile(values, 10))
    p90 = float(np.percentile(values, 90))
    return {
        'mean': round(float(values.mean()), 1),
        'p10': round(p10, 1),
        'p90': round(p90, 1),
        'p10/p90': round(p10 / p90, 3) if p90 else 0.0,
    }


def row_at(path: Path, y: int, x0: int, x1: int) -> np.ndarray:
    img = grey(path)
    return img[y, x0:x1]


def main() -> None:
    out: dict[str, object] = {'dir': str(DIR)}
    print(f'== {DIR.name}: plan regions')
    for name, y, x0, x1 in REGIONS:
        path = HERE / name if name.startswith('reference/') else DIR / name
        if not path.exists():
            print(f'  {name:24} MISSING')
            continue
        s = stats(row_at(path, y, x0, x1))
        print(f'  {name:28} y={y} x={x0}-{x1}  ' + '  '.join(f'{k}={v}' for k, v in s.items()))
        out[name] = s

    home = DIR / '1-home.png'
    if home.exists():
        img = grey(home)
        print('== 1-home wall means (60 px box)')
        means = {}
        for label, (x, y) in HOME_WALLS.items():
            box = img[y - HOME_BOX:y + HOME_BOX, x - HOME_BOX:x + HOME_BOX]
            s = stats(box.ravel())
            means[label] = s
            print(f'  {label:20} ' + '  '.join(f'{k}={v}' for k, v in s.items()))
        vals = [v['mean'] for v in means.values()]
        spread = round(max(vals) - min(vals), 1)
        print(f'  spread={spread}  sunny(max)={max(vals)}')
        out['home'] = {'walls': means, 'spread': spread, 'sunny': max(vals)}
        roof = img[ROOF[1] - ROOF_BOX:ROOF[1] + ROOF_BOX, ROOF[0] - ROOF_BOX:ROOF[0] + ROOF_BOX]
        s = stats(roof.ravel())
        print(f'  roof Surfmist {ROOF[0]},{ROOF[1]} ' + '  '.join(f'{k}={v}' for k, v in s.items()))
        out['roof'] = s

    print('== other shots: same wall row as 3-acute (y=350, x=660–1040)')
    for name in ['9-horizontal-cladding.png', '10-corro.png', '11-lo-rib.png', '12-tl-5.png', '13-monument.png']:
        path = DIR / name
        if not path.exists():
            print(f'  {name:28} MISSING')
            continue
        s = stats(row_at(path, 350, 660, 1040))
        print(f'  {name:28} ' + '  '.join(f'{k}={v}' for k, v in s.items()))
        out[name] = s

    print('== elevations: wall mean (row 350, x 350–1050)')
    for name in ['14-elev-back.png', '15-elev-left.png']:
        path = DIR / name
        if not path.exists():
            print(f'  {name:28} MISSING')
            continue
        s = stats(row_at(path, 350, 350, 1050))
        print(f'  {name:28} ' + '  '.join(f'{k}={v}' for k, v in s.items()))
        out[name] = s

    print(json.dumps(out))


if __name__ == '__main__':
    main()
