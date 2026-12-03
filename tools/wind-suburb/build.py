"""
Build the offline "state + suburb name -> wind region" table from ABS SAL polygons and the GA wind
region dataset.

Run with the tool's own virtual environment:

    .venv/Scripts/python build.py

Inputs (downloaded by hand, see README.md):
    in/sal/SAL_2021_AUST_GDA2020.shp   ABS ASGS Edition 3, Suburbs and Localities 2021, GDA2020
    in/ga/as1170windzones.shp          GA 1170.2 Wind Regions for Australia

Output:
    packages/core/src/domain/suburbWindRegionData.ts

Rules (from docs/plans/2026-12-02-guest-wind-region-prompt.md, 5b):
  - GA codes collapse to a letter: A0–A5 -> A, B1/B2 -> B, C -> C, D -> D.
  - Both datasets are projected to **EPSG:3577** (GDA94 / Australian Albers, metres), each SAL
    polygon is simplified to 50 m, and the **2 000 m** margin is a real distance in metres — not
    2 000/111 320 degrees, which is only 1.4–2.0 km east–west at Australian latitudes.
  - After buffering, exactly one letter touched -> that letter. Two or more -> null. None (all sea, or
    outside every ring) -> null.
  - Names: uppercase, trimmed, ABS's disambiguating suffix (" (Vic.)", " (NSW)") removed. Two names
    that collide inside one state after normalisation -> null for both.
  - Only rows with a letter are written out.

Pure data and geometry maths: no network, no database writes. The suburb list itself is read from the
published price book (SQLite, read-only) only to report coverage numbers.
"""

from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path

import shapefile
from shapely.geometry import MultiPolygon, Polygon, shape
from pyproj import Transformer
from shapely.ops import transform as shapely_transform
from shapely.ops import unary_union
from shapely.prepared import prep

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT_TS = ROOT / 'packages/core/src/domain/suburbWindRegionData.ts'
BOOKS = ROOT / 'data/price-books'

# The datasets are projected to EPSG:3577 (metres) before any distance is measured, so the margin is
# 2 000 m in every direction. Measuring in degrees used to make the east–west margin 1.4–2.0 km.
MARGIN_M = 2000
# Simplification tolerance, in metres, in the same projected space.
SIMPLIFY_M = 50
# WGS84 longitude/latitude (the shapefiles' CRS, GDA2020 ≈ WGS84 at this tolerance) → Australian Albers.
TO_ALBERS = Transformer.from_crs('EPSG:4326', 'EPSG:3577', always_xy=True)

STATE_CODES = {
    'New South Wales': 'NSW',
    'Victoria': 'VIC',
    'Queensland': 'QLD',
    'South Australia': 'SA',
    'Western Australia': 'WA',
    'Tasmania': 'TAS',
    'Northern Territory': 'NT',
    'Australian Capital Territory': 'ACT',
    'Other Territories': 'OT',
}

LETTERS = {'A0': 'A', 'A1': 'A', 'A2': 'A', 'A3': 'A', 'A4': 'A', 'A5': 'A', 'B1': 'B', 'B2': 'B', 'C': 'C', 'D': 'D'}

SUFFIX = re.compile(r'\s*\([^)]*\)\s*$')


def normalise(name: str) -> str:
    return SUFFIX.sub('', name.strip()).strip().upper()


def shapely_of(record) -> Polygon | MultiPolygon:
    return shape(record.__geo_interface__)


def to_metres(geometry: Polygon | MultiPolygon) -> Polygon | MultiPolygon:
    """Project a WGS84 geometry to EPSG:3577, where one unit is one metre."""
    return shapely_transform(lambda x, y: TO_ALBERS.transform(x, y), geometry)


