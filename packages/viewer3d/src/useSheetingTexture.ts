'use client';

/**
 * Procedural sheeting texture, shared by the editor's 3-D view and the Guest page.
 *
 * ## What a rib is
 *
 * A sheet of cladding is a run of ribs: a narrow crest catching the light, a pan between them. The
 * **pitch** — how far apart the crests are — comes from the profile (`sheetRibProfile` in
 * `@sq/core/domain`): 76.2 mm for Corro, 152.4 for TL-5, 204.25 for Lo-Rib. Until 2026-11-30 this built
 * **one stripe per 762 mm**, which is the sheet's *cover*, not its rib pitch, so a wall read as a flat
 * panel with a pale band every second sheet (the client: "tôn trơn").
 *
 * No image asset: a rib is a gradient, not art, and a bitmap would have to be shipped.
 *
 * ## Two axes, because a roof's ribs run up the slope
 *
 * Wall cladding is an `ExtrudeGeometry`, which passes shape coordinates through as **millimetre** UVs, so
 * its texture repeats at `1 / pitch` and one rib is `pitch` millimetres on the wall. A roof is a
 * `BoxGeometry`, whose faces have 0…1 UVs: its texture must repeat once per pitch **across the part's own
 * face**, and its stripes must run along the slope. So there are two builders, one per axis, and the
 * caller sets the roof's repeat from the part's size.
 */

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/** The rhythm of the bands inside one pitch: dark trough, bright crest, back to the pan. */
const RIB_STOPS: [number, string][] = [
  [0.0, 'rgba(0, 0, 0, 0.00)'],
  [0.16, 'rgba(0, 0, 0, 0.26)'],
  [0.34, 'rgba(255, 255, 255, 0.22)'],
  [0.52, 'rgba(0, 0, 0, 0.06)'],
  [1.0, 'rgba(0, 0, 0, 0.00)'],
];

/**
 * One pitch of rib, as a canvas.
 *
 * `axis` is the axis the stripes vary along: `'u'` for a wall (millimetre UVs, repeat `1/pitch`), `'v'`
 * for a roof lifted out of a box (0…1 UVs, repeat set by the caller).
 *
 * The contrast is ±26%: the client asked to see the ribs when zoomed close, and the previous ±10% was
 * invisible. It is still a *paint* modulation — the mesh keeps `colors.wall` / `colors.roof` underneath,
 * and a pixel sampled between two ribs is the same colour it was before.
 */
function buildRibTexture(axis: 'u' | 'v'): THREE.CanvasTexture {
  const across = 64;
  const long = 4;
  const canvas = document.createElement('canvas');
  canvas.width = axis === 'u' ? across : long;
  canvas.height = axis === 'u' ? long : across;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  if (context === null) return texture;

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  const gradient =
    axis === 'u'
      ? context.createLinearGradient(0, 0, across, 0)
      : context.createLinearGradient(0, 0, 0, across);
  for (const [stop, colour] of RIB_STOPS) gradient.addColorStop(stop, colour);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * A wall's rib texture: one rib per `pitchMm`, because the geometry's UVs are millimetres.
 *
 * Disposed with the component that asked for it.
 */
export function useSheetingTexture(pitchMm: number): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const built = buildRibTexture('u');
    built.repeat.set(1 / pitchMm, 1);
    return built;
  }, [pitchMm]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/**
 * A roof's rib texture: stripes along the slope, repeated once per pitch across the face.
 *
 * `acrossMm` is the part's size along the direction the ribs are spaced in — for a roof box that is its
 * **depth** (along the building), because its ribs run up the slope. The repeat is set here rather than
 * by the caller so a part cannot be handed a texture that does not match its size.
 */
export function useRoofSheetingTexture(pitchMm: number, acrossMm: number): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const built = buildRibTexture('v');
    built.repeat.set(1, Math.max(1, acrossMm / pitchMm));
    return built;
  }, [pitchMm, acrossMm]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
