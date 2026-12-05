// Replays the model's wrong answer from the live test (05/12) through the API's correction. Not a test.
// Run from the repo root: pnpm --filter @sq/api exec tsx ../../qa/ai-fix-2026-12-05/api-widen.mts
const ga = await import('file:///D:/Docs/OS.mr.Thi/02.smartquote_v2/apps/api/src/lib/guestAssistant.ts');
const core = await import('file:///D:/Docs/OS.mr.Thi/02.smartquote_v2/packages/core/src/domain/index.ts');
const list = Object.values(core.GUEST_DEFAULT_TYPES) as any[];
const garage = list.find((t) => t.id === 'garage');
const base = core.guestDesignFromType(garage);
// After the AI fix: 3 x 3500 bays, front door as default, right-wall roller 2400 x 2100 at 7300.
const design = {
  ...base,
  building: { ...base.building, bayWidths: [3500, 3500, 3500] },
  openings: [...base.openings.filter((o: any) => o.wall !== 'right'), { type: 'roller_door', wall: 'right', offset: 7300, size: { width: 2400, height: 2100 }, motorised: false }],
};
const door = design.openings.length - 1;
console.log('--- context lines the model now gets');
console.log(ga.designContext(design, garage, []).split('\n').filter((l: string) => l.includes('bay')).join('\n'));
const cases: [string, any[]][] = [
  ['model answer from the live test (bay 3 -> 3000, door -> 3000)', [{ op: 'setBayWidth', index: 2, mm: 3000 }, { op: 'resizeOpening', index: door, size: { width: 3000, height: 2100 } }]],
  ['door only, no bay op (must NOT grow the shed)', [{ op: 'resizeOpening', index: door, size: { width: 3000, height: 2100 } }]],
  ['3600 door needs 4300 > 4000 limit (must stay refused)', [{ op: 'setBayWidth', index: 2, mm: 4000 }, { op: 'resizeOpening', index: door, size: { width: 3600, height: 2400 } }]],
];
for (const [label, ops] of cases) {
  const first = core.applyGuestOps(design, garage, ops);
  const fixed = ga.widenBayForDoors(design, garage, ops, first);
  const o = fixed.result.design.openings[door];
  console.log(`\n== ${label}`);
  console.log(' before correction failures:', first.failures.map((f: any) => f.reason.slice(0, 80)));
  console.log(' after: ops', JSON.stringify(fixed.ops), '\n  bays', fixed.result.design.building.bayWidths.join('/'), 'door', `${o.size.width}x${o.size.height}@${o.offset}`, 'failures', fixed.result.failures.length, 'widened', JSON.stringify(fixed.widened));
  console.log('  validate:', core.validateGuestDesign(fixed.result.design, garage).map((i: any) => i.message.slice(0, 60)));
}
