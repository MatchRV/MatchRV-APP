import {
  arrivalAlertToFilter,
  computeArrivalAlertUpdate,
  createArrivalAlertRecord,
  parseMaxPriceInput,
  validateArrivalAlertInput,
} from '../arrival-alerts';

describe('arrival-alerts', () => {
  it('validates RV query and email', () => {
    expect(validateArrivalAlertInput({ query: '', email: 'a@b.com' })).toMatch(/Enter the RV model/);
    expect(validateArrivalAlertInput({ query: 'Tiffin Allegro Open Road 36UA', email: 'bad-email' })).toMatch(/valid email/);
    expect(validateArrivalAlertInput({ query: 'Tiffin Allegro Open Road 36UA', email: 'buyer@example.com' })).toBeNull();
  });

  it('parses formatted max price strings', () => {
    expect(parseMaxPriceInput('$175,000')).toBe(175000);
    expect(parseMaxPriceInput('90000')).toBe(90000);
    expect(parseMaxPriceInput('')).toBeNull();
  });

  it('converts watch alert to search filter', () => {
    const f = arrivalAlertToFilter({
      query: 'Tiffin Allegro Open Road 36UA',
      location: 'Austin, TX',
      maxPriceUsd: 180000,
    });
    expect(f.query).toBe('Tiffin Allegro Open Road 36UA');
    expect(f.location).toBe('Austin, TX');
    expect(f.radiusMiles).toBe(250);
    expect(f.priceMaxUsd).toBe(180000);
  });

  it('tracks newly arrived matching units without duplicates', () => {
    const created = createArrivalAlertRecord(
      { query: 'Tiffin Allegro Open Road 36UA', email: 'buyer@example.com' },
      ['u1'],
      false,
      () => 1000,
    );
    expect(created.matchedUnitIds).toEqual(['u1']);
    expect(created.newMatchUnitIds).toEqual([]);

    const updated = computeArrivalAlertUpdate(created, ['u1', 'u2', 'u3'], () => 2000);
    expect(updated.matchedUnitIds).toEqual(['u1', 'u2', 'u3']);
    expect(updated.newMatchUnitIds).toEqual(['u2', 'u3']);
    expect(updated.lastCheckedAtMs).toBe(2000);
  });
});
