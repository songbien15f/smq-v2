/**
 * Opening hardware as plain geometry, shared by every renderer that needs it.
 *
 * ## Why this is data and not JSX
 *
 * A door's hardware is a fixed set of boxes, cylinders and rings — guides, a drum, a frame, a
 * leaf, a track. Expressing it as numbers lets a test assert the invariants a person would check
 * by eye ("every roller door has two guides", "the drum is above the head", "nothing covers the
 * window glass") without a WebGL context, and lets the 2D symbol, the 3D view and a future export
 * read the same decisions instead of each deriving them again.
 *
 * ## The coordinate frame
 *
 * Wall-local millimetres, the same frame `buildWallGeometries` uses: `x` runs along the wall from
 * its left corner **as seen from outside**, `y` is height above the floor, and `z` points **into**
 * the shed. The cladding occupies `z ∈ [0, WALL_DEPTH]`, so `z = 0` is the outside face.
 *
 * ## Nothing fitted into a window or a PA door stands proud of the sheeting
 *
 * A client reading the model said the window and the PA door "vượt ra ngoài mặt sheeting cũng sai,
 * phải bằng mặt ngoài" — they must be flush with the outer face. That is now a rule with a test:
 * every part of a window or a PA door has its outer face at `z ≥ 0`. The frame and its trim ring sit
 * **inside the hole**, so they never overlap the sheeting and cannot z-fight with it.
 *
 * The one exception is the PA door's **leaf**, which is drawn swung open and therefore sweeps outside
 * `z = 0`. That is the leaf's own movement, not the frame standing off the wall.
 *
 * ## Where the numbers come from
 *
 * `JAMB`, `ROLLER_*`, `WINDOW_*` and `TRACK_INSET` are the 2D symbol's own constants
 * (`plan.ts` imports them from here), so a 2D symbol and its 3D counterpart are the same size.
 * The rest — slat pitch, frame sections, drum radius — are the desktop's values where it has them
 * (`RDOOR_ROLLER_RADIUS = 150`, `PADOOR_COLUMN_THICK = 30`) and otherwise a plausible commercial
 * dimension, noted at the constant.
 *
 * Pure TypeScript: no React, Next.js, Zustand, Konva, or three.
 */

import type { Opening, ShedColors } from './types';
/* The wall's cladding runs from z = 0 (outside face) to z = WALL_DEPTH (inside face). */
import { WALL_DEPTH } from './structure3d';

/** A point or an extent in wall-local millimetres. */
export type Vec3 = [number, number, number];

/**
 * How a part is shaded; a renderer maps each finish to one material recipe.
 *
 * `galvanised` is the structural steel (frame, purlins, girts, bracing): a matt zinc that shows its own
 * light colour, where `metal` is polished hardware that mostly mirrors the room (04/12, reference photos).
 * `plastic` is the PVC downpipe: no metalness at all, so white reads as white (17/12 — at `metal` it
 * mirrored the grey room and the customer saw a grey pipe).
 */
export type PartFinish = 'sheet' | 'door' | 'trim' | 'metal' | 'galvanised' | 'glass' | 'concrete' | 'plastic';

/** One piece of hardware. */
export interface OpeningPart {
  /** Stable name for tests and debugging, e.g. `guide-left`. */
  kind: string;
  shape: 'box' | 'cylinder' | 'torus';
  /** Centre of the part, wall-local mm. */
  position: Vec3;
  /** `box` only: full extent along each axis. */
  size?: Vec3;
  /** `cylinder` and `torus`: the outer radius. */
  radius?: number;
  /** `cylinder` only: the length along its own axis. */
  height?: number;
  /** `torus` only: the thickness of the ring. */
  tube?: number;
  /** Euler rotation in radians about the part's own centre. */
  rotation?: Vec3;
  /**
   * For a triangular face (a gable end, or a gusset plate): base and rise, so a renderer builds a
   * prism rather than a box. The box's `size` still describes the bounding volume, so a
   * bounding-box reader works too.
   *
   * `corner` says which corner of that box carries the right angle when `rightAngle` is true —
   * `'br'` (the default), `'bl'`, `'tr'` or `'tl'`. A gusset hangs from the inside corner of a
   * column and a rafter, and which box corner that is depends on which side of the portal it is.
   */
  triangle?: {
    base: number;
    rise: number;
    rightAngle?: boolean;
    corner?: 'bl' | 'br' | 'tl' | 'tr';
  };
  /**
   * A cut member: its cross-section as a polygon in the part's local XY plane (mm, relative to
   * `position`), wound counter-clockwise, extruded along local z by `size[2]` and centred on it.
   *
   * Used where a box cannot meet its neighbour cleanly: a rafter plumb-cut at the ridge and at the
   * column, and a column cut to the rafter's underside. `size` remains the bounding box, so a
   * bounding-box reader still works.
   */
  outline?: readonly (readonly [number, number])[];
  /** Hex colour, from the shed's ten colour roles. */
  color: string;
  finish: PartFinish;
  /** Set below 1 for glass; the renderer treats this as transparency. */
  opacity?: number;
}

