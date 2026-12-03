'use client';

/**
 * The four site dimensions, drawn on the model: span, length, eave height and ridge height.
 *
 * ## Where each one sits
 *
 * On the **back and right** sides, because that is the side the opening camera stands on: `home`
 * (`cameraFrameFor`) sits at `+x, +z`, so it looks at the back wall (`z = length`) and the right wall
 * (`x = span`). The first version put them on the front and left, behind the building — the lines were
 * hidden by the walls in Full and the labels floated over the roof (seen in `after/12-dimensions-1440`).
 *
 * - **Span** runs along the back wall, on the ground, 800 mm outside it (`z = length + OFFSET`).
 * - **Length** runs along the right wall, on the ground, 800 mm outside it (`x = span + OFFSET`).
 * - **Eave** stands at the **back-left** corner, outside (`x = −OFFSET`, `z = length + OFFSET`), from
 *   the ground to the eave.
 * - **Ridge** stands at the middle of the back wall (`x = span / 2`, `z = length + OFFSET`), from the
 *   ground to the peak. A skillion has no ridge, so the line moves to its high side at the
 *   **back-right** corner (`x = span + OFFSET`) and the label says "High side"; with no pitch there
 *   is no peak to measure and the line is not drawn at all.
 *
 * Ground-level lines sit at `y = 20 mm` rather than `y = 0`, so they do not sink into the slab/ground
 * surface at grazing angles (z-fighting).
 *
 * ## Why the labels are not drei's `Html`
 *
 * The plan called for `<Html center>`, and it was built that way first. Measured on 2026-12-02 with the
 * Guest toolbar, it produced **four React errors** — "Attempted to synchronously unmount a root while
 * React was already rendering" — every time the labels went away, plus one real `removeChild ... is not
 * a child of this node` exception on a tab switch. `Html` mounts a separate React root per label and
 * unmounts it in a layout-effect cleanup, while R3F tears its own canvas DOM down in the same commit.
 * "No new console errors" is a check for this plan, so the labels are placed the way `Html` places them
 * — projected screen coordinates, absolute-positioned pills — but as ordinary DOM children of the
 * viewer, which React can unmount safely.
 *
 * The lines are drei's `Line` (pure three.js, no DOM), as the plan said.
 *
 * ## Units
 *
 * The geometry is in **millimetres**, like the rest of the model, and the line group applies the same
 * `1/1000` scale `Shed3D` uses. The label anchors are projected after the same scale, so the 800 mm
 * offset is a real 800 mm on the model, not 800 px.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { fallsToBothSides, ridgeHeightMm, type DimensionedShed } from '@sq/core/domain';

/** How far outside the wall a dimension line sits, mm. */
const OFFSET = 800;
/** Half the length of the tick at each end, mm. */
const TICK = 150;
/** Height of a ground-level dimension line, mm — above the surface, so it cannot z-fight with it. */
const GROUND_Y = 20;
/**
 * How far outside a line its label sits, mm.
 *
 * Chosen by measurement, not by eye: with the lines on the back/right (the camera's side) the four
 * pills were read with `getBoundingClientRect` at 1440 × 900 and this offset is the one with no
 * overlap, every pill inside the canvas, and each pill outside the building silhouette (the eave
 * pill to the left, span below, length below-right). The first layout, 260 mm on the front/left
 * sides, had all four rects overlapping (2026-12-02).
 */
const LABEL_GAP = 900;
/** Millimetres per metre — the same scale `Shed3D` applies to its scene group. */
const MM_TO_M = 0.001;

/** The product's navy, from the design system — the same line colour the part outlines use. */
const NAVY = '#071832';

type Point = readonly [number, number, number];

/** One label's text and the point on the model it belongs over, in millimetres. */
export interface DimensionAnchor {
  id: string;
  text: string;
  at: [number, number, number];
}

/** A label after projection: CSS pixels inside the canvas, and whether it is in front of the camera. */
export interface DimensionLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  visible: boolean;
}

/** One dimension line: two ends, and the axis its end ticks run along. */
interface DimensionLineGeometry {
  from: Point;
  to: Point;
  tick: 'x' | 'y';
}

