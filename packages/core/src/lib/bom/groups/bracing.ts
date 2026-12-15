/**
 * The wind bracing group.
 *
 * Bracing is the diagonal that stops a rectangle from racking. **Which** bays and cells carry it is
 * not decided here: `bracedBays` (`domain/bracingPlan.ts`) applies the client's rule of 02/12, and the
 * 3D draws the very same answer (`bracingParts` in `domain/structure3d.ts`). This file only measures
 * the steel in those cells, so the drawing and the bill cannot disagree on where a brace is.
 *
 * ## The rule (client 02/12, decisions Q1–Q5 in `docs/bom-later/2026-12-02-bom-bracing-fix.md`)
 *
 * - **Side walls** (`left`/`right`, the long walls): the first and last bay; a bay holding any door
 *   (roller, sliding or PA — not a window) moves the brace inward, or drops it on a two-bay wall.
 * - **Gable ends** (`front`/`back`): exactly one cell, between two adjacent columns (corner or infill
 *   column), leftmost free first, then rightmost.
 * - **Roof**: the first and last bay, each slope split at the infill columns.
 * - **Every cell is an X: two bars** (Q4, settled 15/12).
 *
 * A wall with no cladding — a carport, or a wall the design leaves open — has nothing to brace; a
 * carport keeps its roof bracing, as the 3D draws it.
 *
 * ## Selling it
 *
 * Bracing is sold in **rolls**, not by the metre, so the quantity is `ceil(totalMetres / rollMetres)`
 * and the price is the roll price. The mass is the steel actually used, `metres × (massPerRoll /
 * rollMetres)`, because a part roll's leftover does not end up in the building.
 *
 * **Deviation from the desktop (recorded at `/deviations`):** the desktop's final normalisation divides
 * the roll count by 1000 a second time (`Ceil(Length / UnitLength / 1000)`), so a shed that needs four
 * 30 m rolls is billed for one thousandth of a roll. Here the division happens once. The bay and cell
 * selection differs from the desktop too (KNOWN-DEVIATIONS row 88).
 */

import { bayWidthsFor } from '@/domain/bays';
import { bracedBays, type BracingPlan } from '@/domain/bracingPlan';
import { hasEndWalls, wallHasCladding } from '@/domain/structure3d';
import { fallsToBothSides, type DimensionedShed } from '@/domain/types';
import type { PriceLookup } from '@/lib/pricing/types';
import { bomLine, mockedLine, type BomLine } from '../types';
import type { OptimisedFrame } from '../types';
import { safeCall } from '../safe';
import { DEFAULT_BOM_RULES, type BomRules } from '../rules';
import { buildingInfillColumns } from './frame';

/** The bracing section a shed uses by default. */
const DEFAULT_BRACING = '30x1.2mm';
/** Used when the book has no roll row, so the count still comes out. */
const FALLBACK_ROLL_METRES = 30;

/** The diagonal across a rectangle, in metres. */
function diagonal(horizontalMm: number, verticalMm: number): number {
  return Math.sqrt(horizontalMm ** 2 + verticalMm ** 2) / 1000;
}

/**
 * The height of the wall's top at `x` across the span, mm: the eave height plus the roof's rise to
 * that point. A gable rises to the ridge at mid-span; a skillion rises from the low wall at `x = 0` to
 * the high wall at `x = span`.
 */
function heightAt(shed: DimensionedShed, x: number): number {
  const tan = Math.tan((shed.roofPitchDeg * Math.PI) / 180);
  const along = fallsToBothSides(shed.structureType) ? Math.min(x, shed.span - x) : x;
  return shed.height + Math.max(0, along) * tan;
}

/**
 * Total bracing metres for the cells `plan` selects.
 *
 * - **Side wall** bay: an X across the bay's own width and that wall's height (a skillion's high wall
 *   is the taller one).
 * - **Gable end** cell: two bars, each across the cell's width and rising to the roof above one of its
 *   edges — the desktop's `computeEndBracing` measure.
 * - **Roof** cell: an X across the bay's width and the cell's run along the slope.
 */
export function bracingMetres(shed: DimensionedShed, plan: BracingPlan): number {
  const cos = Math.cos((shed.roofPitchDeg * Math.PI) / 180);
  let metres = 0;

  for (const wall of ['left', 'right'] as const) {
    if (!wallHasCladding(shed, wall)) continue;
    const height = heightAt(shed, wall === 'left' ? 0 : shed.span);
    for (const bay of plan.sides[wall]) {
      metres += 2 * diagonal(bay.toMm - bay.fromMm, height);
    }
  }

  for (const wall of ['front', 'back'] as const) {
    const cell = plan.ends[wall];
    if (cell === null || !hasEndWalls(shed) || !wallHasCladding(shed, wall)) continue;
    const width = cell.toMm - cell.fromMm;
    metres += diagonal(width, heightAt(shed, cell.fromMm)) + diagonal(width, heightAt(shed, cell.toMm));
  }

  const widths = bayWidthsFor(shed);
  for (const cell of plan.roof) {
    const along = widths[cell.bay];
    if (along === undefined) continue;
    metres += 2 * diagonal(along, (cell.toMm - cell.fromMm) / cos);
  }

  return metres;
}

/**
 * The bracing plan the bill measures: the client's selection, split at the infill columns the bill
 * itself prices (their design positions, before any re-spacing around a door — the same positions the
 * door frames are measured against).
 */
export function bracingPlanFor(
  shed: DimensionedShed,
  frame: OptimisedFrame,
  lookup: PriceLookup,
  rules: BomRules = DEFAULT_BOM_RULES,
): BracingPlan {
  const mullions = safeCall(() => buildingInfillColumns(shed, frame, lookup, rules))?.designPositionsMm ?? [];
  return bracedBays(shed, mullions);
}

/** The bracing line. */
export function bracingLines(
  shed: DimensionedShed,
  frame: OptimisedFrame,
  lookup: PriceLookup,
  rules: BomRules = DEFAULT_BOM_RULES,
): BomLine[] {
  const metres = bracingMetres(shed, bracingPlanFor(shed, frame, lookup, rules));
  if (metres <= 0) return [];

  const row = safeCall(() => lookup.bracing(DEFAULT_BRACING));
  const rollMetres = row !== undefined && row.rollMetres > 0 ? row.rollMetres : FALLBACK_ROLL_METRES;
  const quantity = Math.ceil(metres / rollMetres);
  const description = `Wind bracing — ${row?.description ?? DEFAULT_BRACING}, ${rollMetres} m roll`;

  if (row === undefined) {
    return [mockedLine({ group: 'bracing', description, unit: 'roll', quantity })];
  }
  return [
    bomLine({
      group: 'bracing',
      code: row.code,
      description,
      unit: 'roll',
      quantity,
      unitCost: row.unitCost,
      massKg: (metres / rollMetres) * row.massKg,
    }),
  ];
}
