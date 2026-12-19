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

import type { DimensionedShed, OpeningType, WallSide } from './types';
import { fallsToBothSides } from './types';
import { skillionRiseMm } from './roof';
import { bayWidthsFor, positionsFromWidths } from './bays';
import { fallbackInfillCount, infillPositions } from './infill';
import { bracedBays, isDoor, openingPlanSpan, type BracingPlan } from './bracingPlan';
import { buildWallGeometries, WALL_SHEET_DEPTH, WALL_SKIRT, wallHolesFor } from './walls';
import type { OpeningPart, Vec3 } from './openings3d';
import { angleMember, cSection, gutterChannel, rectSection, sectionMember, sectionRoll, topHat, type SectionPt } from './sections';

/** A part of the shell — the same descriptor the opening hardware uses. */
export type StructurePart = OpeningPart;

/** Roof sheet thickness, mm. */
export const ROOF_SHEET = 40;
/**
 * Wall cladding thickness, mm.
 *
 * **The sheeting stands outside the slab** (client CAD 11/12, spec R1–R3). The building's `span ×
 * length` is the slab, and the slab's edge is the girts' outer face — the **wall line** (`x = 0`,
 * `x = span`, `z = 0`, `z = length`). The sheet lies outside it: inner face on the wall line, outer face
 * `WALL_DEPTH` further out (`x = −WALL_DEPTH` on the left wall), running `WALL_SKIRT` below the slab's
 * top. Every piece fixed to the **outside** of the sheet (gutter, corner and base trim, barge, pipe) is
 * measured from that outer face; every steel member from the wall line inward.
 */
export const WALL_DEPTH = WALL_SHEET_DEPTH;
/**
 * Portal column section as drawn, mm (05/12: was 150).
 *
 * The book's main columns are C20024–C30024, 203–300 mm deep (`system_lookup_data`, C1); the desktop's
 * 3D draws them 200 (`GlobalStatus.cs:62-90`, `COLUMN_THICK`). Drawing only — the BOM reads the book.
 */
export const FRAME_SECTION = 200;
/** A column's flange width, mm: `cSection(200, 100, 20, 2)` (client CAD 11/12, spec R5). */
export const COLUMN_FLANGE = 100;
/** A column's plate thickness, mm (spec R5). */
export const COLUMN_THICK = 2;
/**
 * The infill decrement the 2D plan and `infillPositions` use, mm. Not a drawn size any more: the 3D
 * draws girts and purlins `GIRT_SECTION` and door framing `OPENING_SECTION` (05/12).
 */
export const PURLIN_SECTION = 100;
/**
 * Girt and purlin section as drawn, mm (05/12: was 100). The book's purlins are TopHat 64 or Z150
 * (`devided.purlin_material`); thin members read as thin next to the frame.
 */
export const GIRT_SECTION = 75;
/**
 * Door and window jambs, headers and sill trimmers as drawn, mm (05/12: was 100). The book's door
 * mullion is Z15024 and its header C15012, both 152 deep. Across the wall they fill the girt strip
 * (`FRAME_GAP`).
 */
export const OPENING_SECTION = 150;
/** Floor slab thickness, mm. */
export const SLAB = 150;
/** Thickness of the concrete slab the building stands on, mm. */
export const SLAB_THICK = 100;
/**
 * Gap between the wall line (the slab's edge, the sheet's inner face) and the frame's outer face, mm.
 *
 * **The client's figure** (02/12, restated in the CAD of 11/12, spec R1): the column's outer face is
 * 100 in from the slab's edge. The gap is where the wall girts sit, their outer face on the slab edge.
 */
export const FRAME_GAP = 100;
/** Outer face of every column, measured from the wall line (the slab's edge), mm. */
export const FRAME_LINE = FRAME_GAP;
/**
 * The portal frame's centre line along the length at each end, mm: the C's flanges (`COLUMN_FLANGE`)
 * start on the frame line, so the end frame stands `FRAME_LINE + COLUMN_FLANGE / 2` in from the wall.
 */
export const FRAME_Z_INSET = FRAME_LINE + COLUMN_FLANGE / 2;
/**
 * The wall girt (spec R4): `topHat(GIRT_HAT_DEPTH, 100, 30, 20, 1)`, its 100 base against the
 * column's outer face, its 30 crown towards the sheet (as the CAD draws it, 17/12). Drawn 98 deep, not 100, so its crown stops 1 mm short of the sheet's
 * inner face and the two never share a plane (a render clearance, not a size).
 */
export const GIRT_HAT_DEPTH = 98;
/** The girt's full height on the wall: its 100 base, mm. */
export const GIRT_BAND = 100;
/*
 * Wall girt heights (client rule 14/12): the first row 200 above the slab, the second 2 100, then a
 * row every 1 200 up the wall until the next would reach the eave Cee (side walls) or the gable's own
 * girts (end walls). Measured from the slab's top to the girt's centre line. The bill still counts
 * its rows with `girtRows` (BOM frozen) — the drawn count may differ, see KNOWN-DEVIATIONS.
 */
export const GIRT_FIRST_ROW = 200;
export const GIRT_SECOND_ROW = 2100;
export const GIRT_ROW_STEP = 1200;

/** The wall girt rows' centre heights, mm, whose band stays at or under `limit`. */
export function wallGirtHeights(limit: number): number[] {
  const rows: number[] = [];
  for (let y = GIRT_FIRST_ROW; y + GIRT_BAND / 2 <= limit; y = y === GIRT_FIRST_ROW ? GIRT_SECOND_ROW : y + GIRT_ROW_STEP) {
    rows.push(y);
  }
  return rows;
}

/**
 * The two ridge purlins (client FOR_DUY item 4, "2 hàng girt cách đỉnh 150", read against the
 * Quotec 3D on 17/12): each purlin's centre is this far from the apex, along the slope, mm.
 */
export const RIDGE_PURLIN_OFFSET = 150;
/**
 * The slab's colour: concrete grey.
 *
 * A drawing constant, not a paint role — `ShedColors` has no concrete role and is not gaining one for
 * this. It was the customer's **trim** colour until 2026-11-26, which painted one continuous red band
 * round the foot of the building and read as a second course of flashing.
 */
export const SLAB_COLOR = '#b9b6ae';
/**
 * The gutter's cross-section, mm — the client's CAD (FOR_DUY, 11/12, spec R7): a channel of 1 mm sheet,
 * **150** across the wall, its outer (front) face **150** high and the face against the wall **100**.
 *
 * The book prices a `115 Quad` (`gutter.gutter_size`); the drawing is the client's section, and the
 * bill is untouched — `KNOWN-DEVIATIONS.md` records the difference.
 */
export const GUTTER_WIDTH = 150;
export const GUTTER_FRONT_HEIGHT = 150;
export const GUTTER_BACK_HEIGHT = 100;
/** The channel's sheet, mm: a folded flashing like the rest of the trim. */
export const GUTTER_THICK = 1;
/** The channel's overall height (its outer face), mm — the box a test or a camera measures. */
export const GUTTER_HEIGHT = GUTTER_FRONT_HEIGHT;
/**
 * Gap between the gutter's back face and the wall's outer face, mm.
 *
 * Two millimetres, never zero: a flashing lying in the sheeting's own plane flickers. It is also what
 * makes the gutter read as "hugging the top of the wall" rather than growing out of it.
 */
export const GUTTER_BACK_GAP = 2;
/** Gap between the top of the gutter's back face and the underside of the roof sheet above it, mm. */
export const GUTTER_TOP_GAP = 2;
/**
 * Downpipe sizes. Steel is the book's `100x75` (STEEL, NSW); the SA book stocks a `100x50`, drawn as
 * the same 100×75 because the difference is 25 mm on one side of a member seen from 20 m.
 *
 * PVC is drawn **Ø100** at the client's request (FOR_DUY, 11/12) although the book's row is
 * `90mm RND` — the 3-D view shows the pipe as fitted with its adaptor, and the bill is untouched.
 */
export const DOWNPIPE_PVC_DIAMETER = 100;
/** A PVC downpipe is white whatever downpipe colour was picked: the book stocks PVC in White only. */
export const DOWNPIPE_PVC_COLOR = '#ffffff';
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
/**
 * Face width of one leg of the corner flashing, mm: a 100 × 100 × 1 angle (client CAD, 2026-12,
 * spec R10).
 */
export const CORNER_TRIM_FACE = 100;
/** Gap between a flashing and the sheet it covers, mm — never zero, a shared face flickers. */
export const FLASHING_GAP = 1;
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
/** Face width of one wing of the ridge cap, mm, measured down each slope (client CAD, spec R18). */
export const RIDGE_CAP_WING = 150;
/** Face width of a barge flashing, mm — the leg lying on the roof (100 × 100 × 1 angle, spec R17). */
export const BARGE_FACE = 100;
/**
 * How far a barge's other leg hangs down past the roof edge, mm, square to the roof.
 *
 * This is what stops the roof edge from being a 40 mm sheet floating in air: from the gable end the
 * barge reads as a solid face a hand's width deep, as it does in the client's reference.
 */
export const BARGE_DROP = 100;
/** How far a barge's leg laps up into the roof sheet, mm — keeps the two off a shared plane. */
export const BARGE_LAP = 1;
/** How clear of the gutter a barge leg ends, mm — its end face must not share the gutter's face. */
export const BARGE_GUTTER_CLEAR = 1;
/**
 * How far a barge's roof leg stands off the roof sheet, mm: one more than `FLASHING_GAP`.
 *
 * The client asked for the barge to sit 1 mm higher so it clearly laps **over** the sheeting
 * (feedback 4_DUY, 19/12). `FLASHING_GAP` itself stays 1 — the corner trim and gutter use it too.
 */
export const BARGE_LIFT = FLASHING_GAP + 1;
/**
 * How much higher than "one gap over the barges" the ridge cap sits, mm (feedback 4_DUY, 19/12):
 * the client wants the cap visibly lapping the barges at the apex, not flush with them.
 */
export const RIDGE_CAP_RAISE = 2;
/** How thick a flashing is, mm: 1 mm folded sheet (client CAD, spec R9). */
export const FLASHING_THICK = 1;
/**
 * Roof eave overhang at a **gutter** side, mm — 50 past the wall's outer face (client CAD, spec R8).
 *
 * There is no 300 mm overhang (plan 2026-11-30): the bill adds only `roofEndAllowance`
 * (`lib/bom/rules.ts:97`) to a sheet's length and has no line for an eave, so a sheet hanging far past
 * the wall was a drawing of steel nobody ordered. Fifty millimetres puts the sheet's edge over the
 * gutter's channel — the water falls in it — and well inside the gutter's 150 mm outer face.
 */
export const EAVE_SIDE = WALL_DEPTH + 50;
/**
 * Roof overhang at a **gable** end (and a skillion's high side), mm: none past the sheeting. The sheet
 * stops one flashing thickness past the wall sheet's outer face, under the barge.
 */