/* ------------------------------------------------------------------ shared sizes */

/** Jamb block size, mm. The 2D symbol's `JAMB` tick. */
export const JAMB = 90;
/** Depth of a window's plan rectangle into the wall, mm. */
export const WINDOW_DEPTH = JAMB;
/** Inset of a window's interior lines from the rectangle edges, mm. */
export const WINDOW_INSET = JAMB / 2;
/** Plan depth of a plain hole's rectangle into the wall, mm. */
export const OPENING_HOLE_DEPTH = JAMB;
/** Depth of a roller door's curtain and tracks into the building, mm. */
export const ROLLER_DEPTH = 2 * JAMB;
/** Inset of a roller door's curtain from each jamb, mm. */
export const ROLLER_INSET = JAMB / 2;
/** How far inside the wall a sliding door's track line sits, mm. */
export const TRACK_INSET = 60;
/** Width of a roller door's side track, mm. */
export const ROLLER_TRACK_WIDTH = JAMB / 2;
/** Roller door drum radius, mm — the desktop's `RDOOR_ROLLER_RADIUS`. */
export const ROLLER_DRUM_RADIUS = 150;
/** Roller door slat pitch, mm. 150 is a common commercial slat. */
export const ROLLER_SLAT_PITCH = 150;
/**
 * Face width of the trim ring around a window or a PA door, mm.
 *
 * One width on **all four** sides and for **both** openings, because a visitor reads a window as
 * framed or not framed at all: a flashing across the head and none at the sill reads as a mistake
 * (the client said so — "cái viền trim đỏ trên top mới có, ko có bottom"). 45 mm is wide enough to
 * read at 20 m and narrow enough that the glass is still the window.
 */
export const OPENING_TRIM_FACE = 45;
/**
 * How far the trim ring reaches into the wall, mm.
 *
 * It sits **inside the hole**, from the sheeting plane inwards, so it never laps the sheeting and
 * cannot z-fight with it. A trim that lapped the outside face would have to stand proud of it, which
 * is exactly what the client objected to.
 */
export const OPENING_TRIM_DEPTH = 25;
/**
 * Gap between anything fitted into a hole and the hole's own cut edges, mm.
 *
 * A frame whose side face lay exactly on the hole's inner face would share a plane with the extruded
 * cladding and flicker as the camera moved. 1.5 mm of clearance is invisible at 20 m and puts every
 * fitted face a hair inside the opening, where nothing can be coplanar.
 */
export const OPENING_CLEARANCE = 1.5;
/**
 * Gap between a fitted part and the sheeting plane it sits behind, mm.
 *
 * The trim ring's front face is **flush** with the sheeting at `z = 0`; the window frame behind it
 * starts 2 mm further in, so the ring's back face and the frame's front face never coincide.
 */
export const OPENING_STACK_GAP = 2;
/** PA door section, mm — the desktop's `PADOOR_COLUMN_THICK` is 30; the ring's 45 reads at 20 m. */
export const PA_FRAME = OPENING_TRIM_FACE;
/**
 * Window frame section, mm — 40, down from 90 on 2026-11-30.
 *
 * At 90 mm a side plus the 45 mm trim ring, a 900 x 900 window had 624 mm of glass each way: 48 % of
 * the area, which read as a porthole (the client: "kính cửa sổ nhỏ"). 40 mm is a commercial aluminium
 * section and leaves 754 mm of glass — 84 %.
 *
 * `WINDOW_INSET` stays as it is: the **2D** symbol's inset is a drawing convention of its own
 * (`plan.ts`), and a symbol is not a section.
 */
export const WINDOW_FRAME = 40;
/**
 * Face width of a window's trim ring, mm.
 *
 * Narrower than the 45 mm `OPENING_TRIM_FACE` that a PA door keeps: with a 40 mm frame a 45 mm ring
 * would cover more of the glass than the frame does, and the ring is a flashing, not a second frame.
 */
