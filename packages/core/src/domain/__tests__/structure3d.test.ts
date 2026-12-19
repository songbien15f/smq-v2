import { describe, expect, it } from 'vitest';
import { TEST_SHED } from '../defaults';
import type { DimensionedShed, Opening } from '../types';
import { buildWallGeometries, WALL_SHEET_DEPTH, WALL_SKIRT } from '../walls';
import { bayWidthsFor } from '../bays';
import {
  BARGE_DROP,
  BARGE_FACE,
  bargeParts,
  BASE_TRIM_HEIGHT,
  baseTrimParts,
  cornerTrimParts,
  DOWNPIPE_CORNER_CLEAR,
  DOWNPIPE_GAP,
  DOWNPIPE_INTO_GUTTER,
  DOWNPIPE_PVC_COLOR,
  DOWNPIPE_PVC_DIAMETER,
  DOWNPIPE_STEEL_DEPTH,
  DOWNPIPE_STEEL_WIDTH,
  EAVE_GABLE,
  EAVE_SIDE,
  FLASHING_THICK,
  FLASHING_GAP,
  roofUndersideY,
  endWallColumnParts,
  endWallColumnPositions,
  COLUMN_FLANGE,
  FRAME_GAP,
  FRAME_LINE,
  FRAME_SECTION,
  FRAME_Z_INSET,
  frameParts,
  rafterLines,
  PURLIN_DEPTH,
  PURLIN_CLEAR,
  gableEndParts,
  GUTTER_BACK_GAP,
  GUTTER_BACK_HEIGHT,
  GUTTER_FRONT_HEIGHT,
  GUTTER_HEIGHT,
  GUTTER_THICK,
  GUTTER_WIDTH,
  gutterParts,
  hasEndWalls,
  hasRidge,
  purlinAndGirtParts,
  purlinUnderside,
  RIDGE_CAP_WING,
  roofGeometry,
  roofParts,
  SHOW_BASE_TRIM,
  SLAB_COLOR,
  SLAB_THICK,
  slabParts,
  structureParts,
  wallHasCladding,
  wallGirtHeights,
} from '../structure3d';
import type { StructurePart } from '../structure3d';
import { previewFrameRows } from '../frameRowsPreview';
import { girtRows, purlinRows } from '../../lib/bom/optimise';

/**
 * The shell: roof, trim, gutters, gable ends and frame.
 *
 * The rule these tests defend is the one the 3D view is easiest to get wrong on: **draw only what
 * the quote includes**. Roof, ridge, barge, gutter, downpipe, columns, rafters, purlins and girts are
 * all always in the bill; the gable triangle is the one piece that is drawn but not yet priced, and
 * that is recorded as a deviation rather than hidden here.
 *
 * The **cladding trim** added 2026-11-25 — base, corners, ridge cap wings, barge — is drawn to match
 * the bill's pieces (ridge and barge are priced; base and corner are priced as corner flashing only),
 * and the client asked for it by name. Its own tests are at the bottom of this file.
 */

const shed = (patch: Partial<DimensionedShed> = {}): DimensionedShed => ({ ...TEST_SHED, ...patch });

/** An opening that reaches the floor, for the base-trim gaps. */
const door = (wall: Opening['wall'], offset: number, width: number): Opening => ({
  id: `d-${wall}-${offset}`,
  type: 'pa_door',
  width,
  height: 2040,
  sill: 0,
  wall,
  align: 'custom',
  offset,
  swing: 'outward',
  track: null,
  hinge: 'left',
});


/**
 * A part's extent along world x, y and z: its `size` turned by its `rotation` (three's `XYZ` order,
 * `Rx · Ry · Rz`). A section member (a top-hat girt, the eave Cee) carries its size in its own frame.
 */
const worldSize = (part: { size?: number[]; rotation?: number[] }): [number, number, number] => {
  const [w, h, d] = part.size ?? [0, 0, 0];
  const [a, b, c] = part.rotation ?? [0, 0, 0];
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  const m = [
    [cb * cc, -cb * sc, sb],
    [ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb],
    [sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb],
  ];
  const row = (r: number[]) => Math.abs(r[0]!) * w + Math.abs(r[1]!) * h + Math.abs(r[2]!) * d;
  return [row(m[0]!), row(m[1]!), row(m[2]!)];
};

describe('ridge', () => {
  it('gives a gable two slopes and a ridge cap', () => {
    const kinds = roofParts(shed(), roofGeometry(shed())).map((part) => part.kind);
    expect(kinds).toEqual(expect.arrayContaining(['roof-left', 'roof-right', 'ridge-cap']));
  });

  it('gives a skillion one slope and no ridge cap', () => {
    const skillion = shed({ structureType: 'skillion' });
    const kinds = roofParts(skillion, roofGeometry(skillion)).map((part) => part.kind);
    expect(kinds).toContain('roof-single');
    expect(kinds).not.toContain('ridge-cap');
  });

  it('makes the ridge cap two wings, each wide enough to read', () => {
    // It used to be a single 280 × 80 bar lying flat on the apex; a roll-top cap is a V of two legs.
    const caps = roofParts(shed(), roofGeometry(shed())).filter((part) => part.kind === 'ridge-cap');
    expect(caps).toHaveLength(2);
    for (const cap of caps) {
      expect(cap.size?.[0]).toBe(RIDGE_CAP_WING);
      expect(RIDGE_CAP_WING).toBeGreaterThanOrEqual(150);
      expect(RIDGE_CAP_WING).toBeLessThanOrEqual(200);
      expect(cap.color).toBe(shed().colors.barge);
    }
    // One wing each side of the apex, and each is rotated onto its own slope.
    const xs = caps.map((cap) => cap.position[0]);
    expect(Math.min(...xs)).toBeLessThan(shed().span / 2);
    expect(Math.max(...xs)).toBeGreaterThan(shed().span / 2);
    expect(caps[0]?.rotation?.[2]).toBeCloseTo(-(caps[1]?.rotation?.[2] ?? 0), 6);
  });

  it('agrees with the domain about which structures have a ridge', () => {
    expect(hasRidge(shed())).toBe(true);
    expect(hasRidge(shed({ structureType: 'skillion_carport' }))).toBe(false);
  });

  it('puts the ridge at wall height plus the pitch rise', () => {
    const roof = roofGeometry(shed({ span: 12000, height: 4200, roofPitchDeg: 15 }));
    // tan(15°) × 6000 ≈ 1607.7, so the ridge is about 5807.7 mm up.
    expect(roof.ridgeY).toBeCloseTo(4200 + Math.tan((15 * Math.PI) / 180) * 6000, 3);
  });
});

