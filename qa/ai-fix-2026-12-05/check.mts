// Prints the AI fix for each Design check problem on a few broken designs. Not a test.
const fix = await import('file:///D:/Docs/OS.mr.Thi/02.smartquote_v2/apps/site/src/app/quote/designFix.ts');
const core = await import('file:///D:/Docs/OS.mr.Thi/02.smartquote_v2/packages/core/src/domain/index.ts');
const types = core.GUEST_DEFAULT_TYPES;
const list = Array.isArray(types) ? types : Object.values(types);
for (const t of list) console.log(t.id, t.config.mode, JSON.stringify(t.config.limits?.bayWidth), t.config.openings?.rules?.map((r) => `${r.type}:${r.sizes.map((s) => s.width).join('/')}`).join(' '));
const run = (label, design, type) => {
  const issues = core.validateGuestDesign(design, type);
  console.log(`\n== ${label}: ${issues.length} problem(s)`);
  for (const issue of issues) {
    const f = fix.fixForIssue(design, type, issue);
    console.log(' -', issue.path, '|', issue.message.slice(0, 90));
    console.log('   AI fix:', f === null ? 'none' : `${f.preview} -> ${f.done} (left ${core.validateGuestDesign(f.design, type).length})`);
  }
};
const garage = list.find((t) => t.id === 'garage');
const base = core.guestDesignFromType(garage);
console.log('default', JSON.stringify(base?.building), JSON.stringify(base?.openings));
globalThis.__run = run; globalThis.__list = list; globalThis.__base = base;
const roller = (wall, offset, width) => ({ type: 'roller_door', wall, offset, size: { width, height: 2100 }, motorised: false });
if (base) {
  run('garage, roller 2400 on right over post', { ...base, openings: [roller('right', 1800, 2400)] }, garage);
  const wide = { ...base, building: { ...base.building, bayWidths: [3500, 3500, 3500] } };
  run('garage 3x3500, roller 3000 + 3600 on right', { ...wide, openings: [roller('right', 500, 3000), roller('right', 6500, 3600)] }, garage);
}
