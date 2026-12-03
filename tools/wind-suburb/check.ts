/**
 * Compare the generated suburb table with the street estimator at the 20 towns the estimator was
 * validated on (`windRegionData.ts`'s own comment names them).
 *
 * Each town is looked up in the table by the ABS suburb polygon that contains it (computed once in
 * `build.py`'s environment), and in the estimator by its coordinate. A `null` on either side is
 * reported as "not compared", not as a mismatch: a boundary suburb is *supposed* to answer null.
 *
 *     cd packages/core && npx tsx ../../tools/wind-suburb/check.ts
 */

import { estimateSuburbWindRegion } from '../../packages/core/src/domain/suburbWindRegion';
import { estimateWindRegion } from '../../packages/core/src/domain/windRegion';

/** Town → its ABS suburb (state, name) and coordinate. */
const TOWNS: { town: string; suburb: string; state: string; lat: number; lng: number }[] = [
  { town: 'Brisbane', suburb: 'Brisbane City', state: 'QLD', lat: -27.4698, lng: 153.0251 },
  { town: 'Sydney', suburb: 'Sydney', state: 'NSW', lat: -33.8688, lng: 151.2093 },
  { town: 'Melbourne', suburb: 'Melbourne', state: 'VIC', lat: -37.8136, lng: 144.9631 },
  { town: 'Perth', suburb: 'Perth', state: 'WA', lat: -31.9523, lng: 115.8613 },
  { town: 'Darwin', suburb: 'Darwin City', state: 'NT', lat: -12.4634, lng: 130.8456 },
  { town: 'Cairns', suburb: 'Cairns City', state: 'QLD', lat: -16.9186, lng: 145.7781 },
  { town: 'Hobart', suburb: 'Hobart', state: 'TAS', lat: -42.8821, lng: 147.3272 },
  { town: 'Adelaide', suburb: 'Adelaide', state: 'SA', lat: -34.9285, lng: 138.6007 },
  { town: 'Alice Springs', suburb: 'Alice Springs', state: 'NT', lat: -23.698, lng: 133.8807 },
  { town: 'Townsville', suburb: 'Townsville City', state: 'QLD', lat: -19.259, lng: 146.8169 },
  { town: 'Port Hedland', suburb: 'Port Hedland', state: 'WA', lat: -20.3104, lng: 118.6066 },
  { town: 'Toowoomba', suburb: 'Toowoomba City', state: 'QLD', lat: -27.5598, lng: 151.9507 },
  { town: 'Bundaberg', suburb: 'Bundaberg Central', state: 'QLD', lat: -24.8661, lng: 152.3489 },
  { town: 'Rockhampton', suburb: 'Rockhampton City', state: 'QLD', lat: -23.3791, lng: 150.51 },
  { town: 'Canberra', suburb: 'City', state: 'ACT', lat: -35.2809, lng: 149.13 },
  { town: 'Bathurst', suburb: 'Bathurst', state: 'NSW', lat: -33.4193, lng: 149.577 },
  { town: 'Wagga Wagga', suburb: 'Wagga Wagga', state: 'NSW', lat: -35.1082, lng: 147.3598 },
  { town: 'Ballarat', suburb: 'Ballarat Central', state: 'VIC', lat: -37.5622, lng: 143.8503 },
  { town: 'Kalgoorlie', suburb: 'Kalgoorlie', state: 'WA', lat: -30.749, lng: 121.466 },
  { town: 'Broken Hill', suburb: 'Broken Hill', state: 'NSW', lat: -31.9539, lng: 141.4539 },
  // Plain city names the price book uses ("Cairns"), reached through the city-centre aliases.
  { town: 'Cairns (plain)', suburb: 'Cairns', state: 'QLD', lat: -16.9186, lng: 145.7781 },
  { town: 'Townsville (plain)', suburb: 'Townsville', state: 'QLD', lat: -19.259, lng: 146.8169 },
  { town: 'Darwin (plain)', suburb: 'Darwin', state: 'NT', lat: -12.4634, lng: 130.8456 },
];

let mismatches = 0;
let compared = 0;
for (const t of TOWNS) {
  const table = estimateSuburbWindRegion(t.suburb, t.state);
  const point = estimateWindRegion(t.lat, t.lng);
  const same = table === null || point === null || table === point;
  if (table !== null && point !== null) compared += 1;
  if (!same) mismatches += 1;
  console.log(
    `${t.town.padEnd(14)} ${t.state} ${t.suburb.padEnd(18)} table=${table ?? 'null'} point=${point ?? 'null'} ${same ? 'ok' : 'MISMATCH'}`,
  );
}
console.log(`\n${TOWNS.length} towns, ${compared} compared both ways, ${mismatches} mismatch(es)`);
process.exit(mismatches === 0 ? 0 : 1);
