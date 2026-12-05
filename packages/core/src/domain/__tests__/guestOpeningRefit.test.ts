import { describe, expect, it } from 'vitest';
import {
  GUEST_DEFAULT_TYPES,
  guestDesignFromType,
  refitGuestOpenings,
  resizeGuestOpening,
  validateGuestDesign,
  type GuestBuildingTypeSpec,
  type GuestDesignInput,
} from '../guest';
import { applyGuestOps } from '../guestOps';

/**
 * Openings stay legal after every change (plan `guest-opening-placement`, follow-ups Task A).
 *
 * The fixture is the Riding Arena the other guest tests use: 15 m span, 8 × 3750 bays (a 30 m long
 * wall), a 3000 × 2100 roller door on the front wall between the gable posts (R3, 04/12 — it was
 * 5100 × 3600 over the centre post) and 3000 × 2100 doors on the left and right walls at offset
 * 19100 of 30000 — inside one bay (18750–22500), 350 mm clear of the portal column, because a side
 * door may not cross a column (R13, 05/12; it used to sit at 13500, over the column at 15000).
 */
const type = (id: string): GuestBuildingTypeSpec => {
  const found = GUEST_DEFAULT_TYPES.find((t) => t.id === id);
  if (found === undefined) throw new Error(`no type ${id}`);
  return found;
};

const arena = type('riding_arena');
const garage = type('garage');

/** The Riding Arena with a side door on each long wall, as the fixture describes it. */
function arenaWithSideDoors(): GuestDesignInput {
  const base = guestDesignFromType(arena);
  return {
    ...base,
    openings: [
      ...base.openings,
      { type: 'roller_door', wall: 'left', offset: 19100, size: { width: 3000, height: 2100 }, motorised: false },
      { type: 'roller_door', wall: 'right', offset: 19100, size: { width: 3000, height: 2100 }, motorised: false },
    ],
  };
}

/** Problems the checks find *about openings* — what "needs attention" on step ② is made of. */
const openingProblems = (design: GuestDesignInput, t: GuestBuildingTypeSpec) =>
  validateGuestDesign(design, t).filter((issue) => issue.path.startsWith('openings'));

describe('applyGuestOps keeps openings legal when the building changes', () => {
  it('slides both side doors in when four bays are removed', () => {
    const start = arenaWithSideDoors();
    const result = applyGuestOps(start, arena, [
      { op: 'removeBay', index: 0 },
      { op: 'removeBay', index: 0 },
      { op: 'removeBay', index: 0 },
      { op: 'removeBay', index: 0 },
    ]);

    // 30 m of wall becomes 15 m. The door slides into the end bay (11250–15000): 300 mm clear of the
    // column at 11250 and 400 mm clear of the corner (300 + the 100 mm end wall), so at most
    // 15000 − 400 − 3000 = 11600 (R13).
    expect(result.applied).toBe(4);
    expect(result.failures).toEqual([]);
    expect(result.design.building.bayWidths).toHaveLength(4);
    expect(result.design.openings[1]?.offset).toBe(11600);
    expect(result.design.openings[2]?.offset).toBe(11600);
    expect(openingProblems(result.design, arena)).toEqual([]);
  });

  it('refuses a side-wall door too wide for any bay, and says what bay it needs', () => {
    // A 5100 roller door needs 5100 + 2 × 300 = 5700 mm between two columns (R13); the arena's bays
    // are 3750, and a Guest bay is at most 4000. Refused, with the needed bay in the reason.
    const start = arenaWithSideDoors();
    const result = applyGuestOps(start, arena, [
      { op: 'resizeOpening', index: 1, size: { width: 5100, height: 3600 } },
    ]);

    expect(result.applied).toBe(0);
    expect(result.failures[0]?.reason).toContain('needs a bay of');
    expect(result.design.openings[1]?.size).toEqual({ width: 3000, height: 2100 });
  });

  it('accepts the size change and reports a door that fits nowhere, rather than leaving it silently illegal', () => {
    const start = arenaWithSideDoors();
    const result = applyGuestOps(start, arena, [{ op: 'setSpan', mm: 1800 }]);

    // The guest asked for the width, so the width applied; the 5100 mm front door cannot fit a
    // 1800 mm wall and is reported by index, the same way step ② shows it as needing attention.
    expect(result.applied).toBe(1);
    expect(result.design.building.span).toBe(1800);
    expect(result.failures).toHaveLength(1);
    expect(result.failures[0]?.reason).toBe(
      'Opening 1 (roller_door on the front wall) no longer fits after this change.',
    );
  });
});

