/**
 * Everything the 3D view draws that is not a wall or an opening: the roof, its trim, the gutters,
 * and the steel frame.
 *
 * ## Why it lives here and not in the component
 *
 * Two rules decide this file's shape.
 *
 * 1. **Draw only what the quote includes.** Every piece below corresponds to a BOM group that is
 *    always present (`gutter.ts` emits gutters, downpipes, ridge, barge and eave capping for every
 *    building; `frame.ts` emits columns and rafters; `purlin.ts` emits roof purlins and wall girts).
 *    The one exception is the gable end: a gable triangle is **closed** on a building with end walls,
 *    but `gable_infill` has no BOM line at all (`lib/bom/options.ts:400-403`), which is a gap on the
 *    quoting side recorded in `docs/KNOWN-DEVIATIONS.md`. Drawing it is right; pricing it is still to
 *    do.
 * 2. **No guessing.** Purlin and girt row positions come from the price book's span table, which the
 *    client never sees until an evaluation runs. `frameRows()` therefore takes a layout rather than
 *    computing one: before an evaluation there are no purlins to draw, and that is the honest state.
 *
 * All values are millimetres in the shed's own frame: `x` across the span, `y` up from the floor,
 * `z` along the length. A renderer scales by 1/1000.
 *
 * Pure TypeScript: no React, Next.js, Zustand, Konva, or three.
 */

import type { DimensionedShed, WallSide } from './types';
import { fallsToBothSides } from './types';
import { skillionRiseMm } from './roof';
import { bayWidthsFor, positionsFromWidths } from './bays';
import { buildWallGeometries, wallHolesFor } from './walls';
import type { OpeningPart } from './openings3d';

/** A part of the shell — the same descriptor the opening hardware uses. */
export type StructurePart = OpeningPart;

/** Roof sheet thickness, mm. */
export const ROOF_SHEET = 40;
/**
 * Wall cladding thickness, mm.
 *
 * Lives here because the frame has to be placed **behind** it. The cladding is extruded from the wall
 * line inward (`ExtrudeGeometry` depth 50 in `Shed3D`), so its outer face is the plane `x = 0` on the
 * left wall and `x = span` on the right. A column whose own face lands on that plane z-fights the
 * sheet — the flicker a person sees as "chờp chờp" — so every steel member starts at `WALL_DEPTH`.
 */
export const WALL_DEPTH = 50;
/** Frame member section, mm. */
export const FRAME_SECTION = 150;
/** Purlin and girt section, mm. */
export const PURLIN_SECTION = 100;
/** Floor slab thickness, mm. */
export const SLAB = 150;
/** Thickness of the concrete slab the building stands on, mm. */
export const SLAB_THICK = 100;
/** How far the slab projects past the wall line on every side, mm — the plinth. */
export const SLAB_LIP = 100;
/**
 * The slab's colour: concrete grey.
 *
 * A drawing constant, not a paint role — `ShedColors` has no concrete role and is not gaining one for
 * this. It was the customer's **trim** colour until 2026-11-26, which painted one continuous red band
 * round the foot of the building and read as a second course of flashing.
 */
export const SLAB_COLOR = '#b9b6ae';
/**
 * The gutter's cross-section, mm: the book's `115 Quad` (`gutter.gutter_size`, price book).
 *
 * Drawn as a rectangular box rather than a cylinder: the client's reference (`2026-11-30-3d-gutter-ref.png`)
 * shows a quad gutter sitting under the roof edge, and a barrel read as a pipe.
 */
export const GUTTER_WIDTH = 115;
export const GUTTER_HEIGHT = 100;
/**
 * Gap between the gutter's back face and the wall's outer face, mm.
 *
 * Two millimetres, never zero: a flashing lying in the sheeting's own plane flickers. It is also what
 * makes the gutter read as "hugging the top of the wall" rather than growing out of it.
 */
export const GUTTER_BACK_GAP = 2;
/** How far the roof's edge stops inside the gutter's outer face, mm (10–15 mm in the brief). */
export const GUTTER_ROOF_SETBACK = 12;
/** Gap between the gutter's top face and the roof sheet above it, mm. */
export const GUTTER_TOP_GAP = 2;
/**
 * Downpipe sizes, from the book's own `downpipe` table: `90mm RND` (PVC) and `100x75` (STEEL, NSW).
 *
 * The SA book stocks a `100x50`; it is drawn as the same 100×75 because the drawing answers "is this a
 * round or a rectangular pipe", and the difference is 25 mm on one side of a member seen from 20 m.
 */
export const DOWNPIPE_PVC_DIAMETER = 90;
export const DOWNPIPE_STEEL_WIDTH = 100;
export const DOWNPIPE_STEEL_DEPTH = 75;
/** Gap between a downpipe and the wall (or column) face it is fixed to, mm. */
export const DOWNPIPE_GAP = 2;
/** How far a downpipe's mouth sits up inside its gutter, mm — no daylight at the joint. */
export const DOWNPIPE_INTO_GUTTER = 10;
/**
 * Height of the base trim along the foot of every sheeted wall, mm.
 *
 * 75 mm: the desktop's corner flashing reaches the wall height and its eave capping is a similar
 * profile, so a base of the same order reads as the same flashing system rather than as a skirting
 * board. It is deep enough to cover the bottom row of fixings and the sheet's cut edge, and shallow
 * enough that a 2.4 m wall still looks like a wall.
 *
 * **3D only.** The desktop's flashing list (`EFlashingType`) has no base profile, and this build's
 * BOM emits none — see `docs/KNOWN-DEVIATIONS.md`. This is a drawing of the bottom detail, not a
 * priced line.
 */
export const BASE_TRIM_HEIGHT = 75;
/** How far the base and corner trim stand off the sheeting, mm. */
export const BASE_TRIM_PROUD = 3;
/**
 * How far the same trim laps *into* the cladding, mm.
 *
 * A flashing whose back face sat exactly on the sheeting plane would share a surface with it and
 * flicker. One millimetre of lap puts the back face inside the 50 mm cladding volume, where nothing
 * can be coplanar with it.
 */
export const BASE_TRIM_LAP = 1;
/** Full thickness of the base and corner trim, mm. */
export const BASE_TRIM_THICK = BASE_TRIM_PROUD + BASE_TRIM_LAP;
/**
 * Whether the 3-D view draws the base flashing along the foot of every wall.
 *
 * **Off since 2026-11-30, by the client's decision.** In the 30/11 brief he crossed out the red band at
 * the wall foot and asked for a concrete plinth instead: `slabParts` now stands 100 mm proud of the
 * wall on every side, and that plinth is what reads as the building's foot. The code is kept, and its
 * own tests run against it with `visible = true`, because the flashing has never had a BOM line and a
 * later decision may want it back.
 */
