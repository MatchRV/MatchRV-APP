import { cleanAppPath, toPayload, webTrackingAllowed } from '../web-analytics';

describe('website analytics for /app', () => {
  it('tracks only on matchrv.com, and never with GPC or an opt-out', () => {
    expect(webTrackingAllowed({ host: 'matchrv.com', gpc: false, optedOut: false })).toBe(true);
    expect(webTrackingAllowed({ host: 'www.matchrv.com', gpc: false, optedOut: false })).toBe(true);
    expect(webTrackingAllowed({ host: 'matchrv.com', gpc: true, optedOut: false })).toBe(false);
    expect(webTrackingAllowed({ host: 'matchrv.com', gpc: false, optedOut: true })).toBe(false);
    expect(webTrackingAllowed({ host: 'localhost', gpc: false, optedOut: false })).toBe(false);
    expect(webTrackingAllowed({ host: 'matchrv-app.web.app', gpc: false, optedOut: false })).toBe(false);
    expect(webTrackingAllowed(null)).toBe(false);
  });

  it('removes unit ids from paths', () => {
    expect(cleanAppPath('/')).toBe('/app');
    expect(cleanAppPath('/rv/vin:1ABC234')).toBe('/app/rv');
    expect(cleanAppPath('/inquiry/stk:9981?x=1')).toBe('/app/inquiry');
    expect(cleanAppPath('/tow-fit/vin:1ABC')).toBe('/app/tow-fit');
    expect(cleanAppPath('/saved')).toBe('/app/saved');
    expect(cleanAppPath('/weird path@x')).toBe('/app');
  });

  it('builds payloads the server allowlist accepts', () => {
    expect(toPayload({ event: 'website_page_view', path: '/app/rv' }, 's_12345678')).toEqual({
      event: 'website_page_view', source: 'website', session_id: 's_12345678', path: '/app/rv', surface: 'app',
    });
    expect(toPayload({ event: 'website_card_viewed', listingId: 'vin:1', surface: 'swipe' })).toEqual({
      event: 'website_card_viewed', source: 'website', listing_id: 'vin:1', surface: 'swipe',
    });
    expect(toPayload({ event: 'website_dealer_click', listingId: 'fictional-unit-1' }, 's_12345678')).toEqual({
      event: 'website_dealer_click', source: 'website', session_id: 's_12345678', listing_id: 'fictional-unit-1', surface: 'listing_detail',
    });
    expect(toPayload({ event: 'website_inventory_attention', listingId: 'vin:1', action: 'like' })).toMatchObject({ action: 'like', surface: 'swipe' });
    expect(toPayload({ event: 'website_cta_click', cta: 'contact_dealer_send', listingId: 'vin:1' })).toMatchObject({
      cta: 'contact_dealer_send', listing_id: 'vin:1', surface: 'app',
    });
  });
});