export const WINDOW_TRIM_FACE = 30;
/**
 * Whether a window's trim ring takes the window frame's colour.
 *
 * **True since 2026-11-30, awaiting the client's word** (`docs/hoi-khach/2026-11-26-3d-trim.md`, Q1:
 * he said the trim was on the top only and the bottom was missing, and a red ring round a Monument
 * frame reads as a mistake until he says otherwise). Flip this one constant to `false` to put the ring
 * back in `colors.barge`.
 */
export const WINDOW_TRIM_USES_FRAME_COLOUR = true;
/**
 * Width of the centre mullion on a wide window, mm.
 *
 * 30 mm, not the 46 the frame drew before, because the brief's own acceptance is "glass ≥ 80 % each
 * way" and the mullion is subtracted from the glazing: at 900 mm wide, a 50 mm mullion left 78.2 %.
 */
export const WINDOW_MULLION = 30;
/** How far the two sliding panes of a wide window are offset from each other, mm. */
export const WINDOW_PANE_OFFSET = 15;
/** Section of the two rails that say "sliding window" at the top and bottom of a wide one, mm. */
export const WINDOW_RAIL = 18;
/** How far a PA door leaf stands open, radians. */
export const PA_OPEN_ANGLE = (22 * Math.PI) / 180;
/** Thickness of a PA door's leaf, mm. */
export const PA_LEAF_THICK = 45;
/**
 * Thickness of a roller door's curtain, mm. 3D only — the 2D symbol's `ROLLER_DEPTH` is a plan depth
 * and is not this number.
 */
export const ROLLER_CURTAIN_THICK = 22;
/**
 * How far a roller door's curtain sits **behind** the front tangent of its drum, mm.
 *
 * The curtain unrolls off the front of the drum, so its front face belongs 1 mm behind that tangent —
 * close enough to read as hanging from it, far enough that the two never share a plane.
 */
export const ROLLER_CURTAIN_SETBACK = 1;
/** Gap between a curtain's front face and its slat ribs / bottom bar, mm. Sits in front, never on it. */
export const ROLLER_RIB_GAP = 2;
/** Depth of a roller door's guide rails into the shed, mm. */
export const ROLLER_GUIDE_DEPTH = 90;
/** How far a guide rail is sunk into the cladding, mm — keeps its back face off the inner plane. */
export const ROLLER_GUIDE_SINK = 10;
/** Glass tint. Not a paint colour: the book's `window` role is the *frame*. */
export const GLASS_COLOR = '#9fc3d0';

/* ------------------------------------------------------------------ helpers */

function box(
  kind: string,
  position: Vec3,
  size: Vec3,
  color: string,
  finish: PartFinish,
  rotation?: Vec3,
): OpeningPart {
  return rotation === undefined
    ? { kind, shape: 'box', position, size, color, finish }
    : { kind, shape: 'box', position, size, color, finish, rotation };
}

/* ------------------------------------------------------------------ roller door */

/**
 * Roller door: a three-sided trim ring, curtain with slat ribs, two guides, drum, brackets, springs
 * and a bottom bar.
 *
 * ## Mounted on the **inside** face of the opening
 *
 * An Australian shed's roller door is fixed to the inner face of the reveal: the guides bolt on
 * inside, the curtain hangs from the front of the drum. So from the street a visitor sees a framed
 * opening, a curtain **set back** in it, and nothing at all standing off the sheeting.
 *
 * That is what this draws. An earlier version had the curtain at `z = −28`, the ribs at −48, the
 * guides reaching −80 and a 130 mm head box — a shutter bolted to the outside of the wall, measured
 * and recorded as a defect. Every part of the door is now at `z ≥ 0`, and the only piece on the
 * sheeting plane is the trim ring's front face, exactly like a window's and a PA door's.
 *
 * The head is no longer a separate box: the ring's own head closes the top of the reveal.
 *
 * ## Where each piece sits (mm, `z` into the shed; `WALL_DEPTH` is 50)
 *
 *   ring        0 … 25            head + two jambs, no sill — a car drives over it
 *   guides      40 … 130          sunk 10 mm into the cladding, hugging the curtain's edges
 *   curtain     79 … 101          front face 1 mm behind the drum's front tangent (80)
 *   ribs        67 … 77           2 mm in front of the curtain, never on it
 *   bottom bar  53 … 77
 *   drum        80 … 380          unchanged: inside the shed, above the head of the opening
 *   brackets    40 … 290          unchanged
 *
 * The desktop's `RDoor3D` draws the same set (`RDOOR_FRAME_THICK`, `ROLLER_RADIUS`,
 * `BRACKET_HEIGHT`). It also mounts the door outside; the rule that governs here is the one a person
 * can see in the model, so the door is inside.
 */
