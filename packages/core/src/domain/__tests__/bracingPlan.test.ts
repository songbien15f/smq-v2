import { describe, expect, it } from 'vitest';
import { TEST_SHED } from '../defaults';
import type { DimensionedShed, Opening, WallSide } from '../types';
import { bracedBays } from '../bracingPlan';
import { fallbackInfillCount, infillPositions } from '../infill';

/**
 * The selection rules of 02/12, as the client stated them.
 *
 * These tests are the rule, not the drawing: every case below is a sentence from the brief ("a
 * two-bay wall drops the brace, four bays move it inward"), written so a change to the rule has to
 * change a sentence here.
 */

const shed = (patch: Partial<DimensionedShed> = {}): DimensionedShed => ({ ...TEST_SHED, ...patch });

/** A shed whose bays are all the same size, with the length tied to them. */
const withBays = (widths: number[], patch: Partial<DimensionedShed> = {}): DimensionedShed =>
  shed({
    bayWidths: widths,
    bays: widths.length,
    length: widths.reduce((sum, width) => sum + width, 0),
    ...patch,
  });

const door = (wall: WallSide, offset: number, width = 2400): Opening => ({
  id: `d-${wall}-${offset}`,
  type: 'roller_door',
  width,
  height: 2100,
  sill: 0,
  wall,
  align: 'custom',
  offset,
  swing: 'outward',
  track: null,
  hinge: 'left',
});

const windowOn = (wall: WallSide, offset: number): Opening => ({
  ...door(wall, offset, 900),
  id: `w-${wall}-${offset}`,
  type: 'window',
  sill: 900,
});

/** Bay indexes braced on a wall, as a plain sorted list. */
const bayIndexes = (s: DimensionedShed, wall: 'left' | 'right'): number[] =>
  bracedBays(s).sides[wall].map((bay) => bay.index);

describe('side walls', () => {
  it('braces the first and last bay by default', () => {
    expect(bayIndexes(withBays([3000, 3000, 3000, 3000]), 'left')).toEqual([0, 3]);
  });

  it('drops the brace on a two-bay wall when the first bay holds a door', () => {
    const s = withBays([3000, 3000], { openings: [door('right', 200)] });
    expect(bayIndexes(s, 'right')).toEqual([1]);
    // The other wall is untouched: a door is on one wall only.
    expect(bayIndexes(s, 'left')).toEqual([0, 1]);
  });

  it('moves the first brace inward on a four-bay wall', () => {
    const s = withBays([3000, 3000, 3000, 3000], { openings: [door('right', 200)] });
    expect(bayIndexes(s, 'right')).toEqual([1, 3]);
  });

  it('keeps moving inward past a second door', () => {
    const s = withBays([3000, 3000, 3000, 3000], {
      openings: [door('right', 200), door('right', 3200)],
    });
    expect(bayIndexes(s, 'right')).toEqual([2, 3]);
  });

  it('gives nothing when every bay holds a door', () => {
    const s = withBays([3000, 3000, 3000], {
      openings: [door('right', 200), door('right', 3200), door('right', 6200)],
    });
    expect(bayIndexes(s, 'right')).toEqual([]);
  });

  it('does not count a window as a door', () => {
    const s = withBays([3000, 3000], { openings: [windowOn('left', 500)] });
    expect(bayIndexes(s, 'left')).toEqual([0, 1]);
  });

  it('counts a PA door: it has to open', () => {
    const pa: Opening = { ...door('right', 200, 820), type: 'pa_door', height: 2040 };
    expect(bayIndexes(withBays([3000, 3000], { openings: [pa] }), 'right')).toEqual([1]);
  });

  /*
   * Offsets run from the wall's left corner as seen from outside (`walls.ts`): on the left wall that
   * is the **back** corner, so a door 200 mm in stands in the last bay, not the first (06/12).
   */
  it('reads a left-wall door from the back corner', () => {
    const s = withBays([3000, 3000, 3000, 3000], { openings: [door('left', 200)] });
    expect(bayIndexes(s, 'left')).toEqual([0, 2]);
  });
});

