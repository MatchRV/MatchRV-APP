// Shopper-only Market Pulse card on /rv/[id]: asking-price comps, days listed, relists and
// price history from MatchRV's own data. Verified closing comps stay "collecting" until
// MatchRV has them. The VIN alert and closing-upload UI is built but switched off.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, Notice } from '@/components/ui';
import { errorMessage, formatPrice } from '@/lib/format';
import { DEFAULT_PRICE_DROP_THRESHOLDS } from '@/lib/logic/price-drop';
import { formatCompTier, formatSignedPct, verifiedClosingDisplay } from '@/lib/market-pulse/format';
import type { MarketPulseUnitIntel } from '@/lib/market-pulse/types';
import type { RvDetail } from '@/lib/models/rv';
import { useAuth } from '@/state/auth';
import { marketPulse } from '@/state/services';
import { useToast } from '@/state/toast';
import { Brand, Colors, Radius, Spacing, Type } from '@/theme';

import { DealRatingBadge, TrueDomBadge } from './deal-badges';
import { PriceHistoryChart } from './price-history-chart';

/**
 * Buyer closing-price uploads (with the $50 credit) and emailed VIN price-drop alerts need a
 * server, storage and reward terms MatchRV has not launched. Off until Jonathan approves them.
 */
const PULSE_SUBMISSIONS_ENABLED = false;