export const EAVE_GABLE = WALL_DEPTH + FLASHING_THICK;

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

/**
 * Height of the roof sheet's **underside** above the floor at plan `x` (scene mm, 0 = the left wall
 * line), for anything that must stop under the roof: the wall and gable sheets, the corner trim.
 *
 * The sheet's centre line passes through (0, `height`) and rises at the pitch — to the ridge on a
 * gable, across the whole span on a skillion — so the underside is half the sheet's thickness, measured
 * square to the slope, below it. On the outer face of a 10° wall that is about 29 mm under `height`:
 * the sheets used to run up to `height` and showed through the roof (feedback 4_DUY, 19/12).
 */
export function roofUndersideY(
  shed: Pick<DimensionedShed, 'span' | 'height' | 'roofPitchDeg' | 'structureType'>,
  x: number,
): number {
  const pitch = (shed.roofPitchDeg * Math.PI) / 180;
  const run = hasRidge(shed) ? Math.min(x, shed.span - x) : x;
  return shed.height + run * Math.tan(pitch) - ROOF_SHEET / 2 / Math.cos(pitch);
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
 * flicker.
 *
 * ## It laps over the barges (client CAD, spec R18)
 *
 * At each gable end the cap sits **on top of** the two barges, `FLASHING_GAP` above their roof legs,
 * and runs one gap past their outer face — the way the cap is fixed on site, last, over the barges.
 * So the cap is lifted by a barge's height above the sheet, and is `RIDGE_PAST_BARGE` longer at each
 * end than the roof.
 */
const RIDGE_PAST_BARGE = 2 * FLASHING_GAP + FLASHING_THICK;
function ridgeCapParts(shed: DimensionedShed, roof: RoofGeometry): StructurePart[] {
  const z = shed.length / 2;
  // Centre of the cap's cross-section: on the sheet, over a barge leg (lift + thickness), one more
  // gap, and `RIDGE_CAP_RAISE` so it reads as lapping the barges (feedback 4_DUY, 19/12).
  const lift =
    ROOF_SHEET / 2 + BARGE_LIFT + FLASHING_THICK + FLASHING_GAP + RIDGE_CAP_RAISE + FLASHING_THICK / 2;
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
      size: [RIDGE_CAP_WING, FLASHING_THICK, roof.depth + 2 * RIDGE_PAST_BARGE],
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
  thickness = WALL_DEPTH,
): StructurePart[] {
  if (!hasEndWalls(shed)) return [];
  const alreadyBuilt = shed.options.some(
    (option) => option.kind === 'gable_infill' && option.end === end,
  );
  if (alreadyBuilt) return [];
  // In the end wall's sheet, outside the slab's edge (client CAD 11/12).
  const z = end === 'front' ? -thickness / 2 : shed.length + thickness / 2;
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

/**
 * How far in from each end of a gutter its downpipe drops, mm, **on the drawing sheets**
 * (elevations and plan page). Those are frozen (02/12), so they keep 500.
 */
export const DOWNPIPE_INSET = 500;
/**
 * In 3-D the pipe stands close to the corner: its near edge `DOWNPIPE_CORNER_CLEAR` from the end
 * wall's outer face (FOR_DUY R11), so its centre is this plus half the pipe along the wall.
 */
export const DOWNPIPE_CORNER_CLEAR = 100;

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
        // At the sheet's foot, which laps `WALL_SKIRT` below the slab's top.
        position: [x, -WALL_SKIRT + BASE_TRIM_HEIGHT / 2, z],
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
 * The concrete slab, as a part, so every renderer draws the same floor.
 *
 * **Exactly the building's size** — no lip (Q7). Its edge is the wall line (`x = 0 … span`,
 * `z = 0 … length`), the girts' outer face. Since the client's CAD of 11/12 the sheeting stands outside
 * that edge and laps `WALL_SKIRT` down over it, so the slab's top 50 is hidden behind the sheet and its
 * lower 50 shows between the sheet and the ground. The viewer draws the ground plane at
 * `y = −SLAB_THICK`.
 *
 * Every opening starts at `y = 0` or above, so no door can be hidden by the slab.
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
      size: [shed.span, SLAB_THICK, shed.length],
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
 * ## One 100 × 100 × 1 angle
 *
 * A corner flashing is two legs at right angles covering the joint where two sheets meet — the client's
 * CAD (2026-12, spec R10) gives 100 mm legs of 1 mm sheet. It is drawn as one folded section
 * (`angleMember`), its inside faces `FLASHING_GAP` off both sheets, from the slab to the lower eave.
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

  /** The angle's outside corner: its inside faces `FLASHING_GAP` off the sheets. */
  const out = FLASHING_GAP + FLASHING_THICK;

  for (const corner of corners) {
    if (!wallHasCladding(shed, corner.wallA) || !wallHasCladding(shed, corner.wallB)) continue;
    // The sheets' outer faces meet `WALL_DEPTH` outside the wall line.
    const xEdge = corner.x === 0 ? -WALL_DEPTH : shed.span + WALL_DEPTH;
    const zEdge = corner.z === 0 ? -WALL_DEPTH : shed.length + WALL_DEPTH;
    const outX = corner.x === 0 ? -1 : 1;
    const outZ = corner.z === 0 ? -1 : 1;
    // Up to the eave, and never into the roof sheet: the trim's top stops `FLASHING_GAP` under the
    // sheet's underside across both its legs (feedback 4_DUY, 19/12).
    const xIn = xEdge + outX * out - outX * CORNER_TRIM_FACE;
    const underRoof =
      Math.min(roofUndersideY(shed, xEdge + outX * out), roofUndersideY(shed, xIn)) - FLASHING_GAP;
    const height = Math.min(heightOf(corner.wallA), heightOf(corner.wallB), underRoof);
    const tag = `${corner.x === 0 ? 'left' : 'right'}-${corner.z === 0 ? 'front' : 'back'}`;
    const cx = xEdge + outX * out;
    const cz = zEdge + outZ * out;

    parts.push(
      angleMember(
        `corner-trim-${tag}`,
        // From the sheet's foot (it laps `WALL_SKIRT` down over the slab's edge) to the eave.
        [cx, -WALL_SKIRT, cz],
        [cx, height, cz],
        // One leg along each wall, growing away from the corner.
        [-outX, 0, 0],
        [0, 0, -outZ],
        CORNER_TRIM_FACE,
        CORNER_TRIM_FACE,
        FLASHING_THICK,
        shed.colors.barge,
        'trim',
      ),
    );
  }

  return parts;
}

/**
 * Where each downpipe drops: the long wall it stands on (`left` is x = 0, `right` is x = span) and
 * its distance along the length. One at each end of each gutter, and a skillion has one gutter, on
 * its low side. The 3D model and the drawing sheets both read this, so they cannot disagree.
 */
export function downpipeStations(
  shed: DimensionedShed,
  inset: number = DOWNPIPE_INSET,
): { wall: 'left' | 'right'; y: number }[] {
  const walls: ('left' | 'right')[] = hasRidge(shed) ? ['left', 'right'] : ['left'];
  return walls.flatMap((wall) => [inset, shed.length - inset].map((y) => ({ wall, y })));
}

/**
 * Gutter along each eave, and a straight downpipe at each end of each side.
 *
 * ## The shape is the client's section
 *
 * An open channel of 1 mm sheet (client CAD, spec R7): the face against the wall `GUTTER_BACK_HEIGHT`
 * (100) high and `GUTTER_BACK_GAP` off the sheeting, a `GUTTER_WIDTH` (150) base, and an outer face
 * `GUTTER_FRONT_HEIGHT` (150) high, with a stop end closing each end of the run. The back face's top is
 * `GUTTER_TOP_GAP` under the roof sheet, and the sheet's edge (`EAVE_SIDE`, 50 past the wall) falls
 * inside the channel. The book's `115 Quad` is what the bill prices (`KNOWN-DEVIATIONS.md`).
 *
 * ## The pipe goes straight down
 *
 * A downpipe is fixed to the wall and drops the full height: mouth inside the gutter body, foot on the
 * slab at `y = 0`. There is no elbow and no offset piece — an elbow is 100 mm of geometry that reads as
 * a mistake at 20 m, and the gutter is wide enough that a straight pipe stands under it.
 *
 * The shape follows `downpipeType`, which is the book's own kind (`lib/bom/groups/gutter.ts:128`):
 * `PVC` is a white Ø100 round pipe, anything else the steel `100x75`. A carport has no wall to fix to, so its
 * pipe stands against the **column** face (`WALL_DEPTH` in from the wall line).
 *
 * Always present: `gutter.ts` emits both for every building, including carports (a carport's quote
 * carries a gutter even though the sheeting note says it should not — see `KNOWN-DEVIATIONS.md`).
 */