def main() -> None:
    # ---------------------------------------------------------------- GA wind regions
    ga = shapefile.Reader(str(HERE / 'in/ga/as1170windzones'))
    per_letter: dict[str, list] = {}
    for rec in ga.shapeRecords():
        code = str(rec.record['region']).strip().upper()
        letter = LETTERS.get(code)
        if letter is None:
            raise SystemExit(f'unexpected GA region code {code!r}')
        per_letter.setdefault(letter, []).append(to_metres(shapely_of(rec.shape)))
    unions = {letter: unary_union(geoms) for letter, geoms in per_letter.items()}
    # `intersects` on a prepared geometry is an index lookup; `intersection(...).area` is the expensive
    # call, so it is asked only of letters the buffer actually reaches.
    prepared = {letter: prep(geom) for letter, geom in unions.items()}
    print('GA letters:', {k: len(v) for k, v in per_letter.items()})

    # ---------------------------------------------------------------- SAL suburbs
    sal = shapefile.Reader(str(HERE / 'in/sal/SAL_2021_AUST_GDA2020'))
    rows: list[tuple[str, str, str, bool]] = []  # state, name, letter, ambiguous
    seen: dict[tuple[str, str], int] = {}
    boundary = 0
    no_region = 0

    for index, rec in enumerate(sal.iterShapeRecords()):
        state_name = str(rec.record['STE_NAME21']).strip()
        state = STATE_CODES.get(state_name)
        if state is None:
            continue
        name = normalise(str(rec.record['SAL_NAME21']))
        if name == '':
            continue
        if rec.shape.shapeType == 0:  # a NULL shape: no geometry to place
            rows.append((state, name, '', False))
            seen[(state, name)] = seen.get((state, name), 0) + 1
            continue
        polygon = to_metres(shapely_of(rec.shape))
        if polygon.is_empty:
            rows.append((state, name, '', False))
            seen[(state, name)] = seen.get((state, name), 0) + 1
            continue
        if not polygon.is_valid:
            polygon = polygon.buffer(0)
        # Simplify to 50 m: far below the 2 km margin, and a simplified polygon answers the distance
        # test the same way at a fraction of the cost.
        simplified = polygon.simplify(SIMPLIFY_M)
        hits = []
        for letter, geom in unions.items():
            if prepared[letter].intersects(simplified):
                # Overlap (or a shared border with zero area): the letter is `hit` either way, and a
                # zero-area touch is a boundary touch, which the margin below also counts.
                hits.append(letter)
            elif geom.distance(simplified) <= MARGIN_M:
                # Within 2 000 m of this region: the margin counts it.
                hits.append(letter)
        if len(hits) == 1:
            letter = hits[0]
        elif len(hits) > 1:
            letter = ''
            boundary += 1
        else:
            letter = ''
            no_region += 1
        rows.append((state, name, letter, len(hits) > 1))
        seen[(state, name)] = seen.get((state, name), 0) + 1
        if index % 2000 == 0:
            print(f'  ... {index}/{len(sal)}')

    # A name that repeats inside one state cannot identify one place: drop it.
    duplicated = {key for key, count in seen.items() if count > 1}
    table: dict[str, dict[str, str]] = {}
    null_duplicate = 0
    for state, name, letter, _ in rows:
        if (state, name) in duplicated:
            null_duplicate += 1
            continue
        if letter == '':
            continue
        table.setdefault(state, {})[name] = letter

    # ---------------------------------------------------------------- coverage numbers
    book = None
    if BOOKS.is_dir():
        candidates = sorted(BOOKS.glob('*.db'))
        if candidates:
            book = candidates[-1]
    book_total = book_matched = book_letter = book_boundary = book_missing = 0
    if book is not None:
        con = sqlite3.connect(f'file:{book}?mode=ro', uri=True)
        try:
            cur = con.execute(
                "SELECT DISTINCT upper(trim(State_id)) AS st, trim(surburb_name) AS name FROM country_surburb"
            )
            for state, name in cur:
                book_total += 1
                key = normalise(name or '')
                if not key:
                    book_missing += 1
                    continue
                if (state, key) in seen:
                    book_matched += 1
                    letter = table.get(state, {}).get(key)
                    if letter:
                        book_letter += 1
                    elif (state, key) in duplicated:
                        book_boundary += 1
                    else:
                        book_boundary += 1
                else:
                    book_missing += 1
        finally:
            con.close()

    print('SAL rows with one letter:', sum(len(v) for v in table.values()))
    print('SAL ambiguous (>=2 letters):', boundary, ' no region (sea/outside):', no_region, ' duplicate name:', null_duplicate)
    print('country_surburb rows:', book_total, ' matched to SAL:', book_matched, ' with a letter:', book_letter,
          ' null in SAL:', book_boundary, ' not found:', book_missing)

    # ---------------------------------------------------------------- the generated file
    states = sorted(table)
    lines = [
        '/**',
        ' * Suburb and locality name -> AS/NZS 1170.2 wind region, for the Guest page\'s suburb mode.',
        ' *',
        ' * **Generated — do not edit.** Rebuild with `tools/wind-suburb/build.py` (see its README).',
        ' *',
        ' * Sources:',
        ' * - ABS ASGS Edition 3, *Suburbs and Localities (SAL) 2021*, GDA2020 (`SAL_2021_AUST_GDA2020.shp`),',
        ' *   abs.gov.au digital boundary files. **CC BY 4.0.**',
        ' * - Geoscience Australia, *1170.2 Wind Regions for Australia* (`as1170windzones.shp`),',
        ' *   data.gov.au dataset 1170-2-wind-regions-for-australia. Licence "Not Specified" (see',
        ' *   `docs/KNOWN-DEVIATIONS.md`).',
        ' *',
        ' * Rule: both datasets are projected to EPSG:3577 (metres); each SAL polygon is simplified to 50 m',
        ' * and tested against every region with a 2 000 m margin. Exactly one letter -> that letter; two or',
        ' * more -> the suburb is left out (the page then says "confirmed in your quote"); none (sea) ->',
        ' * also left out. Names are upper-cased with ABS\'s "(Vic.)"-style suffix removed; a name that',
        f' * repeats inside one state is left out. {sum(len(v) for v in table.values())} rows.',
        ' *',
        ' * Only the API imports this; it must not reach the Guest page\'s browser bundle.',
        ' */',
        '',
        "import type { GuestWindRegion } from './windRegion';",
        '',
        'export const SUBURB_WIND_REGIONS: Readonly<Record<string, Readonly<Record<string, GuestWindRegion>>>> = {',
    ]
    for state in states:
        lines.append(f'  {state}: {{')
        for name in sorted(table[state]):
            lines.append(f"    '{name.replace(chr(39), chr(92) + chr(39))}': '{table[state][name]}',")
        lines.append('  },')
    lines += ['};', '', '']
    OUT_TS.write_text('\n'.join(lines), encoding='utf-8')
    print('wrote', OUT_TS, OUT_TS.stat().st_size, 'bytes')

    (HERE / 'out').mkdir(exist_ok=True)
    (HERE / 'out/stats.json').write_text(
        json.dumps(
            {
                'salRows': len(rows),
                'salWithLetter': sum(len(v) for v in table.values()),
                'salAmbiguous': boundary,
                'salNoRegion': no_region,
                'salDuplicateName': null_duplicate,
                'bookRows': book_total,
                'bookMatched': book_matched,
                'bookWithLetter': book_letter,
                'bookNull': book_boundary,
                'bookMissing': book_missing,
            },
            indent=2,
        ),
        encoding='utf-8',
    )


if __name__ == '__main__':
    main()
