/**
 * 3D wall geometry with openings.
 *
 * Turns a `ShedConfig` into one rectangular wall face per side, each with the
 * openings on that wall expressed as holes in wall-local coordinates. This is
 * plain data: the 3D layer builds a `THREE.Shape` per wall and subtracts the
 * holes (spec §4.3). All values are millimetres; the component scales by 1/1000.
 *
 * Wall-local coordinates: `u` runs from the wall's left corner *as seen from
 * outside the building*, `sill` is height above the floor, and `width`/`height`
 * are the hole's own extent. Holes are always clamped into the wall face so the
 * geometry stays legal even when the opening does not fit; the user-facing
 * warning for a non-fitting opening is raised by `plan.ts`.
 *
 * Pure TypeScript: no React, Next.js, Zustand, Konva, or three.
 */

import type { ShedConfig, WallSide, DimensionedShed } from './types';
import { resolveOpeningPlacement, wallLength } from './placement';
import { skillionRiseMm } from './roof';

/**
 * Wall sheeting depth as drawn, mm: the sheet occupies wall-local `z ∈ [0, WALL_SHEET_DEPTH]`, with
 * local `z = 0` its outer face.
 */
export const WALL_SHEET_DEPTH = 50;
/**
 * How far the wall sheeting runs **below** the slab's top face, mm (client CAD, spec R3): the sheet
 * stands outside the slab and laps down over its edge. Drawing only — `height` and every hole's `sill`
 * stay measured from the slab's top, as the 2-D elevations read them.
 */
export const WALL_SKIRT = 50;

/** A rectangular hole cut into a wall, in wall-local millimetres. */
export interface WallHole {
  /** Offset from the wall's left corner (as seen from outside), mm. */
  u: number;
  /** Height above the floor, mm. */
  sill: number;
  /** Hole width along the wall, mm. */
  width: number;
  /** Hole height up the wall, mm. */
  height: number;
}

/** One wall face, ready to be extruded by the 3D layer. */
export interface WallGeometry {
  side: WallSide;
  /** Wall length in mm. */
  width: number;
  /** Shed wall height in mm. */
  height: number;
  /** Openings on this wall, in wall-local coordinates. */
  holes: WallHole[];
  /** Placement of the wall's origin, mm; `rotationY` faces the wall inward. */
  transform: { position: [number, number, number]; rotationY: number };
}

/** All four sides, in a stable order. */
const SIDES: WallSide[] = ['front', 'back', 'left', 'right'];

/**
 * Where each wall's origin sits on the shed footprint, and how it faces inward.
 *
 * **The sheeting stands outside the footprint** (client CAD, spec R1–R3): `span × length` is the slab,
 * whose edge is the girts' outer face, and the sheet lies over that edge — its inner face on the slab's
 * edge, its outer face `WALL_SHEET_DEPTH` further out. So each origin is pushed that far outward.
 *
 * The 3D layer builds each wall as a shape spanning local `x ∈ [0, width]` with
 * every hole at local `x = u`, so the origin must be the corner that `u` is
 * measured from — the wall's left corner *as seen from outside*. Because
 * `rotationY` maps local `+x` to world `−x` for `back` (rotation `PI`) and to
 * world `−z` for `left` (rotation `PI/2`), those origins sit at the far corner
 * of their edge, not the near one, so the wall lands on the footprint rather
 * than outside it and its openings line up with the 2D plan.
 */
function wallTransform(
  shed: DimensionedShed,
  side: WallSide,
): { position: [number, number, number]; rotationY: number } {
  const { span, length } = shed;
  const out = WALL_SHEET_DEPTH;
  switch (side) {
    case 'back':
      return { position: [span, 0, length + out], rotationY: Math.PI };
    case 'left':
      return { position: [-out, 0, length], rotationY: Math.PI / 2 };
    case 'right':
      return { position: [span + out, 0, 0], rotationY: -Math.PI / 2 };
    case 'front':
    default:
      return { position: [0, 0, -out], rotationY: 0 };
  }
}

/** Clamp `value` into `[min, max]`; a reversed range collapses to `min`. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Build the four wall faces for `shed`.
 *
 * Each opening is attached to its own wall only. A hole is clamped into the wall
 * face in both axes: its width is clamped down to the wall length when the
 * opening is wider, then its offset is clamped into the remaining span, so
 * `0 <= u` and `u + width <= wall.width` always hold; and its `sill` is clamped
 * to `[0, wall.height]` with `height` then clamped to the space above it, so
 * `sill + height <= wall.height` always holds. A hole that leaves the outline
 * would give `ExtrudeGeometry` no defined result, so this keeps the geometry
 * legal even when the opening does not fit; the user-facing warning for a
 * non-fitting opening is raised by `plan.ts`.
 */
export function buildWallGeometries(shed: DimensionedShed): WallGeometry[] {
  return SIDES.map((side) => {
    // A skillion's right wall carries the high side of the roof, so it is taller than the others.
    const height = side === 'right' ? shed.height + skillionRiseMm(shed) : shed.height;
    return { side, width: wallLength(shed, side), height, holes: wallHolesFor(shed, side), transform: wallTransform(shed, side) };
  });
}

/**
 * The holes one wall was cut with, in wall-local millimetres.
 *
 * Extracted from `buildWallGeometries` so a second reader — the base trim, which has to stop where a
 * door reaches the floor — measures the same holes the wall was actually cut with. Re-deriving them
 * from `opening.offset` would leave the trim short or over-long wherever a hole was clamped.
 */
export function wallHolesFor(shed: DimensionedShed, side: WallSide): WallHole[] {
  const width = wallLength(shed, side);
  const holes: WallHole[] = [];

  for (const opening of shed.openings) {
    if (opening.wall !== side) continue;
    const { u } = resolveOpeningPlacement(opening, shed);
    const holeWidth = clamp(opening.width, 0, width);
    // Clamp vertically too. A hole that leaves the counter-clockwise outline
    // has no defined result in `ExtrudeGeometry` (it silently renders as a
    // malformed or solid wall), so `sill` and `height` are bounded to the wall
    // face in the same pass as the horizontal clamp. Clamp `sill` first, then
    // `height` against the space that remains above it.
    const sill = clamp(opening.sill, 0, shed.height);
    const holeHeight = clamp(opening.height, 0, shed.height - sill);
    holes.push({
      u: clamp(u, 0, width - holeWidth),
      sill,
      width: holeWidth,
      height: holeHeight,
    });
  }

  return holes;
}
