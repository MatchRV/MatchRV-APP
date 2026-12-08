import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { UnitMarketIntel } from '@/components/market-pulse/unit-market-intel';
import { Badge, RvPhoto } from '@/components/rv-card';
import { SiteFooter } from '@/components/site-footer';
import { Button, Card, ChipRow, Loading, Notice, SpecRow } from '@/components/ui';
import { errorMessage, formatLength, formatMileage, formatPrice, formatWeight } from '@/lib/format';
import { useContentWidth, useIsWide, usePageWidth } from '@/lib/layout';
import { rvTypeLabel, type RvDetail, type RvSummary } from '@/lib/models/rv';
import { useDiscover } from '@/state/discover';
import { mcp } from '@/state/services';
import { useUserData } from '@/state/user-data';
import { Colors, Radius, Spacing, Type } from '@/theme';

const yesNo = (v: boolean | null) => (v == null ? null : v ? 'Yes' : 'No');
const gal = (v: number | null) => (v != null && v > 0 ? `${v} gal` : null);

function summaryFromDetail(d: RvDetail): RvSummary {
  return {
    unitId: d.unitId, title: d.title, make: d.make ?? '', priceUsd: d.priceUsd, lengthFt: d.lengthFt,
    dryWeightLbs: d.dryWeightLbs, gvwrLbs: d.gvwrLbs, sleeps: d.sleeps, distanceMi: null, dealer: d.dealerName,
    dealerState: d.dealerState ?? '', matchScore: null, verified: false, floorplan: d.floorplanCode,
    walkthroughUrl: d.walkthroughUrl, walkthroughLabel: d.walkthroughLabel, listingUrl: d.listingUrl,
    thumbnailUrl: d.images[0] ?? null, rvType: d.rvType, condition: d.condition, year: d.year, isHydrated: true,
  };
}