export const SHOW_BASE_TRIM = false;
/** Face width of one leg of the corner trim, mm. */
export const CORNER_TRIM_FACE = 60;
/**
 * How far the corner trim stands off the sheeting, mm.
 *
 * One millimetre prouder than the base trim. Both run the wall's full height at the corner, so at
 * equal stand-off their outer faces would be the **same plane** for the bottom 75 mm — two coplanar
 * surfaces, which is the flicker this codebase has chased twice. A corner flashing laps a base
 * flashing in reality, and 1 mm is enough to say so.
 */
export const CORNER_TRIM_PROUD = BASE_TRIM_PROUD + 1;
/** Full thickness of the corner trim, mm. */
export const CORNER_TRIM_THICK = CORNER_TRIM_PROUD + BASE_TRIM_LAP;
/** Face width of one wing of the ridge cap, mm, measured down each slope. */
export const RIDGE_CAP_WING = 175;
/** Face width of a barge flashing, mm — one leg inboard along the roof, one under the sheet. */
export const BARGE_FACE = 100;
/**
 * How far a barge's leg hangs below the roof plane, mm.
 *
 * This is what stops the roof edge from being a 40 mm sheet floating in air: from the gable end the
 * barge now reads as a solid face a hand's width deep, as it does in the client's reference.
 */
export const BARGE_DROP = 110;
/** How far a barge's leg laps up into the roof sheet, mm — keeps the two off a shared plane. */
export const BARGE_LAP = 1;
/** How clear of the gutter a barge leg ends, mm — its end face must not share the gutter's face. */
export const BARGE_GUTTER_CLEAR = 1;
/** How thick a flashing is, mm. */
export const FLASHING_THICK = 3;
/**
 * Roof eave overhang at a **gutter** side, mm — 105.
 *
 * There is no 300 mm overhang any more (plan 2026-11-30). The bill adds only `roofEndAllowance`
 * (`lib/bom/rules.ts:97`) to a sheet's length and counts sheets by Length ÷ cover, and it has no line
 * for an eave at all, so a sheet hanging 300 mm past the wall was a drawing of steel nobody ordered.
 *
 * The sheet now stops `GUTTER_ROOF_SETBACK` inside the gutter's outer face: the water falls in the
 * gutter, and from outside the roof edge, the gutter's face and the wall line up — the client's
 * reference image.
 */
export const EAVE_SIDE = GUTTER_BACK_GAP + GUTTER_WIDTH - GUTTER_ROOF_SETBACK;
/** Roof overhang at a **gable** end, mm: none. The sheet stops at the barge's outer face. */
export const EAVE_GABLE = FLASHING_THICK;

/** True when the roof falls to both sides of a ridge (a gable), not to one (a skillion). */
export function hasRidge(shed: Pick<DimensionedShed, 'structureType'>): boolean {
  return fallsToBothSides(shed.structureType);
}

/**
 * True when the building has end walls, so its gable triangles are closed.
 *
 * A carport is a roof on columns: it has no wall sheeting (`isOpenStructure` in
 * `lib/bom/groups/sheeting.ts`), so there is no end wall for a triangle to sit on.
 */
export function hasEndWalls(shed: Pick<DimensionedShed, 'structureType'>): boolean {
  return shed.structureType !== 'gable_carport' && shed.structureType !== 'skillion_carport';
}

/** The roof's own measurements, derived once so every trim piece agrees. */
export interface RoofGeometry {
  /** Height of the ridge above the floor, mm. */
  ridgeY: number;
  /** How far the eave falls below wall height, mm. */
  eaveDrop: number;
  /** Centre height of one slope, mm. */
  midY: number;
  /** Length of a slope measured down the slope, mm. */
  slope: number;
  /** Angle of a slope from horizontal, radians. */
  slopeAngle: number;
  /** Centre of the left slope in x, mm. */
  leftX: number;
  /** Centre of the right slope in x, mm. */
  rightX: number;
  /** Full depth of the roof, including the flashing-thickness edge at each gable end, mm. */
  depth: number;
}

export function roofGeometry(shed: DimensionedShed): RoofGeometry {
  const pitch = (shed.roofPitchDeg * Math.PI) / 180;
  const rise = Math.tan(pitch) * (shed.span / 2);
  const eaveDrop = Math.tan(pitch) * EAVE_SIDE;
  const halfRun = shed.span / 2 + EAVE_SIDE;
  return {
    ridgeY: shed.height + rise,
    eaveDrop,
    midY: (shed.height - eaveDrop + shed.height + rise) / 2,
    slope: Math.hypot(halfRun, rise + eaveDrop),
    slopeAngle: Math.atan2(rise + eaveDrop, halfRun),
    leftX: (shed.span / 2 - EAVE_SIDE) / 2,
    rightX: (shed.span / 2 + shed.span + EAVE_SIDE) / 2,
    depth: shed.length + EAVE_GABLE * 2,
  };
}

/**
 * The two roof slopes, plus a ridge cap when the roof has a ridge.
 *
 * A skillion is a single plane falling along the length; drawing a ridge cap on it would put a
 * piece of trim where the roof has no joint.
 */
export function roofParts(shed: DimensionedShed, roof: RoofGeometry): StructurePart[] {
  const colours = shed.colors;
  const z = shed.length / 2;

  if (!hasRidge(shed)) {
    /*
     * One plane falling across the span: the low wall at x = 0, the high wall at x = span.
     *
     * The sheet runs from `EAVE_SIDE` outside the low wall (over the gutter) to `EAVE_GABLE` outside
     * the high wall (under the high-eave capping), so its centre is off the span's own centre — the
     * old formula drew the two sides symmetrically, which was right while both eaves were 300 mm.
     */
    const angle = (shed.roofPitchDeg * Math.PI) / 180;
    const centreX = (shed.span + EAVE_GABLE - EAVE_SIDE) / 2;
    return [
      {
        kind: 'roof-single',
        shape: 'box',
        position: [centreX, shed.height + centreX * Math.tan(angle), z],
        size: [(shed.span + EAVE_SIDE + EAVE_GABLE) / Math.cos(angle), ROOF_SHEET, roof.depth],
        rotation: [0, 0, angle],
        color: colours.roof,
        finish: 'sheet',
      },
    ];
  }

  const parts: StructurePart[] = [
    {
      kind: 'roof-left',
      shape: 'box',
      position: [roof.leftX, roof.midY, z],
      size: [roof.slope, ROOF_SHEET, roof.depth],
      rotation: [0, 0, roof.slopeAngle],
      color: colours.roof,
      finish: 'sheet',
    },
    {
      kind: 'roof-right',
      shape: 'box',
      position: [roof.rightX, roof.midY, z],
      size: [roof.slope, ROOF_SHEET, roof.depth],
      rotation: [0, 0, -roof.slopeAngle],
      color: colours.roof,
      finish: 'sheet',
    },
    ...ridgeCapParts(shed, roof),
  ];

  return parts;
}

