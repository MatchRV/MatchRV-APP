import { applyQuickSearch, looksLikeLocation, parseQuickSearchInput } from '../quick-search';
import { emptyFilter } from '../../models/rv';

describe('quick-search', () => {
  it('recognizes ZIP codes, City/ST, and US states as locations', () => {
    expect(looksLikeLocation('78701')).toBe(true);
    expect(looksLikeLocation('78701-1234')).toBe(true);
    expect(looksLikeLocation('Austin, TX')).toBe(true);
    expect(looksLikeLocation('TX')).toBe(true);
    expect(looksLikeLocation('Texas')).toBe(true);
    expect(looksLikeLocation('Airstream')).toBe(false);
    expect(looksLikeLocation('Forest River Salem')).toBe(false);
  });

  it('splits RV name and location cleanly', () => {
    expect(parseQuickSearchInput('78701')).toEqual({ query: '', location: '78701' });
    expect(parseQuickSearchInput('Austin, TX')).toEqual({ query: '', location: 'Austin, TX' });
    expect(parseQuickSearchInput('Airstream')).toEqual({ query: 'Airstream', location: '' });
    expect(parseQuickSearchInput('Airstream near 78701')).toEqual({ query: 'Airstream', location: '78701' });
    expect(parseQuickSearchInput('Class C in Austin, TX')).toEqual({ query: 'Class C', location: 'Austin, TX' });
    expect(parseQuickSearchInput('   ')).toEqual({ query: '', location: '' });
  });

  it('applies quick search to filter with sensible default radius', () => {
    const base = emptyFilter();
    const byZip = applyQuickSearch(base, '78701');
    expect(byZip.location).toBe('78701');
    expect(byZip.radiusMiles).toBe(150);
    expect(byZip.query).toBe('');

    const byName = applyQuickSearch(byZip, 'Winnebago');
    expect(byName.query).toBe('Winnebago');
    expect(byName.location).toBe('78701');

    const cleared = applyQuickSearch(byName, '');
    expect(cleared.query).toBe('');
    expect(cleared.location).toBe('');
    expect(cleared.radiusMiles).toBeNull();
  });
});