export function UnitMarketIntel({ detail }: { detail: RvDetail }) {
  const { user } = useAuth();
  const toast = useToast();
  const [result, setResult] = useState<{
    unitId: string;
    intel: MarketPulseUnitIntel | null;
    error: string | null;
  }>({ unitId: '', intel: null, error: null });
  const loading = marketPulse.isConfigured && result.unitId !== detail.unitId;
  const intel = result.unitId === detail.unitId ? result.intel : null;
  const fetchError = result.unitId === detail.unitId ? result.error : null;

  // VIN alert state
  const [watching, setWatching] = useState(false);
  const [watchDone, setWatchDone] = useState(false);

  // Verify Your Closing form state
  const [showVerify, setShowVerify] = useState(false);
  const [closingPrice, setClosingPrice] = useState('');
  const [buyerEmail, setBuyerEmail] = useState(() => user?.email ?? '');
  const [documentRef, setDocumentRef] = useState('');
  const [submittingClose, setSubmittingClose] = useState(false);
  const [closeReceipt, setCloseReceipt] = useState<string | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);

  useEffect(() => {
    if (!marketPulse.isConfigured) return;
    let active = true;
    marketPulse.matchUnitIntel(detail).then(
      (res) => {
        if (active) setResult({ unitId: detail.unitId, intel: res, error: null });
      },
      (e) => {
        if (active) {
          setResult({
            unitId: detail.unitId,
            intel: null,
            error: errorMessage(e, 'Market Pulse comps are temporarily unavailable.'),
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [detail]);

  const handleVinAlert = async () => {
    if (!detail.vin && !intel?.listing_id) {
      toast('Save this RV to track live price drops in Saved RVs.');
      return;
    }
    setWatching(true);
    try {
      await marketPulse.createVinPriceDropAlert({
        listingId: intel?.listing_id ?? null,
        vin: detail.vin ?? `UNIT-${detail.unitId}`,
        label: detail.title,
        userEmail: user?.email ?? undefined,
        minDropPct: DEFAULT_PRICE_DROP_THRESHOLDS.minDropPct,
        minDropAmountUsd: DEFAULT_PRICE_DROP_THRESHOLDS.minDropAmountUsd,
      });
      setWatchDone(true);
      toast('Price-drop alert set (≥2% or ≥$500 drops).');
    } catch (e) {
      toast(errorMessage(e, 'Could not create price-drop alert.'));
    } finally {
      setWatching(false);
    }
  };

  const handleSubmitClosing = async () => {
    const parsedPrice = Number(closingPrice.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setCloseError('Enter a valid final closing price in USD.');
      return;
    }
    if (!buyerEmail.trim() || !buyerEmail.includes('@')) {
      setCloseError('Enter your email address for credit delivery.');
      return;
    }
    if (!documentRef.trim()) {
      setCloseError('Enter the filename or reference for your redacted buyer’s order.');
      return;
    }

    setSubmittingClose(true);
    setCloseError(null);
    try {
      const receipt = await marketPulse.submitClosingVerification({
        listingId: intel?.listing_id ?? null,
        vin: detail.vin ?? detail.unitId,
        buyerEmail: buyerEmail.trim(),
        closingPriceUsd: parsedPrice,
        dealerName: detail.dealerName,
        documentRef: documentRef.trim(),
      });
      setCloseReceipt(`${receipt.message} Reward: ${receipt.perk_awarded}.`);
      setShowVerify(false);
    } catch (e) {
      setCloseError(errorMessage(e, 'Could not submit closing verification.'));
    } finally {
      setSubmittingClose(false);
    }
  };

  if (!marketPulse.isConfigured) {
    return (
      <Card style={{ marginTop: Spacing.lg }}>
        <Text style={[Type.titleMedium, { color: Colors.text }]}>RV Market Pulse Intelligence</Text>
        <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: 4 }]}>
          Price comparisons and price history for this RV are available on matchrv.com. They are not shown in this
          version of the app, and no placeholder numbers are shown instead.
        </Text>
      </Card>
    );
  }

  return (
    <Card style={{ marginTop: Spacing.lg }}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[Type.titleMedium, { color: Colors.text }]}>RV Market Pulse — Price &amp; Comps</Text>
          {intel ? (
            <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>
              {formatCompTier(intel.comps.match_tier)} · Confidence: {intel.comps.confidence_score}
            </Text>
          ) : null}
        </View>
        {intel ? <DealRatingBadge rating={intel.comps.deal_rating} /> : null}
      </View>

      {loading ? (
        <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.sm }]}>
          Checking dealer asking prices for similar RVs…
        </Text>
      ) : fetchError ? (
        <View style={{ marginTop: Spacing.sm }}>
          <Notice tone="warn" title="Comps unavailable">{fetchError}</Notice>
        </View>
      ) : intel ? (
        <>
          <View style={{ marginTop: Spacing.sm }}>
            <TrueDomBadge trueDom={intel.true_dom} listedSince={intel.listed_since ?? null} relistCount={intel.relist_count} />
          </View>

          <View style={styles.compGrid}>
            <View style={styles.compBox}>
              <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>
                ASKING COMPS ({intel.comps.active_comp_count} PRICED)
              </Text>
              <Text style={[Type.headlineMedium, { color: Colors.text, marginTop: 4 }]}>
                {intel.comps.asking_median != null ? formatPrice(intel.comps.asking_median) : 'Insufficient Comps'}
              </Text>
              {intel.comps.asking_p25 != null && intel.comps.asking_p75 != null ? (
                <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                  P25–P75: {formatPrice(intel.comps.asking_p25)} – {formatPrice(intel.comps.asking_p75)}
                </Text>
              ) : null}
              {intel.comps.vs_asking_pct != null ? (
                <Text
                  style={[
                    Type.labelMedium,
                    { color: intel.comps.vs_asking_pct <= 0 ? Brand.aqua : Brand.amber, marginTop: 4 },
                  ]}>
                  {formatSignedPct(intel.comps.vs_asking_pct)} vs. asking median
                </Text>
              ) : detail.priceUsd == null ? (
                <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: 4 }]}>
                  Call for Price — excluded from asking medians.
                </Text>
              ) : null}
            </View>

            {(() => {
              const vc = verifiedClosingDisplay(intel.comps);
              // No closing-price program is running yet, so an empty "collecting" box would overstate it.
              // The footer already says MatchRV has no verified sale prices.
              if (!vc.available) return null;
              return (
                <View style={[styles.compBox, styles.verifiedBox]}>
                  <>
                    <Text style={[Type.labelSmall, { color: Brand.aquaSoft }]}>
                      VERIFIED CLOSING COMPS ({intel.comps.verified_geo_scope.replace(/_/g, ' ')})
                    </Text>
                    <Text style={[Type.headlineMedium, { color: vc.available ? Brand.aqua : Colors.text, marginTop: 4 }]}>
                      {vc.headline}
                    </Text>
                    {vc.available && intel.comps.verified_closing_p25 != null && intel.comps.verified_closing_p75 != null ? (
                      <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                        Range: {formatPrice(intel.comps.verified_closing_p25)} – {formatPrice(intel.comps.verified_closing_p75)}
                      </Text>
                    ) : null}
                    <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: 4 }]}>{vc.detail}</Text>
                    {vc.available && intel.comps.asking_to_sold_spread_pct != null ? (
                      <Text style={[Type.labelMedium, { color: Brand.aquaSoft, marginTop: 4 }]}>
                        Asking-to-Sold Spread: {formatSignedPct(intel.comps.asking_to_sold_spread_pct)}
                      </Text>
                    ) : null}
                  </>
                </View>
              );
            })()}
          </View>

          <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.sm }]}>
            Compared with {intel.comps.active_comp_count} dealer asking prices
            {intel.comps.distinct_dealers != null ? ` from ${intel.comps.distinct_dealers} dealers` : ''} for the same make,
            model and floorplan within one model year. A rating needs at least 5 listings from 3 dealers. Call-for-Price
            units are left out. MatchRV has no verified sale prices yet.
          </Text>

          <PriceHistoryChart points={intel.price_history} />

          {!PULSE_SUBMISSIONS_ENABLED ? (
            <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.sm }]}>
              Save this RV to see price changes in Saved RVs. These are dealer asking prices, not sale prices.
            </Text>
          ) : null}
          {PULSE_SUBMISSIONS_ENABLED ? (
          <View style={styles.actionRow}>
            <Button
              title={watchDone ? '✓ VIN Price-Drop Alert Active' : 'Track VIN Price Drops (≥2% / ≥$500)'}
              variant={watchDone ? 'outline' : 'primary'}
              compact
              loading={watching}
              disabled={watchDone}
              onPress={handleVinAlert}
              style={{ flex: 1 }}
            />
            <Button
              title={showVerify ? 'Close Form' : 'Bought This RV? Verify Closing'}
              variant="outline"
              compact
              onPress={() => setShowVerify((v) => !v)}
              style={{ flex: 1 }}
            />
          </View>
          ) : null}
        </>
      ) : null}

      {closeReceipt ? (
        <View style={{ marginTop: Spacing.md }}>
          <Notice title="Closing Verified">{closeReceipt}</Notice>
        </View>
      ) : null}

      {PULSE_SUBMISSIONS_ENABLED && showVerify ? (
        <View style={styles.verifyBox}>
          <Text style={[Type.titleSmall, { color: Brand.aquaSoft }]}>
            Verify Your Closing — Earn a $50 RV Inspection / Road-Assist Credit
          </Text>
          <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
            Privacy &amp; redaction notice: redact your name, address, phone, SSN, loan/bank account numbers, and
            trade-in details before submitting your buyer&apos;s order. Verified prices are used only in anonymized
            benchmarks requiring k ≥ 3 distinct dealerships. Reward terms: $50 credit issued after document verification,
            one per unique VIN purchase.
          </Text>
          {closeError ? <Notice tone="error">{closeError}</Notice> : null}
          <Field
            label="Final Closing Price (USD)"
            keyboardType="numeric"
            value={closingPrice}
            onChangeText={setClosingPrice}
            placeholder="e.g. 54500"
          />
          <Field
            label="Redacted Buyer's Order Reference"
            value={documentRef}
            onChangeText={setDocumentRef}
            placeholder="e.g. redacted_buyers_order.pdf"
          />
          <Field
            label="Your Email (for $50 credit delivery only)"
            keyboardType="email-address"
            autoCapitalize="none"
            value={buyerEmail}
            onChangeText={setBuyerEmail}
            placeholder="you@example.com"
          />
          <Button
            title="Submit Redacted Closing Verification"
            loading={submittingClose}
            onPress={handleSubmitClosing}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Spacing.sm },
  compGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md, marginTop: Spacing.md },
  compBox: {
    flex: 1,
    minWidth: 210,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceRaised,
    padding: Spacing.md,
  },
  verifiedBox: {
    borderColor: Brand.aquaDeep,
    backgroundColor: Brand.aquaInk,
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  verifyBox: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Brand.aquaDeep,
    backgroundColor: Colors.surfaceRaised,
    gap: Spacing.sm,
  },
});