describe('barge flashing', () => {
  /*
   * Since 2026-12-11 (client CAD, spec R17) each barge is one 100 × 100 × 1 angle — one leg on the roof,
   * one hanging past its edge — drawn as an extruded `outline`. Its `size` is the section's box and its
   * length: [leg, leg, run].
   */
  it('runs four raking pieces on a gable, matching the bill', () => {
    // `docs/KNOWN-DEVIATIONS.md` row 58: four sloped pieces on a gable (`TopHatQuote.cs:1861`).
    // Since 19/12 a gable piece is drawn as its roof leg plus its hanging leg (`-drop`), mitred at
    // the apex: still one piece of the bill each.
    const all = bargeParts(shed(), roofGeometry(shed()));
    const parts = all.filter((part) => !part.kind.endsWith('-drop'));
    expect(parts).toHaveLength(4);
    expect(all).toHaveLength(8);
    for (const part of all) {
      expect(part.kind.startsWith('barge-'), part.kind).toBe(true);
      expect(part.outline?.length, part.kind).toBeGreaterThan(0);
      expect(part.color).toBe(shed().colors.barge);
    }
    for (const part of parts) {
      expect(part.size?.[0]).toBeCloseTo(BARGE_FACE - FLASHING_THICK, 6);
      expect(all.some((p) => p.kind === `${part.kind}-drop`), part.kind).toBe(true);
    }
  });

  it('hangs a face at least 100 mm deep, so the roof edge is not a floating sheet', () => {
    // The brief asks for a visible face of at least 100 mm: the cap alone left a 40 mm sheet in air.
    expect(BARGE_DROP).toBeGreaterThanOrEqual(100);
    expect(FLASHING_THICK).toBe(1);
  });

  it('runs two raking pieces plus one high-eave run on a skillion', () => {
    // Two raking ends (`SkillionBuildingQuote.cs:1414`) plus the high eave (`SubMaterial.cs:844-850`).
    const skillion = shed({ structureType: 'skillion' });
    const parts = bargeParts(skillion, roofGeometry(skillion));
    expect(parts.filter((part) => part.kind.startsWith('barge-raking-'))).toHaveLength(2);
    expect(parts.filter((part) => part.kind === 'barge-high-eave')).toHaveLength(1);
    expect(parts).toHaveLength(3);
  });

  it('sits just outside the roof edge, never on it', () => {
    const s = shed();
    for (const part of bargeParts(s, roofGeometry(s))) {
      const z = part.position[2];
      if (part.kind.endsWith('-drop')) {
        // The hanging leg is the plate outside the roof's end.
        if (part.kind.includes('-front')) expect(z).toBeLessThan(-EAVE_GABLE);
        else expect(z).toBeGreaterThan(s.length + EAVE_GABLE);
        continue;
      }
      // The section's box centre is inboard of the hanging leg, which is outside the roof edge.
      if (part.kind.endsWith('-front')) expect(z).toBeLessThan(BARGE_FACE);
      else expect(z).toBeGreaterThan(s.length - BARGE_FACE);
    }
  });

  it('ends where the roof sheet ends, not out at the gutter (feedback 4_DUY, 19/12)', () => {
    // The section's box reaches a little past its run; the run itself stops at the sheet's edge.
    const s = shed();
    const roof = roofGeometry(s);
    for (const part of bargeParts(s, roof).filter((p) => !p.kind.endsWith('-drop'))) {
      const half = ((part.size?.[2] ?? 0) / 2) * Math.cos(roof.slopeAngle);
      const low = part.kind.includes('-left-') ? part.position[0] - half : s.span - (part.position[0] + half);
      expect(low, part.kind).toBeGreaterThan(-EAVE_SIDE - BARGE_FACE);
      expect(low, part.kind).toBeLessThan(0);
    }
  });

  it('runs up to the apex, where the ridge cap laps over it', () => {
    const s = shed();
    const roof = roofGeometry(s);
    const leftBarge = bargeParts(s, roof).find((part) => part.kind === 'barge-left-front')!;
    // Half the run along the slope from its centre reaches the apex line (within the section's box).
    const a = roof.slopeAngle;
    const along = (leftBarge.size?.[2] ?? 0) / 2;
    expect(Math.abs(leftBarge.position[0] + along * Math.cos(a) - s.span / 2)).toBeLessThan(BARGE_FACE);
    // The cap is longer than the roof at each end, so it covers the barges' outer faces.
    const cap = roofParts(s, roof).find((part) => part.kind === 'ridge-cap')!;
    expect(cap.size?.[2]).toBeGreaterThan(roof.depth + 2 * FLASHING_THICK);
    expect(cap.size?.[1]).toBe(FLASHING_THICK);
  });
});

describe('base trim', () => {
  it("is off in the 3-D view by default, by the client's decision of 2026-11-30", () => {
    // Replaced by the concrete plinth (`slabParts`); the code is kept for a later decision.
    expect(SHOW_BASE_TRIM).toBe(false);
    expect(baseTrimParts(shed())).toEqual([]);
  });

  it('runs along all four walls of a closed shed', () => {
    const kinds = baseTrimParts(shed(), true).map((part) => part.kind);
    expect(kinds).toEqual(
      expect.arrayContaining(['base-trim-front', 'base-trim-back', 'base-trim-left', 'base-trim-right']),
    );
  });

  it('stands 75 mm high and a few millimetres proud of the sheeting', () => {
    const part = baseTrimParts(shed(), true).find((p) => p.kind === 'base-trim-front')!;
    expect(BASE_TRIM_HEIGHT).toBeGreaterThanOrEqual(50);
    expect(BASE_TRIM_HEIGHT).toBeLessThanOrEqual(75);
    expect(part.size?.[1]).toBe(BASE_TRIM_HEIGHT);
    // Its outer face is outside the sheet's outer face (`z = −WALL_SHEET_DEPTH`, the sheet stands
    // outside the slab since 11/12), and its back face inside it — a lap, not a gap.
    const z = part.position[2] + WALL_SHEET_DEPTH;
    const depth = part.size?.[2] ?? 0;
    expect(z - depth / 2).toBeLessThan(0);
    expect(z + depth / 2).toBeGreaterThan(0);
    expect(Math.abs(z - depth / 2)).toBeLessThanOrEqual(5);
    // At the sheet's foot, `WALL_SKIRT` below the slab's top.
    expect(part.position[1] - BASE_TRIM_HEIGHT / 2).toBeCloseTo(-WALL_SKIRT, 6);
  });

  it('is cut at every door that reaches the floor, and only there', () => {
    const s = shed({
      span: 6000,
      length: 6000,
      height: 3000,
      openings: [door('front', 1000, 3000)],
    });
    const front = baseTrimParts(s, true).filter((part) => part.kind === 'base-trim-front');
    // A 6 m wall with a 3 m door at 1 m leaves two runs: 1 m and 2 m.
    expect(front).toHaveLength(2);
    const spans = front.map((part) => part.size?.[0] ?? 0).sort((a, b) => a - b);
    expect(spans[0]).toBeCloseTo(1000, 0);
    expect(spans[1]).toBeCloseTo(2000, 0);
    // No run crosses the hole.
    for (const part of front) {
      const x = part.position[0];
      const half = (part.size?.[0] ?? 0) / 2;
      const overlaps = x + half > 1000 && x - half < 4000;
      expect(overlaps, `run ${x} ± ${half}`).toBe(false);
    }
  });

  it('leaves a wall with no cladding unclad: no trim at all', () => {
    const carport = shed({ structureType: 'gable_carport' });
    expect(baseTrimParts(carport, true)).toEqual([]);
    // And a wall opened by the building's own switch has none either.
    const openFront = shed({ endOpening: { left: true, right: false } });
    expect(wallHasCladding(openFront, 'front')).toBe(false);
    expect(baseTrimParts(openFront, true).some((part) => part.kind === 'base-trim-front')).toBe(false);
  });

  it('keeps a window off the floor from cutting the run', () => {
    const window: Opening = {
      id: 'w',
      type: 'window',
      width: 900,
      height: 900,
      sill: 900,
      wall: 'front',
      align: 'custom',
      offset: 2000,
      swing: null,
      track: null,
    };
    const front = baseTrimParts(shed({ openings: [window] }), true).filter((part) => part.kind === 'base-trim-front');
    expect(front).toHaveLength(1);
  });

  /*
   * Four walls, four chances to be wrong.
   *
   * The test above only ever put its door on the **front** wall, and the front wall is the one wall whose
   * transform is the identity. Three of the four walls are rotated or mirrored, so a run computed from
   * the wall-local `u` was right on the front and wrong on the other three — measured on 2026-11-25: a
   * PA door at `offset` 2 400 on the back wall has its hole at world x 2 780…3 600 while the trim was cut
   * at 2 400…3 220, which left a red 380 mm bar **under the door** and 380 mm of bare wall beside it.
   *
   * The world position is derived from `buildWallGeometries(...).transform` — the same data the renderer
   * uses to place the wall — rather than from a table of flips copied into the test. A copy would agree
   * with a wrong implementation as easily as with a right one.
   */
  describe('on every wall, not just the front one', () => {
    const SIDES: Opening['wall'][] = ['front', 'back', 'left', 'right'];
    // 6 × 6 m, a PA door at 2 400 which is 820 wide: off-centre on every wall, so a mirrored run cannot
    // accidentally land on the right place.
    const OFF_CENTRE = { offset: 2400, width: 820 };

    /** The wall's own local→world mapping, as a point on its sheeting plane. */
    const wallFrame = (side: Opening['wall']) => {
      const wall = buildWallGeometries(shed({ openings: [door(side, OFF_CENTRE.offset, OFF_CENTRE.width)] })).find(
        (w) => w.side === side,
      )!;
      const [px, , pz] = wall.transform.position;
      const t = wall.transform.rotationY;
      /*
       * `wallTransform` places the wall with `position` and `rotationY` and extrudes its shape from
       * local x = 0 along local +x, so a local point (u, y, 0) lands at
       * (px + u·cos t, y, pz − u·sin t). That is a rotation, not a case table: it holds for all four.
       */
      const toWorld = (u: number): [number, number] => [px + u * Math.cos(t), pz - u * Math.sin(t)];
      // Which world axis the wall runs along, read from the same rotation.
      const runsAlongX = Math.abs(Math.cos(t)) > 0.5;
      return { wall, toWorld, runsAlongX };
    };

    /**
     * A part's extent on one world axis, as drawn.
     *
     * A base trim part carries its wall's `rotationY` and its size in the wall's own axes, so its
     * footprint on `x`/`z` is the rotated projection — reading `size` straight would be the same
     * mistake the trim itself made.
     */
    const extentOn = (
      part: { position: number[]; size?: number[]; rotation?: number[] },
      axis: 'x' | 'z',
    ): [number, number] => {
      const [sx = 0, , sz = 0] = part.size ?? [];
      const t = part.rotation?.[1] ?? 0;
      const half =
        axis === 'x'
          ? (sx / 2) * Math.abs(Math.cos(t)) + (sz / 2) * Math.abs(Math.sin(t))
          : (sx / 2) * Math.abs(Math.sin(t)) + (sz / 2) * Math.abs(Math.cos(t));
      const p = axis === 'x' ? part.position[0] : part.position[2];
      return [p - half, p + half];
    };

    for (const side of SIDES) {
      it(`${side}: the run stops at the door's own edges`, () => {
        const { wall, toWorld, runsAlongX } = wallFrame(side);
        const axis = runsAlongX ? 'x' : 'z';
        const [hole] = wall.holes;
        const a = toWorld(hole!.u)[runsAlongX ? 0 : 1];
        const b = toWorld(hole!.u + hole!.width)[runsAlongX ? 0 : 1];
        const holeStart = Math.min(a, b);
        const holeEnd = Math.max(a, b);

        const runs = baseTrimParts(shed({ openings: [door(side, OFF_CENTRE.offset, OFF_CENTRE.width)] }), true)
          .filter((part) => part.kind === `base-trim-${side}`)
          .map((part) => extentOn(part, axis));
        // A door in the middle of the wall leaves a run on each side of it.
        expect(runs, `${side} runs`).toHaveLength(2);

        runs.sort((m, n) => m[0] - n[0]);
        const [before, after] = runs as [[number, number], [number, number]];

        // 1. Nothing is drawn across the opening.
        expect(before[1], `${side} run ends before the hole starts`).toBeLessThanOrEqual(holeStart + 1e-6);
        expect(after[0], `${side} second run starts after the hole ends`).toBeGreaterThanOrEqual(holeEnd - 1e-6);

        // 2. Neither is it held back: each end sits on its edge of the hole, within 1 mm.
        expect(Math.abs(holeStart - before[1]), `${side} left end vs hole`).toBeLessThanOrEqual(1);
        expect(Math.abs(after[0] - holeEnd), `${side} right end vs hole`).toBeLessThanOrEqual(1);
      });
    }
  });
});

