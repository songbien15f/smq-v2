/**
 * Mesher self-check (plan 03/12): the ribbed wall covers the wall minus its holes, and no quad sits
 * in a hole. Runs against the built `@sq/viewer3d` (run from the repo root):
 *
 *   node qa/guest-sheeting-3d-2026-12-03/check-mesher.mjs
 */

import { ribQuads, ribSection } from '@sq/viewer3d';

const section = ribSection('Trimdek');

function area(quad) {
  const pts = [quad.a, quad.b, quad.c, quad.d];
  let sum = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}
const inside = (quad, rect) => {
  const xs = [quad.a, quad.b, quad.c, quad.d].map((p) => p[0]);
  const ys = [quad.a, quad.b, quad.c, quad.d].map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return cx > rect.u && cx < rect.u + rect.w && cy > rect.v && cy < rect.v + rect.h;
};

const wallW = 9000;
const wallH = 2700;
const hole = { u: 1000, v: 0, w: 2400, h: 2100 };
const wallOutline = [
  [0, 0],
  [wallW, 0],
  [wallW, wallH],
  [0, wallH],
];
for (const axis of ['x', 'y']) {
  const quads = ribQuads(wallOutline, [hole], section, axis);
  const sum = quads.reduce((n, q) => n + area(q), 0);
  const want = wallW * wallH - hole.w * hole.h;
  const inHole = quads.filter((q) => inside(q, hole)).length;
  console.log(
    `wall ${axis}: quads=${quads.length} area=${sum.toFixed(1)} want=${want} ` +
      `err=${((Math.abs(sum - want) / want) * 100).toFixed(4)}% quads-in-hole=${inHole}`,
  );
}

const rise = 793; // 9 m span, 10° gable
const gable = [
  [0, 0],
  [wallW, 0],
  [wallW / 2, rise],
];
for (const axis of ['x', 'y']) {
  const quads = ribQuads(gable, [], section, axis);
  const sum = quads.reduce((n, q) => n + area(q), 0);
  const want = (wallW * rise) / 2;
  console.log(
    `gable ${axis}: quads=${quads.length} area=${sum.toFixed(1)} want=${want.toFixed(1)} ` +
      `err=${((Math.abs(sum - want) / want) * 100).toFixed(4)}%`,
  );
}