/**
 * The ridge cap: two wings meeting over the ridge, each `RIDGE_CAP_WING` wide.
 *
 * ## Why two wings and not one box
 *
 * The cap used to be a single 280 × 80 box lying flat over the apex — a bar, not a capping. A roll-top
 * ridge cap is a V: one leg down each slope, tucked under the sheet edge. Two rotated wings put the
 * cap's own faces on the two roof planes, which is the line a person reads as a ridge.
 *
 * ## Why the wings meet without overlapping
 *
 * Each wing runs from the ridge down its slope, so their inner ends are both at the ridge point and
 * both rotated. They touch along an edge rather than sharing a face, so no two coplanar front faces
 * flicker. The tiny lift by `FLASHING_THICK` keeps the cap above the sheet instead of inside it.
 */
function ridgeCapParts(shed: DimensionedShed, roof: RoofGeometry): StructurePart[] {
  const z = shed.length / 2;
  // Centre of the cap's cross-section plane: on top of the 40 mm sheet, then half its own thickness.
  const lift = ROOF_SHEET / 2 + FLASHING_THICK / 2;
  const half = RIDGE_CAP_WING / 2;
  const angle = roof.slopeAngle;
  const apexX = shed.span / 2;
  const apexY = roof.ridgeY;

  /*
   * One wing down each slope. `side` is −1 for the left slope, +1 for the right:
   *
   *   down = (side·cos a, −sin a)   the direction away from the ridge, along the roof
   *
   * Both wings start at the **same lifted apex point**, so their inner ends meet exactly. Lifting each
   * wing along its own slope normal instead pushed the two inner ends 5 mm apart each, leaving a 10 mm
   * slot at the ridge. A constant vertical lift is what a cap sitting on a sheet actually is.
   */
  const wing = (side: 1 | -1): StructurePart => {
    const dX = side * Math.cos(angle);
    const dY = -Math.sin(angle);
    return {
      kind: 'ridge-cap',
      shape: 'box',
      position: [apexX + half * dX, apexY + lift + half * dY, z],
      size: [RIDGE_CAP_WING, FLASHING_THICK, roof.depth],
      rotation: [0, 0, side === -1 ? angle : -angle],
      color: shed.colors.barge,
      finish: 'trim',
    };
  };

  return [wing(-1), wing(1)];
}

/**
 * A closed gable triangle for one end, or `null` when the end is open.
 *
 * `end` names which end in the shed's own frame: `front` is `z = 0`, `back` is `z = length`. A
 * building without end walls (`gable_carport`) gets `null`: there is no wall for the triangle to sit
 * on, and the roof above it is carried by the frame alone.
 *
 * An end that carries a `gable_infill` **option** also gets nothing here: the option is the
 * customer's own triangle, already drawn by the options layer, and drawing both would put two
 * surfaces in the same place.
 */
export function gableEndParts(
  shed: DimensionedShed,
  roof: RoofGeometry,
  end: 'front' | 'back',
  thickness = 100,
): StructurePart[] {
  if (!hasEndWalls(shed)) return [];
  const alreadyBuilt = shed.options.some(
    (option) => option.kind === 'gable_infill' && option.end === end,
  );
  if (alreadyBuilt) return [];
  const z = end === 'front' ? thickness / 2 : shed.length - thickness / 2;
  if (!hasRidge(shed)) {
    // A skillion's end is a right-angled wedge above the low wall, rising to the high side.
    const wedge = skillionRiseMm(shed);
    return [
      {
        kind: `gable-end-${end}`,
        shape: 'box',
        position: [shed.span / 2, shed.height + wedge / 2, z],
        size: [shed.span, wedge, thickness],
        triangle: { base: shed.span, rise: wedge, rightAngle: true },
        color: shed.colors.wall,
        finish: 'sheet',
      },
    ];
  }
  const rise = roof.ridgeY - shed.height;
  return [
    {
      kind: `gable-end-${end}`,
      shape: 'box',
      position: [shed.span / 2, shed.height + rise / 2, z],
      // The bounds of the triangle; `triangle` is what a renderer builds the prism from.
      size: [shed.span, rise, thickness],
      triangle: { base: shed.span, rise },
      color: shed.colors.wall,
      finish: 'sheet',
    },
  ];
}

/** How far in from each end of a gutter its downpipe drops, mm. */
export const DOWNPIPE_INSET = 500;

/* ------------------------------------------------------------------ cladding trim */

/**
 * True when a wall carries sheeting at all.
 *
 * A carport is a roof on columns, so it has no cladding on any side; and a wall left open by the
 * building's own switches has none either. Both matter for trim: a base or a corner flashing on a
 * wall that is not there is a piece of steel floating in mid-air.
 *
 * The front/back ↔ end and left/right ↔ side pairing is the one `internalPressure.ts` and
 * `elevation.ts` both use. It is restated here rather than imported because `domain` may not import
 * `lib` (A9), and duplicating four lines is cheaper than moving a wall-state helper into the wrong
 * layer.
 */
export function wallHasCladding(shed: DimensionedShed, wall: WallSide): boolean {
  if (shed.structureType === 'gable_carport' || shed.structureType === 'skillion_carport') return false;
  switch (wall) {
    case 'front':
      return !shed.endOpening.left;
    case 'back':
      return !shed.endOpening.right;
    case 'left':
      return !shed.sideOpening.front;
    case 'right':
    default:
      return !shed.sideOpening.back;
  }
}

/**
 * Where a wall sits in the shed's frame, read from `buildWallGeometries`'s own transform.
 *
 * `buildWallGeometries` places each wall with a `position` and a `rotationY`, and extrudes its shape
 * from local `x = 0` along local `+x`. So wall-local `(u, d)` — `u` along the wall from its left
 * corner as seen from outside, `d` the local `z`, into the shed — lands at
 *
 *   world x = px + u·cos t + d·sin t
 *   world z = pz − u·sin t + d·cos t
 *
 * ## Why this exists
 *
 * `baseTrimParts` first used `hole.u` straight as a world coordinate. That is right on the front
 * wall — the one wall whose transform is the identity — and wrong on the other three, which are
 * mirrored or rotated. Measured 2026-11-25 on a 6 × 6 m garage: a PA door at `offset` 2 400 on the
 * **back** wall has its hole at world x 2 780…3 600, but the trim was cut at 2 400…3 220 — a 380 mm
 * red bar under the door and 380 mm of bare wall beside it. Same on the left wall, in `z`.
 *
 * There used to be a four-case `wallPlane` helper here saying which way each wall faced; the trim read
 * *that* and the renderer read `wallTransform`, and the two drifted. The case table is gone: the
 * transform is the single description of where a wall is, and this reads it.
 */
