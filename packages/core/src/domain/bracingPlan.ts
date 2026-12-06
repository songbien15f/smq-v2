/**
 * Which bays and cells carry wind bracing, and which do not.
 *
 * ## Why a separate function
 *
 * The client's rule of 02/12 is a *selection* rule — first and last bay, shifted inward when a door
 * takes one, one cell per gable end — and a selection rule buried in drawing code is a rule nobody can
 * test. Everything below is pure data: bays, cells, and the reason a cell is empty. The 3-D layer turns
 * the answer into steel; nothing else decides what gets braced.
 *
 * ## The rules, as the client stated them (02/12)
 *
 * - **Side walls**: the first and the last bay. A bay holding a **door** (roller, sliding or PA — a
 *   window does not count) loses its brace; on a two-bay building it is simply dropped, on three or
 *   more the brace **moves inward** to the next free bay, and is dropped when there is none. Two braces
 *   never share a bay.
 * - **Gable ends**: exactly **one** cell per end. A cell is the space between two adjacent columns
 *   (corner or end-wall mullion); with no mullion the end is split in half at the ridge, the way the
 *   bill measures it. The **leftmost** free cell wins, then the **rightmost**, then any other; none
 *   free means no brace.
 * - **Roof**: the first and the last bay (a one-bay building has only that bay). In each of those bays
 *   every slope is split at the mullions, and each cell gets its own cross.
 *
 * ## What is *not* here
 *
 * The **bill** (`lib/bom/groups/bracing.ts`) counts braces its own way — every bay a door does not
 * occupy, a half-span pair per end, one or two roof bays. The drawing follows the client's rule and the
 * difference is recorded in `docs/KNOWN-DEVIATIONS.md`; the BOM is frozen and is not changed here.
 *
 * Pure TypeScript: no React, no three, no database.
 */

import type { DimensionedShed, Opening } from './types';
import { bayWidthsFor, positionsFromWidths } from './bays';

/** A bay on a long wall, as its extent along the building. */
export interface BracedBay {
  /** 0-based bay index. */
  index: number;
  fromMm: number;
  toMm: number;
}

/** One cell of a gable end, as its extent across the span. */
export interface BracedCell {
  fromMm: number;
  toMm: number;
}

/** One cell of the roof plane: a bay index, a slope, and its extent along that slope. */
export interface BracedRoofCell {
  /** 0-based bay index along the building. */
  bay: number;
  slope: 'left' | 'right';
  /** Extent across the span, mm (plan x). */
  fromMm: number;
  toMm: number;
}

/** Every braced cell the client's rules select. */
export interface BracingPlan {
  sides: { left: BracedBay[]; right: BracedBay[] };
  ends: { front: BracedCell | null; back: BracedCell | null };
  roof: BracedRoofCell[];
}

/** True for a door that must be able to open: a window is not one. */
export function isDoor(opening: Opening): boolean {
  return opening.type === 'roller_door' || opening.type === 'sliding_door' || opening.type === 'pa_door';
}

/** The plan extent of an opening along its wall, mm from the wall's left corner. */
function openingSpan(shed: DimensionedShed, opening: Opening): { from: number; to: number } {
  const wallLength = opening.wall === 'left' || opening.wall === 'right' ? shed.length : shed.span;
  const max = Math.max(0, wallLength - opening.width);
  switch (opening.align) {
    case 'left':
      return { from: 0, to: opening.width };
    case 'right':
      return { from: max, to: max + opening.width };
    case 'custom': {
      const from = Math.min(Math.max(opening.offset ?? 0, 0), max);
      return { from, to: from + opening.width };
    }
    case 'center':
    default: {
      const from = max / 2;
      return { from, to: from + opening.width };
    }
  }
}

/**
 * The plan extent of an opening in **model** coordinates, mm: `x` from the left side wall for a gable
 * end, `z` from the front for a side wall — the frame the bays, cells and braces are laid out in.
 *
 * `openingSpan` measures from the wall's left corner *as seen from outside* (`walls.ts`). On the
 * `front` and `right` walls that corner is the model origin; on `back` and `left` the wall is turned
 * round (`rotationY` π and π/2), so the run is mirrored. Comparing the two frames unmirrored braced the
 * very cell a back-wall door stood in (06/12).
 */
export function openingPlanSpan(shed: DimensionedShed, opening: Opening): { from: number; to: number } {
  const span = openingSpan(shed, opening);
  if (opening.wall !== 'back' && opening.wall !== 'left') return span;
  const wallLength = opening.wall === 'left' ? shed.length : shed.span;
  return { from: wallLength - span.to, to: wallLength - span.from };
}

/** Does any door on `wall` overlap the model run `[from, to)`? */
function hasDoorBetween(shed: DimensionedShed, wall: 'front' | 'back' | 'left' | 'right', from: number, to: number): boolean {
  return shed.openings
    .filter((opening) => opening.wall === wall && isDoor(opening))
    .some((opening) => {
      const span = openingPlanSpan(shed, opening);
      return span.from < to && span.to > from;
    });
}

