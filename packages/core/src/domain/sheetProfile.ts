/**
 * How far apart the ribs on a sheet of cladding are, per profile.
 *
 * ## Why this exists
 *
 * The 3-D view drew **one** stripe per 762 mm, and 762 is the *sheet's cover*, not the rib pitch: a
 * Corro sheet is ten corrugations across that cover. So a whole wall read as a flat panel with a pale
 * band every 762 mm (the client: "tôn trơn"), which is the opposite of what the material looks like.
 *
 * ## Where the numbers come from
 *
 * | Profile | Cover | Ribs across the cover | Pitch |
 * |---|---|---|---|
 * | `Corro` | 762 mm | 10 (corrugated) | 76.2 mm |
 * | `Lo-Rib` | 817 mm | 4 | 204.25 mm |
 * | `TL-5` | 762 mm | 5 | 152.4 mm |
 * | `Trimdek` | 762 mm | 4 | 190.5 mm |
 *
 * The **cover** is the price book's own (`sheeting_cover.sheet_cover`, metres per state: Corro and
 * TL-5 `0.762`, Lo-Rib `0.817` — checked 2026-11-30 against `data/price-books/<sha256>.db`). The
 * **rib count** is the manufacturer's published figure; the book states no rib pitch, so the pitch is
 * *not* verified against it and `docs/KNOWN-DEVIATIONS.md` says so.
 *
 * An unknown profile gets the Trimdek figures — a 190.5 mm pitch is the commonest rib sheet in the
 * book's world, and a drawing that is 10 % wrong about a rib is better than one with none.
 *
 * Pure data and arithmetic: no React, no three, no database. The viewer turns the pitch into a
 * texture; nothing else reads it, and no quantity is computed from it.
 */

/** The two numbers a renderer needs to draw a sheet's ribs. */
export interface SheetRibProfile {
  /** Distance between two rib crests, mm. */
  pitchMm: number;
  /** Visible width of one rib crest, mm. */
  ribWidthMm: number;
}

/** The profile an unrecognised name is drawn with (see the table above). */
export const FALLBACK_RIB_PROFILE: SheetRibProfile = { pitchMm: 190.5, ribWidthMm: 44 };

/**
 * Profiles by name, keyed in lower case so a `.sqd`'s `'0.35 TL-5'`-style casing cannot miss.
 *
 * `ribWidthMm` is the crest's own width — roughly a quarter to a third of the pitch for a ribbed
 * sheet and a third for corrugated. It is a drawing proportion, not a catalogue dimension.
 */
const PROFILES: Record<string, SheetRibProfile> = {
  corro: { pitchMm: 76.2, ribWidthMm: 25 },
  'lo-rib': { pitchMm: 204.25, ribWidthMm: 45 },
  'tl-5': { pitchMm: 152.4, ribWidthMm: 40 },
  trimdek: { pitchMm: 190.5, ribWidthMm: 44 },
};

/**
 * The rib profile of a sheeting name.
 *
 * The name may arrive as the bare profile (`'Corro'`, which is what `wallProfile`/`roofProfile` store)
 * or, from an old `.sqd`, joined with its thickness (`'0.42 TL-5'`). Both are accepted: everything
 * after the thickness is what is looked up.
 */
export function sheetRibProfile(profile: string): SheetRibProfile {
  const name = profile.trim().toLowerCase().replace(/^[0-9.]+\s+/, '');
  return PROFILES[name] ?? FALLBACK_RIB_PROFILE;
}
