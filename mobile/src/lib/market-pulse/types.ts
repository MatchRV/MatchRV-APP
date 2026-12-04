// Shopper-only Market Pulse types for matchrv.com.
// Strictly excludes dealer workspace, repricing recommendations, DMS co-op, and persona types.

export type DealRating =
  | 'GREAT_DEAL'
  | 'FAIR_MARKET'
  | 'ABOVE_MARKET'
  | 'CALL_FOR_PRICE'
  | 'INSUFFICIENT_DATA';

export interface PriceDropThreshold {
  minDropPct: number;
  minDropAmountUsd: number;
}

export interface MarketPulseSampleComp {
  id: number;
  title: string;
  condition: string;
  length_ft: number;
  slide_outs: number;
  asking_price: number | null;
  dealer_name: string;
  state: string;
  macro_region: string;
  days_on_market: number;
}

export interface MarketPulseComps {
  match_tier: string;
  confidence_score: string;
  deal_rating: DealRating;
  active_comp_count: number;
  inferred_delist_comp_count: number;
  asking_median: number | null;
  asking_p25: number | null;
  asking_p75: number | null;
  vs_asking_pct: number | null;
  vs_asking_dollars: number | null;
  verified_comp_count: number;
  verified_distinct_dealers: number;
  k_anonymity_min_dealers: number;
  k_anonymity_met: boolean;
  verified_geo_scope: string;
  verified_closing_median: number | null;
  verified_closing_p25: number | null;
  verified_closing_p75: number | null;
  asking_to_sold_spread_pct: number | null;
  vs_verified_dollars: number | null;
  sample_comps: MarketPulseSampleComp[];
}

export interface MarketPulsePricePoint {
  id: number;
  captured_at: string;
  asking_price: number | null;
  is_call_for_price: boolean;
  event_type: string;
  note: string | null;
}

export interface MarketPulseUnitIntel {
  matched_by: 'vin' | 'segment';
  listing_id: number | null;
  vin: string | null;
  true_dom: number | null;
  relist_count: number;
  price_drop_count: number;
  total_price_drop_amount: number;
  original_price: number | null;
  current_price: number | null;
  is_call_for_price: boolean;
  verification_tier: string;
  comps: MarketPulseComps;
  price_history: MarketPulsePricePoint[];
}

export interface MarketPulseReport {
  condition_filter: string;
  methodology: {
    lane: string;
    k_anonymity_rule: string;
    anti_gaming: string;
  };
  provenance_breakdown: {
    total_tracked_units: number;
    active_listings: number;
    verified_transactions: number;
    verified_from_dms_coop: number;
    verified_from_buyer_bill_of_sale: number;
    dealer_confirmed_no_price: number;
    inferred_delistings: number;
    participating_dealers: number;
    coop_contributing_dealers: number;
  };
  headline_metrics: {
    asking_to_sold_spread_pct: number | null;
    pct_sold_without_drop_verified: number | null;
    pct_sold_without_drop_inferred: number | null;
    median_dom_active: number | null;
    median_dom_verified_sold: number | null;
    national_asking_median: number | null;
    national_verified_closing_median: number | null;
    used_share_of_active_pct: number;
  };
  used_vs_new: {
    used: {
      active_count: number;
      asking_median: number | null;
      verified_closing_median: number | null;
      asking_to_sold_spread_pct: number | null;
      median_dom: number | null;
      pct_sold_without_drop_verified: number | null;
    };
    new: {
      active_count: number;
      asking_median: number | null;
      verified_closing_median: number | null;
      asking_to_sold_spread_pct: number | null;
      median_dom: number | null;
      pct_sold_without_drop_verified: number | null;
    };
  };
  by_class: {
    rv_class: string;
    label: string;
    active_count: number;
    asking_median: number | null;
    verified_count: number;
    verified_distinct_dealers: number;
    k_anonymity_met: boolean;
    verified_closing_median: number | null;
    asking_to_sold_spread_pct: number | null;
    median_dom_active: number | null;
    median_dom_sold: number | null;
    pct_sold_without_drop_verified: number | null;
    pct_sold_without_drop_inferred: number | null;
  }[];
  by_region: {
    macro_region: string;
    active_count: number;
    asking_median: number | null;
    price_index_vs_national: number | null;
    verified_count: number;
    k_anonymity_met: boolean;
    verified_distinct_dealers: number;
    verified_closing_median: number | null;
    asking_to_sold_spread_pct: number | null;
    median_dom: number | null;
  }[];
}

export interface ClosingVerificationInput {
  listingId?: number | null;
  vin: string;
  buyerEmail: string;
  closingPriceUsd: number;
  dealerName?: string | null;
  documentRef: string;
}

export interface ClosingVerificationReceipt {
  id: number;
  vin: string;
  listing_id: number | null;
  matched_title: string | null;
  closing_price: number;
  verification_status: string;
  perk_awarded: string;
  message: string;
}

export interface VinAlertInput {
  listingId?: number | null;
  vin: string;
  label: string;
  userEmail?: string;
  minDropPct: number;
  minDropAmountUsd: number;
}