export function gutterParts(shed: DimensionedShed, roof: RoofGeometry): StructurePart[] {
  const parts: StructurePart[] = [];
  const openStructure = shed.structureType === 'gable_carport' || shed.structureType === 'skillion_carport';
  /** What a pipe is fixed to: the sheet's outer face, or on a carport the wall line (no sheet). */
  const faceLeft = openStructure ? 0 : -WALL_DEPTH;
  const faceRight = openStructure ? shed.span : shed.span + WALL_DEPTH;

  const pitch = (shed.roofPitchDeg * Math.PI) / 180;
  /*
   * The back face's top sits `GUTTER_TOP_GAP` under the roof's underside, measured at the back face's
   * outer skin — the roof slopes down away from the wall, so that is the lower edge of the two.
   */
  const backTop =
    shed.height -
    Math.tan(pitch) * (WALL_DEPTH + GUTTER_BACK_GAP + GUTTER_THICK) -
    ROOF_SHEET / (2 * Math.cos(pitch)) -
    GUTTER_TOP_GAP;
  const bottom = backTop - GUTTER_BACK_HEIGHT;
  const zFront = -EAVE_GABLE;
  const zBack = shed.length + EAVE_GABLE;

  // A skillion sheds water to its low side only, so it has one gutter.
  const sides: ('left' | 'right')[] = hasRidge(shed) ? ['left', 'right'] : ['left'];

  const steel = shed.downpipeType.trim().toUpperCase() === 'STEEL';
  /** The pipe's size along the wall: steel's 100 face lies flat on the sheeting (R13). */
  const alongWall = steel ? DOWNPIPE_STEEL_WIDTH : DOWNPIPE_PVC_DIAMETER;
  // Measured from the end wall's outer face, which is `WALL_DEPTH` outside the wall line.
  const inset = DOWNPIPE_CORNER_CLEAR + alongWall / 2 - WALL_DEPTH;

  for (const side of sides) {
    /** The sheeting plane this gutter hangs off, and which way is out. */
    const wall = side === 'left' ? -WALL_DEPTH : shed.span + WALL_DEPTH;
    const out = side === 'left' ? -1 : 1;
    /** Section point (u across from the wall, v up from the bottom) → scene x, y. */
    const toScene = (pts: readonly SectionPt[]): SectionPt[] => {
      const placed = pts.map(([u, v]): SectionPt => [wall + out * (GUTTER_BACK_GAP + u), bottom + v]);
      // Mirroring flips the winding; keep every outline wound the same way.
      return out < 0 ? placed.reverse() : placed;
    };

    // The channel: back (wall) face 100 high, base 150 across, front face 150 high, all 1 mm sheet.
    parts.push(
      sectionMember(
        `gutter-${side}`,
        toScene(gutterChannel(GUTTER_WIDTH, GUTTER_FRONT_HEIGHT, GUTTER_BACK_HEIGHT, GUTTER_THICK)),
        [0, 0, zFront],
        [0, 0, zBack],
        0,
        shed.colors.gutter,
        'metal',
      ),
    );
    // A stop end at each end: the channel's own outline, closed, 1 mm thick.
    const cap = toScene([
      [0, 0],
      [GUTTER_WIDTH, 0],
      [GUTTER_WIDTH, GUTTER_FRONT_HEIGHT],
      [0, GUTTER_BACK_HEIGHT],
    ]);
    for (const [z, end] of [
      [zFront - GUTTER_THICK, 'front'],
      [zBack, 'back'],
    ] as const) {
      parts.push(
        sectionMember(`gutter-end-${side}-${end}`, cap, [0, 0, z], [0, 0, z + GUTTER_THICK], 0, shed.colors.gutter, 'metal'),
      );
    }

    const face = side === 'left' ? faceLeft : faceRight;
    /** The mouth's height: up through the gutter's base, so there is no gap to see through at the joint. */
    const mouthY = bottom + DOWNPIPE_INTO_GUTTER;
    const stations = downpipeStations(shed, inset)
      .filter((station) => station.wall === side)
      .map((station) => station.y);

    for (const z of stations) {
      if (steel) {
        /*
         * The 100 face flat against the wall (along z), the 75 standing out from it, its back face
         * `DOWNPIPE_GAP` off the wall (or column) — so its centre sits inside the gutter's width.
         */
        parts.push({
          kind: `downpipe-${side}-${z}`,
          shape: 'box',
          position: [face + out * (DOWNPIPE_GAP + DOWNPIPE_STEEL_DEPTH / 2), mouthY / 2, z],
          size: [DOWNPIPE_STEEL_DEPTH, mouthY, DOWNPIPE_STEEL_WIDTH],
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
          color: DOWNPIPE_PVC_COLOR,
          finish: 'plastic',
        });
      }
    }
  }

  return parts;
}

/**
 * The barge flashing: a raking cover along each roof edge at a gable end, plus the skillion's high eave.
 *
 * ## One 100 × 100 × 1 angle per raking edge (client CAD, spec R17)
 *
 * A barge is an L: one leg **lying on the roof**, `BARGE_FACE` inboard of the edge, and one **hanging**
 * `BARGE_DROP` down past the roof edge, square to the roof. It is drawn as that one folded section
 * (`angleMember`), its inside faces `FLASHING_GAP` off the sheet's top and off its end — so nothing
 * shares a face with the roof.
 *
 * ## Where each ends
 *
 * - **Up:** to the apex. The two barges of one gable end meet there, and the ridge cap laps over both
 *   (`ridgeCapParts`) — the cap is fixed last, on top, which is how the detail is built.
 * - **Down:** to the roof sheet's own edge (`EAVE_SIDE` past the wall line), so the barge is
 *   exactly as long as the sheeting it covers (feedback 4_DUY, 19/12). It used to run on to the
 *   gutter's outer face, about 100 mm past the sheet.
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
  const angle = roof.slopeAngle;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  /** How far the angle's outside corner stands off the sheet's top (`BARGE_LIFT`, 19/12). */
  const off = BARGE_LIFT + FLASHING_THICK;
  /** How far it stands off the sheet's end — that gap is unchanged. */
  const endOff = FLASHING_GAP + FLASHING_THICK;
  const ends = [
    [-EAVE_GABLE - endOff, 1, 'front'],
    [shed.length + EAVE_GABLE + endOff, -1, 'back'],
  ] as const;
  const colour = shed.colors.barge;

  if (hasRidge(shed)) {
    const apexX = shed.span / 2;
    const eaveT = (apexX + EAVE_SIDE) / cos;

    /*
     * Each raking piece is drawn as its two legs (feedback 4_DUY, 19/12). The leg on the roof is a
     * strip along the slope. The hanging leg is a flat plate in the gable's own plane, **mitred** on
     * the vertical through the apex: drawn as one angle cut square to the slope, the two hanging legs
     * of one end crossed each other at the apex, which is the sliver the client circled.
     */
    const lift = ROOF_SHEET / 2 + off;
    const t = FLASHING_THICK;
    for (const side of [-1, 1] as const) {
      const tag = side === -1 ? 'left' : 'right';
      /** The slope's outward (up) normal: left slope faces −x, right faces +x. */
      const n: Vec3 = [side * sin, cos, 0];
      /** The angle's outside corner, `t` down the slope from the apex, `off` above the sheet's top. */
      const corner = (u: number): [number, number] => [
        apexX + side * u * cos + n[0] * lift,
        roof.ridgeY - u * sin + n[1] * lift,
      ];
      const eaveOut = corner(eaveT);
      const eaveIn: [number, number] = [eaveOut[0] - n[0] * BARGE_DROP, eaveOut[1] - n[1] * BARGE_DROP];
      /** The leg's top and lower edges, met by the vertical through the apex: the mitre. */
      const apexOut: [number, number] = [apexX, roof.ridgeY + lift / cos];
      const apexIn: [number, number] = [apexX, roof.ridgeY + (lift - BARGE_DROP) / cos];
      const plate: [number, number][] = [eaveOut, apexOut, apexIn, eaveIn];

      for (const [z, inward, end] of ends) {
        const strip = (u: number): Vec3 => {
          const [x, y] = corner(u);
          return [x - n[0] * (t / 2), y - n[1] * (t / 2), z + inward * ((BARGE_FACE + t) / 2)];
        };
        const from = strip(eaveT);
        const to = strip(0);
        parts.push(
          sectionMember(
            `barge-${tag}-${end}`,
            rectSection(BARGE_FACE - t, t),
            from,
            to,
            sectionRoll(from, to, [0, 0, 1]),
            colour,
            'trim',
          ),
        );
        const zA = Math.min(z, z + inward * t);
        parts.push(
          sectionMember(`barge-${tag}-${end}-drop`, plate, [0, 0, zA], [0, 0, zA + t], 0, colour, 'trim'),
        );
      }
    }

    return parts;
  }

  /*
   * A skillion: two raking ends plus one run along the high eave (`KNOWN-DEVIATIONS` row 58 —
   * `SkillionBuildingQuote.cs:1414` and `SubMaterial.cs:844-850`).
   *
   * Its single plane passes through wall height at x = 0 and rises with the pitch, so a point's height
   * on the centre plane is `height + x·tan(pitch)` — the same plane `roof-single` is drawn on.
   */
  const tan = Math.tan(angle);
  const n: Vec3 = [-sin, cos, 0];
  const up: Vec3 = [cos, sin, 0];
  const onTop = (x: number, z: number, lift = off): Vec3 => {
    const l = ROOF_SHEET / 2 + lift;
    return [x + n[0] * l, shed.height + x * tan + n[1] * l, z];
  };
  const lowX = -EAVE_SIDE;
  const highX = shed.span + EAVE_GABLE;

  for (const [z, inward, end] of ends) {
    parts.push(
      angleMember(
        `barge-raking-${end}`,
        onTop(lowX, z),
        onTop(highX, z),
        [0, 0, inward],
        [-n[0], -n[1], 0],
        BARGE_FACE,
        BARGE_DROP,
        FLASHING_THICK,
        colour,
        'trim',
      ),
    );
  }
  /*
   * The high eave's run: the same angle turned along the length, its roof leg pointing down the slope
   * and its other leg hanging past the high edge. It laps **over** the two raking pieces' tops — one
   * more barge height up, one more gap out — and runs past their outer faces like the ridge cap does.
   */
  const corner = onTop(highX, 0, off + FLASHING_THICK + FLASHING_GAP);
  const cx = corner[0] + up[0] * endOff;
  const cy = corner[1] + up[1] * endOff;
  const zFront = -EAVE_GABLE - RIDGE_PAST_BARGE;
  const zBack = shed.length + EAVE_GABLE + RIDGE_PAST_BARGE;
  parts.push(
    angleMember(
      'barge-high-eave',
      [cx, cy, zFront],
      [cx, cy, zBack],
      [-up[0], -up[1], 0],
      [-n[0], -n[1], 0],
      BARGE_FACE,
      BARGE_DROP,
      FLASHING_THICK,
      colour,
      'trim',
    ),
  );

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

/** The two edges of a portal rafter as heights at `x` across the span, mm. */
export interface RafterLines {
  /** The rafter's top edge, the line the purlins sit on. */
  top(x: number): number;
  /** The rafter's underside: where a column, a knee brace or an end-wall column stops. */
  underside(x: number): number;
  /** Where the two rafters of a gable meet, mm; `undefined` for a skillion. */
  apexX: number | undefined;
}

/**
 * The **one** description of the rafter's edges, read by every member that meets it (04/12).
 *
 * A gable rafter's top runs from the eave line at the frame line (`FRAME_LINE`, `height`) to the
 * ridge (`span / 2`, `ridgeY`), mirrored about the centre line; a skillion's follows the roof from
 * `height` at x = 0 to `height + rise` at x = span. The underside is the top less the rafter's depth
 * measured **plumb**, `RAFTER_DEPTH / cos θ`, since the depth is perpendicular to the rafter's axis.
 * Before this, the brace, the old gusset and the end-wall columns each had their own formula, and none of
 * them matched the rafter as drawn.
 */