describe('applyGuestOps places a new or moved opening on the nearest legal spot', () => {
  it('never leaves a door flush against the corner post', () => {
    const start = arenaWithSideDoors();
    const result = applyGuestOps(start, arena, [
      { op: 'addOpening', kind: 'window', wall: 'back', size: { width: 1200, height: 900 }, offset: 0 },
    ]);

    expect(result.applied).toBe(1);
    const added = result.design.openings.at(-1);
    // 100 mm is the engine's wall margin: offset 0 would sit inside the corner post.
    expect(added?.offset).toBe(100);
    expect(openingProblems(result.design, arena)).toEqual([]);
  });

  it('centres a new opening when the visitor named no position', () => {
    const start = arenaWithSideDoors();
    const result = applyGuestOps(start, arena, [
      { op: 'addOpening', kind: 'window', wall: 'back', size: { width: 1200, height: 900 } },
    ]);

    expect(result.applied).toBe(1);
    // Back wall is the span, 15000 mm: centred is (15000 − 1200) / 2 = 6900, but 6900–8100 covers
    // the gable post at 7500 (R3), so it slides to the nearest gap: 6150–7350, 125 mm clear of the post.
    expect(result.design.openings.at(-1)?.offset).toBe(6150);
    expect(openingProblems(result.design, arena)).toEqual([]);
  });

  it('stops a move at the legal margin instead of 0 or past the wall end', () => {
    const start = arenaWithSideDoors();

    const toStart = applyGuestOps(start, arena, [{ op: 'moveOpening', index: 1, wall: 'left', offset: 0 }]);
    expect(toStart.applied).toBe(1);
    // Left wall, first bay from the corner: 100 mm end wall + 300 mm column clearance (R13).
    expect(toStart.design.openings[1]?.offset).toBe(400);

    const toFar = applyGuestOps(start, arena, [{ op: 'moveOpening', index: 1, wall: 'left', offset: 29900 }]);
    expect(toFar.applied).toBe(1);
    // Last bay (26250–30000): 30000 − 400 − 3000 = 26600.
    expect(toFar.design.openings[1]?.offset).toBe(26600);
    expect(openingProblems(toFar.design, arena)).toEqual([]);
  });

  it('still refuses a third door on a full garage wall', () => {
    // Two 820 mm personal-access doors fill the 6000 mm garage's left wall: 2 × 820 + margins.
    const base = guestDesignFromType(garage);
    const full: GuestDesignInput = {
      ...base,
      openings: [
        ...base.openings,
        { type: 'pa_door', wall: 'left', offset: 100, size: { width: 820, height: 2040 } },
        { type: 'pa_door', wall: 'left', offset: 1020, size: { width: 820, height: 2040 } },
      ],
    };
    const before = full.openings.length;
    const result = applyGuestOps(full, garage, [
      { op: 'addOpening', kind: 'pa_door', wall: 'left', size: { width: 820, height: 2040 } },
    ]);

    // The type's own limit is what refuses it first, and the design is untouched.
    expect(result.applied).toBe(0);
    expect(result.failures).toHaveLength(1);
    expect(result.design.openings).toHaveLength(before);
  });
});