export function rollerDoorParts(opening: Opening, u: number, colors: ShedColors): OpeningPart[] {
  const w = opening.width;
  const h = opening.height;
  const cx = u + w / 2;
  const parts: OpeningPart[] = [];

  // The reveal: head and two jambs in the trim colour, the same section as every other opening.
  parts.push(...trimRing(u, 0, w, h, colors.barge, OPENING_TRIM_FACE, OPENING_TRIM_DEPTH, false));

  /*
   * The curtain hangs inside, its front face 1 mm behind the drum's front tangent. The drum sits at
   * `drumZ = WALL_DEPTH + 30 + ROLLER_DRUM_RADIUS`, so that tangent is `WALL_DEPTH + 30`.
   */
  const drumY = h + 250;
  const drumZ = WALL_DEPTH + 30 + ROLLER_DRUM_RADIUS;
  const curtainFront = drumZ - ROLLER_DRUM_RADIUS - ROLLER_CURTAIN_SETBACK;
  const curtainBack = curtainFront + ROLLER_CURTAIN_THICK;
  const curtainWidth = w - ROLLER_TRACK_WIDTH * 2;
  parts.push(
    box('curtain', [cx, h / 2, (curtainFront + curtainBack) / 2], [curtainWidth, h, ROLLER_CURTAIN_THICK], colors.rollerDoor, 'door'),
  );

  /*
   * Slat ribs and the bottom bar sit **in front of** the curtain, against it but 2 mm clear, so no
   * face of either coincides with a face of the curtain. Their own front faces stay inside the
   * shed (`z > WALL_DEPTH`).
   */
  const ribBack = curtainFront - ROLLER_RIB_GAP;
  const slats = Math.max(2, Math.round(h / ROLLER_SLAT_PITCH));
  const slatHeight = h / slats;
  for (let i = 1; i < slats; i += 1) {
    parts.push(
      box(
        `slat-${i}`,
        [cx, i * slatHeight, ribBack - 5],
        [curtainWidth, 22, 10],
        colors.barge,
        'metal',
      ),
    );
  }
  // Bottom bar: 24 mm deep, so it clears the inner face by 3 mm with its back on the same line.
  parts.push(
    box('bottom-bar', [cx, 35, ribBack - 12], [curtainWidth, 60, 24], colors.barge, 'metal'),
  );

  /*
   * Guide rails, inside the reveal, hugging the curtain's edges.
   *
   * Their back face is sunk `ROLLER_GUIDE_SINK` into the cladding so it never lands on `z =
   * WALL_DEPTH` (a coplanar pair flickers), and the whole rail sits well clear of the trim ring.
   */
  const guideBack = WALL_DEPTH - ROLLER_GUIDE_SINK;
  const guideZ = guideBack + ROLLER_GUIDE_DEPTH / 2;
  parts.push(
    box(
      'guide-left',
      [u + ROLLER_TRACK_WIDTH / 2, h / 2, guideZ],
      [ROLLER_TRACK_WIDTH, h, ROLLER_GUIDE_DEPTH],
      colors.barge,
      'trim',
    ),
    box(
      'guide-right',
      [u + w - ROLLER_TRACK_WIDTH / 2, h / 2, guideZ],
      [ROLLER_TRACK_WIDTH, h, ROLLER_GUIDE_DEPTH],
      colors.barge,
      'trim',
    ),
  );

  /*
   * Drum, brackets and springs — **inside** the shed, on the inner face of the wall above the
   * opening, as a roller door is actually hung. Unchanged by the round-3 fix; the drum clears the
   * inner face by 30 mm and each bracket reaches from the wall to past the drum's axis, its back face
   * sunk 10 mm into the wall so it is never coplanar with the inner cladding surface.
   */
  const bracketBack = WALL_DEPTH - 10;
  const bracketFront = drumZ + 60;
  const bracketZ = (bracketBack + bracketFront) / 2;
  const bracketDepth = bracketFront - bracketBack;
  parts.push({
    kind: 'drum',
    shape: 'cylinder',
    position: [cx, drumY, drumZ],
    radius: ROLLER_DRUM_RADIUS,
    height: w + 140,
    rotation: [0, 0, Math.PI / 2],
    color: colors.rollerDoor,
    finish: 'metal',
  });
  parts.push(
    box('bracket-left', [u + 35, h + 170, bracketZ], [70, 220, bracketDepth], colors.barge, 'trim'),
    box('bracket-right', [u + w - 35, h + 170, bracketZ], [70, 220, bracketDepth], colors.barge, 'trim'),
  );
  for (const [index, at] of [0.3, 0.7].entries()) {
    parts.push({
      kind: `spring-${index}`,
      shape: 'torus',
      position: [u + w * at, drumY, drumZ],
      radius: 78,
      tube: 11,
      rotation: [0, Math.PI / 2, 0],
      color: colors.barge,
      finish: 'metal',
    });
  }

  return parts;
}

