/**
 * The cross-section of one wall-sheeting rib, and the strip mesher that turns a wall outline into
 * quads following it.
 *
 * ## Why geometry, not a texture
 *
 * The Guest page's walls used a flat 50 mm sheet with a painted stripe and a bump map. Up close that
 * reads as a painted panel: the top edge is a straight line, the inside face is flat, and at an acute
 * angle the "ribs" do not cast the dark line a folded sheet does. The customer's reference photographs
 * (03/12) show the real thing — a saw-tooth top edge, ribs visible from inside, a dark streak along a
 * rib at a glancing angle. So this mesher builds the ribs into the surface itself.
 *
 * Everything here is in **millimetres**, wall-local: `u` runs along the wall, `v` up it, and the
 * returned quads are `[u, v]` pairs. `ribGeometry.ts` adds the third dimension.
 *
 * ## Where the numbers come from
 *
 * The pitch is the profile's real one (`sheetRibProfile`): Trimdek 190.5, Lo-Rib 204.25, TL-5 152.4,
 * Corro 76.2 mm. The **depth and flank are drawing proportions**, not catalogue figures — the book
 * states no rib depth, and the plan of 03/12 fixed them (Trimdek 29, Lo-Rib 27, TL-5 24, Corro 16 mm;
 * flank 0.55 × depth). `docs/KNOWN-DEVIATIONS.md` says so. They change only the picture.
 */

import { sheetRibProfile } from '@sq/core/domain';

/** The direction a rib runs: `x` = up the wall (vertical cladding), `y` = across it. */
export type RibAxis = 'x' | 'y';

export type RibShape = 'trapezoid' | 'sine';

/** One profile's rib: periodic `pitchMm`, a crest `depthMm` high, and the break points of one pitch. */
export interface RibSection {
  pitchMm: number;
  depthMm: number;
  shape: RibShape;
  /** Break points in one pitch: `[u, depth]`, starting at 0 and ending at the pitch. */
  points: Array<[number, number]>;
}

/** Drawing depth per profile, mm (see the header: a proportion, not a catalogue number). */
const DEPTH_MM: Record<string, number> = {
  trimdek: 29,
  'lo-rib': 27,
  'tl-5': 24,
  corro: 16,
};

/** Drawing flank, as a fraction of the depth, for the trapezoid profiles. */
const FLANK_OF_DEPTH = 0.55;

/** Samples per pitch for the corrugated (sine) section. */
const SINE_SAMPLES = 12;

function profileKey(profile: string): string {
  const name = profile.trim().toLowerCase().replace(/^[0-9.]+\s+/, '');
  return name in DEPTH_MM ? name : 'trimdek';
}

/** The rib of a sheeting profile; an unknown name draws Trimdek's. */
export function ribSection(profile: string): RibSection {
  const key = profileKey(profile);
  const { pitchMm, ribWidthMm } = sheetRibProfile(profile);
  const depthMm = DEPTH_MM[key] ?? DEPTH_MM.trimdek!;

  if (key === 'corro') {
    const points: Array<[number, number]> = [];
    for (let i = 0; i <= SINE_SAMPLES; i += 1) {
      const u = (i * pitchMm) / SINE_SAMPLES;
      const depth = (depthMm / 2) * (1 - Math.cos((2 * Math.PI * i) / SINE_SAMPLES));
      points.push([u, i === SINE_SAMPLES ? 0 : depth]);
    }
    return { pitchMm, depthMm, shape: 'sine', points };
  }

  const flank = FLANK_OF_DEPTH * depthMm;
  const crest = Math.min(ribWidthMm, pitchMm);
  const pan = Math.max(0, pitchMm - crest - 2 * flank);
  return {
    pitchMm,
    depthMm,
    shape: 'trapezoid',
    points: [
      [0, 0],
      [pan, 0],
      [pan + flank, depthMm],
      [pan + flank + crest, depthMm],
      [pitchMm, 0],
    ],
  };
}

/** The rib's height at any `u`, mm, periodic by the pitch. */
export function ribDepthAt(section: RibSection, u: number): number {
  const p = ((u % section.pitchMm) + section.pitchMm) % section.pitchMm;
  if (section.shape === 'sine') {
    return (section.depthMm / 2) * (1 - Math.cos((2 * Math.PI * p) / section.pitchMm));
  }
  for (let i = 0; i < section.points.length - 1; i += 1) {
    const [u0, d0] = section.points[i]!;
    const [u1, d1] = section.points[i + 1]!;
    if (p <= u1) return u1 === u0 ? d1 : d0 + ((d1 - d0) * (p - u0)) / (u1 - u0);
  }
  return 0;
}

/** The rib's slope (depth per mm of `u`) at any `u`; used for the corrugated normal. */
export function ribSlopeAt(section: RibSection, u: number): number {
  const p = ((u % section.pitchMm) + section.pitchMm) % section.pitchMm;
  if (section.shape === 'sine') {
    return (Math.PI * section.depthMm / section.pitchMm) * Math.sin((2 * Math.PI * p) / section.pitchMm);
  }
  for (let i = 0; i < section.points.length - 1; i += 1) {
    const [u0, d0] = section.points[i]!;
    const [u1, d1] = section.points[i + 1]!;
    if (p <= u1) return u1 === u0 ? 0 : (d1 - d0) / (u1 - u0);
  }
  return 0;
}

/** A quad in wall-local millimetres: four `[u, v]` corners, counter-clockwise seen from outside. */
export interface RibQuad {
  a: [number, number];
  b: [number, number];
  c: [number, number];
  d: [number, number];
}

const EPS = 0.01;

type Pt = [number, number];

