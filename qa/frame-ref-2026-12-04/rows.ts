// Prints the BOM's own purlin/girt rows for the Guest default building, at a few spans and heights.
//   cd packages/core && npx tsx ../../qa/frame-ref-2026-12-04/rows.ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { publishPriceBook, openPublishedBook } from '../../packages/core/src/lib/pricing/publish';
import { createLookup } from '../../packages/core/src/lib/pricing/lookup';
import { evaluateQuote } from '../../packages/core/src/lib/estimating/evaluate';
import { PRESETS } from '../../packages/core/src/domain/presets';

const books = mkdtempSync(join(tmpdir(), 'sq-rows-'));
const published = publishPriceBook(resolve(process.cwd(), '../../tools/price-dump/out'), books);
const lookup = createLookup(openPublishedBook(published.hash, books));
const base = PRESETS.find((p) => /gable|garage/i.test(p.name)) ?? PRESETS[0]!;
console.log('preset', base.name, JSON.stringify(Object.keys(base.config)));
for (const [span, length, height, pitch] of [[9000, 6000, 3000, 10], [6000, 6000, 2400, 10], [12000, 9000, 3600, 11]]) {
  const config = { ...base.config, span, length, height, roofPitchDeg: pitch } as typeof base.config;
  const e = evaluateQuote(config, { quoteRatePct: 0, depositPct: 10, progressPct: 70, deliveryCents: 0, engineeringCents: 0, extraCents: 0, additionsCents: 0, margin: 1.48 }, { lookup, policy: { margin: 1.48 } } as never);
  console.log(span, length, height, pitch, (config as any).structureType, JSON.stringify(e.frameLayout));
}
