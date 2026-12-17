'use client';

/**
 * One part of a building, drawn.
 *
 * Every renderer that draws millimetre geometry from `@sq/core/domain` goes through this component,
 * so a door guide, a roof slope and a purlin all shade the same way and a new part cannot quietly
 * invent its own material recipe.
 *
 * The `finish` on the part decides the material: `metal` is bright and reflective, `glass` is a thin
 * transparent pane, `trim` and `sheet` are painted steel at different roughness. Colour always comes
 * from the shed's own colour roles, so a quote's palette reaches the model.
 */

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { OpeningPart } from '@sq/core/domain';

/** The three.js geometry a part needs, built from the part's own description. */
function geometryFor(part: OpeningPart) {
  if (part.shape === 'cylinder') {
    return <cylinderGeometry args={[part.radius ?? 10, part.radius ?? 10, part.height ?? 10, 20]} />;
  }
  if (part.shape === 'torus') {
    return <torusGeometry args={[part.radius ?? 10, part.tube ?? 2, 12, 28]} />;
  }
  return <boxGeometry args={part.size ?? [10, 10, 10]} />;
}

/**
 * The material recipe for a part, keyed off its `finish`.
 *
 * Shared by the box/cylinder/torus mesh and the outline extrusion, so a part looks the same whichever
 * geometry carries it.
 */
function PartMaterial({ part, sheetTexture }: { part: OpeningPart; sheetTexture?: THREE.Texture }) {
  const glass = part.finish === 'glass';
  const metal = part.finish === 'metal';
  const sheet = part.finish === 'sheet';
  const galvanised = part.finish === 'galvanised';
  return (
    <meshStandardMaterial
      color={part.color}
      map={sheet ? sheetTexture : undefined}
      // The map doubles as a bump: a rib is a ridge, and the light has to catch its edge.
      bumpMap={sheet ? sheetTexture : undefined}
      bumpScale={sheet && sheetTexture !== undefined ? 0.6 : 0}
      // A roof panel is a sheet of steel: keep the light metalness, and let the outline do the
      // separating rather than bending the paint's brightness.
      // Structural steel is matt zinc: low metalness so its own light colour shows, as in the reference
      // photos (04/12). At `metal`'s 0.85 the frame mirrored the grey room and read as charcoal.
      // PVC is plastic: no metalness, so the white pipe shows white instead of mirroring the grey room.
      metalness={metal ? 0.85 : galvanised ? 0.2 : glass ? 0.05 : sheet ? 0.5 : part.finish === 'concrete' ? 0.02 : part.finish === 'plastic' ? 0 : 0.35}
      roughness={metal ? 0.26 : galvanised ? 0.55 : glass ? 0.04 : sheet ? 0.42 : part.finish === 'concrete' ? 0.95 : part.finish === 'plastic' ? 0.4 : 0.5}
      envMapIntensity={metal ? 1.4 : sheet ? 1.2 : 1}
      transparent={glass}
      opacity={part.opacity ?? 1}
      side={sheet ? THREE.DoubleSide : THREE.FrontSide}
    />
  );
}

export function PartMesh({
  part,
  castShadow = true,
  sheetTexture,
}: {
  part: OpeningPart;
  castShadow?: boolean;
  /**
   * The rib texture for this part, when it is sheeting.
   *
   * A wall's texture repeats in millimetres and a roof's in whole faces, so the two cannot be the same
   * object; the caller knows which part is which from its `kind`.
   */
  sheetTexture?: THREE.Texture;
}) {
  const glass = part.finish === 'glass';
  const metal = part.finish === 'metal';
  const sheet = part.finish === 'sheet';
  /*
   * Roof and wall are usually the *same paint* in the customer's palette (Surfmist on Surfmist is the
   * default), so telling them apart cannot rely on colour.
   *
   * Material alone was not enough: measured 2026-11-24, making the roof glossier moved its luminance
   * *towards* the wall's and narrowed the gap from ΔL 0.131 to 0.083. So the sheet keeps a modest
   * metalness (0.5) and roughness (0.42) against the wall's 0.35 / 0.5, and what does the separating
   * is the **outline**: how a person reads an eave is the line where the plane turns. It is drawn in
   * the navy the rest of the product already uses — no new colour, no change to the customer's palette.
   */
  const edge = useMemo(() => {
    if (!sheet || (part.shape ?? 'box') !== 'box') return null;
    const [w, h, d] = part.size ?? [10, 10, 10];
    // The box exists only to be read: its edges are copied out, then it is released immediately.
    const box = new THREE.BoxGeometry(w, h, d);
    const geometry = new THREE.EdgesGeometry(box);
    box.dispose();
    return geometry;
  }, [sheet, part.shape, part.size?.[0], part.size?.[1], part.size?.[2]]);

  // A geometry that is replaced (a resize) or abandoned (unmount) must free its GPU buffers.
  useEffect(() => () => edge?.dispose(), [edge]);

  return (
    <mesh
      position={part.position}
      rotation={part.rotation}
      castShadow={castShadow && !glass}
      receiveShadow={!glass}
    >
      {geometryFor(part)}
      <PartMaterial part={part} sheetTexture={sheetTexture} />
      {edge === null ? null : (
        <lineSegments geometry={edge}>
          <lineBasicMaterial color="#0b1d4d" transparent opacity={0.3} />
        </lineSegments>
      )}
    </mesh>
  );
}

