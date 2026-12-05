/**
 * Purlin and girt rows for **drawing only**, when there is no evaluation to ask (the Guest page).
 *
 * The bill's rows come from `lib/bom/optimise.ts` `purlinRows` / `girtRows`, fed with the spacings the
 * price book's span table gives for the wind code and bay — the client has no book, so the Guest page
 * drew no purlins and no girts at all (04/12, reference photos). This mirrors the same row rule
 * (`rowsFor`, `DEFAULT_BOM_RULES`) at one fixed spacing each, chosen so the three buildings checked
 * against the real book come out the same: 9000×6000×3000 at 10° → 4 purlin / 2 girt rows,
 * 6000×6000×2400 → 3 / 2, 12000×9000×3600 at 11° → 5 / 3 (`qa/frame-ref-2026-12-04/rows.ts`).
 *
 * It never prices anything and the dealer editor keeps the book's own layout. It does not import the
 * BOM module, which pulls in the price-book lookup: `domain` is bundled into every front-end.
 */
import { DEFAULT_BOM_RULES } from '../lib/bom/rules';
import type { FrameRowLayout } from './structure3d';
import { fallsToBothSides, type DimensionedShed } from './types';

/** Purlin spacing the preview assumes, mm — the book's figure for the Guest default building. */
export const PREVIEW_PURLIN_SPACING = 1200;
/** Girt spacing the preview assumes, mm. */
export const PREVIEW_GIRT_SPACING = 1500;

/** The bill's row rule (`optimise.ts` `rowsFor`) with equal internal and end spacing. */
function rowsAt(length: number, spacing: number, clearance: number): number {
  const rules = DEFAULT_BOM_RULES;
  const exact = (length - clearance - 2 * spacing) / spacing + 2;
  if (!Number.isFinite(exact)) return rules.minRows;
  const fraction = exact - Math.floor(exact);
  const rows = fraction > rules.rowFractionThreshold ? Math.ceil(exact) : Math.floor(exact);
  return Math.max(rules.minRows, rows);
}

export function previewFrameRows(
  shed: Pick<DimensionedShed, 'span' | 'height' | 'roofPitchDeg' | 'structureType'>,
): FrameRowLayout {
  const slope = shed.span / Math.cos((shed.roofPitchDeg * Math.PI) / 180);
  // A gable's purlins span one slope; a skillion's the whole roof (`optimise.ts` `roofSpanFor`).
  const roofSpan = fallsToBothSides(shed.structureType) ? slope / 2 : slope;
  return {
    purlinRows: rowsAt(roofSpan, PREVIEW_PURLIN_SPACING, DEFAULT_BOM_RULES.purlinEdgeClearance),
    purlinSpanMm: PREVIEW_PURLIN_SPACING,
    girtRows: rowsAt(shed.height, PREVIEW_GIRT_SPACING, DEFAULT_BOM_RULES.girtFloorClearance),
    girtSpanMm: PREVIEW_GIRT_SPACING,
  };
}