function wallPlacement(shed: DimensionedShed, wall: WallSide) {
  const built = buildWallGeometries(shed).find((candidate) => candidate.side === wall);
  // All four walls are always built, so this cannot be undefined in practice; throwing beats placing
  // trim at the origin if that ever changes.
  if (built === undefined) throw new Error(`no wall geometry for '${wall}'`);
  const [px, , pz] = built.transform.position;
  const t = built.transform.rotationY;
  return {
    /** The wall's length along `u`, mm. */
    length: built.width,
    /** The wall's own rotation, for a part whose size is expressed in this wall's axes. */
    rotationY: t,
    /** Wall-local `(u, d)` as a point on the shed's floor plan. */
    toWorld: (u: number, d = 0): [number, number] => [
      px + u * Math.cos(t) + d * Math.sin(t),
      pz - u * Math.sin(t) + d * Math.cos(t),
    ],
  };
}

/**
 * The base trim: one run along the foot of each sheeted wall, stopped at every door that reaches the
 * floor.
 *
 * ## Why the gaps
 *
 * A base flashing runs *behind* a door's opening, not across it. Drawn continuous, the strip crosses
 * the roller door and the PA door as a painted line 75 mm off the ground — which is what a reader would
 * call a mistake rather than a detail. Every hole whose sill is at the floor cuts the run, and the
 * segments between them are separate parts, so a renderer never draws a bar over a hole.
 *
 * ## Why it stands 3 mm proud
 *
 * It has to be visible against the sheeting, and it must not be coplanar with it: the wall's outer
 * face is `z = 0`, so a flashing lying *in* that plane flickers. 3 mm out is a lap, not a gap, and is
 * the same order as a real flashing's material thickness.
 *
 * ## One code path for four walls
 *
 * The run is computed in wall-local `u` and then placed with `wallPlacement`, so the mirrored back wall and
 * the rotated left wall get the same treatment as the front one. Each part carries its wall's
 * `rotationY` and its size is expressed in the wall's own axes (length along `u`, thickness across).
 */
export function baseTrimParts(shed: DimensionedShed, visible = SHOW_BASE_TRIM): StructurePart[] {
  if (!visible) return [];
  const parts: StructurePart[] = [];
  const walls: WallSide[] = ['front', 'back', 'left', 'right'];
  /*
   * The strip runs from `BASE_TRIM_LAP` inside the sheeting to `BASE_TRIM_PROUD` outside it, so its
   * centre sits at the midpoint of those two — a hair outside the wall line, in local `z`.
   */
  const localDepth = -(BASE_TRIM_PROUD - BASE_TRIM_LAP) / 2;

  for (const wall of walls) {
    if (!wallHasCladding(shed, wall)) continue;
    const placement = wallPlacement(shed, wall);

    /*
     * The holes that reach the floor, in wall-local `u`, sorted and merged. A door's reveal usually
     * starts and ends at its own edge, but a hole clamped into the wall face can start at 0.
     */
    const gaps = wallHolesFor(shed, wall)
      .filter((hole) => hole.sill <= 1)
      .map((hole): [number, number] => [hole.u, hole.u + hole.width])
      .sort((a, b) => a[0] - b[0]);

    interface Run {
      from: number;
      to: number;
    }
    const runs: Run[] = [];
    let cursor = 0;
    for (const [from, to] of gaps) {
      if (from > cursor) runs.push({ from: cursor, to: from });
      cursor = Math.max(cursor, to);
    }
    if (cursor < placement.length) runs.push({ from: cursor, to: placement.length });

    for (const run of runs) {
      const span = run.to - run.from;
      if (span <= 1) continue;
      const centre = (run.from + run.to) / 2;
      const [x, z] = placement.toWorld(centre, localDepth);
      parts.push({
        kind: `base-trim-${wall}`,
        shape: 'box',
        position: [x, BASE_TRIM_HEIGHT / 2, z],
        size: [span, BASE_TRIM_HEIGHT, BASE_TRIM_THICK],
        rotation: [0, placement.rotationY, 0],
        color: shed.colors.barge,
        finish: 'trim',
      });
    }
  }

  return parts;
}

/**
 * The concrete slab, as a part, so every renderer draws the same plinth.
 *
 * Its top is `y = 0` and it stands `SLAB_LIP` proud of the wall line on every side. In the 3-D view it
 * is the building's foot since 2026-11-30: the base flashing it replaced is switched off by
 * `SHOW_BASE_TRIM`, and a 100 mm plinth is what the client asked for. Every opening starts at `y = 0`
 * or above, so no door can be hidden behind the lip.
 *
 * **No BOM line** — the bill has no concrete item (`lib/bom/groups/additions.ts` is a disabled charge
 * line) — which is row 52 of `docs/KNOWN-DEVIATIONS.md`.
 */
export function slabParts(shed: DimensionedShed): StructurePart[] {
  return [
    {
      kind: 'slab',
      shape: 'box',
      position: [shed.span / 2, -SLAB_THICK / 2, shed.length / 2],
      size: [shed.span + SLAB_LIP * 2, SLAB_THICK, shed.length + SLAB_LIP * 2],
      color: SLAB_COLOR,
      finish: 'concrete',
    },
  ];
}

/**
 * The corner trim: an L-section post hugging the outside of every corner where two sheeted walls meet.
 *
 * ## Where the corners are
 *
 * A building whose four walls are all sheeted has four. A carport has none — there is no wall to trim
 * — and an open-sided shed has one fewer, because a corner with no wall on one side is a corner with
 * nothing to join. That is the client's rule read literally: "góc có một phía là tường mở thì không có".
 *
 * ## Why two legs of 60 mm and not a square tube
 *
 * A corner flashing is two legs at right angles covering the joint where two sheets meet. Two thin
 * boxes, each one lap proud of its own wall, read as that. A square column would read as a post.
 */
