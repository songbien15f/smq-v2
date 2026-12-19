'use client';

/**
 * The 3D shed model.
 *
 * `buildWallShape` is the load-bearing part: it turns one `WallGeometry` into a
 * `THREE.Shape` with the outline wound counter-clockwise and every opening wound
 * clockwise. `THREE.ExtrudeGeometry` only punches material away when a hole's
 * winding opposes the outline's; a same-wound hole silently yields a solid wall
 * with no error (the door "vanishes"). The hole point order is therefore
 * deliberate and pinned by `__tests__/`. `buildWallShape` itself is covered by the
 * demo's own assertions and by the elevations that share `buildWallGeometries`.
 *
 * This is the entire opening strategy (spec D4): `THREE.Shape` + `shape.holes` +
 * `ExtrudeGeometry`, no CSG dependency.
 *
 * ## Where the geometry comes from
 *
 * Nothing in this file derives building geometry any more. Openings are
 * `openingParts` and the shell is `structureParts`, both from `@sq/core/domain`, and both are
 * asserted as plain data in that package's tests. This component places those parts and shades
 * them; that is all it does. The one local remnant is `buildOptionMeshes`, which maps the option
 * union onto boxes because options are placed by the plan, not by a schedule.
 *
 * All coordinates are millimetres; the scene group is scaled by `1/1000` so the world is
 * metre-based (spec §4.3).
 */

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ShedConfig, Opening, OptionKind, DimensionedShed, FrameRowLayout, StructurePart } from '@sq/core/domain';
import {
  buildWallGeometries,
  sheetRibProfile,
  WALL_SHEET_DEPTH,
  WALL_SKIRT,
  type WallGeometry,
  type WallSide,
} from '@sq/core/domain';
import {
  hasRidge,
  openingParts,
  roofUndersideY,
  structureParts,
  wallHasCladding,
  type OpeningPart,
} from '@sq/core/domain';
import { resolveOptions, type ResolvedOption } from '@sq/core/domain';
import { AnyPart } from './PartMesh';
import { useRoofSheetingTexture, useSheetingTexture } from './useSheetingTexture';
import { ribGeometry } from './ribGeometry';
import { ribSection, type RibAxis, type RibSection } from './ribSection';

/** Wall thickness, mm: the domain's, so the sheet and every part measured off it agree. */
const WALL_DEPTH = WALL_SHEET_DEPTH;
/** Millimetres per metre; the scene is built in mm and scaled by this. */
const MM_TO_M = 0.001;
/** Thickness of the pane a skylight is drawn with, mm. */
const SKYLIGHT_PANE = 40;
/** Thickness of a mezzanine slab, mm. */
const MEZZANINE_SLAB = 150;
/** Thickness of an awning's panel, mm. */
const AWNING_PANEL = 60;
/** Thickness of a dividing wall, mm. */
const DIVIDING_WALL_THICKNESS = 100;
/** One box (or prism) the 3D layer draws for an option, in millimetres. */
export interface OptionMesh {
  id: string;
  kind: OptionKind;
  /** Centre of the mesh in plan (x, z) and height (y). */
  position: [number, number, number];
  size: { width: number; height: number; depth: number };
  /** Present for a gable infill, which is a prism rather than a box. */
  triangle?: { base: number; rise: number };
  /** Present for a stable: which of its four walls are built. */
  panels?: { left: boolean; right: boolean; front: boolean; back: boolean };
}

/**
 * Turn each resolved option into a mesh description.
 *
 * This is the geometry half of the 3D option rendering, kept separate from the
 * JSX so it can be asserted without a WebGL context: a test can check that every
 * kind produces a positive-size box at the right height, which a rendered scene
 * in jsdom cannot.
 */
