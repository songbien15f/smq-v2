import { describe, expect, it } from 'vitest';
import { guestRequestBody, guestSiteSchema } from '@sq/contracts';
import { toGuestPlaceDetails } from '../lib/guestPlaces.js';

/**
 * The Guest assistant's wind box: where the coordinates go, and where they must not.
 *
 * Google's Service Specific Terms (§15.3, Places API) allow caching Places latitude/longitude for up to
 * **30 consecutive calendar days** and no longer. The page keeps them in a storage key of its own; the
 * design — which is posted to `/public/guest-requests` and written to Postgres — must never carry them.
 * These tests pin both halves of that: the details answer includes the coordinates, and a design that
 * contains them is refused rather than stored.
 */

const ADDRESS = {
  formatted: '1 Bourke Street, Melbourne VIC 3000',
  street: '1 Bourke Street',
  suburb: 'Melbourne',
  state: 'VIC',
  postcode: '3000',
  lat: -37.8136,
  lng: 144.9631,
};

describe('toGuestPlaceDetails', () => {
  it('returns the coordinates alongside the region, so the page can cache them for 30 days', () => {
    const details = toGuestPlaceDetails('PLACE_1', ADDRESS, () => 'A');
    expect(details).not.toBeNull();
    expect(details?.lat).toBeCloseTo(-37.8136, 4);
    expect(details?.lng).toBeCloseTo(144.9631, 4);
    expect(details?.windRegion).toBe('A');
  });

  it('refuses a place without coordinates: there is no region to show and nothing to cache', () => {
    const details = toGuestPlaceDetails('PLACE_1', { ...ADDRESS, lat: undefined, lng: undefined }, () => 'A');
    expect(details).toBeNull();
  });

  it('still answers null for a state outside the eight', () => {
    expect(toGuestPlaceDetails('PLACE_1', { ...ADDRESS, state: 'NZ' }, () => 'A')).toBeNull();
  });
});

describe('a coordinate inside the design', () => {
  const design = {
    v: 2 as const,
    typeId: 'garage',
    typeVersion: 0,
    site: { suburb: 'Melbourne', state: 'VIC', postcode: '3000', lat: -37.8136, lng: 144.9631 },
    building: {
      span: 6000,
      height: 3000,
      pitchDeg: 10,
      roof: 'gable' as const,
      bayWidths: [3000, 3000],
      slab: 'in_slab' as const,
      kneeBrace: 'standard' as const,
      cladding: 'vertical' as const,
    },
    openings: [],
    colours: { walls: 'Shale Grey', roof: 'Surfmist', trim: { barge: 'Surfmist', gutter: 'Surfmist', downpipe: 'Surfmist' } },
  };

  it('is rejected, not stripped: the site schema is strict', () => {
    // `strict()` makes an unknown key a failure, so the request answers 422 and no row is written.
    expect(guestSiteSchema.safeParse(design.site).success).toBe(false);
  });

  it('is rejected by the whole request body, so it cannot reach `guest_requests`', () => {
    const body = {
      typeId: 'garage',
      design,
      contact: { firstName: 'A', lastName: 'B', mobile: '0412345678', email: 'a@example.com' },
    };
    const parsed = guestRequestBody.safeParse(body);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      // A strict object reports the *object* that carried the stray key, and names the keys on it.
      const atSite = parsed.error.issues.some(
        (issue) => issue.path.join('.') === 'design.site' && /lat|lng/.test(issue.message),
      );
      expect(atSite).toBe(true);
    }
  });
});