/* ------------------------------------------------------------------ trim ring */

/**
 * A closed four-sided trim ring around a hole, in **barge** colour.
 *
 * ## Why four sides and not two
 *
 * The head and the sill used to be different objects — a head flashing wider than the frame and a
 * sill cover under it — so a window read as "framed on top, unframed below". A client described
 * exactly that: *"cái viền trim đỏ trên top mới có, ko có bottom"*. One section on all four sides
 * makes the window read as one object.
 *
 * ## Why the bars do not overlap
 *
 * Head and sill run the full width; the jambs fill the height **between** them. Two bars crossing at
 * a corner would put two front faces at exactly the same plane, and a coplanar pair flickers as the
 * camera moves — the "chớp chớp" this codebase has already been bitten by twice.
 *
 * ## Why it sits inside the hole
 *
 * The whole ring lies in `z ∈ [0, depth]`: its front face is the sheeting plane and it grows
 * *inward*. A ring that lapped the sheeting would have to stand proud of it, which is the thing the
 * client objected to. Inside the hole it covers no sheeting, so it cannot z-fight with it either.
 */
function trimRing(
  u: number,
  sill: number,
  width: number,
  height: number,
  color: string,
  face: number,
  depth: number,
  /**
   * Whether the ring closes its bottom edge.
   *
   * `false` for a roller door: a car drives over that threshold, and the building's base trim is cut
   * at this opening anyway, so a sill bar would be a painted line across the doorway. Every other
   * opening keeps the sill — one section on all four sides is the whole point of the ring.
   */
  withSill = true,
): OpeningPart[] {
  const z = depth / 2;
  // Inside the hole by a clearance all round, so no face lies on the hole's cut edge.
  const inset = OPENING_CLEARANCE;
  const innerW = width - inset * 2;
  const innerH = height - inset * 2;
  const x = u + inset;
  const y = sill + inset;
  /*
   * The jambs fill the height **between** the head and the sill — or, when there is no sill, everything
   * below the head down to the floor of the reveal.
   *
   * A four-sided ring's jambs stop one face short at each end. That is right for a window or a PA door,
   * where the sill is a bar the jamb butts against; it is wrong for a roller door, whose reveal runs to
   * the ground because a car drives over it. Using the four-sided arithmetic there left each jamb
   * 46.5 mm off the floor and exposed a notch of grey sheeting under it, exactly where the base trim
   * stops (round 3b review).
   */
  const jambHeight = Math.max(0, innerH - face * (withSill ? 2 : 1));
  const jambCentreY = withSill ? y + innerH / 2 : y + (innerH - face) / 2;
  const bars = [
    box('trim-head', [x + innerW / 2, y + innerH - face / 2, z], [innerW, face, depth], color, 'trim'),
  ];
  /*
   * The sill goes **second** when present, which is the order rounds 1–2 shipped. Part order is not
   * cosmetic: a renderer draws in list order, and keeping it means a window and a PA door come out of
   * this function byte-for-byte as they were (their snapshot test asserts it).
   */
  if (withSill) {
    bars.push(box('trim-sill', [x + innerW / 2, y + face / 2, z], [innerW, face, depth], color, 'trim'));
  }
  bars.push(
    box('trim-left', [x + face / 2, jambCentreY, z], [face, jambHeight, depth], color, 'trim'),
    box('trim-right', [x + innerW - face / 2, jambCentreY, z], [face, jambHeight, depth], color, 'trim'),
  );
  return bars;
}

/* ------------------------------------------------------------------ PA door */

/**
 * Personal access door: a four-sided trim frame, a leaf swung open, handle and hinges.
 *
 * ## Flush with the sheeting
 *
 * Every part of the door except the swinging leaf lies in `z ∈ [0, …]`, so nothing stands off the
 * outside face. The surround is `colors.barge` like every other piece of trim on the building; the
 * leaf keeps `colors.paDoor`, which is the door's own paint. Before this the whole frame was
 * `paDoor` and 70 mm proud of the wall.
 *
 * The leaf is drawn **open** on the `hinge` jamb and therefore sweeps outside `z = 0`. That is the
 * leaf's own movement, not the frame standing off the wall, and the flushness test allows for it.
 */
