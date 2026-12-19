// 4_DUY 8 ý 3: every wall/gable sheet vertex and every corner-trim top sits at or under the roof
// sheet's underside at its plan x. Run: npx tsx qa/guest-mobile-app/fb4-clip.ts (from the repo root).
import { TEST_SHED, buildWallGeometries, cornerTrimParts, roofUndersideY, WALL_SHEET_DEPTH } from '../../packages/core/src/domain/index';
import type { DimensionedShed } from '../../packages/core/src/domain/index';
import { sheetCeiling, sheetOutline, gableOutline } from '../../packages/viewer3d/src/Shed3D';

const cases: Array<[string, Partial<DimensionedShed>]> = [
  ['gable 5°', { roofPitchDeg: 5 }],
  ['gable 10°', { roofPitchDeg: 10 }],
  ['gable 22.5°', { roofPitchDeg: 22.5 }],
  ['skillion 5°', { roofPitchDeg: 5, structureType: 'skillion' as DimensionedShed['structureType'] }],
];
let bad = 0;
for (const [name, patch] of cases) {
  const shed = { ...TEST_SHED, ...patch } as DimensionedShed;
  let worst = -Infinity;
  for (const wall of buildWallGeometries(shed)) {
    const extend = wall.side === 'front' || wall.side === 'back' ? WALL_SHEET_DEPTH : 0;
    const ceiling = sheetCeiling(shed, wall.side);
    const { outline } = sheetOutline(wall, { skirt: 50, extend }, ceiling);
    const pts = [...outline];
    if (wall.side === 'front' || wall.side === 'back') pts.push(...gableOutline(shed.span, wall.height, ceiling));
    for (const [u, y] of pts) {
      // Plan x of the sheet's two faces: the sheet is WALL_SHEET_DEPTH thick, outside the wall line.
      const xs = wall.side === 'left' ? [0, -WALL_SHEET_DEPTH]
        : wall.side === 'right' ? [shed.span, shed.span + WALL_SHEET_DEPTH]
        : [wall.side === 'front' ? u : shed.span - u];
      for (const x of xs) worst = Math.max(worst, y - roofUndersideY(shed, x));
    }
  }
  let trimWorst = -Infinity;
  for (const p of cornerTrimParts(shed)) {
    const top = p.position[1] + (p.size?.[2] ?? 0) / 2;
    trimWorst = Math.max(trimWorst, top - roofUndersideY(shed, p.position[0]));
  }
  const ok = worst <= 1e-6 && trimWorst <= 1e-6;
  if (!ok) bad += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}: sheet max above underside ${worst.toFixed(2)} mm, trim ${trimWorst.toFixed(2)} mm`);
}
process.exit(bad);
