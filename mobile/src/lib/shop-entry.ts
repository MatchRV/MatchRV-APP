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