describe('corner trim', () => {
  it('puts one angle on each of the four corners of a closed shed', () => {
    // Since 2026-12-11 (client CAD) a corner is one folded 100 × 100 × 1 angle, not two flat legs.
    const parts = cornerTrimParts(shed());
    expect(parts).toHaveLength(4);
    for (const part of parts) expect(part.outline?.length, part.kind).toBeGreaterThan(0);
    const corners = new Set(parts.map((part) => part.kind.replace(/-[xz]$/, '')));
    expect(corners.size).toBe(4);
  });

  it('gives a carport none: it has no walls to join', () => {
    expect(cornerTrimParts(shed({ structureType: 'gable_carport' }))).toEqual([]);
  });

  it('skips a corner with no wall on one side', () => {
    /*
     * An open **front end** removes the whole front wall, so **both** front corners go with it: a
     * corner needs two walls to join, and a corner with the front open has one. Two corners remain,
     * at the back. (An open long wall would remove its own two corners instead.)
     */
    const parts = cornerTrimParts(shed({ endOpening: { left: true, right: false } }));
    const corners = new Set(parts.map((part) => part.kind.replace(/-[xz]$/, '')));
    expect(corners.size).toBe(2);
    expect([...corners].some((kind) => kind.includes('front'))).toBe(false);
    expect([...corners].every((kind) => kind.includes('back'))).toBe(true);
  });

  it("runs from the sheet's foot to the eave, in the trim colour", () => {
    const s = shed();
    for (const part of cornerTrimParts(s)) {
      expect(part.color).toBe(s.colors.barge);
      // A vertical member: its run is size[2], along world y. The sheet laps 50 below the slab's top.
      expect(part.position[1] - (part.size?.[2] ?? 0) / 2).toBeCloseTo(-WALL_SKIRT, 0);
      // …and stops just under the roof sheet's underside, never through it (4_DUY 8 ý 3, 19/12).
      const top = part.position[1] + (part.size?.[2] ?? 0) / 2;
      expect(top).toBeLessThan(s.height);
      expect(top).toBeLessThanOrEqual(roofUndersideY(s, part.position[0]) - FLASHING_GAP + 1e-6);
      expect(top).toBeGreaterThan(s.height - 60);
    }
  });
});

describe('cladding trim colours — one trim colour', () => {
  it('paints every trim piece in colors.barge and leaves gutter/downpipe alone', () => {
    const s = shed();
    const parts = structureParts(s, { showRoof: true, frameRows: null });
    const trim = parts.filter((part) => /^(base-trim|corner-trim|barge|ridge-cap)/.test(part.kind));
    expect(trim.length).toBeGreaterThan(8);
    expect(trim.every((part) => part.color === s.colors.barge)).toBe(true);
    // The gutter keeps its own role, which may differ from barge.
    const gutters = parts.filter((part) => part.kind.startsWith('gutter-'));
    expect(gutters.every((part) => part.color === s.colors.gutter)).toBe(true);
  });
});

describe('gable ends', () => {
  it('closes both ends of a building with end walls', () => {
    const s = shed();
    const roof = roofGeometry(s);
    expect(gableEndParts(s, roof, 'front')).toHaveLength(1);
    expect(gableEndParts(s, roof, 'back')).toHaveLength(1);
  });

  it('closes nothing on a carport, which has no end walls', () => {
    const carport = shed({ structureType: 'gable_carport' });
    expect(hasEndWalls(carport)).toBe(false);
    expect(gableEndParts(carport, roofGeometry(carport), 'front')).toEqual([]);
  });

  it('describes the triangle rather than making a renderer guess it', () => {
    const s = shed();
    const [end] = gableEndParts(s, roofGeometry(s), 'front');
    expect(end?.triangle).toEqual({ base: s.span, rise: roofGeometry(s).ridgeY - s.height });
  });

  it('leaves an end alone when the customer already bought a gable infill there', () => {
    // The option is a real object with its own geometry; drawing the automatic triangle too would
    // put two surfaces in the same place, and the joint shows as flicker.
    const withInfill = shed({
      options: [{ id: 'gi-1', kind: 'gable_infill', end: 'front' }],
    });
    const roof = roofGeometry(withInfill);
    expect(gableEndParts(withInfill, roof, 'front')).toEqual([]);
    expect(gableEndParts(withInfill, roof, 'back')).toHaveLength(1);
  });
});

