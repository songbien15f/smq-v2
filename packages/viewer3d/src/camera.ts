'use client';

import { ridgeHeightMm, type DimensionedShed } from '@sq/core/domain';

/** Field of view, degrees. Narrower than the default so a long shed does not fisheye. */
export const FOV = 40;
/** Breathing room around the building, as a fraction of its bounding sphere. */
const FIT_MARGIN = 1.12;
/**
 * How far short of horizontal the orbit stops, radians.
 *
 * `OrbitControls` clamps the polar angle here so the camera cannot go under the ground. An elevation
 * camera is raised by exactly this much of its distance, so the controls accept the pose instead of
 * nudging it — one number for both, so they cannot drift apart.
 */
export const POLAR_EPSILON = 0.02;

/**
 * How close the Guest page's orbit may come to its target, in metres (`closeZoom`). It was 1.5 m,
 * and the mouse wheel stopped short of a corner or a door the guest was aiming at (client, 18/12).
 * The near plane is 0.05 m in that mode, so 0.3 m still draws the wall in front of the camera.
 */
export const CLOSE_ZOOM_MIN = 0.3;
/** Ground plane extent, metres. */
export const GROUND_SIZE = 240;
/** Shadow map resolution used only on desktop, where shadows are enabled. */
export const SHADOW_MAP_SIZE = 2048;

/** The camera's frame: where to look and where to stand, in metres. */
export interface CameraFrame {
  target: [number, number, number];
  position: [number, number, number];
  /** The building's longest horizontal side, metres — used to size limits and the shadow camera. */
  extent: number;
}

/**
 * Where the Guest page's toolbar can send the camera.
 *
 * `home` is the three-quarter view the page opens on. The four side views look square at the wall of
 * the same name in the **Guest** naming — front is the gable end at `z = 0`, left the wall at
 * `x = 0` — which is the name the 2D plan shows. `top` looks straight down with the front wall along
 * the top edge, the way the 2D plan draws it.
 */
export type CameraView = 'home' | 'front' | 'back' | 'left' | 'right' | 'top';

/** The camera's two half-angles at a canvas aspect, in radians. */
function halfAngles(aspect: number): { halfV: number; halfH: number } {
  const halfV = (FOV * Math.PI) / 360;
  return { halfV, halfH: Math.atan(Math.tan(halfV) * Math.max(0.2, aspect)) };
}

/**
 * Where the camera should stand to frame `shed`, for a canvas of `aspect` (width / height).
 *
 * ## Why the aspect is an argument
 *
 * The editor's 3D pane is **taller than it is wide** (measured 535 × 608). A perspective camera's
 * horizontal half-angle is `atan(tan(fov/2) × aspect)`, so with `aspect < 1` the horizontal direction
 * is the tighter one — and a distance computed from the vertical angle alone lets a 24 m shed run off
 * both sides. It did: measured, the building touched both canvas edges.
 *
 * So the distance comes from the **bounding sphere** and the **smaller** of the two half-angles. A
 * sphere rather than a box because the camera orbits: a distance that fits an axis-aligned box at one
 * angle clips it at another, and the operator should not have to zoom out after every drag.
 *
 * The target is the building's centre at a third of its height — low enough to see the roof from the
 * side rather than from above, high enough that the eaves are not edge-on.
 */
export function cameraFrameFor(shed: DimensionedShed, aspect = 1): CameraFrame {
  const spanM = shed.span / 1000;
  const lengthM = shed.length / 1000;
  const heightM = shed.height / 1000;
  const extent = Math.max(spanM, lengthM);

  // Half the diagonal of the building's bounding box: the radius the camera has to clear.
  const radius = Math.hypot(spanM, heightM, lengthM) / 2;
  const halfV = (FOV * Math.PI) / 360;
  const halfH = Math.atan(Math.tan(halfV) * Math.max(0.2, aspect));
  const halfAngle = Math.min(halfV, halfH);
  const distance = (radius / Math.sin(halfAngle)) * FIT_MARGIN;

  return {
    target: [spanM / 2, heightM / 3, lengthM / 2],
    // A three-quarter view: equal x and z offsets, lifted so the roof is visible.
    position: [spanM / 2 + distance * 0.62, heightM + distance * 0.5, lengthM / 2 + distance * 0.62],
    extent,
  };
}