export function cornerTrimParts(shed: DimensionedShed): StructurePart[] {
  const parts: StructurePart[] = [];
  const corners: { wallA: WallSide; wallB: WallSide; x: 0 | 1; z: 0 | 1 }[] = [
    { wallA: 'left', wallB: 'front', x: 0, z: 0 },
    { wallA: 'right', wallB: 'front', x: 1, z: 0 },
    { wallA: 'left', wallB: 'back', x: 0, z: 1 },
    { wallA: 'right', wallB: 'back', x: 1, z: 1 },
  ];

  // Each wall's height, so a corner stops at the eave on both sides it touches.
  const heightOf = (wall: WallSide): number =>
    wall === 'right' ? shed.height + skillionRiseMm(shed) : shed.height;

  /** A hair outside the wall line, so the leg laps the sheeting instead of sitting on it. */
  const lap = (CORNER_TRIM_PROUD - BASE_TRIM_LAP) / 2;
  const half = CORNER_TRIM_FACE / 2;

  for (const corner of corners) {
    if (!wallHasCladding(shed, corner.wallA) || !wallHasCladding(shed, corner.wallB)) continue;
    const xEdge = corner.x === 0 ? 0 : shed.span;
    const zEdge = corner.z === 0 ? 0 : shed.length;
    const outX = corner.x === 0 ? -1 : 1;
    const outZ = corner.z === 0 ? -1 : 1;
    // Inward along each axis: the leg's face width grows away from the corner.
    const inX = -outX;
    const inZ = -outZ;
    const height = Math.min(heightOf(corner.wallA), heightOf(corner.wallB));
    const tag = `${corner.x === 0 ? 'left' : 'right'}-${corner.z === 0 ? 'front' : 'back'}`;

    /*
     * Leg A hugs the left/right wall: it is thin in `x` and `CORNER_TRIM_FACE` wide along `z`.
     * Leg B hugs the front/back wall: thin in `z`, wide along `x`. They cross at the fold, which is
     * what two legs of one corner flashing do — and neither pair of faces is coplanar.
     */
    parts.push(
      {
        kind: `corner-trim-${tag}-x`,
        shape: 'box',
        position: [xEdge + outX * lap, height / 2, zEdge + inZ * half],
        size: [CORNER_TRIM_THICK, height, CORNER_TRIM_FACE],
        color: shed.colors.barge,
        finish: 'trim',
      },
      {
        kind: `corner-trim-${tag}-z`,
        shape: 'box',
        position: [xEdge + inX * half, height / 2, zEdge + outZ * lap],
        size: [CORNER_TRIM_FACE, height, CORNER_TRIM_THICK],
        color: shed.colors.barge,
        finish: 'trim',
      },
    );
  }

  return parts;
}

/**
 * Where each downpipe drops: the long wall it stands on (`left` is x = 0, `right` is x = span) and
 * its distance along the length. One at each end of each gutter, and a skillion has one gutter, on
 * its low side. The 3D model and the drawing sheets both read this, so they cannot disagree.
 */
export function downpipeStations(shed: DimensionedShed): { wall: 'left' | 'right'; y: number }[] {
  const walls: ('left' | 'right')[] = hasRidge(shed) ? ['left', 'right'] : ['left'];
  return walls.flatMap((wall) => [DOWNPIPE_INSET, shed.length - DOWNPIPE_INSET].map((y) => ({ wall, y })));
}

/**
 * Gutter along each eave, and a straight downpipe at each end of each side.
 *
 * ## The shape is the book's
 *
 * `115 Quad` (`gutter.gutter_size` in the price book) is a rectangular profile, so the 3-D view draws a
 * box: `GUTTER_WIDTH` across the wall, `GUTTER_HEIGHT` up it. The barrel it replaced read as a pipe, and
 * the client's reference (2026-11-30) shows a quad gutter sitting directly under the roof edge — back
 * face `GUTTER_BACK_GAP` off the sheeting, top `GUTTER_TOP_GAP` below the roof plane where the two meet.
 *
 * The top is measured against the roof plane at the gutter's **outer** face, not at the roof's edge: the
 * roof slopes down towards the gutter, so that is the lowest of the two, and measuring there is what
 * lets the barge reach the gutter's outer face without cutting into its top.
 *
 * ## The pipe goes straight down
 *
 * A downpipe is fixed to the wall and drops the full height: mouth inside the gutter body, foot on the
 * slab at `y = 0`. There is no elbow and no offset piece — an elbow is 100 mm of geometry that reads as
 * a mistake at 20 m, and the gutter is wide enough that a straight pipe stands under it.
 *
 * The shape follows `downpipeType`, which is the book's own kind (`lib/bom/groups/gutter.ts:128`):
 * `PVC` is the `90mm RND` row, anything else the steel `100x75`. A carport has no wall to fix to, so its
 * pipe stands against the **column** face (`WALL_DEPTH` in from the wall line).
 *
 * Always present: `gutter.ts` emits both for every building, including carports (a carport's quote
 * carries a gutter even though the sheeting note says it should not — see `KNOWN-DEVIATIONS.md`).
 */
export function gutterParts(shed: DimensionedShed, roof: RoofGeometry): StructurePart[] {
  const parts: StructurePart[] = [];
  const openStructure = shed.structureType === 'gable_carport' || shed.structureType === 'skillion_carport';
  const faceLeft = openStructure ? WALL_DEPTH : 0;
  const faceRight = openStructure ? shed.span - WALL_DEPTH : shed.span;

  const pitch = (shed.roofPitchDeg * Math.PI) / 180;
  const outer = GUTTER_BACK_GAP + GUTTER_WIDTH;
  const top = shed.height - Math.tan(pitch) * outer - ROOF_SHEET / (2 * Math.cos(pitch)) - GUTTER_TOP_GAP;
  const run = shed.length + EAVE_GABLE * 2;

  // A skillion sheds water to its low side only, so it has one gutter.
  const gutterXs = hasRidge(shed)
    ? [-(GUTTER_BACK_GAP + GUTTER_WIDTH / 2), shed.span + GUTTER_BACK_GAP + GUTTER_WIDTH / 2]
    : [-(GUTTER_BACK_GAP + GUTTER_WIDTH / 2)];

  const steel = shed.downpipeType.trim().toUpperCase() === 'STEEL';

  for (const x of gutterXs) {
    const side: 'left' | 'right' = x < 0 ? 'left' : 'right';
    parts.push({
      kind: `gutter-${side}`,
      shape: 'box',
      position: [x, top - GUTTER_HEIGHT / 2, shed.length / 2],
      size: [GUTTER_WIDTH, GUTTER_HEIGHT, run],
      color: shed.colors.gutter,
      finish: 'metal',
    });

    const face = side === 'left' ? faceLeft : faceRight;
    const out = side === 'left' ? -1 : 1;
    /** The mouth's height: inside the gutter body, so there is no gap to see through at the joint. */
    const mouthY = top - GUTTER_HEIGHT + DOWNPIPE_INTO_GUTTER;
    const stations = downpipeStations(shed)
      .filter((station) => station.wall === side)
      .map((station) => station.y);

    for (const z of stations) {
      if (steel) {
        /*
         * `DOWNPIPE_STEEL_WIDTH` across the wall, `DOWNPIPE_STEEL_DEPTH` along it, its back face
         * `DOWNPIPE_GAP` off the wall (or column) — so its centre sits inside the gutter's width.
         */
        parts.push({
          kind: `downpipe-${side}-${z}`,
          shape: 'box',
          position: [face + out * (DOWNPIPE_GAP + DOWNPIPE_STEEL_WIDTH / 2), mouthY / 2, z],
          size: [DOWNPIPE_STEEL_WIDTH, mouthY, DOWNPIPE_STEEL_DEPTH],
          color: shed.colors.downpipe,
          finish: 'metal',
        });
      } else {
        parts.push({
          kind: `downpipe-${side}-${z}`,
          shape: 'cylinder',
          position: [face + out * (DOWNPIPE_GAP + DOWNPIPE_PVC_DIAMETER / 2), mouthY / 2, z],
          radius: DOWNPIPE_PVC_DIAMETER / 2,
          height: mouthY,
          color: shed.colors.downpipe,
          finish: 'metal',
        });
      }
    }
  }

  return parts;
}