describe('gutters', () => {
  const guttersOf = <T extends { kind: string }>(parts: T[]): T[] =>
    parts.filter((part) => /^gutter-(left|right)$/.test(part.kind));
  const pipesOf = <T extends { kind: string }>(parts: T[]): T[] =>
    parts.filter((part) => part.kind.startsWith('downpipe-'));

  it("draws the client's 150 channel (front 150, back 100, 1 mm) under each eave, closed at both ends", () => {
    const s = shed();
    const parts = gutterParts(s, roofGeometry(s));
    const gutters = guttersOf(parts);
    expect(gutters).toHaveLength(2);
    expect(GUTTER_WIDTH).toBe(150);
    expect(GUTTER_FRONT_HEIGHT).toBe(150);
    expect(GUTTER_BACK_HEIGHT).toBe(100);
    expect(GUTTER_THICK).toBe(1);
    // Two stop ends per side, each one sheet thick.
    const caps = parts.filter((part) => part.kind.startsWith('gutter-end-'));
    expect(caps).toHaveLength(4);
    for (const cap of caps) expect(cap.size?.[2]).toBeCloseTo(GUTTER_THICK, 6);
    for (const gutter of gutters) {
      // An open channel (a folded plate's outline), not a solid box.
      expect(gutter.outline?.length).toBe(8);
      expect(gutter.size?.[0]).toBeCloseTo(GUTTER_WIDTH, 6);
      expect(gutter.size?.[1]).toBeCloseTo(GUTTER_HEIGHT, 6);
      // Its back face hugs the sheeting's outer face, 2 mm off it — never on it. That face is
      // `WALL_SHEET_DEPTH` outside the wall line (the sheet stands outside the slab, 11/12).
      const face = gutter.position[0] < 0 ? -WALL_SHEET_DEPTH : s.span + WALL_SHEET_DEPTH;
      const back = Math.abs(gutter.position[0] - face) - GUTTER_WIDTH / 2;
      expect(Math.abs(back - GUTTER_BACK_GAP)).toBeLessThanOrEqual(0.001);
      // It runs the roof's length, which ends at the barge's outer faces.
      expect(gutter.size?.[2]).toBeCloseTo(s.length + EAVE_GABLE * 2, 6);
    }
  });

  it('sits just under the roof plane, not under the wall top by a random amount', () => {
    const s = shed();
    const roof = roofGeometry(s);
    const gutter = guttersOf(gutterParts(s, roof))[0]!;
    const bottom = gutter.position[1] - GUTTER_HEIGHT / 2;
    const backTop = bottom + GUTTER_BACK_HEIGHT;
    /*
     * The roof's underside over the back face's outer skin, less the 2 mm gap. Measured there because
     * the roof slopes down away from the wall, so that is the lower edge of the back face.
     */
    const pitch = (s.roofPitchDeg * Math.PI) / 180;
    const back = WALL_SHEET_DEPTH + GUTTER_BACK_GAP + GUTTER_THICK;
    const roofUnderside = s.height - Math.tan(pitch) * back - 40 / (2 * Math.cos(pitch));
    expect(backTop).toBeCloseTo(roofUnderside - 2, 3);
    // The roof's edge falls inside the channel, below the outer face's top: the water lands in it.
    const edgeUnderside = s.height - Math.tan(pitch) * EAVE_SIDE - 40 / (2 * Math.cos(pitch));
    expect(edgeUnderside).toBeGreaterThan(bottom);
    expect(edgeUnderside).toBeLessThan(bottom + GUTTER_FRONT_HEIGHT);
  });

  it('drops a straight pipe at each end of each side, with no elbow and no shoe', () => {
    const s = shed();
    const parts = gutterParts(s, roofGeometry(s));
    const pipes = pipesOf(parts);
    expect(pipes).toHaveLength(4);
    for (const pipe of pipes) {
      // Straight down: an unrotated cylinder's axis is `y`, and nothing may lean it.
      expect(pipe.rotation ?? [0, 0, 0]).toEqual([0, 0, 0]);
      expect(parts.some((part) => part.kind.includes('offset') || part.kind.includes('shoe'))).toBe(false);
    }
  });

  it('pins the pipe to the wall, its mouth inside the gutter and its foot on the slab', () => {
    const s = shed();
    const parts = gutterParts(s, roofGeometry(s));
    const gutter = guttersOf(parts)[0]!;
    const gutterBottom = gutter.position[1] - GUTTER_HEIGHT / 2;
    for (const pipe of pipesOf(parts)) {
      const bottom = pipe.position[1] - (pipe.height ?? 0) / 2;
      const top = pipe.position[1] + (pipe.height ?? 0) / 2;
      // The foot is the top of the slab, and nothing of a pipe reaches below it.
      expect(bottom).toBeCloseTo(0, 6);
      expect(top).toBeGreaterThanOrEqual(gutterBottom + DOWNPIPE_INTO_GUTTER);
      // Back face `DOWNPIPE_GAP` off the sheeting, centre inside the gutter's width.
      const [x] = pipe.position;
      const face = pipe.kind.includes('-left-') ? -WALL_SHEET_DEPTH : s.span + WALL_SHEET_DEPTH;
      const half = pipe.radius ?? (pipe.size?.[0] ?? 0) / 2; // x is the depth out from the wall
      const gap = Math.abs(x - face) - half;
      expect(Math.abs(gap - DOWNPIPE_GAP), pipe.kind).toBeLessThanOrEqual(0.001);
      expect(Math.abs(x - face)).toBeGreaterThan(GUTTER_BACK_GAP);
      expect(Math.abs(x - face)).toBeLessThan(GUTTER_BACK_GAP + GUTTER_WIDTH);
    }
  });

  it("draws a steel pipe as the book's 100x75 box, its 100 face flat on the wall, in the downpipe colour", () => {
    const steel = shed({ downpipeType: 'STEEL' });
    const pipes = pipesOf(gutterParts(steel, roofGeometry(steel)));
    expect(pipes).toHaveLength(4);
    for (const pipe of pipes) {
      expect(pipe.shape).toBe('box');
      // x is out from the wall, z along it.
      expect(pipe.size?.[0]).toBe(DOWNPIPE_STEEL_DEPTH);
      expect(pipe.size?.[2]).toBe(DOWNPIPE_STEEL_WIDTH);
      expect(pipe.color).toBe(steel.colors.downpipe);
    }
  });

  it('draws PVC as a white Ø100 round pipe by default, whatever downpipe colour was picked', () => {
    const s = shed({ colors: { ...shed().colors, downpipe: '#123456' } });
    const pipes = pipesOf(gutterParts(s, roofGeometry(s)));
    for (const pipe of pipes) {
      expect(pipe.shape).toBe('cylinder');
      expect((pipe.radius ?? 0) * 2).toBe(DOWNPIPE_PVC_DIAMETER);
      expect(DOWNPIPE_PVC_DIAMETER).toBe(100);
      expect(pipe.color).toBe(DOWNPIPE_PVC_COLOR);
    }
  });

  it("stands each pipe with its near edge 100 from the end wall's outer face, for PVC and steel alike", () => {
    for (const downpipeType of ['', 'STEEL']) {
      const s = shed({ downpipeType });
      for (const pipe of pipesOf(gutterParts(s, roofGeometry(s)))) {
        const z = pipe.position[2];
        const halfAlong = pipe.radius ?? (pipe.size?.[2] ?? 0) / 2;
        // The end wall's sheet stands `WALL_SHEET_DEPTH` outside the wall line.
        const nearEdge = Math.min(z - halfAlong, s.length - (z + halfAlong)) + WALL_SHEET_DEPTH;
        expect(nearEdge, pipe.kind).toBeCloseTo(DOWNPIPE_CORNER_CLEAR, 6);
      }
    }
  });

  it('attaches a carport downpipe to the column, because a carport has no wall', () => {
    const carport = shed({ structureType: 'gable_carport' });
    const parts = gutterParts(carport, roofGeometry(carport));
    expect(pipesOf(parts)).toHaveLength(4);
    for (const pipe of pipesOf(parts)) {
      const [x] = pipe.position;
      // A carport has no sheet: the pipe is fixed off the wall line, the girts' outer face.
      const columnFace = pipe.kind.includes('-left-') ? 0 : carport.span;
      const gap = Math.abs(x - columnFace) - (pipe.radius ?? 0);
      expect(Math.abs(gap - DOWNPIPE_GAP), pipe.kind).toBeLessThanOrEqual(0.001);
    }
  });
});

describe('slab', () => {
  it('is exactly the building, with its 100 mm side showing above the ground', () => {
    /*
     * The client's 02/12 correction: the slab is **not** 100 mm wider than the house. Its outer face
     * is the sheeting's outer face, its top is the floor (`y = 0`), and the 100 mm its own thickness
     * stands proud of the ground plane is what reads as the grey base in ref-1.
     */
    const s = shed();
    const [slab] = slabParts(s);
    expect(slab?.kind).toBe('slab');
    expect(slab?.size).toEqual([s.span, SLAB_THICK, s.length]);
    expect((slab?.position[1] ?? 0) + SLAB_THICK / 2).toBeCloseTo(0, 6);
    expect((slab?.position[1] ?? 0) - SLAB_THICK / 2).toBeCloseTo(-SLAB_THICK, 6);
    expect(slab?.color).toBe(SLAB_COLOR);
  });

  it('is drawn with the shell, roof on or off', () => {
    const withRoof = structureParts(shed(), { showRoof: true, frameRows: null }).map((part) => part.kind);
    const without = structureParts(shed(), { showRoof: false, frameRows: null }).map((part) => part.kind);
    expect(withRoof).toContain('slab');
    expect(without).toContain('slab');
  });
});