export function rafterLines(shed: DimensionedShed, roof: RoofGeometry): RafterLines {
  /*
   * The rafter's top stands **one purlin plus a hand below the roof sheet** (04/12, reference photos).
   *
   * The roof sheet's centre line passes through (0, height) at the pitch, so its underside at `x` is
   * `height + run · tan θ − (ROOF_SHEET / 2) / cos θ`. The purlins sit on the rafter and carry the
   * sheet, so the rafter's top is that underside less `PURLIN_DEPTH + PURLIN_CLEAR`, both measured
   * square to the slope since the purlin leans with the roof (feedback 4_DUY item 10, 19/12: the purlin
   * is the girt's 98 top-hat now, not a 75 box, so the rafter sits about 23 mm lower). Before 04/12 the
   * rafter's top met the sheet at the eave and the ridge and the purlins were sunk into it.
   */
  const tan = Math.tan((shed.roofPitchDeg * Math.PI) / 180);
  const cos = Math.cos(Math.atan(tan));
  const drop = (ROOF_SHEET / 2 + PURLIN_DEPTH + PURLIN_CLEAR) / cos;
  const plumbDepth = RAFTER_DEPTH * Math.hypot(1, tan);
  if (hasRidge(shed)) {
    const apexX = shed.span / 2;
    const top = (x: number): number => shed.height + Math.min(x, shed.span - x) * tan - drop;
    return { top, underside: (x) => top(x) - plumbDepth, apexX };
  }
  const top = (x: number): number => shed.height + x * tan - drop;
  return { top, underside: (x) => top(x) - plumbDepth, apexX: undefined };
}

/** Gap left between a purlin's top and the roof sheet's underside, so the two never share a plane, mm. */
export const PURLIN_CLEAR = 15;

/**
 * A roof purlin's depth square to the slope, mm: the wall girt's top-hat (`GIRT_HAT_DEPTH`), laid on
 * the rafter with its 100 base down and its 30 crown up under the sheet (feedback 4_DUY item 10, 19/12).
 */
export const PURLIN_DEPTH = GIRT_HAT_DEPTH;

/**
 * A member drawn as an extruded polygon: `points` in world XY (mm, counter-clockwise), `depth` along z.
 *
 * `position` is the centre of the polygon's bounding box and `size` that box, so a reader that only
 * knows boxes still finds the member where it is; `outline` carries the real cut.
 */
function cutMember(
  kind: string,
  points: readonly (readonly [number, number])[],
  z: number,
  depth: number,
): StructurePart {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    kind,
    shape: 'box',
    position: [cx, cy, z],
    size: [maxX - minX, maxY - minY, depth],
    outline: points.map(([x, y]) => [x - cx, y - cy] as const),
    color: FRAME_COLOR,
    finish: 'galvanised',
  };
}

/**
 * One flat plate of a column, `x0 … x1` across the span and `depth` along z (centred on `z`), from
 * `fromY` up to the rafter's underside, its top cut to the slope — with the apex as an extra corner
 * when the plate stands under the ridge. `topY` overrides the cut with a flat top (a window's lower
 * piece stops at the sill).
 */
function columnPlate(
  kind: string,
  x0: number,
  x1: number,
  fromY: number,
  z: number,
  depth: number,
  lines: RafterLines,
  topY?: number,
): StructurePart {
  const top = (at: number): number => topY ?? lines.underside(at);
  const points: [number, number][] = [
    [x0, fromY],
    [x1, fromY],
    [x1, top(x1)],
  ];
  if (topY === undefined && lines.apexX !== undefined && lines.apexX > x0 && lines.apexX < x1) {
    points.push([lines.apexX, top(lines.apexX)]);
  }
  points.push([x0, top(x0)]);
  return cutMember(kind, points, z, depth);
}

/**
 * A C-section column (`cSection(200, 100, 20, 2)`, spec R5) as three flat plates — the web and the two
 * flanges — each cut to the rafter's slope at its own top (plan Task 7). The lips are left out: at
 * 20 × 2 mm they do not read at any viewing distance, and a plate per fold keeps the sloped cut exact.
 *
 * - `'frame'` (a portal column): the 200 depth runs across the span, centred on `x`; the flanges run
 *   `COLUMN_FLANGE` along the length, centred on `z`, and the web stands on the side `webSide` names
 *   (−1: the smaller z).
 * - `'wall'` (an end-wall column): the 200 depth runs along the length, centred on `z`; the flanges run
 *   `COLUMN_FLANGE` across the span, centred on `x`, the web on the low-x side.
 *
 * The web keeps `kind`; the flanges are `${kind}-flange-a` / `-b`.
 */
function columnParts(
  kind: string,
  x: number,
  fromY: number,
  z: number,
  lines: RafterLines,
  facing: 'frame' | 'wall',
  options: { topY?: number; webSide?: 1 | -1 } = {},
): StructurePart[] {
  const t = COLUMN_THICK;
  const { topY } = options;
  if (facing === 'frame') {
    const half = FRAME_SECTION / 2;
    const webZ = z + (options.webSide ?? -1) * (COLUMN_FLANGE / 2 - t / 2);
    return [
      columnPlate(kind, x - half, x + half, fromY, webZ, t, lines, topY),
      columnPlate(`${kind}-flange-a`, x - half, x - half + t, fromY, z, COLUMN_FLANGE, lines, topY),
      columnPlate(`${kind}-flange-b`, x + half - t, x + half, fromY, z, COLUMN_FLANGE, lines, topY),
    ];
  }
  const half = COLUMN_FLANGE / 2;
  const reach = FRAME_SECTION / 2 - t / 2;
  return [
    columnPlate(kind, x - half, x - half + t, fromY, z, FRAME_SECTION, lines, topY),
    columnPlate(`${kind}-flange-a`, x - half, x + half, fromY, z - reach, t, lines, topY),
    columnPlate(`${kind}-flange-b`, x - half, x + half, fromY, z + reach, t, lines, topY),
  ];
}

/**
 * Columns and rafters: the portal frame, at every bay grid line.
 *
 * Always present in the BOM (`frame.ts` counts `(bays − 1) × 2` side columns plus the end pairs),
 * so it is always drawn. It is also what makes the "no roof" view readable.
 */
export function frameParts(
  shed: DimensionedShed,
  roof: RoofGeometry,
  options: { kneeBrace?: boolean; kneeBraceLength?: number } = {},
): StructurePart[] {
  const parts: StructurePart[] = [];
  const bayPositions = positionsFromWidths(bayWidthsFor(shed));
  const hasBrace = options.kneeBrace !== false;
  const braceLength = options.kneeBraceLength ?? DEFAULT_KNEE_BRACE_LENGTH;
  /*
   * Columns stand **clear of the cladding**, on the client's 100 mm line (02/12).
   *
   * Their outer face is `FRAME_LINE` from the wall's outer face, so nothing shares a plane with the
   * sheet and the strip between the two is left empty for the girts (not drawn yet).
   */
  const columnX = [FRAME_LINE + FRAME_SECTION / 2, shed.span - FRAME_LINE - FRAME_SECTION / 2];
  /*
   * The same inset along the length, for the end-wall columns.
   *
   * `bayWidthsFor` returns grid lines from 0 to `length`, and a column sitting *on* 0 would stand in
   * the cladding. Clamping into `[FRAME_Z_INSET, length − FRAME_Z_INSET]` puts the corner column where
   * the factory puts it: its C's flanges start on the frame line, clear of the end wall.
   */
  const inset = FRAME_Z_INSET;
  const lines = rafterLines(shed, roof);

  bayPositions.forEach((bayZ, frameIndex) => {
    const z = clamp(bayZ, inset, shed.length - inset);
    // The end frames stand in the gable walls, where a door can reach up past a knee brace's foot.
    const endWall = frameIndex === 0 ? 'front' : frameIndex === bayPositions.length - 1 ? 'back' : null;
    for (const x of columnX) {
      /*
       * The column stops **under** the rafter, its top cut to the rafter's slope, so the two meet on
       * one sloping face instead of the rafter's square end sitting in the column's head.
       */
      // The web on the end wall's side at the two end frames, so the C opens into the building.
      parts.push(...columnParts('column', x, 0, z, lines, 'frame', { webSide: z > shed.length / 2 ? 1 : -1 }));
      /*
       * Base plate, under the column's own centre, 30 past the C on each side across the span and
       * inside the frame line along the length, so it never pokes through the sheeting.
       */
      parts.push({
        kind: 'base-plate',
        shape: 'box',
        position: [x, 12, z],
        size: [FRAME_SECTION + 60, 24, COLUMN_FLANGE + 60],
        color: FRAME_COLOR,
        finish: 'galvanised',
      });
    }
    /*
     * The portal rafter spans **column to ridge**, plumb-cut at both ends.
     *
     * The outer cut stands on the frame line, flush with the column's outer face; the ridge cut stands
     * on the centre line, where the other rafter's cut meets it face to face. Square-cut boxes left a
     * V open across the top of the ridge and pushed the rafter's corner out past the column (04/12).
     * The rafter is as thick as the column's flanges (`COLUMN_FLANGE`), so no ledge shows on either
     * side of the column head.
     */
    const outer = [FRAME_LINE, shed.span - FRAME_LINE] as const;
    const rafter = (kind: string, x0: number, x1: number): StructurePart =>
      cutMember(
        kind,
        [
          [x0, lines.underside(x0)],
          [x1, lines.underside(x1)],
          [x1, lines.top(x1)],
          [x0, lines.top(x0)],
        ],
        z,
        COLUMN_FLANGE,
      );
    if (hasRidge(shed)) {
      const apexX = shed.span / 2;
      parts.push(rafter('rafter-left', outer[0], apexX), rafter('rafter-right', apexX, outer[1]));
    } else {
      // A skillion has one rafter from the low wall to the high wall, between the frame lines.
      parts.push(rafter('rafter-single', outer[0], outer[1]));
    }

    /*
     * At each column–rafter connection: a diagonal strap when the design has knee braces, in the
     * frame's own plane at the bay line. A design without them gets **nothing** there (spec R15, Q5):
     * the triangular bracket drawn before was not in the desktop's 3D nor in the client's CAD.
     */
    for (const side of [-1, 1] as const) {
      const innerX = side === -1 ? FRAME_LINE + FRAME_SECTION : shed.span - FRAME_LINE - FRAME_SECTION;
      const brace = hasBrace ? kneeBraceParts(shed, innerX, side, z, lines.underside, braceLength) : null;
      if (brace !== null && !(endWall !== null && kneeBraceHitsDoor(shed, endWall, innerX, side, braceLength))) {
        parts.push(...brace);
      }
    }
  });

  return parts;
}

/**
 * Whether a door in a gable end reaches into the knee brace of that end's frame.
 *
 * The brace drops from the rafter to a foot on the corner column (`kneeBraceParts`: 45°, legs
 * `length / √2`, at most half the wall). A door near that corner rises past the foot, so the strap
 * would be drawn straight through the opening — a roller door with a bar across it (06/12). There the
 * brace is left out, as in a design without knee braces. The door's
 * own frame (`OPENING_SECTION`) counts: the strap may not cut the jamb either. Drawing only — the bill
 * still counts its braces its own way (BOM frozen).
 */
