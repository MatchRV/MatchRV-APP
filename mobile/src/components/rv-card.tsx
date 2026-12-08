import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DealRatingBadge, TrueDomBadge } from '@/components/market-pulse/deal-badges';
import { formatDistance, formatLength, formatPrice, formatWeight } from '@/lib/format';
import type { DealRating } from '@/lib/market-pulse/types';
import { rvTypeLabel, type RvSummary } from '@/lib/models/rv';
import { Brand, Colors, Radius, Spacing, Type } from '@/theme';

export interface RvCardMarketIntel {
  dealRating?: DealRating | null;
  trueDom?: number | null;
  relistCount?: number;
}

export function RvPhoto({ uri, style, alt }: { uri: string | null | undefined; style?: object; alt?: string }) {
  return uri ? (
    <Image
      source={{ uri }}
      style={[styles.photo, style]}
      contentFit="cover"
      transition={200}
      recyclingKey={uri}
      accessibilityLabel={alt ?? 'RV photo'}
    />
  ) : (
    <View style={[styles.photo, styles.photoPlaceholder, style]} accessibilityLabel={alt ? `${alt} (no photo available)` : 'No RV photo available'}>
      <Image
        source={require('../../assets/images/logo-transparent.png')}
        style={{ width: '70%', maxWidth: 120, aspectRatio: 931 / 284, opacity: 0.35 }}
        contentFit="contain"
        accessibilityLabel="MatchRV logo placeholder"
      />
    </View>
  );
}

export function getCardPhotos(rv: Pick<RvSummary, 'thumbnailUrl' | 'images'>): string[] {
  const list = (rv.images ?? []).filter((u): u is string => typeof u === 'string' && u.length > 0);
  if (list.length > 0) return list;
  return rv.thumbnailUrl ? [rv.thumbnailUrl] : [];
}