describe('frame', () => {
  it('stands a column pair at every bay grid line', () => {
    const s = shed({ bays: 4 });
    const parts = frameParts(s, roofGeometry(s));
    // bays + 1 grid lines, two columns each.
    expect(parts.filter((part) => part.kind === 'column')).toHaveLength((4 + 1) * 2);
  });

  it('keeps the columns inside the sheeting line', () => {
    const s = shed();
    const parts = frameParts(s, roofGeometry(s)).filter((part) => part.kind === 'column');
    for (const column of parts) {
      expect(column.position[0]).toBeGreaterThan(0);
      expect(column.position[0]).toBeLessThan(s.span);
    }
  });

  it('starts every vertical member behind the cladding, never on its plane', () => {
    /*
     * The flicker a person reported as "chớp chớp" was a z-fight: a column whose outer face landed
     * on `x = 0` — the cladding's own outer face — and a base plate that poked 75 mm out through the
     * wall. Two coplanar surfaces rasterise at the same depth, so the GPU picks one per pixel per
     * frame and the wall shimmers.
     *
     * Members in the wall plane (columns, base plates, girts) must therefore start at least one
     * cladding thickness in. Rafters are excluded on purpose: they run from the ridge out past the
     * eave, so they legitimately cross the wall plane above it and never lie *in* it.
     */
    const s = shed();
    const layout = { purlinRows: 4, purlinSpanMm: 900, girtRows: 3, girtSpanMm: 1200 };
    const inWallPlane = new Set(['column', 'base-plate', 'girt-side', 'girt-end']);
    const steel = [
      ...frameParts(s, roofGeometry(s)),
      ...purlinAndGirtParts(s, layout),
    ].filter((part) => part.shape === 'box' && inWallPlane.has(part.kind));

    for (const part of steel) {
      const [width, , depth] = worldSize(part);
      const [x, , z] = part.position;
      const nearX = x - width / 2;
      const farX = x + width / 2;
      const nearZ = z - depth / 2;
      const farZ = z + depth / 2;
      expect(nearX).toBeGreaterThan(0.5);
      expect(farX).toBeLessThan(s.span - 0.5);
      expect(nearZ).toBeGreaterThan(0.5);
      expect(farZ).toBeLessThan(s.length - 0.5);
    }
  });

  it('leaves nothing standing proud of the outside face', () => {
    /*
     * A base plate wider than its column poked 75 mm through the cladding, which read as a bracket
     * floating on the wall. The same was true of the portal rafter: it was drawn for the **roof sheet**,
     * which runs out over the eave, so its lower end stood ~315 mm outside the wall as a grey tab under
     * the gutter (measured 2026-11-24 on a 6 m span). It is no longer excluded here.
     *
     * The eave overhang itself is the roof sheet's business: `roof-left`/`roof-right` are still not
     * "steel inside the walls" and stay out of this list. So is the flashing, which is *meant* to be a
     * few millimetres outside the sheeting, and the barge/ridge trim, which belongs to the roof.
     */
    const s = shed();
    const overEave = new Set([
      'purlin',
      'roof-left',
      'roof-right',
      'roof-single',
      'ridge-cap',
    ]);
    const isFlashing = (kind: string) => /^(base-trim|corner-trim|barge)/.test(kind);
    const parts = [
      ...frameParts(s, roofGeometry(s)),
      ...purlinAndGirtParts(s, { purlinRows: 4, purlinSpanMm: 900, girtRows: 3, girtSpanMm: 1200 }),
    ].filter((part) => part.shape === 'box' && !overEave.has(part.kind) && !isFlashing(part.kind));
    for (const part of parts) {
      const [width, height, depth] = part.size ?? [0, 0, 0];
      const [x] = part.position;
      /*
       * A rotated box projects onto x by half of each of its sides times the matching entry of the
       * rotation matrix. The old version only knew a rotation about z, which was enough while every
       * member was flat; a knee brace lies in the portal plane and carries its own x/y tilt
       * (`braceBar`), so the projection is taken from the real matrix: three composes `XYZ` as
       * `Rx · Ry · Rz`, whose first row is `[cβcγ, −cβsγ, sβ]`.
       */
      const [rx, ry, rz] = part.rotation ?? [0, 0, 0];
      const halfX =
        (Math.abs(Math.cos(ry) * Math.cos(rz)) * width +
          Math.abs(-Math.cos(ry) * Math.sin(rz)) * height +
          Math.abs(Math.sin(ry)) * depth) /
        2;
      const [, y] = part.position;
      expect(x - halfX, `${part.kind} near edge`).toBeGreaterThan(-0.5);
      expect(x + halfX, `${part.kind} far edge`).toBeLessThan(s.span + 0.5);
      expect(Number.isFinite(y)).toBe(true);
    }
  });

  it('meets the two gable rafters at the ridge, inside the walls', () => {
    const s = shed();
    const roof = roofGeometry(s);
    const rafters = frameParts(s, roof).filter((p) => p.kind === 'rafter-left' || p.kind === 'rafter-right');
    // One pair at every bay line: the same count as the column pairs the frame draws.
    const columns = frameParts(s, roof).filter((p) => p.kind === 'column');
    expect(rafters).toHaveLength(columns.length);

    const lines = rafterLines(s, roof);
    /** An outline's corners in world XY. */
    const world = (p: (typeof rafters)[number]) =>
      (p.outline ?? []).map(([x, y]) => [x + p.position[0], y + p.position[1]] as const);
    const near = (a: number, b: number) => Math.abs(a - b) <= 0.5;

    for (const p of rafters) {
      const points = world(p);
      expect(points, `${p.kind} outline`).toHaveLength(4);
      // The ridge end is plumb-cut on the centre line: both of its corners stand on x = span / 2.
      expect(points.filter(([x]) => near(x, s.span / 2)), `${p.kind} ridge cut`).toHaveLength(2);
      // The outer end is plumb-cut on the frame line, flush with the column's outer face.
      const foot = p.kind === 'rafter-left' ? FRAME_LINE : s.span - FRAME_LINE;
      expect(points.filter(([x]) => near(x, foot)), `${p.kind} foot cut`).toHaveLength(2);
    }

    for (const column of columns) {
      const points = world(column);
      const tops = points.filter(([, y]) => y > 1);
      expect(tops.length, 'column top corners').toBeGreaterThanOrEqual(2);
      // The column's top is cut to the rafter's underside at the same x.
      for (const [x, y] of tops) expect(near(y, lines.underside(x)), `column top at ${x}`).toBe(true);

      // The rafter does not sink into the column: its lower outer corner is not below the column's top.
      const left = column.position[0] < s.span / 2;
      const outerX = left ? FRAME_LINE : s.span - FRAME_LINE;
      const rafter = rafters.find(
        // The web stands half a flange off the frame's line (spec R3), so match by the nearest rafter.
        (r) =>
          r.kind === (left ? 'rafter-left' : 'rafter-right') &&
          Math.abs(r.position[2] - column.position[2]) <= COLUMN_FLANGE / 2,
      );
      expect(rafter, 'rafter over column').toBeDefined();
      const rafterLow = Math.min(...world(rafter!).filter(([x]) => near(x, outerX)).map(([, y]) => y));
      const columnTop = Math.max(...tops.filter(([x]) => near(x, outerX)).map(([, y]) => y));
      expect(rafterLow).toBeGreaterThanOrEqual(columnTop - 0.5);
    }
  });

  it('draws no purlin until an evaluation says where the rows go', () => {
    // Purlin spacing comes from the price book's span table, which the client does not have.
    // Drawing a guessed row would be a drawing of a building nobody priced.
    expect(purlinAndGirtParts(shed(), null)).toEqual([]);
  });

  it('draws two purlin runs per row on a gable: one on each slope', () => {
    const s = shed();
    const parts = purlinAndGirtParts(s, { purlinRows: 4, purlinSpanMm: 900, girtRows: 3, girtSpanMm: 1200 });
    // Four rows, the eave row now the eave Cee (R16), the ridge row two purlins 150 off the apex: 2 + 2 + 2.
    expect(parts.filter((part) => part.kind === 'purlin')).toHaveLength(6);
    expect(parts.filter((part) => part.kind.startsWith('eave-cee-'))).toHaveLength(2);
  });

  it('keeps the purlins under the roof plane and stepping up with the pitch', () => {
    const s = shed();
    const roof = roofGeometry(s);
    const eaveY = s.height - roof.eaveDrop;
    const purlins = purlinAndGirtParts(s, {
      purlinRows: 3,
      purlinSpanMm: 900,
      girtRows: 0,
      girtSpanMm: 1200,
    }).filter((part) => part.kind === 'purlin');
    for (const purlin of purlins) {
      expect(purlin.position[1]).toBeLessThan(roof.ridgeY);
      expect(purlin.position[1]).toBeGreaterThan(eaveY - 200);
    }
    // The eave row is lower than the ridge row: they follow the pitch, not a flat ceiling.
    expect(purlins[0]?.position[1]).toBeLessThan(purlins[purlins.length - 1]?.position[1] ?? 0);
  });

  it('gives a girt row one run per wall face', () => {
    const parts = purlinAndGirtParts(shed(), {
      purlinRows: 0,
      purlinSpanMm: 900,
      girtRows: 2,
      girtSpanMm: 1200,
    });
    // 4 200 high: rows at 200, 2 100 and 3 300 (client rule 14/12), one run each per side wall.
    const heights = (kind: string) =>
      [...new Set(parts.filter((part) => part.kind === kind).map((part) => Math.round(part.position[1])))].sort(
        (a, b) => a - b,
      );
    expect(parts.filter((part) => part.kind === 'girt-side')).toHaveLength(6);
    expect(heights('girt-side')).toEqual([200, 2100, 3300]);
    expect(heights('girt-end')).toEqual([200, 2100, 3300]);
  });

  it('spaces wall girts 200, 2 100, then every 1 200, under the limit', () => {
    expect(wallGirtHeights(2400)).toEqual([200, 2100]);
    expect(wallGirtHeights(2000)).toEqual([200]);
    expect(wallGirtHeights(6000)).toEqual([200, 2100, 3300, 4500, 5700]);
    expect(wallGirtHeights(5749)).toEqual([200, 2100, 3300, 4500]);
  });

  it('draws the ridge row as two purlins 150 from the apex along the slope', () => {
    const s = shed();
    const purlins = purlinAndGirtParts(s, { purlinRows: 3, purlinSpanMm: 900, girtRows: 0, girtSpanMm: 1200 }).filter(
      (part) => part.kind === 'purlin',
    );
    const pitch = (s.roofPitchDeg * Math.PI) / 180;
    const dx = 150 * Math.cos(pitch);
    // A purlin leans with its slope (4_DUY item 10), so its centre sits half its depth up the normal
    // from the foot on the rafter: back that out to get the row's plan x.
    const lean = (PURLIN_DEPTH / 2) * Math.sin(pitch);
    const xs = purlins.map((p) => Math.round(p.position[0] + (p.position[0] < s.span / 2 ? lean : -lean)));
    const near = (x: number) => xs.some((v) => Math.abs(v - x) <= 1);
    expect(near(s.span / 2 - dx)).toBe(true);
    expect(near(s.span / 2 + dx)).toBe(true);
    expect(near(s.span / 2)).toBe(false);
  });
});