export function buildOptionMeshes(shed: DimensionedShed): OptionMesh[] {
  return resolveOptions(shed).map((option: ResolvedOption): OptionMesh | null => {
    const { rect, id, kind } = option;
    const centreX = rect.x + rect.width / 2;
    const centreZ = rect.y + rect.height / 2;

    switch (kind) {
      case 'skylight':
        return {
          id,
          kind,
          position: [centreX, option.zHigh, centreZ],
          size: { width: rect.width, height: SKYLIGHT_PANE, depth: rect.height },
        };

      case 'mezzanine':
        return {
          id,
          kind,
          position: [centreX, option.zLow + MEZZANINE_SLAB / 2, centreZ],
          size: { width: rect.width, height: MEZZANINE_SLAB, depth: rect.height },
        };

      case 'awning': {
        // The panel hangs off the wall at eave height, projecting outward from
        // the wall line. Its rect already covers that projection, so the mesh is
        // simply a thin slab over it.
        const alongX = rect.width >= rect.height;
        return {
          id,
          kind,
          position: [centreX, option.zLow, centreZ],
          size: alongX
            ? { width: rect.width, height: AWNING_PANEL, depth: rect.height }
            : { width: rect.width, height: AWNING_PANEL, depth: rect.height },
        };
      }

      case 'outrigger':
        return {
          id,
          kind,
          position: [centreX, option.zLow - 100, centreZ],
          size: { width: rect.width, height: 200, depth: rect.height },
        };

      case 'dividing_wall':
        return {
          id,
          kind,
          position: [centreX, option.zHigh / 2, centreZ],
          size: { width: rect.width, height: option.zHigh, depth: rect.height },
        };

      case 'gable_infill':
        return {
          id,
          kind,
          position: [centreX, option.zLow, centreZ],
          size: {
            width: rect.width,
            height: option.triangle?.rise ?? 0,
            depth: DIVIDING_WALL_THICKNESS,
          },
          triangle: option.triangle,
        };

      case 'stable':
        return {
          id,
          kind,
          position: [centreX, option.zHigh / 2, centreZ],
          size: { width: rect.width, height: option.zHigh, depth: rect.height },
          panels: option.panels,
        };

      case 'carry_beam':
      case 'cantilever':
        return {
          id,
          kind,
          position: [centreX, (option.zLow + option.zHigh) / 2, centreZ],
          size: { width: rect.width, height: option.zHigh - option.zLow, depth: rect.height },
        };

      case 'horizontal_cladding':
        return {
          id,
          kind,
          position: [centreX, (option.zLow + option.zHigh) / 2, centreZ],
          size: { width: rect.width, height: option.zHigh - option.zLow, depth: rect.height },
        };

      case 'overhang':
        return {
          id,
          kind,
          position: [centreX, option.zHigh, centreZ],
          size: { width: rect.width, height: 60, depth: rect.height },
        };
      case 'misc_option':
        // `resolveOptions` already drops it; this states the reason for the compiler.
        return null;
    }
  }).filter((mesh): mesh is OptionMesh => mesh !== null);
}

/**
 * One wall as a `THREE.Shape`: a rectangular outline wound counter-clockwise,
 * with one clockwise-wound hole per opening.
 *
 * Outline: (0,0) → (width,0) → (width,height) → (0,height) is counter-clockwise.
 * Hole: (u,sill) → (u,sill+height) → (u+width,sill+height) → (u+width,sill) is
 * clockwise, i.e. opposite the outline, which is what makes ExtrudeGeometry cut
 * it out rather than ignore it.
 */
export function buildWallShape(
  wall: WallGeometry,
  sheet: WallSheet = PLAIN_SHEET,
  ceiling?: SheetCeiling,
): THREE.Shape {
  const { outline, holes } = sheetOutline(wall, sheet, ceiling);
  const shape = new THREE.Shape();
  const [first, ...rest] = outline;
  shape.moveTo(first![0], first![1]);
  for (const [x, y] of rest) shape.lineTo(x, y);
  shape.lineTo(first![0], first![1]); // outline: counter-clockwise
  for (const h of holes) {
    const path = new THREE.Path();
    path.moveTo(h.u, h.v);
    path.lineTo(h.u, h.v + h.h); // hole: clockwise (opposite the
    path.lineTo(h.u + h.w, h.v + h.h); // outline) — required for
    path.lineTo(h.u + h.w, h.v); // ExtrudeGeometry to punch through
    path.lineTo(h.u, h.v);
    shape.holes.push(path);
  }
  return shape;
}

/**
 * How a wall's sheet is drawn past the rectangle the domain hands over, mm.
 *
 * - `skirt`: how far it runs below the slab's top (client CAD 11/12: the sheet laps over the slab's edge).
 * - `extend`: how far it runs past each end along `u`. An **end** wall runs one sheet depth past each
 *   corner, so it covers the side walls' ends and the corner is closed — the side walls stand outside
 *   the slab too, so without it a 50 × 50 notch would be open at every corner.
 */
export interface WallSheet {
  skirt: number;
  extend: number;
}
const PLAIN_SHEET: WallSheet = { skirt: 0, extend: 0 };