export function paDoorParts(opening: Opening, u: number, colors: ShedColors): OpeningPart[] {
  const w = opening.width;
  const h = opening.height;
  const hingedRight = opening.hinge === 'right';
  const parts: OpeningPart[] = [];

  // The surround, closed on all four sides: two stiles, a head and a threshold at the floor.
  parts.push(...trimRing(u, 0, w, h, colors.barge, PA_FRAME, OPENING_TRIM_DEPTH));

  /*
   * The leaf fills the ring's opening, a clearance inside it — not the whole hole, or it would pass
   * through its own surround.
   */
  const jamb = PA_FRAME + OPENING_CLEARANCE;
  const leafWidth = Math.max(0, w - jamb * 2);
  const leafHeight = Math.max(0, h - jamb * 2);
  const angle = PA_OPEN_ANGLE;
  const hingeX = hingedRight ? u + w - jamb : u + jamb;
  // A leaf hinged on the right opens the other way, so its sweep is mirrored.
  const swing = hingedRight ? -1 : 1;

  /*
   * The hinge axis sits on the outside face, so a closed leaf would fill the reveal from `z = 0` to
   * `z = PA_LEAF_THICK`. Swinging it about that axis moves the free edge out (`z < 0`) and leaves the
   * hinge edge exactly where the frame is — which is what stops the leaf drifting out of its own hole.
   */
  const zHinge = PA_LEAF_THICK / 2;
  const leafCentreX = hingeX + swing * (leafWidth / 2) * Math.cos(angle);
  const leafCentreZ = zHinge - (leafWidth / 2) * Math.sin(angle);

  parts.push(
    box(
      'leaf',
      [leafCentreX, jamb + leafHeight / 2, leafCentreZ],
      [leafWidth, leafHeight, PA_LEAF_THICK],
      colors.paDoor,
      'door',
      [0, swing * angle, 0],
    ),
  );

  /*
   * Handle near the free edge, at the same rotation as the leaf, on its outside face.
   *
   * Named `leaf-handle` rather than `handle` so the flushness rule can except the **leaf assembly**
   * with one prefix: a handle is bolted to the leaf, and a leaf swung open carries it outside the
   * wall. Anything not named `leaf*` must stay behind the sheeting plane.
   */
  const handleAt = 0.88;
  parts.push(
    box(
      'leaf-handle',
      [
        hingeX + swing * leafWidth * handleAt * Math.cos(angle),
        jamb + leafHeight * 0.48,
        zHinge - leafWidth * handleAt * Math.sin(angle) - PA_LEAF_THICK / 2 - 14,
      ],
      [150, 28, 28],
      colors.barge,
      'metal',
      [0, swing * angle, 0],
    ),
  );

  // Three hinges on the hinge stile, inside the reveal so no barrel stands off the wall.
  for (const at of [0.18, 0.5, 0.82]) {
    parts.push(
      box(
        `hinge-${at}`,
        [hingeX + swing * 10, jamb + leafHeight * at, 22],
        [36, 90, 40],
        colors.barge,
        'metal',
      ),
    );
  }

  return parts;
}

/* ------------------------------------------------------------------ sliding door */

/** One sliding leaf: infill plus four frame bars, all at the same depth. */
function slidingLeaf(
  index: number,
  centre: [number, number],
  width: number,
  height: number,
  z: number,
  colors: ShedColors,
): OpeningPart[] {
  const [cx, cy] = centre;
  const bar = 60;
  return [
    box(`leaf-${index}-panel`, [cx, cy, z], [width - bar * 2, height - bar * 2, 28], colors.slidingDoor, 'door'),
    box(`leaf-${index}-stile-left`, [cx - width / 2 + bar / 2, cy, z], [bar, height, 44], colors.barge, 'trim'),
    box(`leaf-${index}-stile-right`, [cx + width / 2 - bar / 2, cy, z], [bar, height, 44], colors.barge, 'trim'),
    box(`leaf-${index}-rail-top`, [cx, cy + height / 2 - bar / 2, z], [width, bar, 44], colors.barge, 'trim'),
    box(`leaf-${index}-rail-bottom`, [cx, cy - height / 2 + bar / 2, z], [width, bar, 44], colors.barge, 'trim'),
  ];
}

/**
 * Sliding door: one or two leaves on one or two tracks, the first leaf slid partly open.
 *
 * The leaf count is the operator's (`opening.leaves`), not a guess from the width: a 3.6 m
 * opening is a one-leaf or a two-leaf door depending on what was sold. A "double" track hangs the
 * second leaf twice as far off the wall, which is what makes it read differently from a single.
 */
