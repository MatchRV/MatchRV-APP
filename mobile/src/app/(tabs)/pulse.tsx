// RV Market Pulse overview (/pulse) on matchrv.com: dealer asking prices from MatchRV's live listings.
// Shopper-safe and read-only. No sale prices are shown because MatchRV has none verified yet.
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatShortDate } from '@/components/market-pulse/deal-badges';
import { Button, Card, Chip, ChipRow, Loading, Notice } from '@/components/ui';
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
        if (active) setState({ key: requestKey, report: null, error: errorMessage(e, 'Could not load RV Market Pulse.') });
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
          <Text style={[Type.labelSmall, { color: Brand.aquaSoft }]}>RV MARKET PULSE</Text>
          <Text style={[Type.headlineLarge, { color: Colors.text, marginTop: Spacing.xs }]}>
            What dealers are asking for RVs right now
          </Text>
          <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.xs }]}>
            Built from the dealer asking prices on MatchRV&apos;s live listings. These are asking prices, not sale prices.
            MatchRV does not have verified sale prices yet, so none are shown.
          </Text>
          <View style={{ marginTop: Spacing.md }}>
            <ChipRow>
              {(['ALL', 'USED', 'NEW'] as const).map((c) => (
                <Chip
                  key={c}
                  label={c === 'ALL' ? 'New and used' : c === 'USED' ? 'Used' : 'New'}
                  selected={condition === c}
                  onPress={() => setCondition(c)}
                />
              ))}
            </ChipRow>
          </View>
        </Card>

        {!marketPulse.isConfigured ? (
          <Notice title="Market Pulse is not available here">
            Market Pulse runs on matchrv.com. Open matchrv.com to see it.
          </Notice>
        ) : loading ? (
          <Loading label="Loading dealer asking prices…" />
        ) : error ? (
          <View>
            <Notice tone="error" title="Could not load Market Pulse">{error}</Notice>
            <Button title="Retry" onPress={() => void loadPulse()} />
          </View>
        ) : report ? (
          <>
            <Card>
              <View style={styles.statGrid}>
                <View style={[styles.statBox, styles.statAccent]}>
                  <Text style={[Type.labelSmall, { color: Brand.aquaSoft }]}>MEDIAN ASKING PRICE</Text>
                  <Text style={[Type.headlineLarge, { color: Brand.aqua }]}>
                    {report.headline_metrics.national_asking_median != null
                      ? formatPrice(report.headline_metrics.national_asking_median)
                      : '—'}
                  </Text>
                  <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>Half of listings ask less, half ask more</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>ACTIVE LISTINGS</Text>
                  <Text style={[Type.headlineLarge, { color: Colors.text }]}>
                    {formatCount(report.provenance_breakdown.active_listings)}
                  </Text>
                  <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                    from {formatCount(report.provenance_breakdown.participating_dealers)} dealers
                    {condition === 'ALL' ? ` · ${report.headline_metrics.used_share_of_active_pct}% used` : ''}
                  </Text>
                </View>
                {report.headline_metrics.pct_sold_without_drop_inferred != null ? (
                  <View style={styles.statBox}>
                    <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>MARKED SOLD WITHOUT A PRICE CUT</Text>
                    <Text style={[Type.headlineLarge, { color: Colors.text }]}>
                      {report.headline_metrics.pct_sold_without_drop_inferred}%
                    </Text>
                    <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                      of {formatCount(report.provenance_breakdown.inferred_delistings)} RVs a dealer marked sold
                      {report.tracking_since ? ` since ${formatShortDate(report.tracking_since)}` : ''}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Card>

            <Card>
              <Text style={[Type.titleMedium, { color: Colors.text, marginBottom: Spacing.sm }]}>
                Median asking price by RV type
              </Text>
              {report.by_class.map((row) => (
                <View key={row.rv_class} style={styles.segmentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Type.titleSmall, { color: Colors.text }]}>{row.label}</Text>
                    <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>{formatCount(row.active_count)} listings</Text>
                  </View>
                  <Text style={[Type.labelLarge, { color: Colors.text }]}>
                    {row.asking_median != null ? formatPrice(row.asking_median) : '—'}
                  </Text>
                </View>
              ))}
            </Card>

            <Card>
              <Text style={[Type.titleMedium, { color: Colors.text, marginBottom: Spacing.sm }]}>
                Median asking price by region
              </Text>
              {report.by_region.map((r) => (
                <View key={r.macro_region} style={styles.segmentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Type.titleSmall, { color: Colors.text }]}>{r.macro_region}</Text>
                    <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>{formatCount(r.active_count)} listings</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[Type.labelLarge, { color: Colors.text }]}>
                      {r.asking_median != null ? formatPrice(r.asking_median) : '—'}
                    </Text>
                    {r.price_index_vs_national != null ? (
                      <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>
                        {formatSignedPct(Math.round((r.price_index_vs_national - 1) * 1000) / 10)} vs. national
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
              <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.sm }]}>
                Regions are the US Census regions. A region&apos;s mix of RV types moves its median as much as prices do.
              </Text>
            </Card>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const formatCount = (n: number) => n.toLocaleString('en-US');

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
