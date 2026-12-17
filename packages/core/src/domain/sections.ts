/**
 * Cross-sections of folded steel for the 3D model: a C (Cee) column, a top-hat girt, a gutter channel,
 * an angle. Each is a closed polygon in mm, counter-clockwise, in the member's own XY plane; a member
 * extrudes it along its local z (`sectionMember`), which is how `PartMesh.OutlinePart` draws any part
 * with an `outline`.
 *
 * The client's CAD drawings (FOR_DUY.docx, 2026-12) give the sizes; the spec rows are
 * `docs/specs/guest-3d-chi-tiet-cad.md` R4, R5, R7, R9, R10, R17, R18.
 *
 * Every section is built the same way: the path a sheet of steel follows through its bends, thickened
 * to one side (`bentPlate`). Building them from the fold line rather than drawing each corner by hand
 * keeps the thickness the same around every bend and makes a new profile one array of points.
 *
 * Pure geometry: no colours chosen here except what the caller passes to `sectionMember`.
 */
import type { PartFinish, Vec3 } from './openings3d';
import type { StructurePart } from './structure3d';

/** A point in a section's plane, mm. */
export type SectionPt = readonly [number, number];

/**
 * Thicken an open fold path into a closed plate outline.
 *
 * - `'left'` — the path is one face of the plate and the steel lies to its left (walking from the first
 *   point to the last). Use it when that face is the one a dimension is measured to.
 * - `'center'` — the path is the plate's mid-line; half the thickness on each side.
 *
 * Bends are mitred, so the plate keeps its thickness through every corner. Returned counter-clockwise.
 */
export function bentPlate(
  path: readonly SectionPt[],
  t: number,
  align: 'left' | 'center' = 'left',
): SectionPt[] {
  if (path.length < 2) throw new Error('bentPlate: a fold path needs at least two points');
  const near = align === 'left' ? 0 : -t / 2;
  const far = align === 'left' ? t : t / 2;
  const sideA = offsetPath(path, near);
  const sideB = offsetPath(path, far);
  const outline = [...sideA, ...sideB.reverse()];
  return signedArea(outline) < 0 ? outline.reverse() : outline;
}

/** The path moved `d` to its left (negative: to its right), with mitred corners. */
function offsetPath(path: readonly SectionPt[], d: number): SectionPt[] {
  if (d === 0) return path.map(([x, y]) => [x, y] as const);
  const normals: [number, number][] = [];
  for (let i = 0; i + 1 < path.length; i += 1) {
    const [ax, ay] = path[i]!;
    const [bx, by] = path[i + 1]!;
    const len = Math.hypot(bx - ax, by - ay);
    if (len === 0) throw new Error('bentPlate: two fold points coincide');
    normals.push([-(by - ay) / len, (bx - ax) / len]);
  }
  return path.map(([x, y], i) => {
    const before = normals[i - 1];
    const after = normals[i];
    if (before === undefined) return [x + d * after![0], y + d * after![1]] as const;
    if (after === undefined) return [x + d * before[0], y + d * before[1]] as const;
    // Mitre: the two offset lines meet at p + d·(n1 + n2)/(1 + n1·n2).
    const dot = before[0] * after[0] + before[1] * after[1];
    const k = d / (1 + dot);
    return [x + k * (before[0] + after[0]), y + k * (before[1] + after[1])] as const;
  });
}

function signedArea(points: readonly SectionPt[]): number {
  let sum = 0;
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length]!;
    sum += x1 * y2 - x2 * y1;
  });
  return sum / 2;
}

/**
 * A lipped C (Cee): web `depth` long on the y axis from −depth/2 to +depth/2, its outer face on x = 0;
 * the two flanges run `flange` along +x and each ends in a `lip` folded back towards the other.
 *
 * R5: `cSection(200, 100, 20, 2)`. Outer dimensions are exact: the steel is inside them.
 */
export function cSection(depth: number, flange: number, lip: number, t: number): SectionPt[] {
  const h = depth / 2;
  return bentPlate(
    [
      [flange, h - lip],
      [flange, h],
      [0, h],
      [0, -h],
      [flange, -h],
      [flange, -h + lip],
    ],
    t,
  );
}

/**
 * A top-hat girt as the client's CAD draws it (FOR_DUY 11/12, corrected 17/12): base on x = 0, crown
 * on x = `depth`.
 *
 * The base is `height` across (y from −height/2 to +height/2): a `lip` lies flat on x = 0 at each
 * edge, the two webs then **taper** to a narrow `crown` (y from −crown/2 to +crown/2) at x = `depth`.
 * The narrow crown faces the sheet, the wide base sits on the column.
 *
 * R4: `topHat(100, 100, 30, 20, 1)`. Built on the mid-line, so a dimension is off by half the
 * thickness at most (0.5 mm at t = 1) — the hat's faces alternate sides, so no single face can carry it.
 */
export function topHat(depth: number, height: number, crown: number, lip: number, t: number): SectionPt[] {
  const h = height / 2;
  const c = crown / 2;
  return bentPlate(
    [
      [0, h],
      [0, h - lip],
      [depth, c],
      [depth, -c],
      [0, -h + lip],
      [0, -h],
    ],
    t,
    'center',
  );
}

/**
 * A gutter channel, open at the top: back (against the wall) on x = 0 rising `backH`, sole on y = 0,
 * front on x = `width` rising `frontH`. Outer faces exact.
 *
 * R7: `gutterChannel(150, 150, 100, 1)`.
 */