/**
 * The roof sheet's underside over a wall, in that wall's local `u` (mm): the line a wall or gable sheet
 * must stop under (`roofUndersideY`). `kinks` are the `u`s where the line bends (a gable's ridge, a
 * skillion's high wall), so an outline built from them follows it exactly.
 */
export interface SheetCeiling {
  at: (u: number) => number;
  kinks: number[];
}

/**
 * The ceiling over one wall's sheet (feedback 4_DUY, 19/12). A side wall is cut level, at the lowest
 * point of the underside across the sheet's own thickness; an end wall and its gable follow the
 * slope. A skillion's gable holds the underside's height over the high wall's thickness, so that
 * corner stays closed.
 */
export function sheetCeiling(shed: DimensionedShed, side: WallSide): SheetCeiling {
  const under = (x: number) => roofUndersideY(shed, x);
  if (side === 'left') {
    const level = Math.min(under(0), under(-WALL_SHEET_DEPTH));
    return { at: () => level, kinks: [] };
  }
  if (side === 'right') {
    const level = Math.min(under(shed.span), under(shed.span + WALL_SHEET_DEPTH));
    return { at: () => level, kinks: [] };
  }
  const ridge = hasRidge(shed);
  const bend = ridge ? shed.span / 2 : shed.span;
  const eff = (x: number) => (ridge ? under(x) : under(Math.min(x, shed.span)));
  // The front wall's u is world x; the back wall is turned half round about x = span.
  const toX = (u: number) => (side === 'front' ? u : shed.span - u);
  return { at: (u) => eff(toX(u)), kinks: [side === 'front' ? bend : shed.span - bend] };
}

/** The `u`s an edge from `a` to `b` must pass through: its ends, the ceiling's kinks and where it crosses `level`. */
function ceilingStops(a: number, b: number, ceiling: SheetCeiling, level: number): number[] {
  const us = [a, b, ...ceiling.kinks.filter((k) => k > a && k < b)].sort((p, q) => p - q);
  const stops: number[] = [];
  for (let i = 0; i < us.length; i += 1) {
    const u0 = us[i]!;
    stops.push(u0);
    const u1 = us[i + 1];
    if (u1 === undefined) break;
    const g0 = ceiling.at(u0) - level;
    const g1 = ceiling.at(u1) - level;
    if (g0 * g1 < 0) stops.push(u0 + ((u1 - u0) * g0) / (g0 - g1));
  }
  return stops;
}

/** Drop repeated neighbours (and a last point equal to the first), which the triangulator dislikes. */
function dedupe(points: Array<[number, number]>): Array<[number, number]> {
  const same = (p: [number, number], q: [number, number]) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
  const out = points.filter((p, i) => i === 0 || !same(p, points[i - 1]!));
  while (out.length > 1 && same(out[0]!, out[out.length - 1]!)) out.pop();
  return out;
}

/**
 * The sheet's outline and holes for a wall, in wall-local mm; a hole at the floor runs down through the
 * skirt. With a `ceiling` the top edge stops under the roof sheet instead of at `wall.height`.
 */
export function sheetOutline(wall: WallGeometry, { skirt, extend }: WallSheet, ceiling?: SheetCeiling) {
  const a = -extend;
  const b = wall.width + extend;
  const top = (u: number) => Math.min(wall.height, ceiling ? ceiling.at(u) : wall.height);
  const stops = ceiling ? ceilingStops(a, b, ceiling, wall.height) : [a, b];
  const outline = dedupe([
    [a, -skirt],
    [b, -skirt],
    ...stops
      .slice()
      .reverse()
      .map((u) => [u, top(u)] as [number, number]),
  ]);
  const holes = wall.holes.map((hole) => {
    const floor = hole.sill <= 1;
    const v = floor ? -skirt : hole.sill;
    // A hole may not reach the cut top edge, or the extrusion has no defined result.
    const roof = Math.min(top(hole.u), top(hole.u + hole.width)) - 1;
    const h = Math.min(hole.sill + hole.height, roof) - v;
    return { u: hole.u, v, w: hole.width, h };
  });
  return { outline, holes };
}

/**
 * A gable sheet's outline in its end wall's local mm: everything above the wall's top and under the
 * roof sheet's underside, one sheet depth past each side.
 */