/**
 * Where the camera stands for one of the Guest toolbar's views.
 *
 * ## The side views are hand-calculated, not guessed
 *
 * Each of `front`, `back`, `left`, `right` looks square at the wall of that name in the **Guest**
 * naming (front = the gable end at `z = 0`; left = the wall at `x = 0`, both as the 2D plan labels
 * them). The target is the face's centre at half the roof's peak, and the distance is the one that
 * fits the face — width across the wall, height to the peak — in the tighter of the two half-angles,
 * with the usual margin and half the building's depth added so the camera stands outside it.
 *
 * The camera is then lifted by `distance × tan(POLAR_EPSILON)`, which puts the polar angle exactly at
 * the `OrbitControls` limit instead of past it. Without the lift the controls would clamp the pose on
 * their next update and the "elevation" would tilt a degree the wrong way; 0.02 rad is 1.15°, which
 * is not visible but keeps the drag interaction honest.
 *
 * ## `top`
 *
 * The camera stands over the building's centre on the ground. The 0.001 m offset in `+z` is what
 * gives `lookAt` a defined up direction when looking straight down (with a perfectly vertical
 * direction, three cannot choose one). With it, the view's up is `−z`: the front wall lands along the
 * **top** of the screen and `+x` runs to the right, which is how `GuestPlan` draws the plan.
 *
 * The distance adds the **peak height**. A perspective camera over the footprint alone puts the roof
 * closer to the lens than the ground, and measured on 2026-12-02 the 9 × 6 m garage's ridge projected
 * to NDC y = 1.52 — off the top of the screen. Standing `peak` further up makes the roof's own corners
 * fit the frame the ground corners were fitted to.
 */
export function viewFrameFor(shed: DimensionedShed, view: CameraView, aspect = 1): CameraFrame {
  if (view === 'home') return cameraFrameFor(shed, aspect);

  const spanM = shed.span / 1000;
  const lengthM = shed.length / 1000;
  const heightM = shed.height / 1000;
  const peakM = (ridgeHeightMm(shed) ?? shed.height) / 1000;
  const extent = Math.max(spanM, lengthM);
  const { halfV, halfH } = halfAngles(aspect);

  /** The distance at which a `width` × `height` face centred on the target fits the frame. */
  const fitDistance = (width: number, height: number): number =>
    Math.max(width / 2 / Math.tan(halfH), height / 2 / Math.tan(halfV)) * FIT_MARGIN;

  if (view === 'top') {
    const distance =
      Math.max(spanM / 2 / Math.tan(halfH), lengthM / 2 / Math.tan(halfV)) * FIT_MARGIN + peakM;
    return {
      target: [spanM / 2, 0, lengthM / 2],
      position: [spanM / 2, distance, lengthM / 2 + 0.001],
      extent,
    };
  }

  // Each side view: which way the camera steps out from the wall, the face's size, and how much of
  // the building sits behind that face.
  const side: Record<
    Exclude<CameraView, 'home' | 'top'>,
    { target: [number, number, number]; out: [number, number]; faceWidth: number; depth: number }
  > = {
    front: { target: [spanM / 2, peakM / 2, 0], out: [0, -1], faceWidth: spanM, depth: lengthM },
    back: { target: [spanM / 2, peakM / 2, lengthM], out: [0, 1], faceWidth: spanM, depth: lengthM },
    left: { target: [0, peakM / 2, lengthM / 2], out: [-1, 0], faceWidth: lengthM, depth: spanM },
    right: { target: [spanM, peakM / 2, lengthM / 2], out: [1, 0], faceWidth: lengthM, depth: spanM },
  };
  const { target, out, faceWidth, depth } = side[view];
  const distance = fitDistance(faceWidth, peakM) + depth / 2;
  // Standing back from the wall and lifted so the polar angle lands on the controls' limit.
  return {
    target,
    position: [
      target[0] + out[0] * distance,
      target[1] + distance * Math.tan(POLAR_EPSILON),
      target[2] + out[1] * distance,
    ],
    extent,
  };
}
