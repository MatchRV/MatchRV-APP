import { emptyFilter, rvTypeFromWire, type DealerInquiryReceipt } from './models/rv';

export function entryFilter(search: string) {
  const query = new URLSearchParams(search);
  if (query.get('from') !== 'home') return emptyFilter();
  const type = rvTypeFromWire(query.get('type'));
  const zip = query.get('zip') ?? '';
  const price = query.get('max') ?? '';
  const local = /^\d{5}$/.test(zip);
  return emptyFilter({
    rvTypes: type ? [type] : [],
    priceMaxUsd: /^[1-9]\d{0,6}$/.test(price) && Number(price) <= 2000000 ? Number(price) : null,
    location: local ? zip : '',
    radiusMiles: local ? 250 : null,
  });
}

export function receiptTitle(receipt: Pick<DealerInquiryReceipt, 'dryRun' | 'status'>) {
  if (receipt.dryRun || receipt.status === 'dry_run') return 'Test only · nothing sent';
  switch (receipt.status) {
    case 'failed': return 'Delivery failed';
    case 'queued_for_matchrv': return 'Queued for MatchRV to forward';
    case 'forwarded': return 'Forwarded by MatchRV';
    case 'delivered': return 'Sent to the dealership';
    case 'replied': return 'Dealer replied';
    default: return 'Check inquiry status';
  }
}

type EventName = 'inquiry_open' | 'preview_ready' | 'preview_error' | 'confirm_click' | 'send_error' | 'dealer_listing' | 'dealer_site';

// Web only. Never send contact fields, raw destinations, ZIPs, messages or tokens.
// Submission and delivery counts come exclusively from the server.
export function trackShop(action: EventName, unitId: string) {
  try {
    if (typeof window === 'undefined' || window.location?.hostname !== 'matchrv.com') return;
    const key = 'matchrv.shop.session';
    let session = window.sessionStorage.getItem(key);
    if (!session) {
      session = window.crypto.randomUUID();
      window.sessionStorage.setItem(key, session);
    }
    const outbound = action === 'dealer_listing' || action === 'dealer_site';
    const event = outbound ? 'website_dealer_click' : 'website_inquiry_step';
    const body = { event, surface: 'listing_detail', action, listing_id: unitId, session_id: session };
    void fetch('/api/analytics/product', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), keepalive: true, referrerPolicy: 'no-referrer',
    }).catch(() => {});
  } catch { /* Tracking must never block shopping. */ }
}
