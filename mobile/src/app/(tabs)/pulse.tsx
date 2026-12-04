// Public read-only Verified RV Market Pulse benchmark index (/pulse) for matchrv.com.
// Strictly shopper-safe: displays asking benchmarks, k>=3 verified closing benchmarks,
// and explicit provenance separation (Verified vs. Dealer-Confirmed vs. Inferred Delistings).
// Contains zero dealer workspace controls, zero repricing queues, and zero persona switching.
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Chip, ChipRow, Loading, Notice, SpecRow } from '@/components/ui';
import { errorMessage, formatPrice } from '@/lib/format';
import { usePageWidth } from '@/lib/layout';
import { formatSignedPct } from '@/lib/market-pulse/format';
import type { MarketPulseReport } from '@/lib/market-pulse/types';
import { marketPulse } from '@/state/services';
import { Brand, Colors, Radius, Spacing, Type } from '@/theme';

type ConditionScope = 'ALL' | 'USED' | 'NEW';

export default function MarketPulseScreen() {
  const page = usePageWidth(1080);
  const [condition, setCondition] = useState<ConditionScope>('ALL');
  const [reloadTick, setReloadTick] = useState(0);
  const [state, setState] = useState<{
    key: string;
    report: MarketPulseReport | null;
    error: string | null;
  }>({ key: '', report: null, error: null });

  const requestKey = `${condition}:${reloadTick}`;
  const loading = marketPulse.isConfigured && state.key !== requestKey;
  const report = state.key === requestKey ? state.report : null;
  const error = state.key === requestKey ? state.error : null;

  useEffect(() => {
    if (!marketPulse.isConfigured) return;
    let active = true;
    marketPulse.getMarketPulse(condition).then(
      (data) => {
        if (active) setState({ key: requestKey, report: data, error: null });
      },
      (e) => {
        if (active) setState({ key: requestKey, report: null, error: errorMessage(e, 'Could not load RV Market Pulse benchmarks.') });
      },
    );
    return () => {
      active = false;
    };
  }, [condition, requestKey]);

  const loadPulse = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={[{ padding: Spacing.lg, paddingBottom: Spacing.xxl }, page]}>
        <Card style={styles.hero}>
          <Text style={[Type.labelSmall, { color: Brand.aquaSoft }]}>
            PUBLIC BENCHMARK INDEX · VERIFIED RV MARKET PULSE
          </Text>
          <Text style={[Type.headlineLarge, { color: Colors.text, marginTop: Spacing.xs }]}>
            Verified Dealer Retail RV Benchmarks
          </Text>
          <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.xs }]}>
            Strictly separates Verified Closing Transactions (k ≥ 3 distinct dealerships) from Dealer-Confirmed Sales
            and Inferred Delistings. Inferred delistings are never blended into verified closing medians.
          </Text>
          <View style={{ marginTop: Spacing.md }}>
            <ChipRow>
              {(['ALL', 'USED', 'NEW'] as const).map((c) => (
                <Chip
                  key={c}
                  label={c === 'ALL' ? 'All Retail' : c === 'USED' ? 'Used Core' : 'New Retail'}
                  selected={condition === c}
                  onPress={() => setCondition(c)}
                />
              ))}
            </ChipRow>
          </View>
        </Card>

        {!marketPulse.isConfigured ? (
          <Notice title="Market Pulse API not yet connected">
            Set `EXPO_PUBLIC_MARKET_PULSE_URL` to connect this consumer page to the customer-surface Market Pulse API
            (`/api/pulse`). No synthetic or placeholder market numbers are displayed.
          </Notice>
        ) : loading ? (
          <Loading label="Loading verified RV market benchmarks…" />
        ) : error ? (
          <View>
            <Notice tone="error" title="Could not load Market Pulse">{error}</Notice>
            <Button title="Retry" onPress={() => void loadPulse()} />
          </View>
        ) : report ? (
          <>
            {/* Provenance Transparency */}
            <Card>
              <Text style={[Type.titleMedium, { color: Colors.text }]}>Data Provenance &amp; Sample Transparency</Text>
              <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: 2 }]}>
                {report.provenance_breakdown.participating_dealers} dealerships ·{' '}
                {report.provenance_breakdown.coop_contributing_dealers} DMS Co-op contributors
              </Text>
              <View style={styles.statGrid}>
                <View style={[styles.statBox, styles.statAccent]}>
                  <Text style={[Type.labelSmall, { color: Brand.aquaSoft }]}>TIER 3 · VERIFIED CLOSINGS</Text>
                  <Text style={[Type.headlineLarge, { color: Brand.aqua }]}>
                    {report.provenance_breakdown.verified_transactions}
                  </Text>
                  <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                    {report.provenance_breakdown.verified_from_dms_coop} DMS Co-op ·{' '}
                    {report.provenance_breakdown.verified_from_buyer_bill_of_sale} Buyer Bill of Sale
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>TIER 2 · DEALER-CONFIRMED</Text>
                  <Text style={[Type.headlineLarge, { color: Colors.text }]}>
                    {report.provenance_breakdown.dealer_confirmed_no_price}
                  </Text>
                  <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>Sold confirmed, no closing price</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>TIER 1 · INFERRED DELISTINGS</Text>
                  <Text style={[Type.headlineLarge, { color: Colors.text }]}>
                    {report.provenance_breakdown.inferred_delistings}
                  </Text>
                  <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>Excluded from closing price math</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>ACTIVE TRACKED RETAIL</Text>
                  <Text style={[Type.headlineLarge, { color: Colors.text }]}>
                    {report.provenance_breakdown.active_listings}
                  </Text>
                  <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                    {report.headline_metrics.used_share_of_active_pct}% Used Retail Share
                  </Text>
                </View>
              </View>
              <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.sm }]}>
                {report.methodology.anti_gaming} {report.methodology.k_anonymity_rule}
              </Text>
            </Card>

            {/* Headline Benchmarks */}
            <Card>
              <Text style={[Type.titleMedium, { color: Colors.text, marginBottom: Spacing.xs }]}>Headline Benchmarks</Text>
              <SpecRow
                label="National Asking Median"
                value={report.headline_metrics.national_asking_median != null ? formatPrice(report.headline_metrics.national_asking_median) : 'Insufficient data'}
              />
              <SpecRow
                label="Verified Closing Median (k ≥ 3)"
                value={
                  report.headline_metrics.national_verified_closing_median != null
                    ? formatPrice(report.headline_metrics.national_verified_closing_median)
                    : 'Protected / Collecting (<3 dealers)'
                }
              />
              <SpecRow
                label="Verified Asking-to-Sold Spread"
                value={
                  report.headline_metrics.asking_to_sold_spread_pct != null
                    ? formatSignedPct(report.headline_metrics.asking_to_sold_spread_pct)
                    : 'Collecting (<3 dealers)'
                }
              />
              <SpecRow
                label="Sold Without Price Drop (Verified vs. Inferred)"
                value={`${report.headline_metrics.pct_sold_without_drop_verified != null ? `${report.headline_metrics.pct_sold_without_drop_verified}%` : '—'} vs. ${report.headline_metrics.pct_sold_without_drop_inferred != null ? `${report.headline_metrics.pct_sold_without_drop_inferred}%` : '—'}`}
              />
              <SpecRow
                label="Median True DOM (Active / Verified Sold)"
                value={`${report.headline_metrics.median_dom_active ?? '—'}d / ${report.headline_metrics.median_dom_verified_sold ?? '—'}d`}
              />
            </Card>

            {/* By RV Class */}
            <Card>
              <Text style={[Type.titleMedium, { color: Colors.text, marginBottom: Spacing.sm }]}>
                Benchmarks by RV Class
              </Text>
              {report.by_class.map((row) => (
                <View key={row.rv_class} style={styles.segmentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Type.titleSmall, { color: Colors.text }]}>{row.label}</Text>
                    <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                      {row.active_count} active · Median DOM {row.median_dom_active ?? '—'}d
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[Type.labelMedium, { color: Colors.text }]}>
                      Ask: {row.asking_median != null ? formatPrice(row.asking_median) : '—'}
                    </Text>
                    <Text style={[Type.labelSmall, { color: row.k_anonymity_met ? Brand.aqua : Colors.textMuted }]}>
                      Close:{' '}
                      {row.k_anonymity_met && row.verified_closing_median != null
                        ? `${formatPrice(row.verified_closing_median)} (${formatSignedPct(row.asking_to_sold_spread_pct)})`
                        : 'Collecting (<3 dealers)'}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>

            {/* By Macro Region */}
            <Card>
              <Text style={[Type.titleMedium, { color: Colors.text, marginBottom: Spacing.sm }]}>
                US Regional Asking Index (National = 100)
              </Text>
              {report.by_region.map((r) => (
                <View key={r.macro_region} style={styles.segmentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Type.titleSmall, { color: Colors.text }]}>{r.macro_region}</Text>
                    <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                      {r.active_count} active · Median DOM {r.median_dom ?? '—'}d
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[Type.labelMedium, { color: Colors.text }]}>
                      {r.asking_median != null ? formatPrice(r.asking_median) : '—'}{' '}
                      {r.price_index_vs_national != null ? `(Idx ${r.price_index_vs_national})` : ''}
                    </Text>
                    <Text style={[Type.labelSmall, { color: r.k_anonymity_met ? Brand.aqua : Colors.textMuted }]}>
                      Close:{' '}
                      {r.k_anonymity_met && r.verified_closing_median != null
                        ? formatPrice(r.verified_closing_median)
                        : 'Collecting (<3 dealers)'}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  hero: { borderColor: Brand.aquaDeep, backgroundColor: Colors.surfaceRaised },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  statBox: {
    flex: 1,
    minWidth: 180,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceRaised,
    padding: Spacing.md,
    gap: 2,
  },
  statAccent: { borderColor: Brand.aquaDeep, backgroundColor: Brand.aquaInk },
  segmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.divider,
  },
});