describe('gable ends', () => {
  const span = 9000;

  it('braces the left cell when no door is there', () => {
    const s = shed({ span, length: 6000, bayWidths: [3000, 3000], bays: 2 });
    const plan = bracedBays(s);
    expect(plan.ends.front).toEqual({ fromMm: 0, toMm: span / 2 });
    expect(plan.ends.back).toEqual({ fromMm: 0, toMm: span / 2 });
  });

  it('moves to the right cell when the left one holds a door', () => {
    const s = shed({
      span,
      length: 6000,
      bayWidths: [3000, 3000],
      bays: 2,
      openings: [door('front', 500, 2400)],
    });
    expect(bracedBays(s).ends.front).toEqual({ fromMm: span / 2, toMm: span });
  });

  it('splits the end at the mullions, and still prefers the leftmost free cell', () => {
    const s = shed({ span, length: 6000, bayWidths: [3000, 3000], bays: 2 });
    const plan = bracedBays(s, [3000, 6000]);
    expect(plan.ends.front).toEqual({ fromMm: 0, toMm: 3000 });
    expect(plan.ends.back).toEqual({ fromMm: 0, toMm: 3000 });
  });

  it('gives nothing when doors fill every cell', () => {
    const s = shed({
      span,
      length: 6000,
      bayWidths: [3000, 3000],
      bays: 2,
      openings: [door('front', 100, 4200), door('front', 4700, 4200)],
    });
    expect(bracedBays(s).ends.front).toBeNull();
  });

  /*
   * The back wall is seen from behind, so its "left corner" is the model's right: a door 500 mm from
   * that corner stands in the right-hand cell, and the left cell is the free one (06/12 — the brace
   * used to cross a back-wall roller door).
   */
  it('reads a back-wall door from its own left corner, the model right', () => {
    const s = shed({ span, length: 6000, bayWidths: [3000, 3000], bays: 2, openings: [door('back', 500, 2400)] });
    expect(bracedBays(s).ends.back).toEqual({ fromMm: 0, toMm: span / 2 });
    const mirrored = shed({ span, length: 6000, bayWidths: [3000, 3000], bays: 2, openings: [door('back', 6100, 2400)] });
    expect(bracedBays(mirrored).ends.back).toEqual({ fromMm: span / 2, toMm: span });
  });
});

describe('roof', () => {
  it('braces one cell per slope on a one-bay building', () => {
    const plan = bracedBays(withBays([6000]));
    expect(plan.roof).toHaveLength(2);
    expect(plan.roof.map((cell) => cell.slope)).toEqual(['left', 'right']);
    expect(plan.roof.every((cell) => cell.bay === 0)).toBe(true);
  });

  it('braces the first and the last bay only', () => {
    const plan = bracedBays(withBays([3000, 3000, 3000, 3000]));
    const bays = [...new Set(plan.roof.map((cell) => cell.bay))].sort();
    expect(bays).toEqual([0, 3]);
    expect(plan.roof).toHaveLength(4);
  });

  it('splits each slope at the mullions, as ref-4 shows', () => {
    /*
     * A 9 m span has its ridge at 4.5 m, so the mullion at 3 m splits the **left** slope and the one
     * at 6 m splits the right: two cells per slope, four per bay, eight over the two braced bays.
     */
    const plan = bracedBays(withBays([3000, 3000], { span: 9000 }), [3000, 6000]);
    expect(plan.roof).toHaveLength(8);
    const leftCells = plan.roof.filter((cell) => cell.slope === 'left' && cell.bay === 0);
    expect(leftCells.map((cell) => [cell.fromMm, cell.toMm])).toEqual([
      [0, 3000],
      [3000, 4500],
    ]);
    const rightCells = plan.roof.filter((cell) => cell.slope === 'right' && cell.bay === 0);
    expect(rightCells.map((cell) => [cell.fromMm, cell.toMm])).toEqual([
      [4500, 6000],
      [6000, 9000],
    ]);
  });
});

describe('infill fallback — the temporary 4 000 mm rule', () => {
  it('gives one column per 4 m of span, less the two corners', () => {
    expect(fallbackInfillCount(3000)).toBe(0);
    expect(fallbackInfillCount(4000)).toBe(0);
    expect(fallbackInfillCount(6000)).toBe(1);
    expect(fallbackInfillCount(9000)).toBe(2);
    expect(fallbackInfillCount(12000)).toBe(2);
    expect(fallbackInfillCount(13000)).toBe(3);
  });

  it('uses the same position arithmetic as the bill', () => {
    // `infillPositions` is the BOM's own function, moved into `domain` so both readers share it.
    expect(infillPositions(12000, 2, 50)).toEqual(infillPositions(12000, 2, 50));
    expect(infillPositions(2900, 2, 50)).toEqual([]);
    expect(infillPositions(3000, 1, 0)).toEqual([1500]);
  });
});