/**
 * A triangular gable end, extruded through the wall thickness.
 *
 * The part carries `triangle` (base and rise) and the renderer builds the prism from it, rather than
 * approximating the end with a box — which is what makes a gable read as a gable.
 */
export function TrianglePart({ part }: { part: OpeningPart }) {
  const [width, height, depth] = part.size ?? [0, 0, 0];
  const base = part.triangle?.base ?? width;
  const rise = part.triangle?.rise ?? height;

  return (
    <mesh position={part.position} castShadow receiveShadow>
      <extrudeGeometry
        args={[
          (() => {
            const shape = new THREE.Shape();
            /*
             * Every variant is wound counter-clockwise: an extrusion built the other way round draws
             * its cap inside out.
             *
             *   br (default)  (-b/2,-r/2) → (b/2,-r/2)  → (b/2,r/2)
             *   bl            (-b/2,-r/2) → (b/2,-r/2)  → (-b/2,r/2)
             *   tr            (-b/2,-r/2) → (b/2,r/2)   → (-b/2,r/2)
             *   tl            (b/2,-r/2)  → (b/2,r/2)   → (-b/2,r/2)
             */
            const hb = base / 2;
            const hr = rise / 2;
            if (part.triangle?.rightAngle === true) {
              const corner = part.triangle.corner ?? 'br';
              const points: [number, number][] =
                corner === 'bl'
                  ? [[-hb, -hr], [hb, -hr], [-hb, hr]]
                  : corner === 'tr'
                    ? [[-hb, -hr], [hb, hr], [-hb, hr]]
                    : corner === 'tl'
                      ? [[hb, -hr], [hb, hr], [-hb, hr]]
                      : [[-hb, -hr], [hb, -hr], [hb, hr]];
              shape.moveTo(points[0]![0], points[0]![1]);
              shape.lineTo(points[1]![0], points[1]![1]);
              shape.lineTo(points[2]![0], points[2]![1]);
              shape.lineTo(points[0]![0], points[0]![1]);
              return shape;
            }
            // A symmetric wedge (a gable end): apex over the middle — or over the high side of a
            // skillion end, which is the right-angled case above.
            shape.moveTo(-hb, -hr);
            shape.lineTo(hb, -hr);
            shape.lineTo(0, hr);
            shape.lineTo(-hb, -hr);
            return shape;
          })(),
          { depth, bevelEnabled: false },
        ]}
      />
      <meshStandardMaterial
        color={part.color}
        metalness={0.35}
        roughness={0.5}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/**
 * A part whose cross-section is a polygon (a bent plate, an angled bracket), extruded along local z.
 *
 * The core hands over the outline in the part's local XY; the extrusion is centred on z so `position`
 * means the same thing as it does for a box, and `size` stays the bounding box.
 */
export function OutlinePart({ part }: { part: OpeningPart }) {
  const glass = part.finish === 'glass';
  const depth = part.size?.[2] ?? 10;
  // Keyed on the outline's contents: the core rebuilds the array each time, so identity would churn.
  const key = JSON.stringify(part.outline ?? []);
  const geometry = useMemo(() => {
    const points = (JSON.parse(key) as [number, number][]);
    const shape = new THREE.Shape();
    points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
    shape.closePath();
    const extruded = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    extruded.translate(0, 0, -depth / 2);
    return extruded;
  }, [key, depth]);

  // A geometry that is replaced or abandoned must free its GPU buffers.
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      geometry={geometry}
      position={part.position}
      rotation={part.rotation}
      castShadow={!glass}
      receiveShadow={!glass}
    >
      <PartMaterial part={part} />
    </mesh>
  );
}

/** True when a part is a triangle and needs `TrianglePart` rather than a box. */
export function isTriangle(part: OpeningPart): boolean {
  return part.triangle !== undefined;
}

/** Draw any part: a triangle gets its prism, an outline its extrusion, everything else its own shape. */
export function AnyPart({ part, sheetTexture }: { part: OpeningPart; sheetTexture?: THREE.Texture }) {
  if (isTriangle(part)) return <TrianglePart part={part} />;
  if (part.outline !== undefined) return <OutlinePart part={part} />;
  return <PartMesh part={part} sheetTexture={sheetTexture} />;
}
