// Price-drop check — mirrors MatchRvViewModel.refreshSavedPricesNow + repository.updateSavedRvPrice,
// upgraded with anti-noise threshold filtering (minDropPct / minDropAmountUsd) and honest failure reporting.
import { clamp } from '../mcp/json';
import type { SavedRvRecord } from '../models/firestore';

/** Kotlin only re-checks the first 10 saved RVs per run. */
export const PRICE_CHECK_LIMIT = 10;

export interface PriceDropThresholds {
  minDropPct: number;
  minDropAmountUsd: number;
}

export const DEFAULT_PRICE_DROP_THRESHOLDS: PriceDropThresholds = {
  minDropPct: 2.0,
  minDropAmountUsd: 500,
};

export interface SavedPriceUpdate {
  lastCheckedPriceUsd: number;
  hasPriceDrop: boolean;
  dropAmountUsd: number;
  dropPct: number;
}

/**
 * Returns the Firestore update for one saved RV given its live price, or null when the live price
 * is missing/non-positive (skips Call-for-Price / unpriced units without failing).
 * Honors shopper thresholds (minDropPct OR minDropAmountUsd) so minor noise ticks do not alert.
 */
export function computeSavedPriceUpdate(
  savedBaselinePriceUsd: number,
  livePriceUsd: number | null | undefined,
  thresholds: PriceDropThresholds = DEFAULT_PRICE_DROP_THRESHOLDS,
): SavedPriceUpdate | null {
  if (livePriceUsd == null || !(livePriceUsd > 0)) return null;
  const clamped = clamp(livePriceUsd, 0, 5_000_000);
  if (!(savedBaselinePriceUsd > 0) || clamped >= savedBaselinePriceUsd) {
    return { lastCheckedPriceUsd: clamped, hasPriceDrop: false, dropAmountUsd: 0, dropPct: 0 };
  }
  const dropAmountUsd = Math.round(savedBaselinePriceUsd - clamped);
  const dropPct = Number(((dropAmountUsd / savedBaselinePriceUsd) * 100).toFixed(2));
  const meetsPct = thresholds.minDropPct <= 0 || dropPct >= thresholds.minDropPct;
  const meetsAmt = thresholds.minDropAmountUsd <= 0 || dropAmountUsd >= thresholds.minDropAmountUsd;
  const hasPriceDrop = dropAmountUsd > 0 && (meetsPct || meetsAmt);
  return { lastCheckedPriceUsd: clamped, hasPriceDrop, dropAmountUsd, dropPct };
}

export function selectRvsForPriceCheck(saved: SavedRvRecord[]): SavedRvRecord[] {
  return saved.slice(0, PRICE_CHECK_LIMIT);
}

export interface PriceCheckSummary {
  checkedCount?: number;
  failedCount?: number;
}

export function priceDropMessage(dropCount: number, summary?: PriceCheckSummary): string {
  const failed = summary?.failedCount ?? 0;
  const checked = summary?.checkedCount ?? 0;

  if (failed > 0 && checked === 0) {
    return `Price check failed for all ${failed} saved RV${failed > 1 ? 's' : ''} — please retry.`;
  }

  const base =
    dropCount > 0
      ? `${dropCount} saved RV${dropCount > 1 ? 's' : ''} dropped in price!`
      : 'Prices checked against live MatchRV inventory — all up to date.';

  if (failed > 0) {
    return `${base} (${failed} check${failed > 1 ? 's' : ''} failed — retry to verify.)`;
  }
  return base;
}
