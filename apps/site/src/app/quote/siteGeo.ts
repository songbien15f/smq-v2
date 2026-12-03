'use client';

/**
 * The wind region the Guest page was shown, kept for up to 30 days.
 *
 * ## Why it is a key of its own
 *
 * The design is what leaves the browser at Send and is stored in Postgres (`guest_requests.design_json`),
 * so **coordinates must never be part of it**: Google's Service Specific Terms (§15.3, Places API)
 * allow caching latitude and longitude from Places for up to **30 consecutive calendar days** and no
 * longer. This record is that cache — address, region, coordinates and the date they were saved — and
 * `guestDesignSchema`/`guestSiteSchema` are `strict()`, so a coordinate that somehow reached the
 * design would be refused by the API rather than stored.
 *
 * It is also why a reload keeps the box honest rather than empty: before this, the estimate lived in
 * memory only, so F5 lost "Region A" even at a street address the page had just looked up.
 *
 * ## What identifies the record
 *
 * `key` is the address the region belongs to: the Google `placeId` when the guest picked a suggestion,
 * or `SUBURB|STATE|POSTCODE` for a suburb-list pick (which is what 5b uses to answer the region
 * without coordinates). A record whose key does not match the design's current site is not used.
 *
 * Everything is inside try/catch: a private window, a full quota or blocked site data must leave the
 * page working without remembering, and a hand-edited record must be dropped rather than thrown.
 */

import { z } from 'zod';
import type { GuestSite, GuestWindRegion } from '@sq/core/domain';

/** The storage key. Separate from `sq.guest.v1` so the design and this cache cannot corrupt each other. */
export const SITE_GEO_KEY = 'sq.guest.siteGeo';

/**
 * Google's own ceiling for cached Places latitude/longitude: 30 consecutive calendar days.
 *
 * Kept as a millisecond duration and compared against `savedAt`; a record at exactly the limit is
 * still valid.
 */
export const SITE_GEO_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const REGION = z.enum(['A', 'B', 'C', 'D']);

const recordSchema = z.object({
  key: z.string().min(1).max(300),
  lat: z.number().finite().optional(),
  lng: z.number().finite().optional(),
  region: REGION.nullable(),
  /** ISO-8601, written by `new Date().toISOString()`. */
  savedAt: z.string().min(1),
});

export type SiteGeoRecord = z.infer<typeof recordSchema>;

/** What identifies the address a region belongs to. */
export function siteGeoKey(site: GuestSite): string {
  if (site.placeId !== undefined && site.placeId !== '') return site.placeId;
  return `${site.suburb.trim().toUpperCase()}|${site.state.trim().toUpperCase()}|${site.postcode.trim()}`;
}

/**
 * Remember a region for the current address.
 *
 * `coords` is present only when the address came from Places; a suburb-list pick has none to keep.
 * A storage failure is silent — the page still shows the region for this visit.
 */
export function writeSiteGeo(
  storage: Storage,
  site: GuestSite,
  region: GuestWindRegion | null,
  coords: { lat: number; lng: number } | undefined,
  now: Date = new Date(),
): void {
  try {
    const record: SiteGeoRecord = {
      key: siteGeoKey(site),
      ...(coords === undefined ? {} : { lat: coords.lat, lng: coords.lng }),
      region,
      savedAt: now.toISOString(),
    };
    storage.setItem(SITE_GEO_KEY, JSON.stringify(record));
  } catch {
    // Storage is unavailable. The visitor keeps the region on screen for this visit.
  }
}

/**
 * The remembered region for `site`, or `null`.
 *
 * - A record for a **different** address is ignored and left in place: the next pick overwrites it.
 * - A record older than 30 days is **deleted** — Google's terms require the coordinates to go, and the
 *   region is only useful with them.
 * - An unreadable or invalid record is deleted too, so a broken value cannot survive every load.
 */
export function readSiteGeo(storage: Storage, site: GuestSite, now: Date = new Date()): SiteGeoRecord | null {
  let raw: string | null;
  try {
    raw = storage.getItem(SITE_GEO_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;

  const parsed = recordSchema.safeParse(safeJson(raw));
  if (!parsed.success) {
    clearSiteGeo(storage);
    return null;
  }
  const record = parsed.data;

  const savedAt = Date.parse(record.savedAt);
  if (!Number.isFinite(savedAt) || now.getTime() - savedAt > SITE_GEO_TTL_MS) {
    clearSiteGeo(storage);
    return null;
  }

  return record.key === siteGeoKey(site) ? record : null;
}

/** Delete the record (the address changed or was cleared, or it has expired). */
export function clearSiteGeo(storage: Storage): void {
  try {
    storage.removeItem(SITE_GEO_KEY);
  } catch {
    // Nothing to do: a storage that refuses reads and writes has no record to clear.
  }
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