export function gableOutline(span: number, height: number, ceiling: SheetCeiling): Array<[number, number]> {
  const a = -WALL_SHEET_DEPTH;
  const b = span + WALL_SHEET_DEPTH;
  const kept = ceilingStops(a, b, ceiling, height)
    .map((u) => [u, Math.max(height, ceiling.at(u))] as [number, number])
    .filter(([, y], i, all) => y > height + 1e-6 || (all[i - 1]?.[1] ?? height) > height + 1e-6 || (all[i + 1]?.[1] ?? height) > height + 1e-6);
  if (kept.length === 0) return [];
  const first = kept[0]!;
  const last = kept[kept.length - 1]!;
  return dedupe([[first[0], height], [last[0], height], ...kept.slice().reverse()]);
}

/** The Guest/editor sheet for a wall: skirt below the slab, end walls closing the corners. */
function sheetFor(side: WallSide): WallSheet {
  return { skirt: WALL_SKIRT, extend: side === 'front' || side === 'back' ? WALL_SHEET_DEPTH : 0 };
}

/**
 * The shed scene contents, placed inside an R3F `<Canvas>` by `Render3D`.
 *
 * ## Why the memos depend on primitives and not on objects
 *
 * `frameRows` arrives from the editor as `evaluation.frameLayout`, and the editor re-renders on every
 * keystroke and every price refresh. That object is **new on every render** even when its four numbers
 * are unchanged, so a `useMemo(..., [frameRows])` threw the whole scene away — several hundred meshes
 * destroyed and recreated per keystroke, which measured as continuous flicker and ~450 draw calls a
 * frame with the camera standing still. The dependencies below are the four numbers, so a rebuild
 * happens when the building changes and not when the parent happens to render.
 */
/**
 * What `Shed3D` draws.
 *
 * - `full` — the whole building, as a quote renders it.
 * - `no-roof` — the roof, barge and gutter lifted off; walls, door hardware and the frame stay.
 * - `no-wall` — the walls lifted off (sheets, door hardware, gable ends, wall trim and the options that
 *   are part of a wall); roof, gutter, frame and the other options stay.
 * - `no-options` — the building without its added options (skylights, awnings, mezzanines, …).
 * - `frame` — the frame alone: no walls, no door hardware, no trim, no options, no roof.
 *
 * The frame keeps the slab, columns, rafters, knee braces, mullions, purlins, girts and
 * wind bracing — everything that is structure. It is the view a builder reads a quote's frame from.
 */
export type ViewMode = 'full' | 'no-roof' | 'no-wall' | 'no-options' | 'frame';

/**
 * Options that are part of a wall: with the walls lifted off (`no-wall`) they go too, or a dividing
 * wall or a stable would stand alone where the building's own walls are missing.
 */
const WALL_OPTIONS: ReadonlySet<string> = new Set([
  'horizontal_cladding',
  'dividing_wall',
  'gable_infill',
  'stable',
]);

/** What each view mode draws (full plan table: `docs/plans/guest-3d-chi-tiet-cad.md` Task 1). */
export function viewModeLayers(mode: ViewMode): { roof: boolean; walls: boolean; options: boolean } {
  switch (mode) {
    case 'full':
      return { roof: true, walls: true, options: true };
    case 'no-roof':
      return { roof: false, walls: true, options: true };
    case 'no-wall':
      return { roof: true, walls: false, options: true };
    case 'no-options':
      return { roof: true, walls: true, options: false };
    case 'frame':
      return { roof: false, walls: false, options: false };
  }
}