function kneeBraceHitsDoor(
  shed: DimensionedShed,
  wall: 'front' | 'back',
  innerX: number,
  side: 1 | -1,
  lengthMm: number,
): boolean {
  if (!hasEndWalls(shed)) return false;
  const leg = kneeBraceLeg(shed, innerX, lengthMm);
  const footY = shed.height - leg;
  const x0 = Math.min(innerX, innerX - side * leg);
  const x1 = Math.max(innerX, innerX - side * leg);
  return shed.openings
    .filter((opening) => opening.wall === wall && isDoor(opening))
    .some((opening) => {
      const span = openingPlanSpan(shed, opening);
      const from = span.from - OPENING_SECTION;
      const to = span.to + OPENING_SECTION;
      return from < x1 && to > x0 && opening.height + OPENING_SECTION > footY;
    });
}

/**
 * Frame paint: light galvanised steel, shared by every member so the frame reads as one system.
 *
 * The reference photos of 04/12 and the desktop (`GlobalStatus.cs:47-49,56`, `Color.LightGray` for
 * frame, column, rafter and knee brace) both draw the frame light; the old charcoal read as paint.
 */
export const FRAME_COLOR = '#c4c9cd';
/** Purlins and girts: a shade darker than the frame, so the rows read against the rafters. */
export const PURLIN_COLOR = '#b3b9be';
/** Depth of a rafter as drawn, mm (05/12: was 180). The desktop's 3D draws 250 (`RAFTER_WIDTH`); the book's R1 is mostly C25024. */
export const RAFTER_DEPTH = 250;
/**
 * The knee brace's cut length when the caller has no rule to hand, mm.
 *
 * Mirrors `lib/bom/rules.ts` `DEFAULT_BOM_RULES.kneeBraceLength` (2 500 mm). The drawing shortens the
 * strap when half the column height cannot take it, and says so in the part's own comment.
 */
export const DEFAULT_KNEE_BRACE_LENGTH = 2500;

/**
 * The lowest wall that the engineering table ever gives a knee brace, mm.
 *
 * Price book `view_system_lookup_data` (18/12): every row at height 2 500, 3 000 or 3 500 has
 * `KB_type = 'NONE'`, and `SINGLE`/`DOUBLE` start at 3 600. A page with no engineering row to hand
 * (the Guest page) draws no brace below this, so a 2.2 m garage is not shown with steel its bill
 * leaves out (`lib/bom/groups/frame.ts`, a null `KB` prices none).
 */
export const KNEE_BRACE_MIN_HEIGHT = 3600;

/** Whether a page that only has the visitor's wish should draw knee braces: the wish, and a wall tall enough. */
export function previewKneeBrace(wish: boolean, heightMm: number): boolean {
  return wish && heightMm >= KNEE_BRACE_MIN_HEIGHT;
}

/** Clear gap left between a knee brace's top and the ridge, mm. */
const KNEE_BRACE_RIDGE_CLEAR = 100;

/**
 * A knee brace's leg as drawn, mm: `length / √2`, cut to half the column and to the room left before
 * the ridge. On a narrow gable (1.8 m, 18/12) the full leg ran past the ridge and the two braces of a
 * frame crossed each other. A skillion's two braces face each other too, so mid-span is the limit for
 * both roofs. Drawing only: the bill cuts the strap at its own length.
 */
function kneeBraceLeg(shed: DimensionedShed, innerX: number, lengthMm: number): number {
  const room = Math.abs(shed.span / 2 - innerX) - KNEE_BRACE_RIDGE_CLEAR;
  return Math.max(0, Math.min(lengthMm / Math.SQRT2, shed.height / 2, room));
}

/**
 * One knee brace: a strap from a point on the column up to the rafter's underside.
 *
 * The strap is drawn at 45° to the horizontal, so its legs are `length / √2`. **Shortened when that
 * would pass half the column height** — a 2 400 mm wall cannot take a 1 768 mm leg down from the
 * knee, and the brief says to shorten rather than to draw through the floor. The shortening is not a
 * design decision: the bill still cuts the strap at its own length.
 */
function kneeBraceParts(
  shed: DimensionedShed,
  innerX: number,
  side: 1 | -1,
  z: number,
  rafterUnderside: (x: number) => number,
  lengthMm: number,
): StructurePart[] {
  const leg = kneeBraceLeg(shed, innerX, lengthMm);
  if (leg <= 0) return [];
  const start: [number, number, number] = [innerX, shed.height - leg, z];
  // Towards the ridge: `side` is -1 for the left column, so the step is `-side`.
  const endX = innerX - side * leg;
  const end: [number, number, number] = [endX, rafterUnderside(endX), z];
  return [braceBar('knee-brace', start, end, 90, 20, FRAME_COLOR)];
}

/**
 * One flat bar from `from` to `to`, as a box whose length is the distance between them.
 *
 * The Euler is derived rather than guessed: three.js composes `XYZ` as `Rx · Ry · Rz`, so a bar whose
 * local x must point along `d` gets `rotation = [atan2(dy, dz), acos(dx), 0]`. `__tests__` checks the
 * mapping against a copy of that formula.
 *
 * With `normal` the bar is a **strap**: its thickness lies along `normal` and its width in the plane
 * square to it, so a flat strap lies flat in the wall or roof it braces (client CAD, spec R19). The
 * rotation is then the full `XYZ` decomposition of the frame [along, across, normal].
 */
export function braceBar(
  kind: string,
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  widthMm: number,
  thicknessMm: number,
  color: string,
  normal?: Vec3,
): StructurePart {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const length = Math.hypot(dx, dy, dz);
  const ux = length === 0 ? 1 : dx / length;
  const uy = length === 0 ? 0 : dy / length;
  const uz = length === 0 ? 0 : dz / length;
  const position: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  if (normal !== undefined && length > 0) {
    // n square to the run, then w = n × d completes a right-handed [d, w, n].
    const dn = normal[0] * ux + normal[1] * uy + normal[2] * uz;
    let n: Vec3 = [normal[0] - dn * ux, normal[1] - dn * uy, normal[2] - dn * uz];
    const nl = Math.hypot(...n);
    if (nl > 1e-9) {
      n = [n[0] / nl, n[1] / nl, n[2] / nl];
      const w: Vec3 = [n[1] * uz - n[2] * uy, n[2] * ux - n[0] * uz, n[0] * uy - n[1] * ux];
      // three.js Euler XYZ from the matrix whose columns are d, w, n.
      const m13 = Math.max(-1, Math.min(1, n[0]));
      const b = Math.asin(m13);
      const a = Math.abs(m13) < 0.9999999 ? Math.atan2(-n[1], n[2]) : Math.atan2(w[2], w[1]);
      const g = Math.abs(m13) < 0.9999999 ? Math.atan2(-w[0], ux) : 0;
      return { kind, shape: 'box', position, size: [length, widthMm, thicknessMm], rotation: [a, b, g], color, finish: 'galvanised' };
    }
  }
  const beta = Math.acos(Math.max(-1, Math.min(1, ux)));
  const alpha = Math.atan2(uy, uz);
  return {
    kind,
    shape: 'box',
    position,
    size: [length, widthMm, thicknessMm],
    rotation: [alpha, beta, 0],
    color,
    finish: 'galvanised',
  };
}

/**
 * The end-wall columns of the 3-D view, at the positions the caller's infill input names.
 *
 * The **BOM** decides how many and where (`lib/bom/infill.ts` → `domain/infill.ts`), and the caller
 * passes `{ count, decrement }`; with no input the client's temporary rule applies
 * (`fallbackInfillCount`, one column per 4 000 mm of span, less the two corners). A carport has no end
 * walls to carry, so it gets none.
 *
 * Each column runs from the slab to the underside of the end rafter — the raking line of the gable, or
 * the slope of a skillion — on the frame line, like every other column.
 */
export function endWallColumnParts(
  shed: DimensionedShed,
  positions: readonly number[],
): StructurePart[] {
  if (!hasEndWalls(shed)) return [];
  const lines = rafterLines(shed, roofGeometry(shed));
  const zFront = FRAME_LINE + FRAME_SECTION / 2;
  const zBack = shed.length - FRAME_LINE - FRAME_SECTION / 2;
  const parts: StructurePart[] = [];

  for (const [z, end] of [[zFront, 'front'], [zBack, 'back']] as const) {
    /*
     * Where the openings on **this** end wall sit in world `x`, taken from the holes the wall was
     * actually cut with (`wallHolesFor`) and the wall's own transform — the same convention the
     * cladding uses, so the back wall's mirrored offset needs no second rule here.
     */
    const wall = wallGeometryFor(shed, end);
    const wallX = (u: number): number => wall.position[0] + u * Math.cos(wall.rotationY);
    const openings = shed.openings.filter((opening) => opening.wall === end);
    const holes = wallHolesFor(shed, end);
    const frames = openingFrames(shed, end);

    for (const raw of positions) {
      const x = Math.round(raw);
      if (x <= 0 || x >= shed.span) continue;
      /*
       * Up to the end rafter's underside, cut to its slope: the old box stopped 20 mm short of a line
       * that was not the rafter's, and left a visible gap under it (04/12).
       */
      const top = Math.min(lines.underside(x - COLUMN_FLANGE / 2), lines.underside(x + COLUMN_FLANGE / 2));
      if (top <= 0) continue;

      /*
       * A column is cut when its **centre line** falls inside an opening.
       *
       * That is the rule the client's two examples pin down: at the default offset the columns land on
       * the jambs (centre exactly on the edge) and they are the door's own frame, so they stay whole;
       * move the door and a column whose centre is inside it is the one that must not stand in the
       * doorway. The column's half-section is deliberately not added to the test — a jamb column's
       * body already overlaps the opening by half a section, and it is right that it does.
       */
      let index = -1;
      for (const [i, hole] of holes.entries()) {
        const opening = openings[i];
        /*
         * A **plain opening** is a hole with nothing fitted into it — a gap, not a doorway. A column
         * standing in one is real steel and stays whole; the brief's rule is about doors and windows.
         */
        if (opening === undefined || opening.type === 'opening') continue;
        const a = wallX(hole.u);
        const b = wallX(hole.u + hole.width);
        if (x > Math.min(a, b) && x < Math.max(a, b)) {
          index = i;
          break;
        }
      }
      const hole = index === -1 ? undefined : holes[index];
      const opening = index === -1 ? undefined : openings[index];

      if (hole === undefined || opening === undefined) {
        parts.push(...columnParts(`infill-column-${end}-${x}`, x, 0, z, lines, 'wall'));
        continue;
      }

      /*
       * A **door** takes the line from the floor to its head: what is drawn is the piece above the
       * opening. A **window** leaves the wall below the sill and above the head, so the column is drawn
       * twice, each piece only if it is worth drawing.
       */
      /*
       * The cut column stands on the opening's own frame (05/12): on the header above a door, and
       * under the sill trimmer of a window, so no piece of it hangs in the air over the doorway.
       */
      const frame = frames[index];
      const head = frame?.top ?? hole.sill + hole.height;
      const segments: { name: string; from: number; to: number }[] =
        opening.type === 'window'
          ? [
              { name: 'below', from: 0, to: frame?.bottom ?? hole.sill },
              { name: 'above', from: head, to: top },
            ]
          : [{ name: 'head', from: head, to: top }];

      for (const segment of segments) {
        const height = segment.to - segment.from;
        if (height < 1) continue;
        // The piece that reaches the rafter is cut to it; the piece under a window stops flat at the sill.
        const kind = `infill-column-${end}-${x}-${segment.name}`;
        parts.push(
          ...columnParts(kind, x, segment.from, z, lines, 'wall', segment.to === top ? {} : { topY: segment.to }),
        );
      }
    }
  }
  return parts;
}

