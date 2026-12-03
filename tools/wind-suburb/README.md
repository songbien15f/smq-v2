# wind-suburb — offline "suburb → wind region" table

Builds `packages/core/src/domain/suburbWindRegionData.ts`, the table the Guest page's **suburb mode**
uses when the visitor picks a suburb from the price book's list instead of a street address
(`docs/plans/2026-12-02-guest-wind-region-prompt.md`, 5b). Nothing here runs at request time.

## Inputs (downloaded by hand into `in/`, git-ignored)

| File | Source | Size | Downloaded |
|---|---|---|---|
| `SAL_2021_AUST_GDA2020_SHP.zip` | ABS ASGS Edition 3, *Suburbs and Localities (SAL) 2021*, GDA2020 — <https://www.abs.gov.au/statistics/standards/australian-statistical-geography-standard-asgs/edition-3-july-2021-june-2026/access-and-downloads/digital-boundary-files/SAL_2021_AUST_GDA2020_SHP.zip> | 99.24 MB (104,064,114 bytes) | 2026-12-02 |
| `146359_01_0.zip` (contains `as1170windzones.shp`) | Geoscience Australia, *1170.2 Wind Regions for Australia* — <https://data.gov.au/data/dataset/1170-2-wind-regions-for-australia> | 18.3 MB (19,164,069 bytes) | 2026-12-02 |

Both were unzipped into `in/sal/` and `in/ga/`. **Sizes were checked before downloading** (the plan's
rule: stop if a file is over 500 MB or the URL differs). The GA resource is a ZIP containing
`as1170windzones.shp` rather than a link to the `.shp` itself — the same dataset the site lists.

Licences: ABS data is **CC BY 4.0** (attributed in `docs/KNOWN-DEVIATIONS.md` and in the generated
file's header); the GA record states **"Licence: Not Specified"**, the same open item the street
estimator already carries.

## Rebuild

```bash
python -m venv .venv
.venv/Scripts/python -m pip install pyshp shapely pyproj   # Python 3.11: shapely 2.x, pyshp 2.x, pyproj 3.x
.venv/Scripts/python build.py
```

The script prints the coverage numbers, writes `out/stats.json`, and rewrites
`packages/core/src/domain/suburbWindRegionData.ts`. It is deterministic: the same inputs give the same
file, byte for byte.

## Rules

- GA codes collapse to a letter: `A0`–`A5` → `A`, `B1`/`B2` → `B`, `C` → `C`, `D` → `D`.
- Both datasets are projected to **EPSG:3577** (metres). Each SAL polygon is simplified to 50 m and
  tested against every region with a **2 000 m** margin — a real distance, not degrees (2 000/111 320°
  is only 1.4–2.0 km east–west at Australian latitudes).
- Buffered polygon touches exactly **one** letter → that letter. Two or more → the suburb is left out
  (`null`, page says "confirmed in your quote"). None (all sea or outside every ring) → also left out.
- Names: upper case, trimmed, ABS's "(Vic.)"-style suffix removed. A name that repeats inside one
  state after normalisation is left out.
- **City-centre aliases (03/12).** A SAL name ending `" CITY"` or `" CENTRAL"` also answers under the
  plain base name (`Cairns City` → `Cairns`, `Bundaberg Central` → `Bundaberg`) **only** when: no SAL
  has that plain name in the state (so an existing answer is never overwritten), the price book lists
  `(state, base)`, and every alias for that base carries one letter. `ACT REMAINDER*` is skipped, so
  Canberra stays `null`. The build prints every alias added and counts them as `aliasCityCentral` in
  `out/stats.json`.

## Cross-check against the street estimator

`check.ts` (Node, run through the repo's `tsx`) compares the table with `estimateWindRegion` at the
coordinate of each of the 20 towns the street estimator was validated on. Run it from the repo root:

```bash
cd packages/core && npx tsx ../../tools/wind-suburb/check.ts
```