export function gutterChannel(width: number, frontH: number, backH: number, t: number): SectionPt[] {
  return bentPlate(
    [
      [0, backH],
      [0, 0],
      [width, 0],
      [width, frontH],
    ],
    t,
  );
}

/**
 * An angle (L): the outside corner on the origin, one leg `legA` along +x, the other `legB` along +y,
 * the steel inside the corner. Corner flashing, barge and ridge are angles.
 */
export function angleSection(legA: number, legB: number, t: number): SectionPt[] {
  return bentPlate(
    [
      [0, legB],
      [0, 0],
      [legA, 0],
    ],
    t,
  );
}

/**
 * A straight member: `section` extruded from `from` to `to` (scene mm).
 *
 * The section's own axes are placed like this — the member's local frame:
 * - local z runs along the member, `from` → `to`;
 * - local y is the world's up (+y) squared to the member; for a vertical member it is world −z
 *   (towards the front of the building);
 * - local x = y × z. For a member along +x that is world −z; for a vertical one it is world +x.
 *
 * `roll` (radians) turns the section about the member's axis, counter-clockwise looking from `to`
 * back to `from`. The returned part's `position` is the centre of its bounding box and `size` that
 * box ([section width, section height, length]), exactly as for a `cutMember` part.
 */
export function sectionMember(
  kind: string,
  section: readonly SectionPt[],
  from: Vec3,
  to: Vec3,
  roll: number,
  color: string,
  finish: PartFinish,
): StructurePart {
  const { z, x0, y0, length } = memberFrame(kind, from, to);
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const x = add(scale(x0, c), scale(y0, s));
  const y = add(scale(x0, -s), scale(y0, c));

  const xs = section.map((p) => p[0]);
  const ys = section.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const mid = scale(add(from, to), 0.5);
  const position = add(mid, add(scale(x, cx), scale(y, cy)));

  return {
    kind,
    shape: 'box',
    position,
    size: [maxX - minX, maxY - minY, length],
    rotation: eulerXYZ(x, y, z),
    outline: section.map(([px, py]) => [px - cx, py - cy] as const),
    color,
    finish,
  };
}

/** The member's frame before any roll — the rule `sectionMember` documents. */
function memberFrame(kind: string, from: Vec3, to: Vec3): { z: Vec3; x0: Vec3; y0: Vec3; length: number } {
  const axis = sub(to, from);
  const length = Math.hypot(axis[0], axis[1], axis[2]);
  if (length === 0) throw new Error(`sectionMember ${kind}: from and to are the same point`);
  const z = scale(axis, 1 / length);
  const up: Vec3 = Math.abs(z[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0];
  const y0 = normalize(sub(up, scale(z, dot(up, z))));
  const x0 = cross(y0, z);
  return { z, x0, y0, length };
}

/**
 * The `roll` that turns a member's local x onto `xDir` (or onto its part square to the member, when
 * `xDir` is not exactly square to it). The way to say "this leg faces that way" without working out
 * angles by hand.
 */
export function sectionRoll(from: Vec3, to: Vec3, xDir: Vec3): number {
  const { x0, y0 } = memberFrame('sectionRoll', from, to);
  return Math.atan2(dot(xDir, y0), dot(xDir, x0));
}

/**
 * A plain rectangle `width` along x by `thick` along y, centred on the origin: a strap or a flat bar.
 */
export function rectSection(width: number, thick: number): SectionPt[] {
  const w = width / 2;
  const h = thick / 2;
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
  ];
}

/**
 * An angle (L) member whose outside corner runs along `from` → `to`, one leg pointing along `dirA`
 * and the other along `dirB` (both square to the member and to each other), the steel inside.
 *
 * Which leg becomes the section's x depends on handedness — `angleSection` has a fixed one — so this
 * picks the order that keeps both legs where the caller asked: a corner flashing, a barge or any
 * other angle never needs a hand-worked roll.
 */
export function angleMember(
  kind: string,
  from: Vec3,
  to: Vec3,
  dirA: Vec3,
  dirB: Vec3,
  legA: number,
  legB: number,
  t: number,
  color: string,
  finish: PartFinish,
): StructurePart {
  const { z } = memberFrame(kind, from, to);
  // Local y = z × x, so x = dirA works only when z × dirA points along dirB.
  const aFirst = dot(cross(z, dirA), dirB) > 0;
  const section = aFirst ? angleSection(legA, legB, t) : angleSection(legB, legA, t);
  const roll = sectionRoll(from, to, aFirst ? dirA : dirB);
  return sectionMember(kind, section, from, to, roll, color, finish);
}

/**
 * Euler angles (three.js order 'XYZ', the renderer's default) of the rotation whose columns are the
 * local axes `x`, `y`, `z` written in world coordinates. Same decomposition as three's
 * `Euler.setFromRotationMatrix`.
 */
function eulerXYZ(x: Vec3, y: Vec3, z: Vec3): Vec3 {
  const m11 = x[0];
  const m12 = y[0];
  const m13 = z[0];
  const m22 = y[1];
  const m23 = z[1];
  const m32 = y[2];
  const m33 = z[2];
  const ry = Math.asin(Math.max(-1, Math.min(1, m13)));
  if (Math.abs(m13) < 0.9999999) {
    return [Math.atan2(-m23, m33), ry, Math.atan2(-m12, m11)];
  }
  return [Math.atan2(m32, m22), ry, 0];
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function scale(a: Vec3, k: number): Vec3 {
  return [a[0] * k, a[1] * k, a[2] * k];
}
function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function normalize(a: Vec3): Vec3 {
  return scale(a, 1 / Math.hypot(a[0], a[1], a[2]));
}