export function slidingDoorParts(opening: Opening, u: number, colors: ShedColors): OpeningPart[] {
  const w = opening.width;
  const h = opening.height;
  const parts: OpeningPart[] = [];
  const double = opening.track === 'double';
  const hasTrack = opening.track !== null && opening.track !== 'none';
  const leaves = opening.leaves === 2 ? 2 : 1;

  const leafWidth = leaves === 2 ? w / 2 + 60 : w;
  const leafHeight = h - 40;
  const centreY = 20 + leafHeight / 2;

  // The moving leaf is slid away from the fixed one, leaving a gap at one end.
  const slide = Math.min(w * 0.18, leafWidth / 2);
  const centres: number[] =
    leaves === 2 ? [u + leafWidth / 2 - slide, u + w - leafWidth / 2] : [u + w / 2 - slide];

  if (hasTrack) {
    /*
     * The track has to span the leaves *in their current positions*, not just the opening: a leaf
     * parked past the jamb would otherwise hang off the end of its own rail.
     */
    const edges = centres.flatMap((centre) => [centre - leafWidth / 2, centre + leafWidth / 2]);
    const trackWidth = Math.max(...edges) - Math.min(...edges);
    const trackCentre = (Math.max(...edges) + Math.min(...edges)) / 2;

    parts.push(
      box('track-top', [trackCentre, h + 30, -TRACK_INSET - 20], [trackWidth, 60, 70], colors.barge, 'trim'),
    );
    if (double) {
      parts.push(
        box('track-top-2', [trackCentre, h + 30, -TRACK_INSET * 2 - 20], [trackWidth, 60, 70], colors.barge, 'trim'),
      );
    }
    parts.push(
      box('track-bottom', [trackCentre, 8, -TRACK_INSET - 20], [trackWidth, 16, 60], colors.barge, 'metal'),
    );
  }

  centres.forEach((centre, index) => {
    const depth = index === 1 && double ? -TRACK_INSET * 2 - 25 : -TRACK_INSET - 25;
    parts.push(...slidingLeaf(index, [centre, centreY], leafWidth, leafHeight, depth, colors));
  });

  return parts;
}

/* ------------------------------------------------------------------ window */

/**
 * Window: a four-sided trim ring, a thin frame, glass, and — from 900 mm wide — a centre mullion and
 * two sliding panes.
 *
 * ## Flush with the sheeting
 *
 * Every part lies in `z ∈ [0, …]`. The ring is the outermost thing the visitor sees, its front face on
 * the sheeting plane; the frame sits behind it inside the hole; the glass sits behind the frame. Nothing
 * stands off the wall — the client's "phải bằng mặt ngoài".
 *
 * ## The glass is the window
 *
 * A 900 x 900 window carries 754 mm of glass each way (84 %): a `WINDOW_FRAME` of 40 mm and a
 * `WINDOW_TRIM_FACE` of 30 mm, instead of the 90 + 45 that left 48 %. The glass is brought out to
 * `OPENING_TRIM_DEPTH + 10` so the reveal behind it reads shallow rather than a tunnel.
 *
 * ## From 900 mm wide it reads as a sliding window
 *
 * Two panes offset `WINDOW_PANE_OFFSET` in depth, a 50 mm mullion between them, and two thin rails at
 * the head and the sill — which is what tells a person at 20 m that a 1 800 mm window opens, without
 * drawing a frame around a frame. The mullion threshold was `w > 900`, so a 900 mm window had none.
 *
 * ## Colours
 *
 * The **frame** is `colors.window`. The **ring** is that same colour while
 * `WINDOW_TRIM_USES_FRAME_COLOUR` is true (the default since 2026-11-30), and `colors.barge` when it is
 * false — the one constant to flip if the client wants the red ring back.
 */