/** One wall's placement, read from `buildWallGeometries` (the single description of where a wall is). */
function wallGeometryFor(shed: DimensionedShed, side: WallSide): {
  position: [number, number, number];
  rotationY: number;
} {
  const built = buildWallGeometries(shed).find((candidate) => candidate.side === side);
  if (built === undefined) throw new Error(`no wall geometry for '${side}'`);
  return built.transform;
}

/**
 * The end-wall columns' positions across the span, from the BOM's count or the temporary rule.
 *
 * `infill` is the caller's `{ count, decrement }` from the cut list; `null` means "no schedule here"
 * and falls back to one column per 4 000 mm (`MAX_MULLION_SPACING`).
 */
export function endWallColumnPositions(
  shed: DimensionedShed,
  infill: { count: number; decrement: number } | null | undefined,
): number[] {
  if (infill == null) return infillPositions(shed.span, fallbackInfillCount(shed.span), PURLIN_SECTION);
  return infillPositions(shed.span, infill.count, infill.decrement);
}

/**
 * The wind bracing, as flat straps in the X the client's rules select.
 *
 * Three planes, one rule set (`bracedBays` in `domain/bracingPlan.ts`):
 *
 * - **Side walls**: one X per selected bay, in the columns' own plane (centred on the column line,
 *   inside the girts), stopping clear of the columns and under the rafter.
 * - **Gable ends**: one X in the selected cell, in the end frame's plane, from the slab up to the
 *   rafter's underside.
 *
 * Wall rods run through the frame, not the girt strip: the girts sit outside the columns (reference
 * photos 04/12), so a rod in that strip passed straight through every girt row.
 * - **Roof**: one X per cell in the first and last bay, lying just under the purlins.
 *
 * A carport has no walls to brace, so only its roof gets any.
 */
export function bracingParts(
  shed: DimensionedShed,
  roof: RoofGeometry,
  plan: BracingPlan,
  mullions: readonly number[] = [],
): StructurePart[] {
  const parts: StructurePart[] = [];
  const rafter = rafterLines(shed, roof);
  // The column line: centre of the frame members, in from the cladding by the girt strip.
  const inset = FRAME_LINE + FRAME_SECTION / 2;
  // Along the length the portal frame is the C's flange width (`FRAME_Z_INSET` at the ends).
  const zAt = (line: number): number => clamp(line, FRAME_Z_INSET, shed.length - FRAME_Z_INSET);
  const clear = COLUMN_FLANGE / 2 + 10;
  const lowY = 200;
  const bayLines = positionsFromWidths(bayWidthsFor(shed));
  /*
   * The second bar of a crossing swaps the two ends' **z**, which crosses a strap that runs along the
   * length (side wall, roof). It is no use on a gable end, where both ends share one z: there the two
   * bars are drawn on their own.
   */
  const straps = (kind: string, a: readonly [number, number, number], b: readonly [number, number, number], normal: Vec3) => {
    parts.push(
      braceBar(`${kind}-a`, a, b, BRACE_STRAP_WIDTH, BRACE_STRAP_THICK, BRACING_COLOR, normal),
      braceBar(`${kind}-b`, [a[0], a[1], b[2]], [b[0], b[1], a[2]], BRACE_STRAP_WIDTH, BRACE_STRAP_THICK, BRACING_COLOR, normal),
    );
  };

  // Side walls.
  for (const wall of ['left', 'right'] as const) {
    if (!wallHasCladding(shed, wall)) continue;
    const x = wall === 'left' ? inset : shed.span - inset;
    // Under the rafter at the column, as on the gable ends.
    const highY = rafter.underside(x) - BRACE_UNDER_RAFTER;
    for (const bay of plan.sides[wall]) {
      // The end bays' outer line is the cladding; the end frame stands in from it.
      const z0 = zAt(bayLines[bay.index] ?? 0) + clear;
      const z1 = zAt(bayLines[bay.index + 1] ?? shed.length) - clear;
      if (z1 - z0 < 200) continue;
      straps(`brace-side-${wall}-${bay.index}`, [x, lowY, z0], [x, highY, z1], [1, 0, 0]);
    }
  }

  /*
   * Gable ends: an X between the faces of the two columns that bound the cell — the corner column at
   * the frame line, or a mullion centred on its own x — each bar rising to the rafter's underside
   * above its own top end, less a hand so the 60 mm strap's edge stays clear of the rafter.
   */
  for (const wall of ['front', 'back'] as const) {
    const cell = plan.ends[wall];
    if (cell === null || !hasEndWalls(shed) || !wallHasCladding(shed, wall)) continue;
    /*
     * In the end frame, but inboard of its centre: the frame's knee brace is 90 mm wide across the
     * frame on the centre line, and one bar of the X would cut straight through it. 60 mm in leaves the
     * rod (30 mm) clear of it and still inside the 150 mm column.
     */
    const z = wall === 'front' ? FRAME_Z_INSET + END_BRACE_OFFSET : shed.length - FRAME_Z_INSET - END_BRACE_OFFSET;
    /*
     * With no mullion the plan's cell is half the gable, cut at the ridge where no column stands — the
     * bill's measure, not steel. Drawn as is, one end of the X hung in the air (18/12, the 1.8 m
     * garage). So an edge with no column under it is carried on to the next thing the strap can land
     * on: a mullion, a door's jamb (its frame column stands outside the door), or the corner column.
     */
    const doors = shed.openings
      .filter((opening) => opening.wall === wall && isDoor(opening))
      .map((opening) => openingPlanSpan(shed, opening));
    const hasColumn = (x: number): boolean =>
      x <= 0 || x >= shed.span || mullions.some((m) => Math.abs(m - x) < 1);
    let fromMm = cell.fromMm;
    let toMm = cell.toMm;
    let fromJamb = false;
    let toJamb = false;
    if (!hasColumn(toMm)) {
      const stops = [
        ...mullions.filter((m) => m > toMm).map((m) => ({ x: m, jamb: false })),
        ...doors.filter((d) => d.from >= toMm - 1).map((d) => ({ x: d.from - OPENING_SECTION, jamb: true })),
      ].sort((a, b) => a.x - b.x);
      const stop = stops[0];
      toMm = stop?.x ?? shed.span;
      toJamb = stop?.jamb ?? false;
    }
    if (!hasColumn(fromMm)) {
      const stops = [
        ...mullions.filter((m) => m < fromMm).map((m) => ({ x: m, jamb: false })),
        ...doors.filter((d) => d.to <= fromMm + 1).map((d) => ({ x: d.to + OPENING_SECTION, jamb: true })),
      ].sort((a, b) => b.x - a.x);
      const stop = stops[0];
      fromMm = stop?.x ?? 0;
      fromJamb = stop?.jamb ?? false;
    }
    const left = fromMm <= 0 ? FRAME_LINE + FRAME_SECTION : fromJamb ? fromMm : fromMm + COLUMN_FLANGE / 2;
    const right = toMm >= shed.span ? shed.span - FRAME_LINE - FRAME_SECTION : toJamb ? toMm : toMm - COLUMN_FLANGE / 2;
    const x0 = left + 10;
    const x1 = right - 10;
    if (x1 - x0 < 200) continue;
    parts.push(
      braceBar(`brace-end-${wall}-a`, [x0, lowY, z], [x1, rafter.underside(x1) - BRACE_UNDER_RAFTER, z], BRACE_STRAP_WIDTH, BRACE_STRAP_THICK, BRACING_COLOR, [0, 0, 1]),
      braceBar(`brace-end-${wall}-b`, [x1, lowY, z], [x0, rafter.underside(x0) - BRACE_UNDER_RAFTER, z], BRACE_STRAP_WIDTH, BRACE_STRAP_THICK, BRACING_COLOR, [0, 0, 1]),
    );
  }

  /*
   * Roof plane: just under the purlins, inside the frame. Along the length the end bays stop at the
   * end rafter's inner face (the bay line is the cladding, the rafter stands in from it); across, a cell
   * at the eave starts over the column, and one at the ridge or a mullion keeps 60 mm off it.
   */
  const purlins = purlinUnderside(shed, roof);
  for (const cell of plan.roof) {
    const z0 = zAt(bayLines[cell.bay] ?? 0) + clear;
    const z1 = zAt(bayLines[cell.bay + 1] ?? shed.length) - clear;
    const x0 = cell.fromMm <= 0 ? inset : cell.fromMm + 60;
    const x1 = cell.toMm >= shed.span ? shed.span - inset : cell.toMm - 60;
    if (x1 - x0 < 100 || z1 - z0 < 200) continue;
    // The strap lies in the rafters' top plane, under the purlins: half its thickness below their underside.
    const yAt = (x: number): number => purlins(x) - BRACE_STRAP_THICK / 2 - FLASHING_GAP;
    const rise = yAt(x1) - yAt(x0);
    const run = x1 - x0;
    // The roof plane's normal: square to the slope, in the portal plane.
    const normal: Vec3 = [-rise, run, 0];
    straps(`brace-roof-${cell.slope}-${cell.bay}-${Math.round(cell.fromMm)}`, [x0, yAt(x0), z0], [x1, yAt(x1), z1], normal);
  }

  return parts;
}

/** Bracing colour: dark steel cable, so a thin rod still reads against the light frame. */
export const BRACING_COLOR = '#5f666b';
/**
 * Thickness of a bracing rod, mm: a thin cable, as in the reference photos (04/12).
 *
 * The desktop draws each wind brace as a solid cylinder of radius 20 mm
 * (`GlobalStatus.cs:109` `WINDBRACING_RADIUS`, `WindBracing3D.cs:108`); a 30 mm square rod reads the
 * same at any viewing distance and keeps `braceBar`'s orientation maths.
 */
export const BRACE_ROD = 30;
/**
 * The wind-brace strap since 2026-12-11 (client CAD, spec R19): a flat 50 × 1 mm band whose face lies in
 * the wall or roof it braces, replacing the 30 mm square rod (`BRACE_ROD`, kept for reference).
 */
export const BRACE_STRAP_WIDTH = 50;
export const BRACE_STRAP_THICK = 1;

/** How far a gable-end strap's top stops under the rafter, so its 60 mm edge never cuts into it, mm. */
const BRACE_UNDER_RAFTER = 40;
/** How far a gable-end rod sits inboard of the end frame's centre line, clear of its knee brace, mm. */
const END_BRACE_OFFSET = 60;

