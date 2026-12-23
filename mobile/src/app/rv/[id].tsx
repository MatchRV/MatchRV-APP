import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';

import { UnitMarketIntel } from '@/components/market-pulse/unit-market-intel';
import { Badge, RvPhoto } from '@/components/rv-card';
import { Button, Card, ChipRow, Loading, Notice, SpecRow } from '@/components/ui';
import { errorMessage, formatLength, formatPrice, formatWeight } from '@/lib/format';
import { useContentWidth, useIsWide, usePageWidth } from '@/lib/layout';
import { rvTypeLabel, type RvDetail, type RvSummary } from '@/lib/models/rv';
import { trackWeb } from '@/lib/web-analytics';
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
  const { saveRv, isSaved } = useUserData();
  const summary = discover.deck.find((d) => d.unitId === unitId);
  const [detail, setDetail] = useState<RvDetail | null>(() => mcp.getCachedDetail(unitId) ?? null);
  const [loading, setLoading] = useState(!detail);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Website funnel: a visitor opened this RV's full details.
  useEffect(() => {
    if (unitId) trackWeb({ event: 'website_listing_view', listingId: unitId });
  }, [unitId]);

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

  const gallery =
    detail.images.length > 0 ? (
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={wide} style={wide ? { borderRadius: Radius.lg } : undefined}>
        {detail.images.map((uri, i) => (
          <Image key={uri} source={{ uri }} style={{ width: galleryWidth, height: galleryWidth * 0.68, borderRadius: wide ? Radius.lg : 0 }} contentFit="cover" transition={200} accessibilityLabel={`${detail.title}, photo ${i + 1} of ${detail.images.length}`} priority={i === 0 ? 'high' : 'low'} loading={i === 0 ? 'eager' : 'lazy'} />
        ))}
      </ScrollView>
    ) : (
      <RvPhoto uri={null} style={{ height: galleryWidth * 0.5, borderRadius: wide ? Radius.lg : 0 }} />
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
      <Text style={[Type.headlineLarge, { color: Colors.text, marginTop: Spacing.sm }]}>{detail.title}</Text>
      <Text style={[Type.displayMedium, { color: Colors.accent }]}>{formatPrice(detail.priceUsd)}</Text>
      {detail.priceNote ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>Last listed price · {detail.priceNote}</Text> : null}
      {detail.msrpUsd ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>MSRP {formatPrice(detail.msrpUsd)}</Text> : null}

      <View style={{ flexDirection: 'row', gap: Spacing.sm, marginVertical: Spacing.lg }}>
        <Button
          title={saved ? '♥ Saved' : '♡ Save'}
          variant="outline"
          loading={saving}
          disabled={saved}
          style={{ flex: 1 }}
          onPress={async () => {
            setSaving(true);
            await saveRv(summary ?? summaryFromDetail(detail), { detail });
            setSaving(false);
          }}
          testID="detail-save"
        />
        <Button title="Tow-Fit Check" variant="outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/tow-fit/[id]', params: { id: unitId } })} />
      </View>
      <Button title="Check availability & price" onPress={() => {
          trackWeb({ event: 'website_cta_click', cta: 'contact_dealer', listingId: unitId });
          router.push({ pathname: '/inquiry/[id]', params: { id: unitId } });
        }} testID="detail-inquiry" />

      <View style={{ marginTop: Spacing.lg }}>
        <Notice title="Confirm availability">
          {detail.lastSeenAt ? `Last seen on the dealer site on ${detail.lastSeenAt.slice(0, 10)}. ` : ''}
          Stock and pricing can change. Ask for an itemized out-the-door quote. You can preview your inquiry before sending it.
        </Notice>
      </View>
    </>
  );
  const specsBlock = (
    <>
      <UnitMarketIntel detail={detail} />

      <Card style={{ marginTop: Spacing.lg }}>
        <Text style={[Type.titleMedium, { color: Colors.text, marginBottom: Spacing.sm }]}>Listed specifications</Text>
        <SpecRow label="Year / Make / Model" value={[detail.year, detail.make, detail.model, detail.trim].filter(Boolean).join(' ')} />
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
        {detail.listingUrl ? <Button title="View Dealer Listing" variant="outline" compact onPress={() => { trackWeb({ event: 'website_dealer_click', listingId: unitId }); void Linking.openURL(detail.listingUrl!); }} /> : null}
        {detail.dealerWebsite ? <Button title="Dealer Website" variant="ghost" compact onPress={() => { trackWeb({ event: 'website_dealer_click', listingId: unitId }); void Linking.openURL(detail.dealerWebsite!); }} /> : null}
        {detail.walkthroughUrl ? (
          <Button title={`Watch Model Walkthrough (${detail.walkthroughLabel ?? 'YouTube'})`} variant="ghost" compact onPress={() => Linking.openURL(detail.walkthroughUrl!)} />
        ) : null}
      </View>
    </Card>
  );

  return (
    <>
      <Stack.Screen options={{ title: detail.year ? `${detail.year} ${detail.make ?? ''}`.trim() : 'RV Details' }} />
      <ScrollView contentContainerStyle={[{ paddingBottom: Spacing.xxl }, page]}>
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
      </ScrollView>
    </>
  );
}