/** The four dimensions as text and anchor points, plus the same four as line geometry. */
function dimensions(config: DimensionedShed, formatLength: (mm: number) => string) {
  const span = config.span;
  const length = config.length;
  const peak = ridgeHeightMm(config);
  // A single-slope roof's high side is the right wall (`skillionRiseMm`), and its peak line belongs
  // there rather than over the middle of the front wall.
  const skillion = !fallsToBothSides(config.structureType);

  /*
   * Labels sit outside their lines, away from the building, with the eave/ridge pills higher than
   * their midpoints: the two vertical lines stand at the same `z`, so at the default angle their
   * midpoints are close together and the pills would overlap (tuned against `getBoundingClientRect`).
   */
  const backZ = length + OFFSET;
  const rightX = span + OFFSET;
  // The skillion's high side is the right wall; its line and label move out to the back-right corner.
  const peakX = skillion ? rightX : span / 2;
  const labels: DimensionAnchor[] = [
    { id: 'span', text: `Span ${formatLength(span)}`, at: [span / 2, GROUND_Y, backZ + LABEL_GAP] },
    { id: 'length', text: `Length ${formatLength(length)}`, at: [rightX + LABEL_GAP, GROUND_Y, length / 2] },
    {
      id: 'eave',
      text: `Eave ${formatLength(config.height)}`,
      at: [-OFFSET - LABEL_GAP, config.height * 0.7, backZ],
    },
  ];
  const lines: Record<string, DimensionLineGeometry> = {
    span: { from: [0, GROUND_Y, backZ], to: [span, GROUND_Y, backZ], tick: 'y' },
    length: { from: [rightX, GROUND_Y, 0], to: [rightX, GROUND_Y, length], tick: 'x' },
    eave: { from: [-OFFSET, GROUND_Y, backZ], to: [-OFFSET, config.height, backZ], tick: 'x' },
  };
  if (peak !== null) {
    labels.push({
      id: 'ridge',
      text: `${skillion ? 'High side' : 'Ridge'} ${formatLength(peak)}`,
      // 0.45 of the peak: near the middle of the line and, measured against the projected roof in the
      // home and four elevation views, still below the roof for both a gable and a skillion (the pill
      // is 96–117 px wide; its top edge clears the roof's lower edge by tens of px).
      at: [peakX + LABEL_GAP, peak * 0.45, backZ],
    });
    lines.ridge = { from: [peakX, GROUND_Y, backZ], to: [peakX, peak, backZ], tick: 'x' };
  }
  return { labels, lines };
}

/** One dimension line between two points, with a short tick across each end. */
function DimensionLine({ from, to, tick }: DimensionLineGeometry) {
  const end = (point: Point, sign: 1 | -1): [number, number, number] =>
    tick === 'x' ? [point[0] + sign * TICK, point[1], point[2]] : [point[0], point[1] + sign * TICK, point[2]];

  return (
    <group>
      <Line points={[from, to]} color={NAVY} lineWidth={2} />
      <Line points={[end(from, -1), end(from, 1)]} color={NAVY} lineWidth={2} />
      <Line points={[end(to, -1), end(to, 1)]} color={NAVY} lineWidth={2} />
    </group>
  );
}

/** The dimension lines. Mounted inside the canvas; the labels are the viewer's own DOM. */
export function Dimensions3D({ config }: { config: DimensionedShed }) {
  const { lines } = useMemo(
    () => dimensions(config, () => ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the four numbers are the object
    [config.span, config.length, config.height, config.structureType, config.roofPitchDeg],
  );

  return (
    <group scale={[MM_TO_M, MM_TO_M, MM_TO_M]}>
      {Object.entries(lines).map(([id, line]) => (
        <DimensionLine key={id} {...line} />
      ))}
    </group>
  );
}

/**
 * Projects the label anchors to screen coordinates and reports them to the viewer.
 *
 * Runs on R3F's frame loop, which `frameloop="demand"` drives from the orbit's own invalidations, so a
 * drag moves the labels and a still camera costs no frames. The viewer is only told when a label has
 * moved more than half a pixel or changed text, so a drag does not re-render it 60 times a second.
 */
export function DimensionLabels({
  config,
  formatLength,
  onMove,
}: {
  config: DimensionedShed;
  formatLength: (mm: number) => string;
  onMove: (labels: DimensionLabel[]) => void;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const anchors = useMemo(
    () => dimensions(config, formatLength).labels,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the four numbers are the object
    [formatLength, config.span, config.length, config.height, config.structureType, config.roofPitchDeg],
  );
  const last = useRef<DimensionLabel[]>([]);
  const vector = useMemo(() => new THREE.Vector3(), []);

  // A resize or a new building moves the labels without the camera moving, so ask for one frame.
  useEffect(() => {
    invalidate();
  }, [anchors, size.width, size.height, camera, invalidate]);

  useFrame(() => {
    const next = anchors.map((anchor): DimensionLabel => {
      vector.set(anchor.at[0] * MM_TO_M, anchor.at[1] * MM_TO_M, anchor.at[2] * MM_TO_M).project(camera);
      return {
        id: anchor.id,
        text: anchor.text,
        x: Math.round(((vector.x + 1) / 2) * size.width),
        y: Math.round(((1 - vector.y) / 2) * size.height),
        visible: vector.z < 1,
      };
    });

    const moved =
      next.length !== last.current.length ||
      next.some((label, index) => {
        const prev = last.current[index];
        return (
          prev === undefined ||
          prev.id !== label.id ||
          prev.text !== label.text ||
          prev.visible !== label.visible ||
          Math.abs(prev.x - label.x) > 0.5 ||
          Math.abs(prev.y - label.y) > 0.5
        );
      });
    if (moved) {
      last.current = next;
      onMove(next);
    }
  });

  return null;
}