/**
 * The barge flashing: a raking cover along each roof edge at a gable end, plus the skillion's high eave.
 *
 * ## Two boxes per raking edge, one flashing
 *
 * A barge is an L: a **cap** lying on the roof, `BARGE_FACE` wide inboard of the edge, and a **leg**
 * hanging `BARGE_DROP` below it. The cap alone — what this drew until 2026-11-30 — left the roof edge as
 * a 40 mm sheet in mid-air; the client's brief asks for a face at least 100 mm deep, which is the leg.
 * Two boxes of one piece of trim, so the bill's piece counts do not change.
 *
 * ## Where each ends
 *
 * - The **cap** runs from where the ridge cap stops to `BARGE_GUTTER_CLEAR` inside the gutter's outer
 *   face, so the two meet without sharing a face (a shared face flickers).
 * - The **leg** stops at the gutter's back face, again that hair short: past it, it would be inside the
 *   gutter's body. At the corner a person sees the gutter's stop end, which is how the detail is built.
 *
 * ## The count is the bill's, not a guess
 *
 * `docs/KNOWN-DEVIATIONS.md` row 58 records what the desktop cuts and how this build orders it: a gable
 * has **four** raking pieces (`TopHatQuote.cs:1861`), a skillion **two** raking ends plus one run along
 * its high eave (`SkillionBuildingQuote.cs:1414`, `SubMaterial.cs:827,844-850`). The drawing matches the
 * bill piece for piece, so an estimator counting pieces on the screen gets the number the quote was
 * priced from.
 */
export function bargeParts(shed: DimensionedShed, roof: RoofGeometry): StructurePart[] {
  const parts: StructurePart[] = [];
  const lift = ROOF_SHEET / 2 + FLASHING_THICK / 2;
  const angle = roof.slopeAngle;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  /*
   * The roof no longer runs out past the walls, so a raking edge sits at the barge's own outer face:
   * `EAVE_GABLE` (one flashing thickness) past each end wall.
   */
  const frontEdge = -EAVE_GABLE;
  const backEdge = shed.length + EAVE_GABLE;
  const outer = GUTTER_BACK_GAP + GUTTER_WIDTH;
  /** Centre of a box of `face`, starting `BARGE_LAP` inside the edge — never on it. */
  const inwardFrom = (edge: number, inward: 1 | -1, face: number): number =>
    edge + inward * (BARGE_LAP + face / 2);

  const ends = [
    [frontEdge, 1, 'front'],
    [backEdge, -1, 'back'],
  ] as const;

  if (hasRidge(shed)) {
    const apexX = shed.span / 2;
    /** Height of the roof's centre plane, `t` mm down the slope from the apex. */
    const planeAt = (t: number): number => roof.ridgeY - t * sin;
    const capT0 = RIDGE_CAP_WING;
    const capT1 = (apexX + outer - BARGE_GUTTER_CLEAR) / cos;
    const legT1 = (apexX + GUTTER_BACK_GAP - BARGE_GUTTER_CLEAR) / cos;
    const capMid = (capT0 + capT1) / 2;
    const legMid = (capT0 + legT1) / 2;

    for (const side of [-1, 1] as const) {
      const rotation = side === -1 ? angle : -angle;
      const tag = side === -1 ? 'left' : 'right';
      for (const [edge, inward, end] of ends) {
        parts.push({
          kind: `barge-${tag}-${end}`,
          shape: 'box',
          position: [
            apexX + side * capMid * cos,
            planeAt(capMid) + lift,
            inwardFrom(edge, inward, BARGE_FACE),
          ],
          size: [capT1 - capT0, FLASHING_THICK, BARGE_FACE],
          rotation: [0, 0, rotation],
          color: shed.colors.barge,
          finish: 'trim',
        });
        parts.push({
          kind: `barge-leg-${tag}-${end}`,
          shape: 'box',
          position: [
            apexX + side * legMid * cos,
            planeAt(legMid) - ROOF_SHEET / 2 + BARGE_LAP - BARGE_DROP / 2,
            inwardFrom(edge, inward, FLASHING_THICK),
          ],
          size: [legT1 - capT0, BARGE_DROP, FLASHING_THICK],
          rotation: [0, 0, rotation],
          color: shed.colors.barge,
          finish: 'trim',
        });
      }
    }

    return parts;
  }

  /*
   * A skillion: two raking ends plus one run along the high eave (`KNOWN-DEVIATIONS` row 58 —
   * `SkillionBuildingQuote.cs:1414` and `SubMaterial.cs:844-850`).
   *
   * Its single plane passes through wall height at x = 0 and rises with the pitch, so a point's height
   * is `height + x·tan(pitch)` — the same plane `roof-single` is drawn on.
   */
  const tan = Math.tan(angle);
  const planeY = (x: number): number => shed.height + x * tan;
  const lowX = -(outer - BARGE_GUTTER_CLEAR);
  const highX = shed.span + EAVE_GABLE;
  // The raking pieces stop one face width short of the high edge, where the high-eave run takes over.
  const highStripX = highX - BARGE_FACE * cos;
  const capMidX = (lowX + highStripX) / 2;
  const capLength = (highStripX - lowX) / cos;
  const legLowX = -(GUTTER_BACK_GAP - BARGE_GUTTER_CLEAR);
  const legMidX = (legLowX + highStripX) / 2;
  const legLength = (highStripX - legLowX) / cos;

  for (const [edge, inward, end] of ends) {
    parts.push({
      kind: `barge-raking-${end}`,
      shape: 'box',
      position: [capMidX, planeY(capMidX) + lift, inwardFrom(edge, inward, BARGE_FACE)],
      size: [capLength, FLASHING_THICK, BARGE_FACE],
      rotation: [0, 0, angle],
      color: shed.colors.barge,
      finish: 'trim',
    });
    parts.push({
      kind: `barge-raking-leg-${end}`,
      shape: 'box',
      position: [
        legMidX,
        planeY(legMidX) - ROOF_SHEET / 2 + BARGE_LAP - BARGE_DROP / 2,
        inwardFrom(edge, inward, FLASHING_THICK),
      ],
      size: [legLength, BARGE_DROP, FLASHING_THICK],
      rotation: [0, 0, angle],
      color: shed.colors.barge,
      finish: 'trim',
    });
  }
  /*
   * The high eave's run lies **on the same plane**, rotated with it, so it reads as a continuation of
   * the raking pieces rather than a horizontal apron floating over a sloping sheet.
   */
  const capX = highX - (BARGE_FACE / 2) * cos;
  parts.push({
    kind: 'barge-high-eave',
    shape: 'box',
    position: [capX, planeY(capX) + lift, shed.length / 2],
    size: [BARGE_FACE, FLASHING_THICK, roof.depth],
    rotation: [0, 0, angle],
    color: shed.colors.barge,
    finish: 'trim',
  });

  return parts;
}

