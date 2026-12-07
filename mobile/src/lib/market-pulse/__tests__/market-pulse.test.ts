import { SITE_NAV_LINKS } from '@/lib/nav-links';

import { assertShopperSafePath, MarketPulseClient } from '../client';
import { dealBadgeMeta, formatSignedPct, verifiedClosingDisplay } from '../format';

describe('MarketPulseClient customer-surface isolation', () => {
  it('allows only shopper-safe non-colliding paths', () => {
    expect(() => assertShopperSafePath('/api/pulse?condition=USED')).not.toThrow();
    expect(() => assertShopperSafePath('/api/market-pulse/listings/match?vin=573ABC')).not.toThrow();
    expect(() => assertShopperSafePath('/api/alerts', 'GET')).not.toThrow();
    expect(() => assertShopperSafePath('/api/alerts', 'POST')).not.toThrow();
    expect(() => assertShopperSafePath('/api/closing-verifications', 'POST')).not.toThrow();
    expect(() => assertShopperSafePath('/api/closing-verifications/mine', 'GET')).not.toThrow();
  });

  it('hard-blocks dealer, ingestion, leads, persona-switch, and global closing PII paths', () => {
    const blocked: [string, string?][] = [
      ['/api/dealer/overview'],
      ['/api/dealer/coop-sync', 'POST'],
      ['/api/market-pulse/dealer/overview'],
      ['/api/ingestion/runs'],
      ['/api/ingestion/simulate-daily', 'POST'],
      ['/api/market-pulse/ingestion/json', 'POST'],
      ['/api/leads', 'GET'],
      ['/api/leads', 'POST'],
      ['/api/market-pulse/leads', 'GET'],
      ['/api/auth/personas'],
      ['/api/auth/switch', 'POST'],
      ['/api/closing-verifications', 'GET'],
      ['/api/listings'], // Express owns /api/listings* on matchrv.com
    ];
    for (const [p, method] of blocked) {
      expect(() => assertShopperSafePath(p, method)).toThrow();
    }
  });

  it('strips any X-Demo-Persona header and routes unit matches to /api/market-pulse/listings/match', async () => {
    let seenUrl = '';
    let seenHeaders: Headers | null = null;
    const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seenUrl = String(input);
      seenHeaders = new Headers(init?.headers);
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({ matched_by: 'segment', comps: { deal_rating: 'FAIR_MARKET' } }),
      } as Response;
    }) as typeof fetch;

    const client = new MarketPulseClient({ baseUrl: 'https://matchrv.com', fetchImpl: mockFetch });
    await client.request('/api/pulse?condition=USED', {
      headers: { 'X-Demo-Persona': 'dealer_pro_coop' },
    });
    expect(seenUrl).toBe('https://matchrv.com/api/pulse?condition=USED');
    expect(seenHeaders!.has('X-Demo-Persona')).toBe(false);

    await client.matchUnitIntel({
      unitId: 'vin:573GD2222N1234567',
      vin: '573GD2222N1234567',
      rvType: 'fifth_wheel',
      condition: 'used',
      year: 2022,
      make: 'Grand Design',
      model: 'Reflection',
      floorplanCode: '337RLS',
      lengthFt: 35.5,
      slideouts: 3,
      priceUsd: null, // Call for Price
    });
    expect(seenUrl).toContain('https://matchrv.com/api/market-pulse/listings/match?');
    expect(seenUrl).toContain('is_call_for_price=true');
    expect(seenUrl).toContain('unit_id=vin%3A573GD2222N1234567');
  });

  it('calls the global fetch without rebinding it to the client (browser "Illegal invocation")', async () => {
    const original = globalThis.fetch;
    // Browsers reject window.fetch when `this` is anything but the window/undefined.
    const strictFetch = function (this: unknown) {
      if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
      return Promise.resolve({ ok: true, status: 200, statusText: 'OK', json: async () => ({}) } as Response);
    };
    globalThis.fetch = strictFetch as unknown as typeof fetch;
    try {
      const client = new MarketPulseClient({ baseUrl: 'https://matchrv.com' });
      await expect(client.request('/api/pulse?condition=USED')).resolves.toEqual({});
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('Honest comp formatting & k>=3 privacy enforcement', () => {
  it('labels deal ratings including Call for Price and Insufficient Comps honestly', () => {
    expect(dealBadgeMeta('GREAT_DEAL')).toEqual({ label: 'Great Deal', tone: 'positive' });
    expect(dealBadgeMeta('FAIR_MARKET')).toEqual({ label: 'Fair Market', tone: 'neutral' });
    expect(dealBadgeMeta('ABOVE_MARKET')).toEqual({ label: 'Above Market', tone: 'warn' });
    expect(dealBadgeMeta('CALL_FOR_PRICE')).toEqual({ label: 'Call for Price', tone: 'muted' });
    expect(dealBadgeMeta('INSUFFICIENT_DATA')).toEqual({ label: 'Insufficient Comps', tone: 'muted' });
    expect(formatSignedPct(-6.4)).toBe('-6.4%');
    expect(formatSignedPct(4.2)).toBe('+4.2%');
    expect(formatSignedPct(null)).toBe('—');
  });

  it('hides verified closing medians whenever k_anonymity_met is false (<3 distinct dealers)', () => {
    const blocked = verifiedClosingDisplay({
      k_anonymity_met: false,
      verified_closing_median: 52000,
      verified_distinct_dealers: 2,
      k_anonymity_min_dealers: 3,
    });
    expect(blocked.available).toBe(false);
    expect(blocked.headline).toMatch(/Unavailable/i);
    expect(blocked.detail).toMatch(/Inferred delistings are never blended/i);

    const allowed = verifiedClosingDisplay({
      k_anonymity_met: true,
      verified_closing_median: 52000,
      verified_distinct_dealers: 4,
      k_anonymity_min_dealers: 3,
    });
    expect(allowed.available).toBe(true);
    expect(allowed.headline).toBe('$52,000');
  });
});

describe('Consumer navigation has zero dealer workspace leaks', () => {
  it('SiteNav exposes /pulse and contains zero /dealer links or persona controls', () => {
    const hrefs = SITE_NAV_LINKS.map((l) => String(l.href));
    const labels = SITE_NAV_LINKS.map((l) => l.label);
    expect(hrefs).toContain('/pulse');
    expect(hrefs.some((h) => h.includes('dealer'))).toBe(false);
    expect(labels.some((l) => /dealer|persona/i.test(l))).toBe(false);
  });
});