export function windowParts(opening: Opening, u: number, colors: ShedColors): OpeningPart[] {
  const w = opening.width;
  const h = opening.height;
  const sill = opening.sill;
  const parts: OpeningPart[] = [];

  /*
   * Depths, measured from the sheeting plane and growing inward.
   *
   *   ring       z ∈ [0, 25]          front face on the sheeting plane
   *   rails      z ∈ [26, 34]         in front of the glass, inside the ring's depth
   *   frame      z ∈ [27, 87]         behind the ring, still inside the 90 mm hole depth
   *   glass      z ∈ [30, 40] at 35   brought out to `OPENING_TRIM_DEPTH + 10`
   *
   * The hole is `WINDOW_DEPTH` (90 mm) deep, so the frame's back face lands 3 mm inside the reveal —
   * never on it. The 2 mm between ring and frame is `OPENING_STACK_GAP`.
   */
  const frameDepth = 60;
  const frameFront = OPENING_TRIM_DEPTH + OPENING_STACK_GAP;
  const frameZ = frameFront + frameDepth / 2;
  const glassZ = OPENING_TRIM_DEPTH + 10;
  const railZ = glassZ - 5;

  /*
   * The frame sits inside the ring's opening, a clearance in from it, so no frame face shares a plane
   * with a ring face either.
   */
  const clearance = OPENING_CLEARANCE;
  const frameInset = clearance + WINDOW_TRIM_FACE + clearance;
  const frameW = w - frameInset * 2;
  const frameH = h - frameInset * 2;
  const fx = u + frameInset;
  const fy = sill + frameInset;

  const glassW = Math.max(0, frameW - WINDOW_FRAME * 2);
  const glassH = Math.max(0, frameH - WINDOW_FRAME * 2);
  const tallEnough = w >= 900;

  const glass = (kind: string, centreX: number, width: number, z: number): OpeningPart => ({
    kind,
    shape: 'box',
    position: [centreX, sill + h / 2, z],
    size: [width, glassH, 10],
    color: GLASS_COLOR,
    finish: 'glass',
    opacity: 0.34,
  });

  if (tallEnough) {
    // Two panes, one behind the other: the offset is what a sliding window's meeting stile looks like.
    const paneW = Math.max(0, (glassW - WINDOW_MULLION) / 2);
    parts.push(
      glass('glass-left', fx + WINDOW_FRAME + paneW / 2, paneW, glassZ),
      glass('glass-right', fx + frameW - WINDOW_FRAME - paneW / 2, paneW, glassZ + WINDOW_PANE_OFFSET),
    );
  } else {
    parts.push(glass('glass', u + w / 2, glassW, glassZ));
  }

  parts.push(
    box('frame-left', [fx + WINDOW_FRAME / 2, sill + h / 2, frameZ], [WINDOW_FRAME, frameH, frameDepth], colors.window, 'trim'),
    box('frame-right', [fx + frameW - WINDOW_FRAME / 2, sill + h / 2, frameZ], [WINDOW_FRAME, frameH, frameDepth], colors.window, 'trim'),
    box('frame-head', [fx + frameW / 2, fy + frameH - WINDOW_FRAME / 2, frameZ], [frameW, WINDOW_FRAME, frameDepth], colors.window, 'trim'),
    box('frame-sill', [fx + frameW / 2, fy + WINDOW_FRAME / 2, frameZ], [frameW, WINDOW_FRAME, frameDepth], colors.window, 'trim'),
  );

  /*
   * A wide window also gets the two rails and the mullion. They sit **in front of** the glass, inside
   * the ring's depth, so they read as the sash's own members rather than as a frame round a frame.
   */
  if (tallEnough) {
    const sashHeight = Math.max(0, frameH - WINDOW_FRAME * 2);
    parts.push(
      box('window-rail-head', [fx + frameW / 2, fy + frameH - WINDOW_FRAME - WINDOW_RAIL / 2, railZ], [glassW, WINDOW_RAIL, 8], colors.window, 'trim'),
      box('window-rail-sill', [fx + frameW / 2, fy + WINDOW_FRAME + WINDOW_RAIL / 2, railZ], [glassW, WINDOW_RAIL, 8], colors.window, 'trim'),
      box('mullion', [u + w / 2, sill + h / 2, frameZ], [WINDOW_MULLION, sashHeight, frameDepth], colors.window, 'trim'),
    );
  }

  /*
   * The trim ring is the last thing pushed so a renderer that draws in order puts it in front of the
   * frame, and so does a reader of the part list.
   */
  const ringColour = WINDOW_TRIM_USES_FRAME_COLOUR ? colors.window : colors.barge;
  parts.push(...trimRing(u, sill, w, h, ringColour, WINDOW_TRIM_FACE, OPENING_TRIM_DEPTH));

  return parts;
}

/* ------------------------------------------------------------------ entry point */

/**
 * Every fitted part for one opening, in wall-local millimetres.
 *
 * A plain `opening` is a hole with nothing fitted into it, so the answer is empty — the wall is
 * cut and the 3D layer draws nothing in the gap. `u` is the hole's offset from the wall's left
 * corner, which `buildWallGeometries` has already clamped into the wall face.
 */
export function openingParts(opening: Opening, u: number, colors: ShedColors): OpeningPart[] {
  switch (opening.type) {
    case 'roller_door':
      return rollerDoorParts(opening, u, colors);
    case 'pa_door':
      return paDoorParts(opening, u, colors);
    case 'sliding_door':
      return slidingDoorParts(opening, u, colors);
    case 'window':
      return windowParts(opening, u, colors);
    case 'opening':
      return [];
  }
}
