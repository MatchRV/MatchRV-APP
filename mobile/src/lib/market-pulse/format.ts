import { formatPrice } from '@/lib/format';

import type { DealRating, MarketPulseComps } from './types';

export interface DealBadgeMeta {
  label: string;
  tone: 'positive' | 'neutral' | 'warn' | 'muted';
}

export function dealBadgeMeta(rating: DealRating | string | null | undefined): DealBadgeMeta {
  switch (rating) {
    case 'GREAT_DEAL':
      return { label: 'Great Deal', tone: 'positive' };
    case 'FAIR_MARKET':
      return { label: 'Fair Market', tone: 'neutral' };
    case 'ABOVE_MARKET':
      return { label: 'Above Market', tone: 'warn' };
    case 'CALL_FOR_PRICE':
      return { label: 'Call for Price', tone: 'muted' };
    default:
      return { label: 'Insufficient Comps', tone: 'muted' };
  }
}

export function formatSignedPct(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(1)}%`;
}

export function formatCompTier(tier: string): string {
  switch (tier) {
    case 'TIER_1_EXACT_FLOORPLAN':
      return 'Exact Floorplan Comps';
    case 'TIER_2_MODEL_SPECS':
      return 'Model & Spec Peer Comps';
    case 'TIER_3_SEGMENT_PEERS':
      return 'Segment Peer Comps';
    default:
      return tier;
  }
}

export function verifiedClosingDisplay(
  comps: Pick<
    MarketPulseComps,
    'k_anonymity_met' | 'verified_closing_median' | 'verified_distinct_dealers' | 'k_anonymity_min_dealers'
  >,
): { available: boolean; headline: string; detail: string } {
  const minDealers = comps.k_anonymity_min_dealers || 3;
  if (comps.k_anonymity_met && comps.verified_closing_median != null && comps.verified_closing_median > 0) {
    return {
      available: true,
      headline: formatPrice(comps.verified_closing_median),
      detail: `Verified across ${comps.verified_distinct_dealers} distinct dealerships (k ≥ ${minDealers})`,
    };
  }
  return {
    available: false,
    headline: 'Unavailable / Collecting',
    detail: `Requires verified closings from ≥ ${minDealers} distinct dealerships (${comps.verified_distinct_dealers} so far). Inferred delistings are never blended.`,
  };
}
