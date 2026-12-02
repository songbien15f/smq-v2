/**
 * The infill columns of a gable end: where they stand, in plan millimetres.
 *
 * ## Why this lives in `domain`
 *
 * The BOM has used this arithmetic since the infill columns were priced (`lib/bom/infill.ts`). The
 * 3-D view must draw **the same columns the bill paid for**, and `domain` may not call the price book
 * (A9) — so the *positions* are a pure function here, and the BOM keeps reading it. One copy, two
 * readers.
 *
 * `span < 3000` gives no interior positions: the desktop's own guard, and a gable that narrow is
 * carried by its two corner columns.
 *
 * Pure TypeScript: no React, no three, no database.
 */

/**
 * Where the infill columns stand, in mm along the span.
 *
 * The desktop's `arrayInfillPosition(span, ewc, decrement)`:
 *
 * ```
 * step = (span − 2 × decrement) / (count + 1)
 * ```
 *
 * and then, counting inward from both corners, positions are added in mirrored pairs until the pair
 * meets at the middle — where a single column takes the ridge rather than two overprinting each
 * other. The `decrement` is half the frame's depth, so the outermost columns clear the corner
 * columns' flanges.
 */
export function infillPositions(span: number, count: number, decrement: number): number[] {
  const positions: number[] = [];
  if (!Number.isFinite(span) || span < 3000 || count <= 0) return positions;

  const step = (span - 2 * decrement) / (count + 1);
  let pairs = count;

  for (let index = 1; index < count + 1; index++) {
    if (index === pairs) {
      // The pair has met: one column on the centreline, not two on top of each other.
      positions.push(span / 2);
    }
    if (index !== count && index !== pairs && index <= pairs) {
      positions.push(step * index + decrement);
      positions.push(span - step * index - decrement);
      pairs -= 1;
    } else {
      break;
    }
  }

  // Whole millimetres, in plan order, with no duplicates: two positions rounding to the same
  // millimetre would price one column and build one column.
  return [...new Set(positions.map((value) => Math.round(value)))].sort((a, b) => a - b);
}

/**
 * The widest spacing between end-wall columns, mm — **temporary, the client's figure of 02/12**.
 *
 * Used only when the caller has no count from the BOM (the Guest page has no frame schedule). The BOM
 * always wins when it speaks; this is the drawing's stand-in, not a design rule.
 */
export const MAX_MULLION_SPACING = 4000;

/** The temporary count for a span, when no BOM count is available: `ceil(span / 4000) − 1`. */
export function fallbackInfillCount(span: number): number {
  if (!Number.isFinite(span) || span <= 0) return 0;
  return Math.max(0, Math.ceil(span / MAX_MULLION_SPACING) - 1);
}
