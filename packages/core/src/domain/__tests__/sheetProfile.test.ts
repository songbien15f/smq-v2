import { describe, expect, it } from 'vitest';
import { FALLBACK_RIB_PROFILE, sheetRibProfile } from '../sheetProfile';

/**
 * The rib pitch per profile.
 *
 * The **cover** in these numbers is the price book's (`sheeting_cover.sheet_cover`: Corro and TL-5
 * 0.762 m, Lo-Rib 0.817 m); the rib **count** is the manufacturer's, because the book states no rib
 * pitch. So this test pins the arithmetic and the fallback, and `docs/KNOWN-DEVIATIONS.md` carries the
 * "not verified against the book" note.
 */
describe('sheetRibProfile', () => {
  it('knows every profile the book stocks', () => {
    expect(sheetRibProfile('Corro').pitchMm).toBeCloseTo(76.2, 6);
    expect(sheetRibProfile('Lo-Rib').pitchMm).toBeCloseTo(204.25, 6);
    expect(sheetRibProfile('TL-5').pitchMm).toBeCloseTo(152.4, 6);
    expect(sheetRibProfile('Trimdek').pitchMm).toBeCloseTo(190.5, 6);
  });

  it('gives each profile a crest narrower than its pitch', () => {
    for (const name of ['Corro', 'Lo-Rib', 'TL-5', 'Trimdek']) {
      const { pitchMm, ribWidthMm } = sheetRibProfile(name);
      expect(ribWidthMm, name).toBeGreaterThan(0);
      expect(ribWidthMm, name).toBeLessThan(pitchMm);
    }
  });

  it('ignores case and a thickness joined on the front, as a .sqd stores it', () => {
    // `'0.42 TL-5'` is what an old quote file holds (see `parseSheeting`); both forms must agree.
    expect(sheetRibProfile('0.42 TL-5')).toEqual(sheetRibProfile('tl-5'));
    expect(sheetRibProfile('  corro  ')).toEqual(sheetRibProfile('Corro'));
  });

  it('falls back to the Trimdek figures for a profile it does not know', () => {
    for (const name of ['', 'Kliplok', '0.48 Mystery-Rib']) {
      expect(sheetRibProfile(name), name).toEqual(FALLBACK_RIB_PROFILE);
    }
    expect(FALLBACK_RIB_PROFILE.pitchMm).toBeCloseTo(190.5, 6);
  });

  it('is the pitch the texture repeats at, not the sheet cover', () => {
    /*
     * The bug this replaces: one stripe per 762 mm, which is Corro's **cover**. Ten corrugations live
     * across that cover, so the pitch is a tenth of it — the number the wall is drawn with.
     */
    expect(sheetRibProfile('Corro').pitchMm).toBeCloseTo(762 / 10, 6);
    expect(sheetRibProfile('Corro').pitchMm).not.toBeCloseTo(762, 0);
  });
});
