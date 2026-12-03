import { describe, expect, it } from 'vitest';
import { estimateSuburbWindRegion, normaliseSuburbName } from '../suburbWindRegion';

/**
 * The suburb-mode wind region, from the generated ABS/GA table.
 *
 * The table is built offline (`tools/wind-suburb/build.py`): ABS suburb polygons, each tested against
 * every wind-region polygon with a 2 km margin. A suburb that touches one region gets its letter; two
 * or more, none, or a name that cannot be matched answers `null`, and the page keeps saying
 * "confirmed in your quote".
 */
describe('normaliseSuburbName', () => {
  it('upper-cases and trims', () => {
    expect(normaliseSuburbName('  homebush ')).toBe('HOMEBUSH');
  });

  it("drops ABS's disambiguating suffix", () => {
    expect(normaliseSuburbName('Ashford (NSW)')).toBe('ASHFORD');
    expect(normaliseSuburbName('Richmond (Vic.)')).toBe('RICHMOND');
  });
});

describe('estimateSuburbWindRegion', () => {
  it('answers Region A for a suburb well inside it', () => {
    // Homebush NSW 2140 — the suburb the price book's list has, and a Region A address.
    expect(estimateSuburbWindRegion('Homebush', 'NSW')).toBe('A');
    expect(estimateSuburbWindRegion('Melbourne', 'VIC')).toBe('A');
  });

  it('accepts the name with its ABS suffix', () => {
    expect(estimateSuburbWindRegion('Homebush (NSW)', 'NSW')).toBe('A');
  });

  it('answers null for a suburb that straddles the A/B boundary', () => {
    // Bundarra, NSW: the SAL polygon reaches both regions inside the 2 km margin, so the table left
    // it out on purpose (picked from the build's own output).
    expect(estimateSuburbWindRegion('Bundarra', 'NSW')).toBeNull();
  });

  it('answers null for a name the table does not have', () => {
    expect(estimateSuburbWindRegion('Nowhereville', 'NSW')).toBeNull();
    expect(estimateSuburbWindRegion('', 'NSW')).toBeNull();
  });

  it('answers null for a state code outside the eight', () => {
    expect(estimateSuburbWindRegion('Homebush', 'ZZ')).toBeNull();
  });

  it('answers the city centre’s region for the plain city name (03/12 aliases)', () => {
    // The price book writes "Cairns"; ABS calls the centre "Cairns City". The build adds the plain
    // name only where no SAL has it, the book lists it, and its aliases agree on one letter.
    expect(estimateSuburbWindRegion('Cairns', 'QLD')).toBe('C');
    expect(estimateSuburbWindRegion('Townsville', 'QLD')).toBe('C');
    expect(estimateSuburbWindRegion('Darwin', 'NT')).toBe('C');
    expect(estimateSuburbWindRegion('Brisbane', 'QLD')).toBe('B');
    expect(estimateSuburbWindRegion('Bundaberg', 'QLD')).toBe('C');
    expect(estimateSuburbWindRegion('Gladstone', 'QLD')).toBe('C');
    expect(estimateSuburbWindRegion('Rockhampton', 'QLD')).toBe('C');
  });

  it('keeps the other Gladstones, the nulls and the known suburbs unchanged', () => {
    expect(estimateSuburbWindRegion('Gladstone', 'NSW')).toBe('A');
    expect(estimateSuburbWindRegion('Gladstone', 'TAS')).toBe('A');
    expect(estimateSuburbWindRegion('Bundarra', 'NSW')).toBeNull();
    expect(estimateSuburbWindRegion('Canberra', 'ACT')).toBeNull();
    expect(estimateSuburbWindRegion('Homebush', 'NSW')).toBe('A');
    expect(estimateSuburbWindRegion('Melbourne', 'VIC')).toBe('A');
    expect(estimateSuburbWindRegion('Parramatta', 'NSW')).toBe('A');
  });
});