/**
 * Where the purlins and girts sit, as the price book chose them.
 *
 * The **counts and spacings** are the book's own: `optimise.ts` picks a span row from the wind
 * region, the bay standard and the sheet's structural span, then `purlinRows`/`girtRows` turn that
 * into a row count. None of it is visible to the client until an evaluation has run, which is why
 * this arrives as data rather than being computed here.
 *
 * The distribution between the end clearances is the same even spacing the row arithmetic implies
 * (`rowsFor` divides the span minus two end spans by the internal span). It is a drawing rule, not a
 * second pricing rule: nothing below changes a quantity.
 */
export interface FrameRowLayout {
  /** Roof purlin rows per slope (a gable has two slopes, a skillion one). */
  purlinRows: number;
  /** Spacing the book allows for a purlin, mm. */
  purlinSpanMm: number;
  /** Wall girt rows per wall face. */
  girtRows: number;
  /** Spacing the book allows for a girt, mm. */
  girtSpanMm: number;
}

/** Evenly spaced positions from `start` to `end`, `count` of them. */
function evenPositions(count: number, start: number, end: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [(start + end) / 2];
  const step = (end - start) / (count - 1);
  return Array.from({ length: count }, (_unused, index) => start + index * step);
}

/** Clamp `value` into `[min, max]`; a reversed range collapses to `min`. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Columns and rafters: the portal frame, at every bay grid line.
 *
 * Always present in the BOM (`frame.ts` counts `(bays − 1) × 2` side columns plus the end pairs),
 * so it is always drawn. It is also what makes the "no roof" view readable.
 */
export function frameParts(shed: DimensionedShed, roof: RoofGeometry): StructurePart[] {
  const parts: StructurePart[] = [];
  const bayPositions = positionsFromWidths(bayWidthsFor(shed));
  /*
   * Columns stand **inside** the cladding, never on its plane.
   *
   * `WALL_DEPTH + FRAME_SECTION / 2` puts the column's outer face at x = 50, one cladding thickness
   * behind the sheet. A column centred on `FRAME_SECTION / 2` (75 mm) would have its face at x = 0 —
   * exactly coplanar with the sheeting's outer face, which z-fights and flickers. Same for the base
   * plate, which is wider than the column and would otherwise poke through the wall.
   */
  const columnX = [WALL_DEPTH + FRAME_SECTION / 2, shed.span - WALL_DEPTH - FRAME_SECTION / 2];
  /*
   * The same inset along the length, for the end-wall columns.
   *
   * `bayWidthsFor` returns grid lines from 0 to `length`, and a column sitting *on* 0 stands half
   * outside the end cladding. Clamping into `[WALL_DEPTH + half, length − WALL_DEPTH − half]` puts the
   * corner column where the factory puts it: hard against the inside of the end wall.
   */
  const inset = WALL_DEPTH + FRAME_SECTION / 2;
  const plateHalf = FRAME_SECTION * 0.8;
  // The right-hand column of a skillion stands to the high side of the roof.
  const colHeight = (x: number) => (x > shed.span / 2 ? shed.height + skillionRiseMm(shed) : shed.height);

  for (const bayZ of bayPositions) {
    const z = clamp(bayZ, inset, shed.length - inset);
    for (const x of columnX) {
      parts.push({
        kind: 'column',
        shape: 'box',
        position: [x, colHeight(x) / 2, z],
        size: [FRAME_SECTION, colHeight(x), FRAME_SECTION],
        color: '#8d9499',
        finish: 'metal',
      });
      /*
       * Base plate. Narrower than twice the section (`1.6 ×`) and clamped, so its outer edge stays
       * behind the sheeting: a 300 mm plate under a 150 mm column poked 75 mm out through the wall,
       * which read as a bracket floating on the cladding.
       */
      const plateX = clamp(x, plateHalf + WALL_DEPTH / 2, shed.span - plateHalf - WALL_DEPTH / 2);
      parts.push({
        kind: 'base-plate',
        shape: 'box',
        position: [plateX, 12, z],
        size: [plateHalf * 2, 24, plateHalf * 2],
        color: '#8d9499',
        finish: 'metal',
      });
    }
    /*
     * The portal rafter spans **wall to ridge**, not eave to eaves.
     *
     * It used to be drawn with `roof.slope` and centred on `roof.leftX`, both of which belong to the
     * *roof sheet* — and the sheet used to run out over the eave by 300 mm each side. The result was a
     * rafter end 315 mm outside the wall face: the grey tab a visitor sees under the gutter, and, once
     * the roof was hidden, the most obviously wrong piece of steel in the model (measured 2026-11-24).
     *
     * So each half is drawn from the outside face of its column at wall height to the ridge:
     * the same two points the roof planes meet at, with no overhang. The roof sheet keeps its own
     * eave, which is what `roofParts` draws.
     */
    if (hasRidge(shed)) {
      const apexX = shed.span / 2;
      const apexY = roof.ridgeY;
      const leftDx = apexX - WALL_DEPTH;
      const rise = apexY - shed.height;
      const half = Math.hypot(leftDx, rise);
      const angle = Math.atan2(rise, leftDx);
      parts.push(
        {
          kind: 'rafter-left',
          shape: 'box',
          position: [(WALL_DEPTH + apexX) / 2, (shed.height + apexY) / 2 - 90, z],
          size: [half, 180, 90],
          rotation: [0, 0, angle],
          color: '#8d9499',
          finish: 'metal',
        },
        {
          kind: 'rafter-right',
          shape: 'box',
          position: [(shed.span - WALL_DEPTH + apexX) / 2, (shed.height + apexY) / 2 - 90, z],
          size: [half, 180, 90],
          rotation: [0, 0, -angle],
          color: '#8d9499',
          finish: 'metal',
        },
      );
    } else {
      /*
       * A skillion has one rafter from the low wall to the high wall, again between the cladding
       * faces. Its height follows the slope, so both ends land on the roof line rather than on the
       * wall line.
       */
      const riseTotal = skillionRiseMm(shed);
      const lowY = shed.height + (riseTotal * WALL_DEPTH) / shed.span;
      const highY = shed.height + (riseTotal * (shed.span - WALL_DEPTH)) / shed.span;
      const run = shed.span - WALL_DEPTH * 2;
      parts.push({
        kind: 'rafter-single',
        shape: 'box',
        position: [shed.span / 2, (lowY + highY) / 2 - 90, z],
        size: [Math.hypot(run, highY - lowY), 180, 90],
        rotation: [0, 0, Math.atan2(highY - lowY, run)],
        color: '#8d9499',
        finish: 'metal',
      });
    }
  }

  return parts;
}