describe('refitGuestOpenings', () => {
  it('returns the same object when every opening is already legal', () => {
    const start = arenaWithSideDoors();
    const result = refitGuestOpenings(start, arena);

    // Same reference, not an equal copy: the caller uses identity to decide whether to re-render.
    expect(result.design).toBe(start);
    expect(result.stuck).toEqual([]);

    // Every type's starting design is legal, R3 included: no default door covers a gable post.
    for (const t of GUEST_DEFAULT_TYPES) {
      expect(validateGuestDesign(guestDesignFromType(t), t).filter((x) => x.path.startsWith('openings'))).toEqual([]);
    }
  });

  it('reports an opening that fits nowhere and leaves it where it was', () => {
    const narrow: GuestDesignInput = {
      ...arenaWithSideDoors(),
      building: { ...arenaWithSideDoors().building, span: 1800 },
    };
    const result = refitGuestOpenings(narrow, arena);

    // Index 0 is the 3000 mm front door on an 1800 mm wall.
    expect(result.stuck).toEqual([0]);
    expect(result.design.openings[0]?.offset).toBe(narrow.openings[0]?.offset);
    // The side doors are unaffected and stay centred.
    expect(result.design.openings[1]?.offset).toBe(19100);
  });

  it('reports the side doors when their wall has no length, and leaves them where they were', () => {
    /*
     * A bay list can be emptied by a malformed document even though `validateGuestDesign` refuses it.
     * Length is then 0 — a number, not "unknown" — so the side doors have nowhere to sit. They are
     * reported, not dropped, and keep their offset so the check keeps naming them.
     */
    const base = arenaWithSideDoors();
    const noLength: GuestDesignInput = { ...base, building: { ...base.building, bayWidths: [] } };
    const result = refitGuestOpenings(noLength, arena);

    expect(result.stuck).toEqual([1, 2]);
    expect(result.design.openings[0]?.offset).toBe(base.openings[0]?.offset);
    expect(result.design.openings[1]?.offset).toBe(19100);
  });
});

describe('resizeGuestOpening', () => {
  it('keeps the opening centred on its own centre line', () => {
    const start = arenaWithSideDoors();
    const result = resizeGuestOpening(start, arena, 1, { width: 2400, height: 2100 });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // 19100 + (3000 − 2400) / 2 = 19400: the centre stays at 20600, inside the bay's legal 19050–19800.
    expect(result.design.openings[1]?.offset).toBe(19400);
    expect(result.design.openings[1]?.size).toEqual({ width: 2400, height: 2100 });
  });

  it('returns the placement reason when the new size fits nowhere on the wall', () => {
    const narrow: GuestDesignInput = {
      ...arenaWithSideDoors(),
      building: { ...arenaWithSideDoors().building, span: 1800 },
    };
    const result = resizeGuestOpening(narrow, arena, 0, { width: 5100, height: 3600 });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    // The engine's own sentence, passed through: the guest sees why, not just "it did not fit".
    expect(result.reason).toMatch(/wider than the 1800 mm wall allows/i);

    // R3: on the 15 m gable the posts stand at 3800, 7500 and 11200, so the widest gap is 3575 mm
    // with clearance. A 5100 door fits the wall but no gap: refused, with the reason in plain words.
    const wide = resizeGuestOpening(arenaWithSideDoors(), arena, 0, { width: 5100, height: 3600 });
    expect(wide.ok).toBe(false);
    if (wide.ok) return;
    expect(wide.reason).toMatch(/wider than the gap between them/i);
  });

  it('refuses a side resize when the wall has no length, with the engine reason', () => {
    /*
     * A bay list emptied by a malformed document gives a 0 mm wall rather than a "no dimensions"
     * shed: `length` is the sum of the bays, and it is a number even when there are none. So the
     * resize is refused with the real reason instead of being applied to a wall that does not exist.
     * (`resizeGuestOpening`'s "keep the position, take the size" branch is for an undefined building
     * size, which a `GuestDesignInput` cannot produce — it is a guard, not a path the page reaches.)
     */
    const base = arenaWithSideDoors();
    const noLength: GuestDesignInput = { ...base, building: { ...base.building, bayWidths: [] } };
    const result = resizeGuestOpening(noLength, arena, 1, { width: 4200, height: 3600 });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toMatch(/wider than the 0 mm wall allows/i);
  });
});