export default function RvDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const unitId = String(id ?? '');
  const { width } = useWindowDimensions();
  const wide = useIsWide();
  const page = usePageWidth();
  const contentWidth = useContentWidth();
  // Phone: full-width photos, as in the app. Wide website: photos fill the left ~58% of the page.
  const galleryWidth = wide ? Math.round((contentWidth - Spacing.xl) * 0.58) : width;
  const discover = useDiscover();
  const { applyDetail } = discover;
  const { saveRv, removeSavedRv, isSaved } = useUserData();
  const summary = discover.deck.find((d) => d.unitId === unitId);
  const [detail, setDetail] = useState<RvDetail | null>(() => mcp.getCachedDetail(unitId) ?? null);
  const [loading, setLoading] = useState(!detail);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoState, setPhotoState] = useState<{ unitId: string; index: number }>({ unitId, index: 0 });
  const photoIdx = photoState.unitId === unitId ? photoState.index : 0;
  const setPhotoIdx = useCallback(
    (updater: number | ((prev: number) => number)) => {
      setPhotoState((s) => {
        const cur = s.unitId === unitId ? s.index : 0;
        const next = typeof updater === 'function' ? updater(cur) : updater;
        return { unitId, index: next };
      });
    },
    [unitId],
  );

  const fetchDetail = useCallback(
    // Like Kotlin openRvDetail: force refresh when nothing is cached yet.
    () => mcp.getRv(unitId, mcp.getCachedDetail(unitId) == null),
    [unitId],
  );
  const onLoaded = useCallback(
    (d: RvDetail) => {
      setDetail(d);
      setLoading(false);
      applyDetail(unitId, d);
    },
    [applyDetail, unitId],
  );
  const onFailed = useCallback((e: unknown) => {
    setError(errorMessage(e, 'Could not load full RV record.'));
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetchDetail().then(
      (d) => active && onLoaded(d),
      (e) => active && onFailed(e),
    );
    return () => {
      active = false;
    };
  }, [fetchDetail, onLoaded, onFailed]);

  const imageCount = detail?.images.length ?? 0;
  useEffect(() => {
    if (Platform.OS !== 'web' || imageCount <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') setPhotoIdx((i) => (i <= 0 ? imageCount - 1 : i - 1));
      else if (e.key === 'ArrowRight') setPhotoIdx((i) => (i >= imageCount - 1 ? 0 : i + 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [imageCount, setPhotoIdx]);

  const retry = () => {
    setError(null);
    setLoading(true);
    fetchDetail().then(onLoaded, onFailed);
  };

  if (loading && !detail) return <Loading label="Loading verified RV record…" />;
  if (!detail) {
    return (
      <View style={{ flex: 1, padding: Spacing.lg }}>
        <Notice tone="error" title="Couldn't load this RV">{error ?? 'Unknown error'}</Notice>
        <Button title="Retry" onPress={retry} />
      </View>
    );
  }

  const saved = isSaved(detail.unitId);
  const location = [detail.dealerCity, detail.dealerState].filter(Boolean).join(', ');
  const features: [string, boolean | null][] = [
    ['Bunkhouse', detail.bunkhouse], ['Solar', detail.solar], ['Lithium battery', detail.lithiumBattery],
    ['Generator', detail.generator], ['Four-season', detail.fourSeason], ['Outdoor kitchen', detail.outdoorKitchen],
  ];
  const safePhotoIdx = detail.images.length > 0 ? Math.min(photoIdx, detail.images.length - 1) : 0;
  const videos = detail.videoUrls ?? [];

  const gallery = (
    <View>
      {detail.images.length > 0 ? (
        <View style={{ position: 'relative', borderRadius: wide ? Radius.lg : 0, overflow: 'hidden' }}>
          <Image
            source={{ uri: detail.images[safePhotoIdx] }}
            style={{ width: galleryWidth, height: galleryWidth * 0.68 }}
            contentFit="cover"
            transition={200}
            accessibilityLabel={`${detail.title} — photo ${safePhotoIdx + 1} of ${detail.images.length}`}
          />
          {detail.images.length > 1 ? (
            <>
              <View style={detailStyles.counterPill} pointerEvents="none">
                <Text style={[Type.labelSmall, { color: Colors.text }]}>
                  {safePhotoIdx + 1} / {detail.images.length}
                </Text>
              </View>
              <Pressable
                onPress={() => setPhotoIdx((i) => (i <= 0 ? detail.images.length - 1 : i - 1))}
                style={[detailStyles.arrow, detailStyles.arrowLeft]}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Previous photo"
                testID="detail-photo-prev">
                <Text style={detailStyles.arrowText}>‹</Text>
              </Pressable>
              <Pressable
                onPress={() => setPhotoIdx((i) => (i >= detail.images.length - 1 ? 0 : i + 1))}
                style={[detailStyles.arrow, detailStyles.arrowRight]}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Next photo"
                testID="detail-photo-next">
                <Text style={detailStyles.arrowText}>›</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      ) : (
        <RvPhoto uri={null} style={{ height: galleryWidth * 0.5, borderRadius: wide ? Radius.lg : 0 }} alt={detail.title} />
      )}

      {detail.images.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={detailStyles.thumbStrip}>
          {detail.images.map((uri, idx) => {
            const active = idx === safePhotoIdx;
            return (
              <Pressable
                key={`${uri}-${idx}`}
                onPress={() => setPhotoIdx(idx)}
                style={[detailStyles.thumbWrap, active && detailStyles.thumbActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`View photo ${idx + 1} of ${detail.images.length}`}>
                <Image source={{ uri }} style={detailStyles.thumbImg} contentFit="cover" />
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {videos.length > 0 || detail.walkthroughUrl ? (
        <View style={detailStyles.videoBar}>
          {videos.map((vUrl, idx) => (
            <Button
              key={vUrl}
              title={videos.length > 1 ? `▶ Watch Dealer Video ${idx + 1}` : '▶ Watch Dealer Video'}
              variant="outline"
              compact
              onPress={() => void Linking.openURL(vUrl)}
            />
          ))}
          {detail.walkthroughUrl ? (
            <Button
              title={`▶ Watch Model Walkthrough (${detail.walkthroughLabel ?? 'YouTube'})`}
              variant="outline"
              compact
              onPress={() => void Linking.openURL(detail.walkthroughUrl!)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
  const summaryBlock = (
    <>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <ChipRow>
        {detail.rvType ? <Badge text={rvTypeLabel(detail.rvType)} /> : null}
        {detail.condition ? <Badge text={detail.condition} /> : null}
        {detail.status ? <Badge text={detail.status.replace(/_/g, ' ')} accent /> : null}
        {detail.stockNumber ? <Badge text={`Stock #${detail.stockNumber}`} /> : null}
        {detail.vin ? <Badge text={`VIN …${detail.vin.slice(-8)}`} /> : null}
      </ChipRow>
      <Text style={[Type.headlineLarge, { color: Colors.text, marginTop: Spacing.sm }]} accessibilityRole="header">{detail.title}</Text>
      <Text style={[Type.displayMedium, { color: Colors.accent }]}>{formatPrice(detail.priceUsd)}</Text>
      {detail.priceNote ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>Last listed price · {detail.priceNote}</Text> : null}
      {detail.msrpUsd ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>MSRP {formatPrice(detail.msrpUsd)}</Text> : null}

      <View style={{ flexDirection: 'row', gap: Spacing.sm, marginVertical: Spacing.lg }}>
        <Button
          title={saved ? '♥ Saved' : '♡ Save'}
          variant={saved ? 'outline' : 'primary'}
          loading={saving}
          style={{ flex: 1 }}
          onPress={async () => {
            setSaving(true);
            if (saved) {
              await removeSavedRv(detail.unitId);
            } else {
              await saveRv(summary ?? summaryFromDetail(detail), { detail });
            }
            setSaving(false);
          }}
          testID="detail-save"
        />
        <Button title="Tow-Fit Check" variant="outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/tow-fit/[id]', params: { id: unitId } })} />
      </View>
      <Button title="Contact Dealer" onPress={() => router.push({ pathname: '/inquiry/[id]', params: { id: unitId } })} testID="detail-inquiry" />

      {detail.availabilityGuidance ? (
        <View style={{ marginTop: Spacing.lg }}>
          <Notice title="Availability">{detail.availabilityGuidance}</Notice>
        </View>
      ) : null}
    </>
  );
  const specsBlock = (
    <>
      <UnitMarketIntel detail={detail} />

      <Card style={{ marginTop: Spacing.lg }}>
        <Text style={[Type.titleMedium, { color: Colors.text, marginBottom: Spacing.sm }]} accessibilityRole="header">Verified Specifications</Text>
        <SpecRow label="RV Type" value={detail.rvType ? rvTypeLabel(detail.rvType) : null} />
        <SpecRow label="Year / Make / Model" value={[detail.year, detail.make, detail.model, detail.trim].filter(Boolean).join(' ')} />
        <SpecRow label="Condition" value={detail.condition} />
        <SpecRow label="Mileage" value={formatMileage(detail.mileage)} />
        <SpecRow label="Floorplan" value={detail.floorplanCode} />
        <SpecRow label="Length" value={formatLength(detail.lengthFt)} />
        <SpecRow label="Sleeps" value={detail.sleeps != null ? String(detail.sleeps) : null} />
        <SpecRow label="Slide-outs" value={detail.slideouts != null ? String(detail.slideouts) : null} />
        <SpecRow label="Dry weight" value={formatWeight(detail.dryWeightLbs)} />
        <SpecRow label="GVWR" value={formatWeight(detail.gvwrLbs)} />
        <SpecRow label="Hitch weight" value={formatWeight(detail.hitchWeightLbs)} />
        <SpecRow label="Fresh / grey / black" value={[gal(detail.freshWaterGal), gal(detail.greyWaterGal), gal(detail.blackWaterGal)].map((v) => v ?? '—').join(' / ')} />
        {features.map(([label, v]) => (
          <SpecRow key={label} label={label} value={yesNo(v)} />
        ))}
        {detail.powertrainSummary.map(([k, v]) => (
          <SpecRow key={k} label={k} value={v} />
        ))}
        {detail.boondockingScore != null ? <SpecRow label="Boondocking score" value={`${detail.boondockingScore}/100`} /> : null}
      </Card>

      {detail.boondockingKnown.length > 0 ? (
        <Card>
          <Text style={[Type.titleMedium, { color: Colors.text }]}>Boondocking inputs</Text>
          {detail.boondockingKnown.map((b) => (
            <Text key={b} style={[Type.bodySmall, { color: Colors.textMuted }]}>• {b}</Text>
          ))}
        </Card>
      ) : null}

      {detail.features.length > 0 ? (
        <Card>
          <Text style={[Type.titleMedium, { color: Colors.text }]}>Features</Text>
          {detail.features.map((f) => (
            <Text key={f} style={[Type.bodySmall, { color: Colors.textMuted }]}>• {f}</Text>
          ))}
        </Card>
      ) : null}

      {detail.description ? (
        <Card>
          <Text style={[Type.titleMedium, { color: Colors.text }]}>Dealer Description</Text>
          <Text style={[Type.bodyMedium, { color: Colors.textMuted, marginTop: 4 }]}>{detail.description}</Text>
        </Card>
      ) : null}

    </>
  );
  const dealerBlock = (
    <Card>
      <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>Dealer</Text>
      <Text style={[Type.titleLarge, { color: Colors.text }]}>{detail.dealerName}</Text>
      {location ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>{location}</Text> : null}
      {detail.lastSeenAt ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>Last seen on dealer site: {detail.lastSeenAt.slice(0, 10)}</Text> : null}
      <View style={{ gap: Spacing.sm, marginTop: Spacing.md }}>
        {detail.listingUrl ? <Button title="View Dealer Listing" variant="outline" compact onPress={() => Linking.openURL(detail.listingUrl!)} /> : null}
        {detail.dealerWebsite ? <Button title="Dealer Website" variant="ghost" compact onPress={() => Linking.openURL(detail.dealerWebsite!)} /> : null}
        {detail.walkthroughUrl ? (
          <Button title={`Watch Model Walkthrough (${detail.walkthroughLabel ?? 'YouTube'})`} variant="ghost" compact onPress={() => Linking.openURL(detail.walkthroughUrl!)} />
        ) : null}
      </View>
    </Card>
  );

  return (
    <>
      <Stack.Screen options={{ title: detail.year ? `${detail.year} ${detail.make ?? ''}`.trim() : 'RV Details' }} />
      <ScrollView contentContainerStyle={[{ paddingBottom: Spacing.lg }, page]}>
        {wide ? (
          // Wide website: photos and specs on the left, price and actions on the right.
          <View style={{ padding: Spacing.lg }}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} accessibilityRole="link" style={{ alignSelf: 'flex-start', marginBottom: Spacing.md }}>
              <Text style={[Type.labelLarge, { color: Colors.accent }]}>← Back to RVs</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: Spacing.xl, alignItems: 'flex-start' }}>
              <View style={{ width: galleryWidth }}>
                {gallery}
                <View style={{ marginTop: Spacing.sm }}>{specsBlock}</View>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                {summaryBlock}
                <View style={{ marginTop: Spacing.lg }}>{dealerBlock}</View>
              </View>
            </View>
          </View>
        ) : (
          <>
            {gallery}
            <View style={{ padding: Spacing.lg }}>
              {summaryBlock}
              {specsBlock}
              {dealerBlock}
            </View>
          </>
        )}
        <SiteFooter />
      </ScrollView>
    </>
  );
}

const detailStyles = StyleSheet.create({
  counterPill: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    backgroundColor: 'rgba(4,11,18,0.74)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(4,11,18,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: Spacing.sm },
  arrowRight: { right: Spacing.sm },
  arrowText: { color: Colors.text, fontSize: 28, lineHeight: 30, fontWeight: '600', marginTop: -2 },
  thumbStrip: { gap: Spacing.xs, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xs },
  thumbWrap: {
    width: 72,
    height: 52,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    opacity: 0.7,
  },
  thumbActive: { borderColor: Colors.accent, opacity: 1 },
  thumbImg: { width: '100%', height: '100%' },
  videoBar: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.xs },
});