export function Shed3D({
  config,
  showRoof = true,
  viewMode,
  frameRows = null,
  kneeBrace = null,
  infill = null,
  ribbedWalls = false,
}: {
  config: DimensionedShed;
  /** Hide the roof (and its trim) to look inside. Walls, frame and openings stay. */
  showRoof?: boolean;
  /**
   * What to draw. Optional: when absent it is derived from `showRoof` as `'full' | 'no-roof'`, so the
   * dealer's existing call sites are unchanged.
   */
  viewMode?: ViewMode;
  /**
   * Purlin and girt row counts and spacings from the last evaluation, or `null` before there is one.
   *
   * The rows come from the price book's span table, which the client never sees directly, so before
   * an evaluation there is nothing honest to draw and no purlin appears. Columns and rafters are at
   * the bay lines either way.
   */
  frameRows?: FrameRowLayout | null;
  /**
   * Whether the frame has knee braces, when the caller knows.
   *
   * `null` — the default — means "no schedule here": the BOM assumes braces are present when it has
   * no section table, so the drawing does too. `false` draws the triangular brackets instead.
   */
  kneeBrace?: boolean | null;
  /**
   * The end-wall columns as the BOM counted them: how many per end and the half-depth setback.
   *
   * `null` means the caller has no cut list and the temporary 4 000 mm rule runs
   * (`endWallColumnPositions`).
   */
  infill?: { count: number; decrement: number } | null;
  /**
   * Draw the walls as folded sheet: ribs built into the geometry instead of painted on a flat 50 mm
   * panel. Default false — the old drawing — so the dealer is unchanged; only Guest Stage enables it.
   */
  ribbedWalls?: boolean;
}) {
  /*
   * One rib per pitch of the **profile actually chosen**, and a second texture for the roof because its
   * ribs run up the slope and its UVs are not millimetres. The roof's repeat is the part's depth over
   * the pitch, which is why the texture is built from `config.length` here rather than per part.
   */
  const wallTexture = useSheetingTexture(sheetRibProfile(config.wallProfile).pitchMm);
  const roofTexture = useRoofSheetingTexture(
    sheetRibProfile(config.roofProfile).pitchMm,
    config.length + 2 * 0.003,
  );
  const ribbed = ribbedWalls === true;
  // Where each wall and gable sheet stops under the roof sheet (feedback 4_DUY, 19/12).
  const ceilings = useMemo(
    () =>
      ({
        front: sheetCeiling(config, 'front'),
        back: sheetCeiling(config, 'back'),
        left: sheetCeiling(config, 'left'),
        right: sheetCeiling(config, 'right'),
      }) as Record<WallSide, SheetCeiling>,
    [config],
  );
  const ribSectionFor = useMemo(() => ribSection(config.wallProfile), [config.wallProfile]);
  const roofRibSection = useMemo(() => ribSection(config.roofProfile), [config.roofProfile]);
  /** A Guest wall fully covered by horizontal cladding has horizontal ribs (and hides its option box). */
  const horizontalWall = (side: WallSide): boolean =>
    ribbed && config.options.some((option) => option.kind === 'horizontal_cladding' && option.wall === side);
  /*
   * Only the walls that carry sheeting (`wallHasCladding`): a carport is a roof on posts with none,
   * and a wall the building leaves open has none either. Drawing all four put a closed shed around
   * every carport (QA, 14/12), while the gable ends, base and corner trim — already asking the same
   * question — were correctly left off.
   */
  const walls = useMemo(
    () => buildWallGeometries(config).filter((wall) => wallHasCladding(config, wall.side)),
    [config],
  );
  const optionMeshes = useMemo(() => buildOptionMeshes(config), [config]);

  /*
   * `showRoof` still decides the roof for a caller that passes only that (the dealer); `viewMode`
   * decides everything else and the roof when it is given.
   */
  const mode: ViewMode = viewMode ?? (showRoof ? 'full' : 'no-roof');
  const layers = viewModeLayers(mode);
  const drawRoof = layers.roof;
  /** The walls: four sheets, door hardware, gable ends, base and corner trim. */
  const drawCladding = layers.walls;
  const drawOptions = layers.options;

  // Flattened to numbers, so an object with the same contents does not rebuild the scene.
  const purlinRows = frameRows?.purlinRows ?? 0;
  const purlinSpanMm = frameRows?.purlinSpanMm ?? 0;
  const girtRows = frameRows?.girtRows ?? 0;
  const girtSpanMm = frameRows?.girtSpanMm ?? 0;

  const shell = useMemo(
    () =>
      structureParts(config, {
        showRoof: drawRoof,
        showCladding: drawCladding,
        // The Guest page (the one caller that passes `viewMode`) hangs gutters off the walls.
        gutterWith: viewMode === undefined ? 'roof' : 'walls',
        frameRows:
          frameRows === null
            ? null
            : { purlinRows, purlinSpanMm, girtRows, girtSpanMm },
        kneeBrace,
        infill,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the numbers are the objects
    [
      config,
      drawRoof,
      drawCladding,
      viewMode === undefined,
      frameRows === null,
      purlinRows,
      purlinSpanMm,
      girtRows,
      girtSpanMm,
      kneeBrace,
      infill?.count,
      infill?.decrement,
    ],
  );

  return (
    <group scale={[MM_TO_M, MM_TO_M, MM_TO_M]}>
      {/*
        The floor slab is a `slab` part now (`slabParts` in `@sq/core/domain`): exactly the building's
        size, its 100 mm side standing proud of the ground.
      */}

      {/*
        Four holed walls, each positioned and rotated by its domain transform — and their door
        hardware. In Frame view there are no walls to cut, so neither is drawn.
      */}
      {drawCladding ? walls.map((wall) => {
        const onWall = config.openings.filter((opening) => opening.wall === wall.side);
        return (
          <group
            key={wall.side}
            position={wall.transform.position}
            rotation={[0, wall.transform.rotationY, 0]}
          >
            {ribbed ? (
              <RibbedWall
                wall={wall}
                ceiling={ceilings[wall.side]}
                section={ribSectionFor}
                axis={horizontalWall(wall.side) ? 'y' : 'x'}
                color={config.colors.wall}
              />
            ) : (
              <mesh castShadow receiveShadow>
                <extrudeGeometry
                  args={[buildWallShape(wall, sheetFor(wall.side), ceilings[wall.side]), { depth: WALL_DEPTH, bevelEnabled: false }]}
                />
                <meshStandardMaterial
                  color={config.colors.wall}
                  map={wallTexture}
                  bumpMap={wallTexture}
                  bumpScale={0.4}
                  side={THREE.DoubleSide}
                  roughness={0.5}
                  metalness={0.35}
                  envMapIntensity={1.1}
                />
              </mesh>
            )}
            {/*
              Hardware for each hole. The parts are derived by the domain (`openingParts`), so what
              is drawn here is exactly what the tests in `@sq/core/domain` describe.

              The opening handed over is the one **the wall actually cut**: `buildWallGeometries`
              clamps a hole into the wall face, and an opening wider than its wall therefore has a
              hole smaller than its own `width`. Passing the unclamped opening drew the hardware at
              the requested size around a smaller hole, which is what read as "the door is off-centre"
              — the curtain and guides hung past the jambs on one side.
            */}
            {/* No options: the holes stay, the doors and windows in them go (feedback 4_DUY 19/12). */}
            {drawOptions ? wall.holes.map((hole, index) => {
              const opening = onWall[index];
              if (opening === undefined) return null;
              const cut: Opening = {
                ...opening,
                width: hole.width,
                height: hole.height,
                sill: hole.sill,
              };
              return (
                <group key={opening.id}>
                  {openingParts(cut, hole.u, config.colors).map((part: OpeningPart) => (
                    <AnyPart key={part.kind} part={part} />
                  ))}
                </group>
              );
            }) : null}
          </group>
        );
      }) : null}

      {/*
        Frame, slab, roof, trim and gutters: the shell the quote always includes. A roof part takes the
        roof texture — its ribs run along the slope — and every other sheeted part the wall's.
      */}
      {shell
        .filter((part) => !(ribbed && (part.kind.startsWith('gable-end-') || isRoofSheet(part.kind))))
        .map((part, index) => (
          <AnyPart
            key={`${part.kind}-${index}`}
            part={part}
            sheetTexture={part.kind.startsWith('roof-') ? roofTexture : wallTexture}
          />
        ))}

      {/* In ribbed mode the roof sheet is folded too (spec R6): its ribs run up the slope. */}
      {ribbed
        ? shell
            .filter((part) => isRoofSheet(part.kind))
            .map((part) => <RibbedRoof key={part.kind} part={part} section={roofRibSection} />)
        : null}

      {/* Gable ends are walls too: in ribbed mode they continue the wall's ribs to the peak. */}
      {drawCladding && ribbed
        ? shell
            .filter((part) => part.kind.startsWith('gable-end-'))
            .map((part) => {
              const side = part.kind.endsWith('front') ? 'front' : 'back';
              return (
                <RibbedGable
                  key={part.kind}
                  side={side}
                  span={config.span}
                  length={config.length}
                  height={config.height}
                  ceiling={ceilings[side]}
                  section={ribSectionFor}
                  axis={horizontalWall(side) ? 'y' : 'x'}
                  color={config.colors.wall}
                />
              );
            })
        : null}

      {/* Added objects. Drawn after the roof so a skylight reads as sitting on
          it rather than being hidden by it. They are cladding and fit-out, not frame, so Frame
          view leaves them out. */}
      {drawOptions ? optionMeshes.map((option) => {
        if (!drawCladding && WALL_OPTIONS.has(option.kind)) return null;
        // Guest horizontal cladding is the wall sheet itself when ribs are real; a box on top would
        // hide them and leave a plain panel across the wall.
        if (ribbed && option.kind === 'horizontal_cladding') return null;
        if (option.triangle !== undefined) {
          return <GableInfillMesh key={option.id} option={option} colors={config.colors} />;
        }
        const [x, y, z] = option.position;
        const { width, height, depth } = option.size;

        // A stable is four walls, not a solid block: a solid box would hide the
        // fact that a user can leave a side open, and would fill a shelter the
        // customer is buying as a shelter.
        if (option.kind === 'stable' && option.panels !== undefined) {
          return (
            <StableMesh key={option.id} option={option} colors={config.colors} />
          );
        }

        // A skylight is a pane, so it is translucent; everything else is a solid
        // fixture drawn in the trim colour.
        const translucent = option.kind === 'skylight';
        return (
          <mesh key={option.id} position={[x, y, z]}>
            <boxGeometry args={[width, height, depth]} />
            <meshStandardMaterial
              color={config.colors.barge}
              transparent={translucent}
              opacity={translucent ? 0.45 : 1}
              metalness={0.25}
              roughness={0.6}
            />
          </mesh>
        );
      }) : null}
    </group>
  );
}

/**
 * The folded-sheet material — measured under the Guest `daylight` rig, not inherited from the flat panel.
 *
 * The flat panel's recipe (`roughness 0.5, metalness 0.35, envMapIntensity 1.1`) was tuned for a painted
 * box: its normals never change, so a broad white environment reflection did no harm. On real ribs that
 * same environment fills the shaded flank and the wall turned away from the key, so head-on the ribs
 * vanish (measured 03/12 with the old rig: p10/p90 0.99 while the customer's sample is 0.84).
 *
 * Two changes carry the contrast: `envMapIntensity` drops 1.1 → 0.55 (the white RoomEnvironment no
 * longer washes out the shade) and roughness tightens 0.5 → 0.45 so the key draws a sharper crest line.
 * Metalness goes **up** 0.35 → 0.40, not down: the key is strong in this rig, and its specular is what
 * lifts the lit crest away from the shaded pan — lowering metalness brightened the whole wall instead
 * and pushed the roof over its ceiling. The colour stays `config.colors.wall`; nothing is darkened in
 * the paint. Numbers chosen with `qa/guest-sheeting-3d-2026-12-03/measure.py` (trial table in
 * `docs/reports/2026-12-03-guest-sheeting-3d.md`).
 */
const RIBBED_WALL_MATERIAL = { roughness: 0.45, metalness: 0.4, envMapIntensity: 0.55 } as const;

/**
 * One wall face as folded sheet, in the same wall-local millimetres the wall group already uses.
 * `DoubleSide` is what lets the inside show the ribs, as the customer's reference does.
 */
function RibbedWall({
  wall,
  ceiling,
  section,
  axis,
  color,
}: {
  wall: WallGeometry;
  /** Where the roof sheet's underside runs over this wall: the sheet stops under it. */
  ceiling: SheetCeiling;
  section: RibSection;
  axis: RibAxis;
  color: string;
}) {
  const { outline, holes } = useMemo(() => sheetOutline(wall, sheetFor(wall.side), ceiling), [wall, ceiling]);
  const geometry = useMemo(() => ribGeometry(outline, holes, section, axis), [outline, holes, section, axis]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color={color} side={THREE.DoubleSide} {...RIBBED_WALL_MATERIAL} />
    </mesh>
  );
}

/** The roof's sheet planes (`roofParts`): one per slope, or the skillion's single plane. */
function isRoofSheet(kind: string): boolean {
  return kind === 'roof-left' || kind === 'roof-right' || kind === 'roof-single';
}

/**
 * A roof plane as folded sheet (spec R6), in place of the textured box `roofParts` describes.
 *
 * Drawn in the box's own frame — same position and rotation — so the sheet sits where the box did:
 * local x up the slope, y square to it, z along the building. The rib section is laid out with `u` up
 * the slope and `v` along the length, axis `'y'` so the profile varies along the length and every rib
 * runs eave to ridge. A quarter turn about x maps the section's depth onto local −y, with the crest on
 * the box's top face: whatever sits on the roof (skylights, ridge cap, barges) keeps its height.
 */
function RibbedRoof({ part, section }: { part: StructurePart; section: RibSection }) {
  const [slope, thick, depth] = part.size ?? [0, 0, 0];
  const geometry = useMemo(() => {
    const outline: Array<[number, number]> = [
      [0, 0],
      [slope, 0],
      [slope, depth],
      [0, depth],
    ];
    const g = ribGeometry(outline, [], section, 'y');
    g.rotateX(Math.PI / 2);
    g.translate(-slope / 2, thick / 2, -depth / 2);
    return g;
  }, [slope, thick, depth, section]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group position={part.position} rotation={part.rotation ?? [0, 0, 0]}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={part.color} side={THREE.DoubleSide} {...RIBBED_WALL_MATERIAL} />
      </mesh>
    </group>
  );
}

/**
 * A gable end as folded sheet, continuing the wall's ribs to the peak.
 *
 * Drawn in the wall's own local frame — the back end uses the back wall's origin and half-turn — so
 * the rib phase matches the wall under it, and a skillion's high side stays on the right wall: local
 * +u at the front end, local 0 at the back end.
 */
function RibbedGable({
  side,
  span,
  length,
  height,
  ceiling,
  section,
  axis,
  color,
}: {
  side: 'front' | 'back';
  span: number;
  length: number;
  height: number;
  /** Where the roof sheet's underside runs over this end: the gable stops under it. */
  ceiling: SheetCeiling;
  section: RibSection;
  axis: RibAxis;
  color: string;
}) {
  // Above the end wall and under the roof sheet's underside (feedback 4_DUY, 19/12): the triangle
  // used to rise to the sheet's centre line and showed through the roof.
  const outline = useMemo(() => gableOutline(span, height, ceiling), [span, height, ceiling]);
  const geometry = useMemo(() => ribGeometry(outline, [], section, axis), [outline, section, axis]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    // The end wall's own origin (`wallTransform`): one sheet depth outside the slab.
    <group
      position={side === 'front' ? [0, 0, -WALL_SHEET_DEPTH] : [span, 0, length + WALL_SHEET_DEPTH]}
      rotation={[0, side === 'front' ? 0 : Math.PI, 0]}
    >
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={color} side={THREE.DoubleSide} {...RIBBED_WALL_MATERIAL} />
      </mesh>
    </group>
  );
}

/**
 * A stable as four optional walls plus a roof slab.
 *
 * A single box would be wrong twice over: it would hide that a side can be left
 * open, and it would look like a solid block rather than a shelter. Each panel
 * is a thin wall on its own edge, drawn only when its flag is on.
 */
function StableMesh({ option, colors }: { option: OptionMesh; colors: ShedConfig['colors'] }) {
  const [x, y, z] = option.position;
  const { width, height, depth } = option.size;
  const panels = option.panels ?? { left: true, right: true, front: true, back: true };
  const wall = 60;
  const halfW = width / 2;
  const halfD = depth / 2;

  return (
    <group position={[x, y, z]}>
      {/* Roof slab, so the shelter reads as enclosed from above. */}
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[width, 60, depth]} />
        <meshStandardMaterial color={colors.roof} roughness={0.85} />
      </mesh>
      {panels.left && (
        <mesh position={[-halfW, 0, 0]}>
          <boxGeometry args={[wall, height, depth]} />
          <meshStandardMaterial color={colors.wall} roughness={0.9} />
        </mesh>
      )}
      {panels.right && (
        <mesh position={[halfW, 0, 0]}>
          <boxGeometry args={[wall, height, depth]} />
          <meshStandardMaterial color={colors.wall} roughness={0.9} />
        </mesh>
      )}
      {panels.front && (
        <mesh position={[0, 0, halfD]}>
          <boxGeometry args={[width, height, wall]} />
          <meshStandardMaterial color={colors.wall} roughness={0.9} />
        </mesh>
      )}
      {panels.back && (
        <mesh position={[0, 0, -halfD]}>
          <boxGeometry args={[width, height, wall]} />
          <meshStandardMaterial color={colors.wall} roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

/**
 * A gable infill as a triangular prism: the triangle above wall height, extruded
 * through the wall thickness. `THREE.ExtrudeGeometry` takes the shape in the XY
 * plane, so the triangle is built with its base on the wall line and its apex at
 * the ridge height, then the mesh is positioned at the end of the shed.
 */
function GableInfillMesh({
  option,
  colors,
}: {
  option: OptionMesh;
  colors: ShedConfig['colors'];
}) {
  const geometry = useMemo(() => {
    const { width } = option.size;
    const rise = option.triangle?.rise ?? 0;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(width, 0);
    shape.lineTo(width / 2, rise);
    shape.lineTo(0, 0);
    return new THREE.ExtrudeGeometry(shape, {
      depth: WALL_DEPTH,
      bevelEnabled: false,
    });
  }, [option.size, option.triangle?.rise]);

  const [x, y, z] = option.position;
  return (
    <mesh
      geometry={geometry}
      position={[x - option.size.width / 2, y, z]}
      rotation={[0, 0, 0]}
    >
      <meshStandardMaterial
        color={colors.wall}
        side={THREE.DoubleSide}
        roughness={0.85}
        metalness={0.05}
      />
    </mesh>
  );
}