function metaLine(rv: RvSummary): string {
  return [rv.sleeps != null ? `Sleeps ${rv.sleeps}` : null, formatLength(rv.lengthFt), formatWeight(rv.dryWeightLbs ?? rv.gvwrLbs)]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Minimalistic full-height card for the swipe deck:
 * photo takes the majority of the card with left/right arrows to inspect all photos,
 * and only Year / Make / Model and Price below.
 */
export function SwipeCardContent({
  rv,
  onOpen,
  interactive = true,
}: {
  rv: RvSummary;
  marketIntel?: RvCardMarketIntel | null;
  onOpen?: () => void;
  interactive?: boolean;
}) {
  const photos = getCardPhotos(rv);
  const [photoState, setPhotoState] = useState<{ unitId: string; index: number }>({ unitId: rv.unitId, index: 0 });
  const rawIdx = photoState.unitId === rv.unitId ? photoState.index : 0;
  const safeIdx = photos.length > 0 ? Math.min(rawIdx, photos.length - 1) : 0;
  const activePhoto = photos[safeIdx] ?? null;
  const hasMulti = photos.length > 1;

  const prevPhoto = () =>
    setPhotoState((s) => {
      const cur = s.unitId === rv.unitId ? s.index : 0;
      return { unitId: rv.unitId, index: cur <= 0 ? photos.length - 1 : cur - 1 };
    });
  const nextPhoto = () =>
    setPhotoState((s) => {
      const cur = s.unitId === rv.unitId ? s.index : 0;
      return { unitId: rv.unitId, index: cur >= photos.length - 1 ? 0 : cur + 1 };
    });

  return (
    <View style={styles.swipeCard}>
      <View style={styles.photoStage}>
        <Pressable
          style={StyleSheet.absoluteFill}
          disabled={!interactive || !onOpen}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`${rv.title}, ${formatPrice(rv.priceUsd)}. ${hasMulti ? `Photo ${safeIdx + 1} of ${photos.length}. ` : ''}Tap for full details.`}>
          <RvPhoto
            uri={activePhoto}
            style={{ flex: 1, height: '100%' }}
            alt={hasMulti ? `${rv.title} — photo ${safeIdx + 1} of ${photos.length}` : rv.title}
          />
        </Pressable>

        {hasMulti ? (
          <>
            <View style={styles.photoCounter} pointerEvents="none">
              <Text style={[Type.labelSmall, { color: Colors.text }]}>
                {safeIdx + 1} / {photos.length}
              </Text>
            </View>
            {interactive ? (
              <>
                <Pressable
                  onPress={prevPhoto}
                  style={[styles.photoArrow, styles.photoArrowLeft]}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Previous photo of ${rv.title}`}
                  testID="card-photo-prev">
                  <Text style={styles.photoArrowText}>‹</Text>
                </Pressable>
                <Pressable
                  onPress={nextPhoto}
                  style={[styles.photoArrow, styles.photoArrowRight]}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Next photo of ${rv.title}`}
                  testID="card-photo-next">
                  <Text style={styles.photoArrowText}>›</Text>
                </Pressable>
              </>
            ) : null}
          </>
        ) : null}
      </View>

      <Pressable
        style={styles.swipeBodyMinimal}
        disabled={!interactive || !onOpen}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Open details for ${rv.title}, ${formatPrice(rv.priceUsd)}`}>
        <Text style={[Type.titleLarge, { color: Colors.text }]} numberOfLines={2}>
          {rv.title}
        </Text>
        <Text style={[Type.headlineMedium, { color: Colors.accent }]}>{formatPrice(rv.priceUsd)}</Text>
      </Pressable>
    </View>
  );
}

export function RvGridItem({
  rv,
  onPress,
  width,
  detailed,
  marketIntel,
  saved,
  onToggleSave,
}: {
  rv: RvSummary;
  onPress: () => void;
  width: number;
  detailed?: boolean;
  marketIntel?: RvCardMarketIntel | null;
  saved?: boolean;
  onToggleSave?: () => void;
}) {
  return (
    <View style={[styles.gridItem, { width }]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${rv.title}, ${formatPrice(rv.priceUsd)}`}>
        <RvPhoto uri={rv.thumbnailUrl} style={{ height: width * 0.7 }} alt={rv.title} />
        <View style={{ padding: detailed ? Spacing.md : Spacing.sm, gap: detailed ? 4 : 2 }}>
          {detailed ? (
            <View style={styles.badgeRow}>
              {rv.rvType ? <Badge text={rvTypeLabel(rv.rvType)} /> : null}
              {rv.condition ? <Badge text={rv.condition} /> : null}
              {rv.verified ? <Badge text="Verified" accent /> : null}
              {marketIntel?.dealRating ? <DealRatingBadge rating={marketIntel.dealRating} /> : null}
            </View>
          ) : null}
          {detailed && marketIntel ? <TrueDomBadge trueDom={marketIntel.trueDom} relistCount={marketIntel.relistCount} /> : null}
          <Text style={[detailed ? Type.titleMedium : Type.titleSmall, { color: Colors.text }]} numberOfLines={2}>
            {rv.title}
          </Text>
          <Text style={[detailed ? Type.titleLarge : Type.labelLarge, { color: Colors.accent }]}>{formatPrice(rv.priceUsd)}</Text>
          {detailed ? (
            <>
              <Text style={[Type.bodySmall, { color: Colors.textMuted }]} numberOfLines={1}>
                {metaLine(rv)}
              </Text>
              <Text style={[Type.bodySmall, { color: Colors.textMuted }]} numberOfLines={1}>
                {[rv.dealer, formatDistance(rv.distanceMi)].filter(Boolean).join(' · ')}
              </Text>
            </>
          ) : (
            <Text style={[Type.labelSmall, { color: Colors.textMuted }]} numberOfLines={1}>
              {rv.dealerState || rv.dealer}
            </Text>
          )}
        </View>
      </Pressable>
      {onToggleSave ? (
        <Pressable
          onPress={onToggleSave}
          style={[styles.favBtn, saved && styles.favBtnSaved]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ selected: !!saved }}
          accessibilityLabel={saved ? `Remove ${rv.title} from favorites` : `Save ${rv.title} to favorites`}>
          <Text style={{ color: saved ? Colors.onAccent : Colors.text, fontSize: 15, fontWeight: '700' }}>{saved ? '♥' : '♡'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function RvListRow({ rv, onPress, right }: { rv: Pick<RvSummary, 'title' | 'priceUsd' | 'thumbnailUrl' | 'dealer'>; onPress: () => void; right?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} style={styles.listRow} accessibilityRole="button">
      <RvPhoto uri={rv.thumbnailUrl} style={{ width: 84, height: 64, borderRadius: Radius.sm }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[Type.titleSmall, { color: Colors.text }]} numberOfLines={2}>
          {rv.title}
        </Text>
        <Text style={[Type.labelLarge, { color: Colors.accent }]}>{formatPrice(rv.priceUsd)}</Text>
        <Text style={[Type.labelSmall, { color: Colors.textMuted }]} numberOfLines={1}>
          {rv.dealer}
        </Text>
      </View>
      {right}
    </Pressable>
  );
}

export function Badge({ text, accent }: { text: string; accent?: boolean }) {
  return (
    <View style={[styles.badge, accent && { backgroundColor: Brand.aquaInk, borderColor: Brand.aquaDeep }]}>
      <Text style={[Type.labelSmall, { color: accent ? Brand.aquaSoft : Colors.text, textTransform: 'capitalize' }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', backgroundColor: Colors.surfaceHigh },
  photoPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  swipeCard: {
    flex: 1,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  photoStage: {
    flex: 1,
    position: 'relative',
    backgroundColor: Colors.surfaceHigh,
  },
  photoCounter: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    backgroundColor: 'rgba(4,11,18,0.72)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  photoArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(4,11,18,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoArrowLeft: { left: Spacing.sm },
  photoArrowRight: { right: Spacing.sm },
  photoArrowText: {
    color: Colors.text,
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '600',
    marginTop: -2,
  },
  swipeBodyMinimal: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: 2,
    backgroundColor: Colors.surface,
  },
  favBtn: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(4,11,18,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favBtnSaved: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 2 },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceHigh,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  gridItem: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  listRow: { flexDirection: 'row', gap: Spacing.md, alignItems: 'center', paddingVertical: Spacing.sm },
});