/**
 * The underside of the purlins at `x`, mm: the plane the roof bracing sits under.
 *
 * The purlins **sit on the rafters** (04/12, reference photos), so this is the rafter's top edge —
 * one description, read by the purlins and the roof bracing alike.
 */
export function purlinUnderside(shed: DimensionedShed, roof: RoofGeometry): (x: number) => number {
  return rafterLines(shed, roof).top;
}

/**
 * Roof purlins and wall girts, from the rows the price book chose.
 *
 * `layout` is `null` before the first evaluation: purlin spacing comes from the book's span table,
 * which the client does not have, so there is nothing honest to draw yet. Columns and rafters are
 * unaffected — they are at the bay lines either way.
 */
/**
 * The eave Cee's top, mm: `PURLIN_CLEAR` under the roof sheet's underside across the girt strip it
 * stands in (from the wall line `wallX` to the column's face, `inward` of it).
 */
function eaveCeeTop(shed: DimensionedShed, wallX: number, inward: 1 | -1): number {
  return (
    Math.min(roofUndersideY(shed, wallX), roofUndersideY(shed, wallX + inward * FRAME_LINE)) - PURLIN_CLEAR
  );
}

export function purlinAndGirtParts(
  shed: DimensionedShed,
  layout: FrameRowLayout | null,
): StructurePart[] {
  if (layout === null) return [];
  const parts: StructurePart[] = [];
  const roof = roofGeometry(shed);
  // Run between the end frames: the purlins stop at the end-wall columns, which sit on the frame line.
  const run = Math.max(0, shed.length - FRAME_LINE * 2);

  /*
   * A purlin runs **along the length**, parallel to the ridge, and is carried by the rafters at
   * each bay — so there is one continuous member per row position, not one per bay. Its height
   * follows the pitch: a row part-way up a slope rises with it, or the purlins would draw a flat
   * ceiling under a pitched roof.
   */
  if (layout.purlinRows > 0) {
    /*
     * Purlins sit **on** the rafters and under the roof sheet (`rafterLines` leaves exactly the room).
     * The outermost row on each side is no purlin any more: the **eave Cee** takes its place (spec R16),
     * a C200 standing in the girt strip with its web on the wall line, drawn below. The other rows keep
     * the positions they had, so the spacing the book chose is unchanged.
     */
    const underside = purlinUnderside(shed, roof);
    const pitch = (shed.roofPitchDeg * Math.PI) / 180;
    /*
     * A purlin is the girt's top-hat (feedback 4_DUY item 10, 19/12), leaning with the roof: its 100
     * base on the rafter's top, its crown up towards the sheet, square to the slope it sits on.
     */
    const purlin = (x: number): StructurePart => {
      const rising = !hasRidge(shed) || x < shed.span / 2;
      const normal: Vec3 = [rising ? -Math.sin(pitch) : Math.sin(pitch), Math.cos(pitch), 0];
      // The base's mid-plane, half its 1 mm thickness above the rafter's top.
      const foot = [x + normal[0] * 0.5, underside(x) + normal[1] * 0.5] as const;
      const from: Vec3 = [foot[0], foot[1], FRAME_LINE];
      const to: Vec3 = [foot[0], foot[1], FRAME_LINE + run];
      return sectionMember(
        'purlin',
        topHat(PURLIN_DEPTH, GIRT_BAND, 30, 20, 1),
        from,
        to,
        sectionRoll(from, to, normal),
        PURLIN_COLOR,
        'galvanised',
      );
    };
    const eaveX = FRAME_LINE + GIRT_BAND / 2;
    if (hasRidge(shed)) {
      /*
       * Each slope carries its rows from the eave to the ridge. The ridge row is no single shared
       * member any more (client FOR_DUY item 4, 17/12, as Quotec draws it): it is two purlins, one per
       * slope, each centre `RIDGE_PURLIN_OFFSET` from the apex measured along the slope.
       */
      const across = evenPositions(layout.purlinRows, eaveX, shed.span / 2);
      const ridgeDx = RIDGE_PURLIN_OFFSET * Math.cos((shed.roofPitchDeg * Math.PI) / 180);
      for (const [index, dx] of across.entries()) {
        // Row 0 is the eave row, now the eave Cee (a single row is the ridge's, and stays).
        if (index === 0 && across.length > 1) continue;
        const x = index === across.length - 1 ? shed.span / 2 - ridgeDx : dx;
        for (const at of [x, shed.span - x]) parts.push(purlin(at));
      }
    } else {
      // A skillion's rows step across the span from the low eave to the high one, on the rafter; the
      // first and the last are the two eave rows, now eave Cees.
      const across = evenPositions(layout.purlinRows, eaveX, shed.span - eaveX);
      for (const [index, x] of across.entries()) {
        if (across.length > 1 && (index === 0 || index === across.length - 1)) continue;
        parts.push(purlin(x));
      }
    }

    /*
     * The eave Cee (client CAD 11/12, spec R16): `cSection(200, 100, 20, 2)` along the top of each side
     * wall, upright, its web's outer face on the wall line and its flanges reaching in across the girt
     * strip to the column's outer face. Its top stops `PURLIN_CLEAR` under the roof sheet over that
     * strip — the same clearance a purlin keeps.
     */
    for (const [wallX, inward] of [
      [0, 1],
      [shed.span, -1],
    ] as const) {
      const top = eaveCeeTop(shed, wallX, inward);
      const y = top - FRAME_SECTION / 2;
      const from: Vec3 = [wallX, y, FLASHING_GAP];
      const to: Vec3 = [wallX, y, shed.length - FLASHING_GAP];
      parts.push(
        sectionMember(
          `eave-cee-${inward === 1 ? 'left' : 'right'}`,
          cSection(FRAME_SECTION, COLUMN_FLANGE, 20, COLUMN_THICK),
          from,
          to,
          sectionRoll(from, to, [inward, 0, 0]),
          PURLIN_COLOR,
          'galvanised',
        ),
      );
    }
  }

  /*
   * Girts run horizontally **outside the columns**, in the strip between the column's outer face
   * (`FRAME_LINE`) and the wall line (the slab's edge, the sheet's inner face) — where the reference photos fix them, and the
   * strip `FRAME_GAP` was left empty for. The heights follow the client's rule (`wallGirtHeights`):
   * 200, 2 100, then every 1 200. No rows at all when there is no layout (`girtRows` 0).
   */
  const lines = rafterLines(shed, roof);
  const rowsUnder = (limit: number): number[] => (layout.girtRows > 0 ? wallGirtHeights(limit) : []);
  /*
   * A girt is a top-hat (spec R4): base against the column's outer face (`FRAME_LINE`), crown towards
   * the sheet; `out` is the way the crown faces.
   */
  const girt = (kind: string, from: Vec3, to: Vec3, out: Vec3): StructurePart =>
    sectionMember(
      kind,
      topHat(GIRT_HAT_DEPTH, 100, 30, 20, 1),
      from,
      to,
      sectionRoll(from, to, out),
      PURLIN_COLOR,
      'galvanised',
    );
  // The base's mid-plane, half its 1 mm thickness outside the column's face.
  const feet = FRAME_LINE - 0.5;
  // A row whose band would reach the eave Cee is left out: the Cee is the top member of that wall.
  const eaveBottom = (x: number): number =>
    eaveCeeTop(shed, x, x < shed.span / 2 ? 1 : -1) - FRAME_SECTION;
  /*
   * A row stops at each opening it would cross (05/12): it ends against the opening's jamb, and a
   * row clear above the header runs through. One run per row when the wall has no opening.
   */
  for (const [x, columnTop, side, out] of [
    [feet, lines.underside(FRAME_LINE), 'left', -1],
    [shed.span - feet, lines.underside(shed.span - FRAME_LINE), 'right', 1],
  ] as const) {
    const frames = openingFrames(shed, side);
    const wallX = side === 'left' ? 0 : shed.span;
    // The top row stops under the eave Cee when there is one, else under the rafter.
    for (const y of rowsUnder(layout.purlinRows > 0 ? Math.min(columnTop, eaveBottom(wallX)) : columnTop)) {
      /*
       * The full length: the side girt turns the corner, and the end girt stops at its inner face. It
       * ends `FLASHING_GAP` short of the end wall's sheet (whose inner face is the wall line), so its
       * end face never lies in the sheet's plane.
       */
      for (const [from, to] of girtRuns(FLASHING_GAP, shed.length - FLASHING_GAP, y, frames)) {
        parts.push(girt('girt-side', [x, y, from], [x, y, to], [out, 0, 0]));
      }
    }
  }
  if (hasEndWalls(shed)) {
    // The lower wall's column height, so a skillion's end girts stay under its low rafter.
    const endTop = Math.min(lines.underside(FRAME_LINE), lines.underside(shed.span - FRAME_LINE));
    const endFrames = { front: openingFrames(shed, 'front'), back: openingFrames(shed, 'back') };
    /*
     * The gable triangle above the columns carries no girts of its own (17/12: the client's "2 hàng
     * girt cách đỉnh 150" are the two ridge purlins, not gable girts), so the end-wall rows stop under
     * the rafter like the side walls'.
     */
    for (const y of rowsUnder(endTop)) {
      for (const [z, end, out] of [
        [feet, 'front', -1],
        [shed.length - feet, 'back', 1],
      ] as const) {
        for (const [from, to] of girtRuns(FRAME_LINE, shed.span - FRAME_LINE, y, endFrames[end])) {
          parts.push(girt('girt-end', [from, y, z], [to, y, z], [0, 0, out]));
        }
      }
    }
  }

  return parts;
}

/**
 * How far a roller door's header sits above the door's head, mm, by series: the room its drum needs.
 * The same figures the BOM cuts the posts to (`POST_ABOVE_DOOR` in `lib/bom/doorFrames.ts`); a door
 * with no series is read as `B`, as there.
 */
const ROLLER_HEADER_ALLOWANCE: Record<'A' | 'AA' | 'B', number> = { A: 150, AA: 150, B: 290 };

/**
 * One opening's frame on its wall, in world millimetres (05/12).
 *
 * `lo`/`hi` are the opening's edges along the wall's girt axis — world `z` on a side wall, world `x`
 * on an end wall. Vertically the frame covers `bottom … top`: a door from the slab to the top of its
 * header, a window from under its sill trimmer to the top of its header. A plain `opening` has no
 * frame (`framed: false`) and covers just the hole: the girts stop at it and nothing else is added.
 */
export interface OpeningFrame {
  type: OpeningType;
  lo: number;
  hi: number;
  sill: number;
  head: number;
  /** Bottom of the framed region, mm. */
  bottom: number;
  /** Underside of the header, mm (the hole's head for a plain opening). */
  headerY: number;
  /** Top of the framed region, mm. */
  top: number;
  framed: boolean;
}

