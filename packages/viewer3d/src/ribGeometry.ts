/**
 * The three.js geometry of a ribbed wall sheet: the quads from `ribSection.ts` with a third
 * dimension, normals, and no UVs (the Guest's ribbed walls carry no texture).
 *
 * `z` is wall-local and recedes **inwards**: the crest sits on the outer face (`z = 0`) and the pan
 * steps back by the rib's depth. All four wall transforms in `Shed3D` map local `+z` into the
 * building, so the crest is on the outside on every side. Checked against the reference images; if a
 * future transform changes that, the rib would face the wrong way and the top edge would disappear.
 *
 * The sheet is a surface, not a 50 mm extrusion: `DoubleSide` material makes the inside show the same
 * ribs (reference 9/10), and a folded sheet has no thickness worth drawing at this scale.
 */

import * as THREE from 'three';
import { ribDepthAt, ribQuads, ribSlopeAt, type RibAxis, type RibSection } from './ribSection';

export type { RibAxis, RibSection } from './ribSection';
export { ribQuads, ribSection, ribDepthAt } from './ribSection';

/** Build the ribbed sheet for one wall face (a rectangle, gable triangle or skillion wedge). */
export function ribGeometry(
  outline: Array<[number, number]>,
  holes: Array<{ u: number; v: number; w: number; h: number }>,
  section: RibSection,
  axis: RibAxis,
): THREE.BufferGeometry {
  const quads = ribQuads(outline, holes, section, axis);
  const positions: number[] = [];
  const normals: number[] = [];

  const zAt = (pt: [number, number]): number => {
    const p = axis === 'x' ? pt[0] : pt[1];
    return section.depthMm - ribDepthAt(section, p);
  };
  const vertex = (pt: [number, number]): [number, number, number] => [pt[0], pt[1], zAt(pt)];

  for (const quad of quads) {
    const a = vertex(quad.a);
    const b = vertex(quad.b);
    const c = vertex(quad.c);
    const d = vertex(quad.d);
    const tris: Array<Array<[number, number, number]>> = [
      [a, b, c],
      [a, c, d],
    ];

    let flat: THREE.Vector3 | null = null;
    if (section.shape === 'trapezoid') {
      // Flat shading: each quad is one plane of the fold, so its normal is that plane's, not a blend.
      const v1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const v2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      flat = v1.cross(v2).normalize();
    }

    for (const tri of tris) {
      for (const pt of tri) {
        positions.push(pt[0], pt[1], pt[2]);
        if (flat !== null) {
          normals.push(flat.x, flat.y, flat.z);
        } else {
          // The corrugated sheet is a smooth wave: the normal comes from its slope at this point.
          const p = axis === 'x' ? pt[0] : pt[1];
          const slope = ribSlopeAt(section, p);
          const n =
            axis === 'x'
              ? new THREE.Vector3(-slope, 0, -1)
              : new THREE.Vector3(0, -slope, -1);
          n.normalize();
          normals.push(n.x, n.y, n.z);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.computeBoundingSphere();
  return geometry;
}
