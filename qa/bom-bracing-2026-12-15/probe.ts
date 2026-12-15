/**
 * Bracing line before/after the BOM bracing rewrite (15/12): the golden presets plus a few door cases.
 *
 *   cd packages/core && npx tsx ../../qa/bom-bracing-2026-12-15/probe.ts > ../../qa/bom-bracing-2026-12-15/<label>.txt
 *
 * Prints, per building, the bracing line (rolls, mass, cost) and the building cost, so the two runs diff
 * to exactly what the change moved.
 */
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { publishPriceBook, openPublishedBook } from '../../packages/core/src/lib/pricing/publish';
import { createLookup } from '../../packages/core/src/lib/pricing/lookup';
import { evaluateQuote } from '../../packages/core/src/lib/estimating/evaluate';
import { PRESETS } from '../../packages/core/src/domain/presets';

const root = resolve(process.cwd(), '../..');
const dump = resolve(root, 'tools/price-dump/out');
if (!existsSync(dump)) throw new Error(`no price dump at ${dump}`);
const books = mkdtempSync(join(tmpdir(), 'sq-brace-'));
const published = publishPriceBook(dump, books);
const db = openPublishedBook(published.hash, books);
const lookup = createLookup(db);

type Config = (typeof PRESETS)[number]['config'];
const door = (wall: string, align: string, width: number, type = 'roller_door') => ({
  id: `d-${wall}-${align}-${width}`,
  type,
  width,
  height: 2100,
  sill: 0,
  wall,
  align,
  offset: null,
  swing: 'left',
  track: null,
});

const byName = (fragment: string): Config => {
  const preset = PRESETS.find((p) => p.name.includes(fragment));
  if (!preset) throw new Error(fragment);
  return preset.config;
};

const cases: { name: string; config: Config }[] = [
  ...PRESETS.map((p) => ({ name: p.name, config: { ...p.config, openings: [] } as Config })),
  { name: 'Garage 2 bays, roller door bay 1 left wall', config: { ...byName('Garage'), openings: [door('left', 'left', 2400)] } as Config },
  { name: 'Garage 2 bays, roller door front gable', config: { ...byName('Garage'), openings: [door('front', 'center', 2400)] } as Config },
  { name: 'Farm 4 bays, roller door bay 1 left wall', config: { ...byName('Farm'), openings: [door('left', 'left', 3000)] } as Config },
  { name: 'Farm 4 bays, PA door bay 1 right wall', config: { ...byName('Farm'), openings: [door('right', 'left', 900, 'pa_door')] } as Config },
];

for (const { name, config } of cases) {
  const evaluation = evaluateQuote(
    config,
    { quoteRatePct: 0, depositPct: 10, progressPct: 70, deliveryCents: 0, engineeringCents: 0, extraCents: 0, additionsCents: 0, margin: 1.48 },
    { lookup, policy: { margin: 1.48 } } as never,
  );
  const lines = evaluation.bom.groups.flatMap((g) => g.lines).filter((line) => line.group === 'bracing');
  process.stdout.write(`${name}\n  type ${config.structureType}  span ${config.span}  length ${config.length}  height ${config.height}  bays ${config.bays}\n`);
  for (const line of lines) {
    process.stdout.write(
      `  bracing  ${line.quantity} ${line.unit}  mass ${line.massKg?.toFixed(2)} kg  cost $${(line.amount / 100).toFixed(2)}  ${line.description}\n`,
    );
  }
  if (lines.length === 0) process.stdout.write(`  bracing  (none)\n`);
  process.stdout.write(`  building cost $${(evaluation.bom.buildingCost / 100).toFixed(2)}\n\n`);
}

(db as unknown as { close: () => void }).close();
rmSync(books, { recursive: true, force: true });