describe('frame line — the 100 mm gap', () => {
  const s = shed();

  it('sets every column back 100 mm from the slab edge', () => {
    // `FRAME_GAP` is measured from the wall line — the slab's edge, the sheet's inner face (11/12).
    const columns = frameParts(s, roofGeometry(s)).filter((part) => part.kind === 'column');
    expect(columns.length).toBeGreaterThan(0);
    for (const column of columns) {
      const [x, , z] = column.position;
      const half = (column.size?.[0] ?? 0) / 2;
      const halfZ = (column.size?.[2] ?? 0) / 2;
      // The gap from the slab's edge (x/z = 0) to the column's outer face must be 100.
      const sideGap = Math.min(
        Math.abs((x - half) - FRAME_LINE),
        Math.abs(s.span - (x + half) - FRAME_LINE),
      );
      const endGap = Math.min(
        Math.abs((z - halfZ) - FRAME_LINE),
        Math.abs(s.length - (z + halfZ) - FRAME_LINE),
      );
      expect(Math.min(sideGap, endGap), `column at ${x},${z}`).toBeLessThanOrEqual(1);
      expect(FRAME_GAP).toBe(100);
      expect(FRAME_LINE).toBe(100);
    }
  });

  it('keeps the purlins and girts on the frame line too', () => {
    const roof = roofGeometry(s);
    const parts = purlinAndGirtParts(s, { purlinRows: 3, purlinSpanMm: 900, girtRows: 2, girtSpanMm: 1200 });
    const purlins = parts.filter((part) => part.kind === 'purlin');
    expect(purlins.length).toBeGreaterThan(0);
    for (const purlin of purlins) {
      const x = purlin.position[0];
      // The outermost row sits on the frame line, never in the cladding.
      expect(Math.min(x, s.span - x)).toBeGreaterThanOrEqual(FRAME_LINE - 1);
    }
    const girts = parts.filter((part) => part.kind === 'girt-side');
    for (const girt of girts) {
      const x = girt.position[0];
      // In the gap between the cladding and the column's outer face (04/12), not inside the column.
      expect(Math.abs(Math.min(x, s.span - x) - (FRAME_LINE - FRAME_GAP / 2))).toBeLessThanOrEqual(1);
    }
    void roof;
  });
});

describe('knee brace and gusset', () => {
  const s = shed();

  it('draws two straps per portal frame when the design has knee braces', () => {
    const parts = frameParts(s, roofGeometry(s), { kneeBrace: true });
    const braces = parts.filter((part) => part.kind === 'knee-brace');
    // One pair per portal frame, and a frame at every bay grid line.
    const bayLines = bayWidthsFor(s).length + 1;
    expect(braces).toHaveLength(bayLines * 2);
    expect(parts.filter((part) => part.kind.startsWith('gusset-'))).toHaveLength(0);
  });

  it('draws neither a strap nor a bracket when it has none (spec R15)', () => {
    const parts = frameParts(s, roofGeometry(s), { kneeBrace: false });
    expect(parts.filter((part) => part.kind === 'knee-brace')).toHaveLength(0);
    expect(parts.filter((part) => part.kind.startsWith('gusset-'))).toHaveLength(0);
  });

  it('assumes braces when the caller says nothing, as the BOM does', () => {
    const parts = frameParts(s, roofGeometry(s));
    expect(parts.filter((part) => part.kind === 'knee-brace').length).toBeGreaterThan(0);
  });

  it('shortens the strap rather than running through the floor', () => {
    const low = shed({ height: 2200 });
    for (const brace of frameParts(low, roofGeometry(low), { kneeBrace: true }).filter(
      (part) => part.kind === 'knee-brace',
    )) {
      const halfLength = (brace.size?.[0] ?? 0) / 2;
      expect(halfLength).toBeGreaterThan(0);
      // Nothing below the slab.
      expect(brace.position[1] - (brace.size?.[1] ?? 0) / 2).toBeGreaterThanOrEqual(-1);
    }
  });

  /*
   * 06/12: on a gable end the end frame's strap ran across a roller door standing near the corner
   * column. That frame gets the bracket instead, on that side only; the BOM is unchanged.
   */
  it('leaves the strap out where it would cross a gable-end door, with no bracket in its place', () => {
    const roller = (wall: Opening['wall'], offset: number): Opening => ({
      ...door(wall, offset, 2400),
      type: 'roller_door',
      height: 2100,
    });
    const frames = bayWidthsFor(s).length + 1;
    // 3000 mm walls: the strap's foot (3000 − 1768) is well below a 2100 door's head.
    const count = (doors: Opening[], height = 3000) => {
      const design = shed({ openings: doors, height });
      const parts = frameParts(design, roofGeometry(design), { kneeBrace: true });
      return {
        braces: parts.filter((part) => part.kind === 'knee-brace').length,
        gussets: parts.filter((part) => part.kind.startsWith('gusset-')).map((part) => part.kind),
      };
    };
    // Front door against the left corner, back door against its own left corner (the model right).
    const front = count([roller('front', 200)]);
    expect(front.braces).toBe(frames * 2 - 1);
    expect(front.gussets).toHaveLength(0);
    const back = count([roller('back', 200)]);
    expect(back.braces).toBe(frames * 2 - 1);
    expect(back.gussets).toHaveLength(0);
    // A centred door clears both straps.
    const centred = count([roller('front', (s.span - 2400) / 2)]);
    expect(centred.braces).toBe(frames * 2);
    // On 4200 mm walls the strap's foot (2432) clears the door head plus its frame, so it stays.
    expect(count([roller('front', 200)], 4200).braces).toBe(frames * 2);
  });
});