/** Intersections of the outline with the line `p = value`, as `q` values at p0 and p1 of a strip. */
function crossingEdges(outline: Pt[], p0: number, p1: number, axis: RibAxis): Array<[number, number]> {
  const toP = (pt: Pt) => (axis === 'x' ? pt[0] : pt[1]);
  const toQ = (pt: Pt) => (axis === 'x' ? pt[1] : pt[0]);
  const pm = (p0 + p1) / 2;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < outline.length; i += 1) {
    const a = outline[i]!;
    const b = outline[(i + 1) % outline.length]!;
    const pa = toP(a);
    const pb = toP(b);
    if (Math.abs(pa - pb) <= EPS) continue; // parallel to the strip's direction: it does not cross
    if (pm < Math.min(pa, pb) || pm > Math.max(pa, pb)) continue;
    const q = (p: number) => toQ(a) + ((toQ(b) - toQ(a)) * (p - pa)) / (pb - pa);
    out.push([q(p0), q(p1)]);
  }
  return out;
}

/**
 * The quads covering `outline` minus `holes`, following the rib section.
 *
 * The outline may be a rectangle, a gable triangle or a skillion's right-angled wedge — all convex.
 * Holes are axis-aligned rectangles (a wall opening); their edges are strips' boundaries, so a strip
 * either lies inside a hole's `p` span or outside it.
 */
export function ribQuads(
  outline: Pt[],
  holes: Array<{ u: number; v: number; w: number; h: number }>,
  section: RibSection,
  axis: RibAxis,
): RibQuad[] {
  const toP = (pt: Pt) => (axis === 'x' ? pt[0] : pt[1]);
  const toQ = (pt: Pt) => (axis === 'x' ? pt[1] : pt[0]);
  const pValues = outline.map(toP);
  const pMin = Math.min(...pValues);
  const pMax = Math.max(...pValues);

  // Break points: the rib's own points (repeated), the outline's vertices, and the holes' edges.
  const cuts: number[] = [];
  const push = (p: number) => {
    if (p >= pMin - EPS && p <= pMax + EPS) cuts.push(Math.min(Math.max(p, pMin), pMax));
  };
  const start = Math.floor(pMin / section.pitchMm) * section.pitchMm;
  for (let base = start; base <= pMax + section.pitchMm; base += section.pitchMm) {
    for (const [u] of section.points) push(base + u);
  }
  for (const pt of outline) push(toP(pt));
  const holesP = holes.map((hole) => {
    const h0 = axis === 'x' ? hole.u : hole.v;
    const h1 = axis === 'x' ? hole.u + hole.w : hole.v + hole.h;
    push(h0);
    push(h1);
    return { hole, h0, h1 };
  });
  cuts.sort((a, b) => a - b);
  const breaks: number[] = [];
  for (const p of cuts) if (breaks.length === 0 || p - breaks[breaks.length - 1]! > EPS) breaks.push(p);

  const quads: RibQuad[] = [];
  for (let i = 0; i < breaks.length - 1; i += 1) {
    const p0 = breaks[i]!;
    const p1 = breaks[i + 1]!;
    if (p1 - p0 <= EPS) continue;
    const edges = crossingEdges(outline, p0, p1, axis);
    if (edges.length < 2) continue;
    const lo0 = Math.min(...edges.map((e) => e[0]));
    const hi0 = Math.max(...edges.map((e) => e[0]));
    const lo1 = Math.min(...edges.map((e) => e[1]));
    const hi1 = Math.max(...edges.map((e) => e[1]));

    // Strip's q intervals after removing holes that span it (their p edges are break points).
    // A wall opening only exists on a rectangular wall, where the q bounds are constant across the
    // strip; on a gable triangle there are no holes, so the varying bounds pass through whole.
    const constant = Math.abs(lo0 - lo1) <= EPS && Math.abs(hi0 - hi1) <= EPS;
    let pieces: Array<{ lo: [number, number]; hi: [number, number] }> = constant
      ? [{ lo: [lo0, lo0], hi: [hi0, hi0] }]
      : [{ lo: [lo0, lo1], hi: [hi0, hi1] }];
    if (constant) {
      for (const { hole, h0, h1 } of holesP) {
        if (h0 > p0 + EPS || h1 < p1 - EPS) continue;
        const q0 = axis === 'x' ? hole.v : hole.u;
        const q1 = axis === 'x' ? hole.v + hole.h : hole.u + hole.w;
        const next: typeof pieces = [];
        for (const piece of pieces) {
          const l = piece.lo[0];
          const h = piece.hi[0];
          if (q1 <= l + EPS || q0 >= h - EPS) {
            next.push(piece);
            continue;
          }
          if (q0 > l + EPS) next.push({ lo: [l, l], hi: [q0, q0] });
          if (q1 < h - EPS) next.push({ lo: [q1, q1], hi: [h, h] });
        }
        pieces = next;
      }
    }

    for (const piece of pieces) {
      const qaLo = piece.lo[0];
      const qaHi = piece.lo[1];
      const qbLo = piece.hi[0];
      const qbHi = piece.hi[1];
      if (qbLo - qaLo <= EPS) continue;
      // Corners are `[u, v]` in the wall's own frame; `p, q` is the rib's frame (swapped for a
      // horizontal rib), so they are put back here. Winding is counter-clockwise from outside.
      const corner = (p: number, q: number): [number, number] => (axis === 'x' ? [p, q] : [q, p]);
      quads.push({ a: corner(p0, qbLo), b: corner(p1, qbHi), c: corner(p1, qaHi), d: corner(p0, qaLo) });
    }
  }
  return quads;
}