/**
 * The bays a long wall braces: the first and last, moved inward around doors.
 *
 * `bayCount === 1` gives that bay (or none, when a door fills it): the rule is "first and last", and on
 * a one-bay building those are the same bay.
 */
function bracedBaysFor(shed: DimensionedShed, wall: 'left' | 'right'): BracedBay[] {
  const widths = bayWidthsFor(shed);
  const lines = positionsFromWidths(widths);
  const count = widths.length;
  if (count === 0) return [];

  const spans: BracedBay[] = widths.map((width, index) => ({
    index,
    fromMm: lines[index] ?? 0,
    toMm: lines[index + 1] ?? 0,
  }));
  const doorBays = new Set(spans.filter((bay) => hasDoorBetween(shed, wall, bay.fromMm, bay.toMm)).map((bay) => bay.index));

  const chosen = new Set<number>();
  const free = (index: number): boolean => index >= 0 && index < count && !doorBays.has(index) && !chosen.has(index);

  /** The first bay: keep it, or walk inward until a free one, never onto the last bay. */
  const first = (): void => {
    if (count === 1) {
      if (free(0)) chosen.add(0);
      return;
    }
    if (free(0)) {
      chosen.add(0);
      return;
    }
    // A two-bay wall has nowhere to move to: the other bay is the last one, already spoken for.
    for (let index = 1; index < count - 1; index += 1) {
      if (free(index)) {
        chosen.add(index);
        return;
      }
    }
  };

  /** The last bay: the same, walking inward from the other end. */
  const last = (): void => {
    if (count === 1) return;
    if (free(count - 1)) {
      chosen.add(count - 1);
      return;
    }
    for (let index = count - 2; index > 0; index -= 1) {
      if (free(index)) {
        chosen.add(index);
        return;
      }
    }
  };

  first();
  last();

  return spans.filter((bay) => chosen.has(bay.index));
}

/**
 * The one cell a gable end braces, or `null`.
 *
 * `mullions` are the end-wall column positions across the span (the BOM's infill columns). With none,
 * the end is split in half at the ridge — the bill's own half-span measure — so there are two cells to
 * choose from rather than one.
 */
function bracedEndCell(
  shed: DimensionedShed,
  wall: 'front' | 'back',
  mullions: readonly number[],
): BracedCell | null {
  const interior = [...new Set(mullions.filter((x) => x > 0 && x < shed.span).map((x) => Math.round(x)))].sort(
    (a, b) => a - b,
  );
  /*
   * With no mullion the end is split in half at the ridge — the bill's own half-span measure — so the
   * "leftmost cell" the client names is that half, not the whole gable.
   */
  const boundaries = interior.length === 0 ? [0, shed.span / 2, shed.span] : [0, ...interior, shed.span];
  const cells: BracedCell[] = [];
  for (let index = 0; index < boundaries.length - 1; index += 1) {
    cells.push({ fromMm: boundaries[index]!, toMm: boundaries[index + 1]! });
  }
  if (cells.length === 0) return null;

  const open = (cell: BracedCell): boolean => !hasDoorBetween(shed, wall, cell.fromMm, cell.toMm);
  const leftmost = cells[0]!;
  if (open(leftmost)) return leftmost;
  const rightmost = cells[cells.length - 1]!;
  if (open(rightmost)) return rightmost;
  return cells.find((cell) => open(cell)) ?? null;
}

/**
 * Every braced cell for a building, by the client's rules of 02/12.
 *
 * `mullions` are the end-wall columns across the span; they split each gable end and each roof slope.
 */
export function bracedBays(shed: DimensionedShed, mullions: readonly number[] = []): BracingPlan {
  const widths = bayWidthsFor(shed);
  const lines = positionsFromWidths(widths);
  const bayCount = widths.length;

  const sides = {
    left: bracedBaysFor(shed, 'left'),
    right: bracedBaysFor(shed, 'right'),
  };

  const ends = {
    front: bracedEndCell(shed, 'front', mullions),
    back: bracedEndCell(shed, 'back', mullions),
  };

  /*
   * Roof: the first and the last bay — one bay means that bay only. Each slope is split at the
   * mullions, so a wide gable with two mullions has three cells per slope per braced bay (ref-4).
   */
  const roofBays = bayCount <= 1 ? [0] : [0, bayCount - 1];
  const interior = [...new Set(mullions.filter((x) => x > 0 && x < shed.span).map((x) => Math.round(x)))].sort(
    (a, b) => a - b,
  );
  const halves: { slope: 'left' | 'right'; from: number; to: number }[] = [
    { slope: 'left', from: 0, to: shed.span / 2 },
    { slope: 'right', from: shed.span / 2, to: shed.span },
  ];
  const roof: BracedRoofCell[] = [];
  for (const bay of roofBays) {
    if (lines[bay] === undefined || lines[bay + 1] === undefined) continue;
    for (const half of halves) {
      const cuts = [half.from, ...interior.filter((x) => x > half.from && x < half.to), half.to];
      for (let index = 0; index < cuts.length - 1; index += 1) {
        roof.push({ bay, slope: half.slope, fromMm: cuts[index]!, toMm: cuts[index + 1]! });
      }
    }
  }

  return { sides, ends, roof };
}