describe('end-wall columns (mullions)', () => {
  /** A C column's webs: one part per column, the plate the flanges hang from. */
  const webs = <T extends { kind: string }>(parts: T[]): T[] =>
    parts.filter((part) => !part.kind.includes('-flange-'));

  it('places them where the BOM count says', () => {
    const s = shed({ span: 9000, length: 6000 });
    // `infillPositions`: step = (span − 2 × decrement) / (count + 1), measured in from each corner.
    const mullions = endWallColumnPositions(s, { count: 2, decrement: 100 });
    expect(mullions).toEqual([3033, 5967]);
    const all = endWallColumnParts(s, mullions);
    // Two ends, two columns each, each a C of three plates (spec R3).
    expect(all).toHaveLength(12);
    const parts = webs(all);
    expect(parts).toHaveLength(4);
    for (const part of parts) {
      expect(part.kind.startsWith('infill-column-')).toBe(true);
      expect(part.position[1] - (part.size?.[1] ?? 0) / 2).toBeCloseTo(0, 6);
      // On the frame line, like every other column.
      const z = part.position[2];
      const halfZ = (part.size?.[2] ?? 0) / 2;
      const gap = Math.min(Math.abs(z - halfZ - FRAME_LINE), Math.abs(s.length - (z + halfZ) - FRAME_LINE));
      expect(gap).toBeLessThanOrEqual(0.001);
    }
  });

  it('falls back to one column per 4 m of span when the caller has no schedule', () => {
    // The client's temporary rule of 02/12, and the only place it is used.
    expect(endWallColumnPositions(shed({ span: 3000 }), null)).toEqual([]);
    expect(endWallColumnPositions(shed({ span: 6000 }), null)).toHaveLength(1);
    expect(endWallColumnPositions(shed({ span: 9000 }), null)).toHaveLength(2);
    expect(endWallColumnPositions(shed({ span: 12000 }), null)).toHaveLength(2);
  });

  /** The bottom of a column part, mm. */
  const bottomOf = (part: { position: number[]; size?: number[] }) =>
    part.position[1] - (part.size?.[1] ?? 0) / 2;

  it('leaves a column standing when a door is moved onto it no longer: it is cut above the head', () => {
    /*
     * The client's defect of 02/12: a 3 000 mm roller door at offset 1 500 puts the column at x = 3 000
     * in the middle of the opening. Nothing stands in a doorway, so the column is drawn only from the
     * door's head to the rafter.
     */
    const s = shed({
      span: 9000,
      length: 6000,
      bayWidths: [3000, 3000],
      bays: 2,
      openings: [{ ...door('front', 1500, 3000), type: 'roller_door', height: 2100 }],
    });
    const parts = webs(endWallColumnParts(s, [3000, 6000]));
    const front = parts.filter((part) => part.kind.includes('-front-'));
    const back = parts.filter((part) => part.kind.includes('-back-'));
    const middle = front.find((part) => part.kind.startsWith('infill-column-front-3000'));
    expect(middle).toBeDefined();
    expect(bottomOf(middle!)).toBeGreaterThanOrEqual(2100 - 0.001);
    expect(front.some((part) => part.kind.startsWith('infill-column-front-6000'))).toBe(true);
    for (const part of front.filter((p) => p.kind.startsWith('infill-column-front-6000'))) {
      expect(bottomOf(part)).toBeCloseTo(0, 6);
    }
    // The back wall has no door, so both of its columns reach the slab.
    expect(back).toHaveLength(2);
    for (const part of back) expect(bottomOf(part)).toBeCloseTo(0, 6);
  });

  it('keeps both columns whole when the door starts at their line: they are its jambs', () => {
    // Offset 3 000: the columns at 3 000 and 6 000 sit exactly on the door's edges.
    const s = shed({
      span: 9000,
      length: 6000,
      bayWidths: [3000, 3000],
      bays: 2,
      openings: [{ ...door('front', 3000, 3000), type: 'roller_door', height: 2100 }],
    });
    const front = webs(endWallColumnParts(s, [3000, 6000])).filter((part) => part.kind.includes('-front-'));
    expect(front).toHaveLength(2);
    for (const part of front) expect(bottomOf(part)).toBeCloseTo(0, 6);
  });

  it("cuts the back wall's column and leaves the front one alone", () => {
    /*
     * The back wall's offset is mirrored in world `x`, so this also proves the mirror is read from the
     * wall's own transform rather than assumed: a door at offset 1 500 on the back covers world
     * x = 4 500 … 7 500, and it is the column there that must be cut.
     */
    const s = shed({
      span: 9000,
      length: 6000,
      bayWidths: [3000, 3000],
      bays: 2,
      openings: [{ ...door('back', 1500, 3000), type: 'roller_door', height: 2100 }],
    });
    const parts = webs(endWallColumnParts(s, [6000]));
    const back = parts.filter((part) => part.kind.includes('-back-'));
    const front = parts.filter((part) => part.kind.includes('-front-'));
    expect(back).toHaveLength(1);
    expect(bottomOf(back[0]!)).toBeGreaterThanOrEqual(2100 - 0.001);
    expect(front).toHaveLength(1);
    expect(bottomOf(front[0]!)).toBeCloseTo(0, 6);
  });

  it('splits a column at a window instead of hiding it behind the glass', () => {
    const s = shed({
      span: 9000,
      length: 6000,
      bayWidths: [3000, 3000],
      bays: 2,
      openings: [{ ...door('front', 2550, 900), type: 'window', sill: 900, height: 900 }],
    });
    const front = webs(endWallColumnParts(s, [3000])).filter((part) => part.kind.includes('-front-'));
    expect(front).toHaveLength(2);
    const below = front.find((part) => part.kind.endsWith('-below'))!;
    const above = front.find((part) => part.kind.endsWith('-above'))!;
    expect(bottomOf(below)).toBeCloseTo(0, 6);
    // It stops under the sill trimmer (sill 900 - one OPENING_SECTION of 150, 05/12).
    expect((below.position[1] + (below.size?.[1] ?? 0) / 2)).toBeCloseTo(750, 6);
    // The column stands on the window's head trimmer (head 1800 + one OPENING_SECTION).
    expect(bottomOf(above)).toBeCloseTo(1950, 6);
  });

  it('draws none on a carport, which has no end wall to carry', () => {
    const carport = shed({ structureType: 'gable_carport', span: 9000 });
    expect(endWallColumnParts(carport, [3000, 6000])).toEqual([]);
  });

  it('rises to the raking roof line, shortest at the corners', () => {
    const s = shed({ span: 9000, height: 3000 });
    const parts = endWallColumnParts(s, [3000, 6000]);
    // A column's height is its tallest plate: the C's web stands to one side of its line (spec R3).
    const heights = [3000, 6000].map((x) =>
      Math.max(
        ...parts
          .filter((part) => part.kind.startsWith(`infill-column-front-${x}`))
          .map((part) => part.size?.[1] ?? 0),
      ),
    );
    // Both columns are symmetric about the ridge, so their heights agree with each other.
    expect(heights[0]).toBeCloseTo(heights[1] ?? 0, 0);
    // And they are taller than the wall where they stand, because the roof rises towards the ridge.
    expect(heights[0]).toBeGreaterThan(s.height);
  });
});

