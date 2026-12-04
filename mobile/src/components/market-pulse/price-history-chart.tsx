import { StyleSheet, Text, View } from 'react-native';

import { formatPrice } from '@/lib/format';
import type { MarketPulsePricePoint } from '@/lib/market-pulse/types';
import { Brand, Colors, Radius, Spacing, Type } from '@/theme';

function eventTone(eventType: string): { label: string; color: string } {
  switch (eventType) {
    case 'PRICE_DROP':
      return { label: 'Price Drop', color: Brand.aqua };
    case 'RELIST_DETECTED':
      return { label: 'Relist Caught', color: Brand.passCoral };
    case 'VERIFIED_CLOSE':
      return { label: 'Verified Close', color: Brand.aquaSoft };
    case 'INITIAL':
      return { label: 'First Seen', color: Colors.textMuted };
    default:
      return { label: eventType.replace(/_/g, ' '), color: Colors.textMuted };
  }
}

export function PriceHistoryChart({ points }: { points: MarketPulsePricePoint[] }) {
  if (points.length === 0) return null;

  const priced = points.filter((p) => p.asking_price != null && p.asking_price > 0);
  const prices = priced.map((p) => p.asking_price as number);
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 1;
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const span = Math.max(1, maxPrice - minPrice);

  return (
    <View style={styles.wrap}>
      <Text style={[Type.titleSmall, { color: Colors.text }]}>Price History &amp; Lifecycle Timeline</Text>
      {priced.length > 1 ? (
        <View style={styles.bars}>
          {priced.slice(-8).map((pt) => {
            const p = pt.asking_price as number;
            const ratio = prices.length === 1 ? 0.8 : 0.25 + ((p - minPrice) / span) * 0.75;
            const tone = eventTone(pt.event_type);
            return (
              <View key={pt.id} style={styles.barCol}>
                <Text style={[Type.labelSmall, { color: Colors.textMuted, fontSize: 10 }]} numberOfLines={1}>
                  ${Math.round(p / 1000)}k
                </Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${Math.round(ratio * 100)}%`, backgroundColor: tone.color },
                    ]}
                  />
                </View>
                <Text style={[Type.labelSmall, { color: Colors.textMuted, fontSize: 9 }]} numberOfLines={1}>
                  {pt.captured_at.slice(5, 10)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <View style={styles.timeline}>
        {points.map((pt) => {
          const tone = eventTone(pt.event_type);
          return (
            <View key={pt.id} style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[Type.labelSmall, { color: tone.color }]}>{tone.label}</Text>
                {pt.note ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>{pt.note}</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[Type.labelMedium, { color: Colors.text }]}>
                  {pt.is_call_for_price ? 'Call for Price' : formatPrice(pt.asking_price)}
                </Text>
                <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>{pt.captured_at.slice(0, 10)}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md, marginTop: Spacing.md },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.xs,
    height: 112,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceRaised,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 4 },
  barTrack: { width: '100%', maxWidth: 28, flex: 1, justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 4, minHeight: 8 },
  timeline: { gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingTop: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.divider,
  },
});
