import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { guestDesignFromType, type GuestBuildingTypeSpec } from '@sq/core/domain';
import { publishPriceBook } from '@sq/core/pricing';
import { makeTestApp, testConfig, type TestApp } from './helpers.js';

/**
 * The two Guest routes the wind region reaches: the suburb list and the request itself.
 *
 * Both are end-to-end on purpose. The unit tests in `guestWindRegion.test.ts` prove the pieces — the
 * table, the details answer, the strict schema — and these prove the routes use them: the list carries
 * a `windRegion` per row, and a suburb-mode request stores the region the offline table gives, while a
 * request with a `placeId` takes the Places branch instead (here it answers `null`, because the Guest
 * Places switch is off in `testConfig` — which is exactly how the branch is proved).
 *
 * Setup follows `cataloguesRoute.test.ts`: the real licensed book from `tools/price-dump/out` is
 * published into a temporary `PRICE_BOOKS` directory and activated, because the suburb route reads
 * `country_surburb` from that book and a fixture would prove nothing about the data.
 *
 * **Everything is inside `describe.skipIf`.** `tools/price-dump/out` is git-ignored, so a machine
 * without the dump must skip this file, not fail in `beforeAll` — the hooks live in the describe with
 * the tests they set up, as they do in `cataloguesRoute.test.ts`.
 */

function workspaceRoot(): string {
  let dir = process.cwd();
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const cut = dir.lastIndexOf(sep);
    if (cut <= 0) return process.cwd();
    dir = dir.slice(0, cut);
  }
}

const DUMP = resolve(workspaceRoot(), 'tools', 'price-dump', 'out');
const hasDump = existsSync(join(DUMP, 'cost_frame.json'));

/** A site with no place id: this is the suburb-list path. */
const PARRAMATTA = { suburb: 'Parramatta', state: 'NSW' as const, postcode: '2150' };

describe.skipIf(!hasDump)('the Guest wind region routes', () => {
  let ctx: TestApp | null = null;
  let booksDir: string | null = null;
  const originalBooks = process.env.PRICE_BOOKS;

  beforeAll(async () => {
    booksDir = mkdtempSync(join(tmpdir(), 'sq-api-wind-'));
    process.env.PRICE_BOOKS = booksDir;
    publishPriceBook(DUMP, booksDir);

    ctx = await makeTestApp(testConfig());
    const { publishAndActivate } = await import('../lib/priceBook');
    await publishAndActivate(ctx.db, {
      dumpDir: DUMP,
      publishedByUserId: 'test-admin',
      publishedByEmail: 'admin@vendor.test',
      note: 'wind region route test',
    });
  });

  afterAll(async () => {
    // Safe when `beforeAll` threw before anything was built: close only what exists.
    if (ctx !== null) await ctx.close();
    const { closeAllBooks } = await import('../lib/priceBook');
    closeAllBooks();
    if (originalBooks === undefined) delete process.env.PRICE_BOOKS;
    else process.env.PRICE_BOOKS = originalBooks;
    if (booksDir !== null) rmSync(booksDir, { recursive: true, force: true });
  });

  async function firstType(): Promise<GuestBuildingTypeSpec> {
    const response = await ctx!.app.inject({ method: 'GET', url: '/api/v1/public/guest/building-types' });
    expect(response.statusCode).toBe(200);
    const types = (JSON.parse(response.body) as { data: { types: GuestBuildingTypeSpec[] } }).data.types;
    expect(types.length).toBeGreaterThan(0);
    return types[0]!;
  }

  function contact(email: string) {
    return { firstName: 'Jo', lastName: 'Citizen', email, mobile: '0412 345 678' };
  }

  /** Send one request and answer the stored `site_estimate_json`, parsed. */
  async function sendAndReadEstimate(
    type: GuestBuildingTypeSpec,
    site: { suburb: string; state: 'NSW'; postcode: string; placeId?: string },
    email: string,
  ): Promise<{ region: string | null } | null> {
    const sent = await ctx!.app.inject({
      method: 'POST',
      url: '/api/v1/public/guest-requests',
      payload: { design: guestDesignFromType(type, site), contact: contact(email), consent: true },
    });
    expect(sent.statusCode).toBe(202);
    const number = (JSON.parse(sent.body) as { data: { number: string } }).data.number;
    const row = await ctx!.db.get<{ site_estimate_json: string | null }>(
      'SELECT site_estimate_json FROM guest_requests WHERE number = ?',
      [number],
    );
    expect(row?.site_estimate_json).not.toBeNull();
    return JSON.parse(row!.site_estimate_json!) as { region: string | null };
  }

  it('answers the suburb list with a wind region on every row', async () => {
    const response = await ctx!.app.inject({ method: 'GET', url: '/api/v1/public/guest/suburbs?q=parramatta' });
    expect(response.statusCode).toBe(200);

    const rows = (JSON.parse(response.body) as { data: { suburbs: { suburb: string; state: string; windRegion?: string | null }[] } })
      .data.suburbs;
    expect(rows.length).toBeGreaterThan(0);
    const parramatta = rows.find((row) => row.suburb === 'Parramatta' && row.state === 'NSW');
    expect(parramatta).toBeDefined();
    expect(parramatta?.windRegion).toBe('A');

    for (const row of rows) {
      // The key is always present; the value is a letter or an explicit "we cannot say".
      expect(Object.prototype.hasOwnProperty.call(row, 'windRegion')).toBe(true);
      expect([null, 'A', 'B', 'C', 'D']).toContain(row.windRegion);
    }
  });

  it('stores the offline table’s region for a suburb request with no place id', async () => {
    const type = await firstType();
    const estimate = await sendAndReadEstimate(type, PARRAMATTA, 'suburb@wind.test');
    expect(estimate?.region).toBe('A');
  });

  it('stores null for a suburb the table does not know, and still accepts the request', async () => {
    const type = await firstType();
    const estimate = await sendAndReadEstimate(
      type,
      { suburb: 'Nowhereville', state: 'NSW', postcode: '2000' },
      'unknown@wind.test',
    );
    expect(estimate?.region).toBeNull();
  });

  it('takes the Places branch when there is a place id, not the suburb table', async () => {
    /*
     * `testConfig` has `guestPlaces.enabled: false`, so `placesTransport()` is null and
     * `windRegionFor` answers null without a network call. The suburb here is Parramatta — the table's
     * own answer is `A` — so a stored null proves the request went down the Places branch.
     */
    const type = await firstType();
    const estimate = await sendAndReadEstimate(
      type,
      { ...PARRAMATTA, placeId: 'QA_PLACE_PARRAMATTA' },
      'place@wind.test',
    );
    expect(estimate?.region).toBeNull();
  });
});
