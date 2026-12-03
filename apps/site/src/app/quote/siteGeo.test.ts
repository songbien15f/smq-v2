import { describe, expect, it } from 'vitest';
import type { GuestSite } from '@sq/core/domain';
import {
  SITE_GEO_KEY,
  SITE_GEO_TTL_MS,
  clearSiteGeo,
  readSiteGeo,
  siteGeoKey,
  writeSiteGeo,
} from './siteGeo';

/**
 * The Guest page keeps the wind region it was shown, for up to 30 days, in a **separate** storage key
 * from the design.
 *
 * Two reasons it is separate: the design is what travels to the server at Send and is stored in
 * Postgres, so coordinates must never be part of it (Google's terms allow caching lat/lng for 30
 * consecutive days — no longer); and a saved design that is wrong must not take the wind box with it.
 *
 * These tests use a plain in-memory `Storage` stub: the rule is date arithmetic and key matching, not
 * the browser.
 */

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => void data.set(key, value),
  } as Storage;
}

const STREET: GuestSite = { suburb: 'Melbourne', state: 'VIC', postcode: '3000', street: '1 Bourke Street', placeId: 'PLACE_1' };
const SUBURB: GuestSite = { suburb: 'Melbourne', state: 'VIC', postcode: '3000' };
const OTHER: GuestSite = { suburb: 'Geelong', state: 'VIC', postcode: '3220', placeId: 'PLACE_2' };
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-02T10:00:00.000Z');

describe('siteGeoKey', () => {
  it('uses the place id when the address came from Places', () => {
    expect(siteGeoKey(STREET)).toBe('PLACE_1');
  });

  it('uses suburb|state|postcode for a suburb-list pick', () => {
    expect(siteGeoKey(SUBURB)).toBe('MELBOURNE|VIC|3000');
  });
});

describe('writeSiteGeo / readSiteGeo', () => {
  it('remembers a street address with its region and (for 30 days only) its coordinates', () => {
    const storage = memoryStorage();
    writeSiteGeo(storage, STREET, 'A', { lat: -37.8136, lng: 144.9631 }, NOW);
    const stored = JSON.parse(storage.getItem(SITE_GEO_KEY) ?? '{}');
    expect(stored.key).toBe('PLACE_1');
    expect(stored.region).toBe('A');
    expect(stored.lat).toBeCloseTo(-37.8136, 4);
    expect(stored.savedAt).toBe(NOW.toISOString());
    expect(readSiteGeo(storage, STREET, NOW)?.region).toBe('A');
  });

  it('remembers a suburb pick without coordinates', () => {
    const storage = memoryStorage();
    writeSiteGeo(storage, SUBURB, 'B', undefined, NOW);
    const stored = JSON.parse(storage.getItem(SITE_GEO_KEY) ?? '{}');
    expect(stored.key).toBe('MELBOURNE|VIC|3000');
    expect(stored.lat).toBeUndefined();
    expect(readSiteGeo(storage, SUBURB, NOW)?.region).toBe('B');
  });

  it('returns null and keeps the record when the address is a different one', () => {
    const storage = memoryStorage();
    writeSiteGeo(storage, STREET, 'A', { lat: -37.8136, lng: 144.9631 }, NOW);
    expect(readSiteGeo(storage, OTHER, NOW)).toBeNull();
    // A mismatch is not evidence the record is wrong; the next pick overwrites it.
    expect(storage.getItem(SITE_GEO_KEY)).not.toBeNull();
  });

  it('deletes a record older than 30 days and answers null', () => {
    const storage = memoryStorage();
    writeSiteGeo(storage, STREET, 'A', { lat: -37.8136, lng: 144.9631 }, new Date(NOW.getTime() - 31 * DAY));
    expect(readSiteGeo(storage, STREET, NOW)).toBeNull();
    expect(storage.getItem(SITE_GEO_KEY)).toBeNull();
  });

  it('keeps a record at exactly the limit', () => {
    const storage = memoryStorage();
    writeSiteGeo(storage, STREET, 'A', { lat: -37.81, lng: 144.96 }, new Date(NOW.getTime() - SITE_GEO_TTL_MS));
    expect(readSiteGeo(storage, STREET, NOW)?.region).toBe('A');
  });

  it('treats a broken record as no record, and removes it', () => {
    const storage = memoryStorage({ [SITE_GEO_KEY]: '{not json' });
    expect(readSiteGeo(storage, STREET, NOW)).toBeNull();
    expect(storage.getItem(SITE_GEO_KEY)).toBeNull();

    const wrongShape = memoryStorage({ [SITE_GEO_KEY]: JSON.stringify({ key: 'PLACE_1', region: 'Z', savedAt: 'x' }) });
    expect(readSiteGeo(wrongShape, STREET, NOW)).toBeNull();
  });

  it('survives a storage that throws (private window, blocked site data)', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(() => writeSiteGeo(throwing, STREET, 'A', { lat: -37.8, lng: 144.9 }, NOW)).not.toThrow();
    expect(readSiteGeo(throwing, STREET, NOW)).toBeNull();
    expect(() => clearSiteGeo(throwing)).not.toThrow();
  });
});

describe('clearSiteGeo', () => {
  it('removes the record', () => {
    const storage = memoryStorage();
    writeSiteGeo(storage, STREET, 'A', { lat: -37.8, lng: 144.9 }, NOW);
    clearSiteGeo(storage);
    expect(storage.getItem(SITE_GEO_KEY)).toBeNull();
  });
});