/**
 * The frames of the openings on one wall, in the order `wallHolesFor` returns the holes (the order of
 * `shed.openings` on that wall), so index `i` is hole `i`.
 */
export function openingFrames(shed: DimensionedShed, side: WallSide): OpeningFrame[] {
  const openings = shed.openings.filter((opening) => opening.wall === side);
  if (openings.length === 0) return [];
  const holes = wallHolesFor(shed, side);
  const { position, rotationY } = wallGeometryFor(shed, side);
  const isEnd = side === 'front' || side === 'back';
  // A wall's local `u` in world terms: `x = px + u·cos r` on an end wall, `z = pz − u·sin r` on a side.
  const along = (u: number): number =>
    isEnd ? position[0] + u * Math.round(Math.cos(rotationY)) : position[2] - u * Math.round(Math.sin(rotationY));
  const lines = rafterLines(shed, roofGeometry(shed));
  const frames: OpeningFrame[] = [];

  for (const [i, hole] of holes.entries()) {
    const opening = openings[i];
    if (opening === undefined) continue;
    const a = along(hole.u);
    const b = along(hole.u + hole.width);
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const sill = hole.sill;
    const head = hole.sill + hole.height;
    if (opening.type === 'opening') {
      frames.push({ type: opening.type, lo, hi, sill, head, bottom: sill, headerY: head, top: head, framed: false });
      continue;
    }
    // The steel must stay under the roof: the eave on a side wall, the lower end of the rafter over
    // the frame on an end wall.
    const wallTop =
      side === 'left'
        ? lines.underside(FRAME_LINE)
        : side === 'right'
          ? lines.underside(shed.span - FRAME_LINE)
          : Math.min(
              lines.underside(clamp(lo - OPENING_SECTION, FRAME_LINE, shed.span - FRAME_LINE)),
              lines.underside(clamp(hi + OPENING_SECTION, FRAME_LINE, shed.span - FRAME_LINE)),
            );
    const allowance =
      opening.type === 'roller_door' ? ROLLER_HEADER_ALLOWANCE[opening.series ?? 'B'] ?? ROLLER_HEADER_ALLOWANCE.B : 0;
    const headerY = Math.max(head, Math.min(head + allowance, wallTop - OPENING_SECTION));
    const bottom = sill > 0 ? Math.max(0, sill - OPENING_SECTION) : 0;
    frames.push({
      type: opening.type,
      lo,
      hi,
      sill,
      head,
      bottom,
      headerY,
      top: headerY + OPENING_SECTION,
      framed: true,
    });
  }
  return frames;
}

/**
 * The runs one girt row is cut into on a wall with openings, as `[from, to]` along the girt axis.
 *
 * A row whose band crosses an opening's framed height stops against the frame: at the jamb's outer
 * face for a framed opening, at the hole's edge for a plain one. A piece shorter than 1 mm is dropped.
 */
function girtRuns(from: number, to: number, y: number, frames: readonly OpeningFrame[]): [number, number][] {
  let runs: [number, number][] = [[from, to]];
  const half = GIRT_BAND / 2;
  for (const frame of frames) {
    if (y + half <= frame.bottom || y - half >= frame.top) continue;
    const margin = frame.framed ? OPENING_SECTION : 0;
    const cutFrom = frame.lo - margin;
    const cutTo = frame.hi + margin;
    runs = runs.flatMap(([a, b]): [number, number][] => {
      if (cutTo <= a || cutFrom >= b) return [[a, b]];
      const pieces: [number, number][] = [
        [a, Math.min(b, cutFrom)],
        [Math.max(a, cutTo), b],
      ];
      return pieces.filter(([p, q]) => q - p >= 1);
    });
  }
  return runs;
}

/**
 * The steel around each door and window (05/12): two jamb posts, a header, and a sill trimmer under a
 * window. The client's reference (Quotec, Frame view) frames every roller door this way, and the BOM
 * already prices the roller door's header and posts (`lib/bom/doorFrames.ts`); this draws them.
 *
 * The members are `OPENING_SECTION` wide, in the girt strip, so the cut girts end against the jambs. A jamb is
 * left out where a column of the frame already stands at that edge (outside the hole): the column is
 * the door's post there, the case `rollerDoorColumnCount` returns fewer posts for.
 */
export function openingFrameParts(shed: DimensionedShed, mullions: readonly number[]): StructurePart[] {
  const parts: StructurePart[] = [];
  const girtCentre = FRAME_GAP / 2;
  const inset = FRAME_LINE + FRAME_SECTION / 2;
  // Each column as [centre, width along the wall]: a portal C shows its flanges on a side wall and its
  // 200 depth on an end wall; an end-wall column shows its flanges.
  const sideColumns = positionsFromWidths(bayWidthsFor(shed)).map(
    (z) => [clamp(z, FRAME_Z_INSET, shed.length - FRAME_Z_INSET), COLUMN_FLANGE] as const,
  );
  const endColumns = [
    [inset, FRAME_SECTION] as const,
    [shed.span - inset, FRAME_SECTION] as const,
    ...mullions.map((m) => [m, COLUMN_FLANGE] as const),
  ];
  const sides: WallSide[] = hasEndWalls(shed) ? ['front', 'back', 'left', 'right'] : ['left', 'right'];

  for (const side of sides) {
    const frames = openingFrames(shed, side);
    if (frames.length === 0) continue;
    const isEnd = side === 'front' || side === 'back';
    const plane =
      side === 'front'
        ? girtCentre
        : side === 'back'
          ? shed.length - girtCentre
          : side === 'left'
            ? girtCentre
            : shed.span - girtCentre;
    const columns = isEnd ? endColumns : sideColumns;
    const box = (kind: string, centre: number, length: number, y0: number, y1: number): StructurePart => ({
      kind,
      shape: 'box',
      position: isEnd ? [centre, (y0 + y1) / 2, plane] : [plane, (y0 + y1) / 2, centre],
      size: isEnd ? [length, y1 - y0, FRAME_GAP] : [FRAME_GAP, y1 - y0, length],
      color: PURLIN_COLOR,
      finish: 'galvanised',
    });

    for (const [i, frame] of frames.entries()) {
      if (!frame.framed) continue;
      const tag = `${side}-${i}`;
      const outerLo = frame.lo - OPENING_SECTION;
      const outerHi = frame.hi + OPENING_SECTION;
      for (const [edge, centre] of [
        ['lo', frame.lo - OPENING_SECTION / 2],
        ['hi', frame.hi + OPENING_SECTION / 2],
      ] as const) {
        const onColumn = columns.some(
          ([c, width]) => (c <= frame.lo || c >= frame.hi) && Math.abs(c - centre) < (width + OPENING_SECTION) / 2,
        );
        if (onColumn || frame.headerY - frame.bottom < 1) continue;
        parts.push(box(`opening-jamb-${tag}-${edge}`, centre, OPENING_SECTION, frame.bottom, frame.headerY));
      }
      parts.push(box(`opening-header-${tag}`, (outerLo + outerHi) / 2, outerHi - outerLo, frame.headerY, frame.top));
      if (frame.sill > 0 && frame.sill - frame.bottom >= 1) {
        parts.push(box(`opening-sill-${tag}`, (outerLo + outerHi) / 2, outerHi - outerLo, frame.bottom, frame.sill));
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
 *
 * `showCladding: false` lifts the walls too, for the Guest page's Frame view: the gable ends and
 * the base and corner trim go, and what remains is slab, frame, purlins, girts, bracing and
 * mullions. It defaults to true, so a caller that does not pass it gets the parts it always got.
 */
/** What the shell needs beyond the building: the rows, and what the caller knows about the frame. */
export interface ShellOptions {
  showRoof: boolean;
  /**
   * Whether the walls are drawn: gable ends, base trim, corner trim. Defaults to true.
   *
   * `false` is the Frame view — the building's frame alone. The four wall sheets and door hardware
   * are the renderer's, not this function's; `Shed3D` skips them on the same flag.
   */
  showCladding?: boolean;
  /**
   * Which switch the gutters and downpipes follow. `'roof'` (the default, the dealer editor) draws
   * them with the roof. `'walls'` (the Guest page, feedback 4_DUY 19/12) draws them with the walls:
   * hidden in No wall and Frame, still there in No roof — they hang off the wall line, not the sheet.
   */
  gutterWith?: 'roof' | 'walls';
  frameRows: FrameRowLayout | null;
  /**
   * Whether the design has knee braces.
   *
   * `null`/absent means "no schedule here", and the BOM's own assumption applies — braces **are**
   * present (`lib/bom/groups/frame.ts:318`). `false` draws none (no bracket either, spec R15).
   */
  kneeBrace?: boolean | null;
  /** The strap's cut length, mm (`rules.kneeBraceLength`); defaults to the same 2 500. */
  kneeBraceLength?: number;
  /**
   * The end-wall columns as the BOM counted them (`buildingInfillColumns`): how many per end and the
   * half-depth setback. `null` means the caller has no schedule and the temporary 4 000 mm rule runs.
   */
  infill?: { count: number; decrement: number } | null;
}

export function structureParts(shed: DimensionedShed, options: ShellOptions): StructurePart[] {
  const roof = roofGeometry(shed);
  const mullions = endWallColumnPositions(shed, options.infill);
  const plan = bracedBays(shed, mullions);
  const parts: StructurePart[] = [
    // Under everything, and there when the roof is lifted off: it is the floor.
    ...slabParts(shed),
    ...frameParts(shed, roof, {
      kneeBrace: options.kneeBrace !== false,
      ...(options.kneeBraceLength === undefined ? {} : { kneeBraceLength: options.kneeBraceLength }),
    }),
    ...endWallColumnParts(shed, mullions),
    ...purlinAndGirtParts(shed, options.frameRows),
    // The frame around each door and window, which the girts above stop against (05/12).
    ...openingFrameParts(shed, mullions),
    // Bracing is frame, not roof: it stays when the roof is lifted off.
    ...bracingParts(shed, roof, plan, mullions),
  ];

  // Gable ends and the base/corner trim are walls, not roof: they stay when the roof is hidden,
  // the way a real building reads from underneath. They go only when the walls themselves are
  // lifted off (Frame view).
  if (options.showCladding !== false) {
    parts.push(
      ...gableEndParts(shed, roof, 'front'),
      ...gableEndParts(shed, roof, 'back'),
      ...baseTrimParts(shed),
      ...cornerTrimParts(shed),
    );
  }

  if (options.showRoof) {
    parts.push(...roofParts(shed, roof), ...bargeParts(shed, roof));
  }
  const gutterShown =
    options.gutterWith === 'walls' ? options.showCladding !== false : options.showRoof;
  if (gutterShown) parts.push(...gutterParts(shed, roof));

  return parts;
}