describe('structureParts', () => {
  it('passes the knee-brace switch and the infill count into the shell', () => {
    const mullions = structureParts(shed({ span: 9000 }), {
      showRoof: false,
      frameRows: null,
      kneeBrace: false,
      infill: { count: 2, decrement: 100 },
    }).map((part) => part.kind);
    // Four columns of three plates each (spec R3); no bracket in place of the brace (R15).
    expect(mullions.filter((kind) => kind.startsWith('infill-column-')).length).toBe(12);
    expect(mullions.some((kind) => kind.startsWith('gusset-'))).toBe(false);
    expect(mullions).not.toContain('knee-brace');
  });

  it('omits the roof and its trim when the roof is hidden', () => {
    const withRoof = structureParts(shed(), { showRoof: true, frameRows: null }).map((p) => p.kind);
    const without = structureParts(shed(), { showRoof: false, frameRows: null }).map((p) => p.kind);
    expect(withRoof).toContain('ridge-cap');
    expect(withRoof.some((kind) => kind.startsWith('barge-'))).toBe(true);
    expect(without).not.toContain('ridge-cap');
    expect(without.some((kind) => kind.startsWith('barge-'))).toBe(false);
    expect(without).not.toContain('gutter-left');
  });

  it('keeps the gable ends, the frame and the cladding trim when the roof is hidden', () => {
    // They are walls and steel, not roofing: a person lifting the roof off still sees them.
    const kinds = structureParts(shed(), { showRoof: false, frameRows: null }).map((p) => p.kind);
    expect(kinds).toContain('gable-end-front');
    expect(kinds).toContain('column');
    expect(kinds).toContain('slab');
    expect(kinds).toContain('corner-trim-left-front');
    // The base flashing is switched off (2026-11-30), so it is not expected here either.
    expect(kinds).not.toContain('base-trim-front');
  });

  it('ends the roof just past the wall on both gutter sides, with no 300 mm overhang', () => {
    const s = shed();
    const roof = roofGeometry(s);
    // `slope` is the length *down the slope*, so the horizontal reach is its cosine — measuring
    // the slab by `slope / 2` would leave the eave short by the pitch's own projection.
    const reach = (roof.slope / 2) * Math.cos(roof.slopeAngle);
    expect(roof.leftX - reach).toBeCloseTo(-EAVE_SIDE, 6);
    expect(roof.rightX + reach).toBeCloseTo(s.span + EAVE_SIDE, 6);
    // 50 past the sheet's outer face (client CAD), which is itself 50 outside the wall line: over
    // the channel, between its back and outer faces.
    expect(EAVE_SIDE).toBe(WALL_SHEET_DEPTH + 50);
    expect(EAVE_SIDE - WALL_SHEET_DEPTH).toBeGreaterThan(GUTTER_BACK_GAP + GUTTER_THICK);
    expect(EAVE_SIDE - WALL_SHEET_DEPTH).toBeLessThan(GUTTER_BACK_GAP + GUTTER_WIDTH);
  });

  it('ends the roof at the barge at each gable, so nothing hangs over the end wall', () => {
    const s = shed();
    const roof = roofGeometry(s);
    expect(roof.depth).toBeCloseTo(s.length + EAVE_GABLE * 2, 6);
    const slopes = structureParts(s, { showRoof: true, frameRows: null }).filter((part) =>
      part.kind.startsWith('roof-'),
    );
    for (const part of slopes) {
      const depth = part.size?.[2] ?? 0;
      const z = part.position[2];
      expect(z - depth / 2).toBeCloseTo(-EAVE_GABLE, 6);
      expect(z + depth / 2).toBeCloseTo(s.length + EAVE_GABLE, 6);
    }
  });

  it('keeps every pipe at or above the slab, so no foot hangs below the plinth', () => {
    const s = shed();
    for (const part of structureParts(s, { showRoof: true, frameRows: null })) {
      if (!part.kind.startsWith('downpipe-')) continue;
      const bottom = part.position[1] - (part.height ?? 0) / 2;
      expect(bottom, part.kind).toBeGreaterThanOrEqual(0);
    }
  });

  it('lays the wind bracing on the frame: gable X under the rafter, roof X under the purlins', () => {
    // Both ends of a strap, from three's `XYZ` Euler: the bar's x axis is (cosβ, sinα·sinβ, −cosα·sinβ).
    const ends = (part: StructurePart): [number, number, number][] => {
      // Local x through three's `XYZ` (Rx · Ry · Rz): the first column of that matrix. A strap lying in
      // its plane carries a γ as well (`braceBar` with a normal).
      const [alpha, beta, gamma] = part.rotation ?? [0, 0, 0];
      const d = [
        Math.cos(beta) * Math.cos(gamma),
        Math.cos(alpha) * Math.sin(gamma) + Math.sin(alpha) * Math.sin(beta) * Math.cos(gamma),
        Math.sin(alpha) * Math.sin(gamma) - Math.cos(alpha) * Math.sin(beta) * Math.cos(gamma),
      ];
      const half = (part.size?.[0] ?? 0) / 2;
      return [-1, 1].map((sign) => part.position.map((v, k) => v + sign * half * d[k]!) as [number, number, number]);
    };
    for (const structureType of ['gable', 'skillion'] as const) {
      const s = shed({ span: 9000, length: 6000, structureType });
      const roof = roofGeometry(s);
      const rafter = rafterLines(s, roof);
      const purlin = purlinUnderside(s, roof);
      const parts = structureParts(s, {
        showRoof: false,
        frameRows: { purlinRows: 4, purlinSpanMm: 900, girtRows: 3, girtSpanMm: 1200 },
      });
      const gable = parts.filter((part) => part.kind.startsWith('brace-end-'));
      const roofStraps = parts.filter((part) => part.kind.startsWith('brace-roof-'));
      expect(gable.length, structureType).toBe(4);
      expect(roofStraps.length, structureType).toBeGreaterThan(0);

      // A real X: each bar's high end is at the other bar's low end.
      const high = (kind: string) => {
        const part = gable.find((p) => p.kind === kind)!;
        return ends(part).reduce((a, b) => (b[1] > a[1] ? b : a));
      };
      const low = (kind: string) => {
        const part = gable.find((p) => p.kind === kind)!;
        return ends(part).reduce((a, b) => (b[1] < a[1] ? b : a));
      };
      expect(Math.abs(high('brace-end-front-a')[0] - high('brace-end-front-b')[0])).toBeGreaterThan(200);
      expect(high('brace-end-front-a')[0]).toBeCloseTo(low('brace-end-front-b')[0], 0);
      expect(high('brace-end-front-b')[0]).toBeCloseTo(low('brace-end-front-a')[0], 0);

      for (const part of gable) {
        const top = high(part.kind);
        const bottom = low(part.kind);
        expect(bottom[1], part.kind).toBeCloseTo(200, 0);
        expect(Math.abs(top[1] - (rafter.underside(top[0]) - 40)), part.kind).toBeLessThan(0.5);
        for (const [x] of [top, bottom]) {
          expect(x, part.kind).toBeGreaterThan(FRAME_LINE + FRAME_SECTION);
          expect(x, part.kind).toBeLessThan(s.span - FRAME_LINE - FRAME_SECTION);
        }
      }

      for (const part of roofStraps) {
        for (const [x, y, z] of ends(part)) {
          // A 1 mm strap, its centre half its thickness plus a 1 mm gap under the purlins (spec R19).
          expect(Math.abs(y - (purlin(x) - 1.5)), part.kind).toBeLessThan(0.5);
          expect(y, part.kind).toBeLessThanOrEqual(rafter.top(x));
          expect(y, part.kind).toBeGreaterThan(rafter.underside(x));
          expect(x, part.kind).toBeGreaterThanOrEqual(FRAME_LINE - 0.5);
          expect(x, part.kind).toBeLessThanOrEqual(s.span - FRAME_LINE + 0.5);
          // Clear of the end portal's C flange (spec R3).
          expect(z, part.kind).toBeGreaterThanOrEqual(FRAME_Z_INSET + COLUMN_FLANGE / 2 - 0.5);
          expect(z, part.kind).toBeLessThanOrEqual(s.length - FRAME_Z_INSET - COLUMN_FLANGE / 2 + 0.5);
        }
      }
    }
  });

  it('sits purlins on the rafters and girts outside the columns', () => {
    const s = shed({ span: 9000, length: 6000, height: 3000, roofPitchDeg: 10, structureType: 'gable' });
    const roof = roofGeometry(s);
    const rafter = rafterLines(s, roof);
    const parts = structureParts(s, { showRoof: true, frameRows: previewFrameRows(s) });
    const tan = Math.tan((10 * Math.PI) / 180);
    const sheetUnder = (x: number) => s.height + Math.min(x, s.span - x) * tan - 20 / Math.cos(Math.atan(tan));

    // (a) On the rafter, under the sheet.
    const purlins = parts.filter((p) => p.kind === 'purlin');
    expect(purlins.length).toBe(6);
    const cos = Math.cos(Math.atan(tan));
    for (const p of purlins) {
      const [x, y] = p.position;
      // The top-hat leans with the roof (4_DUY item 10): measured square to the slope, its centre is
      // half its depth above the rafter's top and its crown keeps PURLIN_CLEAR under the sheet.
      expect(Math.abs((y - rafter.top(x)) * cos - PURLIN_DEPTH / 2 - 0.5)).toBeLessThan(1);
      expect((sheetUnder(x) - y) * cos).toBeGreaterThanOrEqual(PURLIN_DEPTH / 2 + PURLIN_CLEAR - 1.5);
    }

    // (b) Outside the columns, never on the slab.
    const columns = parts.filter((p) => p.kind === 'column');
    const girts = parts.filter((p) => p.kind === 'girt-side');
    expect(girts.length).toBe(4);
    for (const g of girts) {
      expect([200, 2100]).toContain(Math.round(g.position[1]));
      for (const c of columns) {
        const gap = Math.abs(g.position[0] - c.position[0]) - (worldSize(g)[0] + (c.size?.[0] ?? 0)) / 2;
        expect(gap).toBeGreaterThanOrEqual(-0.5);
      }
    }

    // (d) Wall bracing runs in the frame's plane, so no rod passes through a girt (screenshot 04/12).
    const sideRods = parts.filter((p) => p.kind.startsWith('brace-side-'));
    const endRods = parts.filter((p) => p.kind.startsWith('brace-end-'));
    const endGirts = parts.filter((p) => p.kind === 'girt-end');
    expect(sideRods.length).toBeGreaterThan(0);
    expect(endRods.length).toBeGreaterThan(0);
    for (const rod of sideRods) {
      for (const g of girts) {
        const gap = Math.abs(rod.position[0] - g.position[0]) - (worldSize(g)[0] + (rod.size?.[1] ?? 0)) / 2;
        expect(gap, rod.kind).toBeGreaterThan(0);
      }
    }
    for (const rod of endRods) {
      for (const g of endGirts) {
        const gap = Math.abs(rod.position[2] - g.position[2]) - (worldSize(g)[2] + (rod.size?.[1] ?? 0)) / 2;
        expect(gap, rod.kind).toBeGreaterThan(0);
      }
    }

    // (c) The preview's rows match the bill's rule and the real book's three checked buildings.
    for (const [span, height, pitch, purlin, girt] of [
      [9000, 3000, 10, 4, 2],
      [6000, 2400, 10, 3, 2],
      [12000, 3600, 11, 5, 3],
    ] as const) {
      const rows = previewFrameRows({ span, height, roofPitchDeg: pitch, structureType: 'gable' });
      expect([rows.purlinRows, rows.girtRows], `${span}x${height}`).toEqual([purlin, girt]);
      const half = span / Math.cos((pitch * Math.PI) / 180) / 2;
      expect(purlinRows(half, rows.purlinSpanMm, rows.purlinSpanMm)).toBe(purlin);
      expect(girtRows(height, rows.girtSpanMm, rows.girtSpanMm)).toBe(girt);
    }
  });
});
