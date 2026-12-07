import { StyleSheet, Text, View } from 'react-native';

import { dealBadgeMeta } from '@/lib/market-pulse/format';
import type { DealRating } from '@/lib/market-pulse/types';
import { Brand, Colors, Type } from '@/theme';

export function DealRatingBadge({ rating }: { rating: DealRating | string | null | undefined }) {
  const meta = dealBadgeMeta(rating);
  const palette =
    meta.tone === 'positive'
      ? { bg: Brand.aquaInk, border: Brand.aquaDeep, fg: Brand.aquaSoft }
      : meta.tone === 'warn'
        ? { bg: 'rgba(255, 181, 97, 0.14)', border: Brand.amber, fg: Brand.amber }
        : { bg: Colors.surfaceHigh, border: Colors.border, fg: Colors.textMuted };

  return (
    <View style={[styles.pill, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[Type.labelSmall, { color: palette.fg }]}>{meta.label}</Text>
    </View>
  );
}

/**
 * Days listed count from the first day MatchRV saw the unit. The dealer may have
 * listed it earlier, so it always reads "at least".
 */
export function TrueDomBadge({
  trueDom,
  listedSince = null,
  relistCount = 0,
}: {
  trueDom: number | null | undefined;
  listedSince?: string | null;
  relistCount?: number;
}) {
  if (trueDom == null && relistCount <= 0) return null;
  return (
    <View style={styles.row}>
      {trueDom != null ? (
        <View style={[styles.pill, { backgroundColor: Colors.surfaceHigh, borderColor: Colors.border }]}>
          <Text style={[Type.labelSmall, { color: Colors.text }]}>
            Listed at least {trueDom} {trueDom === 1 ? 'day' : 'days'}
            {listedSince ? ` · on MatchRV since ${formatShortDate(listedSince)}` : ''}
          </Text>
        </View>
      ) : null}
      {relistCount > 0 ? (
        <View
          style={[
            styles.pill,
            { backgroundColor: 'rgba(255, 107, 87, 0.14)', borderColor: Brand.passCoral },
          ]}>
          <Text style={[Type.labelSmall, { color: Brand.passCoral }]}>
            Relisted after sold/removed{relistCount > 1 ? ` (${relistCount}x)` : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-11-10" -> "Nov 10, 2026" without time-zone shifts. */
export function formatShortDate(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (!m) return day;
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
});