/**
 * Roof purlins and wall girts, from the rows the price book chose.
 *
 * `layout` is `null` before the first evaluation: purlin spacing comes from the book's span table,
 * which the client does not have, so there is nothing honest to draw yet. Columns and rafters are
 * unaffected — they are at the bay lines either way.
 */
export function purlinAndGirtParts(
  shed: DimensionedShed,
  layout: FrameRowLayout | null,
): StructurePart[] {
  if (layout === null) return [];
  const parts: StructurePart[] = [];
  const roof = roofGeometry(shed);
  // The roof's own length: purlins stop at the roof ends, which no longer overhang the walls.
  const run = shed.length + EAVE_GABLE * 2;

  /*
   * A purlin runs **along the length**, parallel to the ridge, and is carried by the rafters at
   * each bay — so there is one continuous member per row position, not one per bay. Its height
   * follows the pitch: a row part-way up a slope rises with it, or the purlins would draw a flat
   * ceiling under a pitched roof.
   */
  if (layout.purlinRows > 0) {
    const eaveY = shed.height - roof.eaveDrop;
    /*
     * Purlins sit **under** the roof sheet, not in its plane. The roof is a 40 mm slab whose underside
     * is the reference; a purlin centred exactly on it would be half-buried and its top face coplanar
     * with the sheet, which flickers. `ROOF_SHEET` is subtracted so the member hangs below.
     */
    const belowRoof = ROOF_SHEET / 2 + PURLIN_SECTION / 2;
    if (hasRidge(shed)) {
      // Each slope carries its rows from the eave to the ridge, and the ridge row is shared.
      const across = evenPositions(layout.purlinRows, WALL_DEPTH, shed.span / 2);
      for (const [index, dx] of across.entries()) {
        const t = (dx - WALL_DEPTH) / (shed.span / 2 - WALL_DEPTH);
        const y = eaveY + ((roof.ridgeY - eaveY) * Math.max(0, t));
        for (const x of index === across.length - 1 ? [shed.span / 2] : [dx, shed.span - dx]) {
          parts.push({
            kind: 'purlin',
            shape: 'box',
            position: [x, y - belowRoof, shed.length / 2],
            size: [PURLIN_SECTION, PURLIN_SECTION, run],
            color: '#a3aaae',
            finish: 'metal',
          });
        }
      }
    } else {
      // A skillion falls along the length, so its rows step down `z` at one x each… except a
      // purlin still runs along z, so its rows step in *x*. Sitting them at the wall height is the
      // honest approximation: the slope is under 15° and the row positions are the book's count.
      for (const x of evenPositions(
        layout.purlinRows,
        WALL_DEPTH + PURLIN_SECTION / 2,
        shed.span - WALL_DEPTH - PURLIN_SECTION / 2,
      )) {
        // Rows follow the roof plane up from the low wall to the high wall.
        const y = shed.height + skillionRiseMm(shed) * (x / shed.span);
        parts.push({
          kind: 'purlin',
          shape: 'box',
          position: [x, y - belowRoof, shed.length / 2],
          size: [PURLIN_SECTION, PURLIN_SECTION, run],
          color: '#a3aaae',
          finish: 'metal',
        });
      }
    }
  }

  /*
   * Girts run horizontally: along each long wall and across each end wall, at the same heights on
   * all four faces. Like the columns they stand **behind** the cladding, never on its plane.
   */
  for (const y of evenPositions(layout.girtRows, PURLIN_SECTION, shed.height - PURLIN_SECTION)) {
    for (const x of [WALL_DEPTH + PURLIN_SECTION / 2, shed.span - WALL_DEPTH - PURLIN_SECTION / 2]) {
      // The high wall of a skillion is taller, so its rows are spread over the extra height.
      const girtY = x > shed.span / 2 ? y * ((shed.height + skillionRiseMm(shed)) / shed.height) : y;
      parts.push({
        kind: 'girt-side',
        shape: 'box',
        // Runs between the end walls, so its ends are not coplanar with their outside faces.
        position: [x, girtY, shed.length / 2],
        size: [PURLIN_SECTION, PURLIN_SECTION, shed.length - WALL_DEPTH * 2],
        color: '#a3aaae',
        finish: 'metal',
      });
    }
    if (hasEndWalls(shed)) {
      // The end wall's cladding occupies z ∈ [0, WALL_DEPTH] and [length − WALL_DEPTH, length].
      for (const z of [WALL_DEPTH + PURLIN_SECTION / 2, shed.length - WALL_DEPTH - PURLIN_SECTION / 2]) {
        parts.push({
          kind: 'girt-end',
          shape: 'box',
          position: [shed.span / 2, y, z],
          size: [shed.span - WALL_DEPTH * 2, PURLIN_SECTION, PURLIN_SECTION],
          color: '#a3aaae',
          finish: 'metal',
        });
      }
    }
  }

  return parts;
}

/**
 * The whole shell in one call: roof, trim, gutters, gable ends and frame.
 *
 * `showRoof` is the one visibility switch the editor offers. When it is off the slopes and their
 * trim are omitted, and everything underneath — frame, openings, interior — is what remains.
 *
 * The **cladding trim** (base, corners) is wall trim, not roof trim: it stays when the roof is lifted
 * off, the same way the gable ends do. `bargeParts` is roof-edge trim and goes with the roof.
 */
export function structureParts(
  shed: DimensionedShed,
  options: { showRoof: boolean; frameRows: FrameRowLayout | null },
): StructurePart[] {
  const roof = roofGeometry(shed);
  const parts: StructurePart[] = [
    // Under everything, and there when the roof is lifted off: it is the floor.
    ...slabParts(shed),
    ...frameParts(shed, roof),
    ...purlinAndGirtParts(shed, options.frameRows),
    // Gable ends are walls, not roof: they stay when the roof is hidden, the way a real building
    // reads from underneath.
    ...gableEndParts(shed, roof, 'front'),
    ...gableEndParts(shed, roof, 'back'),
    ...baseTrimParts(shed),
    ...cornerTrimParts(shed),
  ];

  if (options.showRoof) {
    parts.push(...roofParts(shed, roof), ...bargeParts(shed, roof), ...gutterParts(shed, roof));
  }

  return parts;
}
