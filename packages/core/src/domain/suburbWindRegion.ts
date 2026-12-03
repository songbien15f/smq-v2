/**
 * The wind region of a suburb, answered offline from the generated table.
 *
 * ## Why a table and not a lookup
 *
 * The Guest page's suburb mode (`country_surburb` in the price book: name, postcode, state) carries no
 * coordinates, so the street estimator has nothing to work from — and the page must not call Google for
 * a suburb. The table in `suburbWindRegionData.ts` is the answer: ABS suburb polygons (CC BY 4.0)
 * joined offline against Geoscience Australia's wind-region dataset, with each polygon buffered 2 km so
 * a rural suburb that reaches over a boundary is refused rather than guessed.
 *
 * ## What the answer is, and is not
 *
 * It is the same **letter** (`A`–`D`) the street mode shows and the same kind of estimate: "Indicative
 * — an estimator confirms these in your quote". No speed, no sub-region, no boundary distance. A suburb
 * that touches two regions, has no polygon, or whose name cannot be matched answers `null`, and the page
 * keeps saying "Wind region".
 *
 * Pure TypeScript: no React, no HTTP, no database, no network.
 */

import type { GuestWindRegion } from './windRegion';
import { SUBURB_WIND_REGIONS } from './suburbWindRegionData';

/**
 * The name the table is keyed by: upper case, trimmed, and ABS's disambiguating suffix removed.
 *
 * `SAL_NAME21` carries a suffix only where two suburbs share a name across states ("Richmond (Vic.)").
 * The suffix is not part of the place name a guest picked, so it is dropped on both sides of the
 * comparison.
 */
export function normaliseSuburbName(name: string): string {
  return name
    .trim()
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()
    .toUpperCase();
}

/**
 * The wind region for a suburb and state code, or `null` when the table has no certain answer.
 *
 * `state` is the two- or three-letter code the page stores (`VIC`, `NSW`, …). Anything unknown answers
 * `null`; a suburb that straddles a boundary was left out of the table for the same reason.
 */
export function estimateSuburbWindRegion(suburb: string, state: string): GuestWindRegion | null {
  const byState = SUBURB_WIND_REGIONS[state.trim().toUpperCase()];
  if (byState === undefined) return null;
  const key = normaliseSuburbName(suburb);
  if (key === '') return null;
  return byState[key] ?? null;
}
