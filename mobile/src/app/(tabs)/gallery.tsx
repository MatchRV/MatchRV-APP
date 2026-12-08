import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FilterSheet } from '@/components/filter-sheet';
import { getCardPhotos, RvPhoto } from '@/components/rv-card';
import { SiteFooter } from '@/components/site-footer';
import { Button, Centered, Chip, Loading, Notice } from '@/components/ui';
import { formatPrice } from '@/lib/format';
import { useContentWidth, useIsWide, usePageWidth } from '@/lib/layout';
import { applyQuickSearch } from '@/lib/logic/quick-search';
import { activeFilterCount, RV_TYPE_OPTIONS, rvTypeLabel, type RvSummary, type RvType } from '@/lib/models/rv';
import { openRv } from '@/lib/nav';
import { useDiscover } from '@/state/discover';
import { useUserData } from '@/state/user-data';
import { Colors, Radius, Spacing, Type } from '@/theme';

function GalleryTile({
  rv,
  width,
  saved,
  onOpen,
  onToggleSave,
}: {
  rv: RvSummary;
  width: number;
  saved: boolean;
  onOpen: () => void;
  onToggleSave: () => void;
}) {
  const photos = getCardPhotos(rv);
  const [idx, setIdx] = useState(0);
  const safeIdx = photos.length > 0 ? Math.min(idx, photos.length - 1) : 0;
  const hasMulti = photos.length > 1;
  const photoHeight = Math.round(width * 0.72);

  return (
    <View style={[styles.tile, { width }]}>
      <View style={{ height: photoHeight, position: 'relative' }}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`Open ${rv.title}, ${formatPrice(rv.priceUsd)}`}>
          <RvPhoto
            uri={photos[safeIdx] ?? null}
            style={{ width: '100%', height: photoHeight }}
            alt={hasMulti ? `${rv.title} — photo ${safeIdx + 1} of ${photos.length}` : rv.title}
          />
        </Pressable>

        {hasMulti ? (
          <>
            <View style={styles.countPill} pointerEvents="none">
              <Text style={[Type.labelSmall, { color: Colors.text }]}>
                {safeIdx + 1} / {photos.length}
              </Text>
            </View>
            <Pressable
              onPress={() => setIdx((i) => (i <= 0 ? photos.length - 1 : i - 1))}
              style={[styles.arrow, styles.arrowLeft]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Previous photo of ${rv.title}`}>
              <Text style={styles.arrowText}>‹</Text>
            </Pressable>
            <Pressable
              onPress={() => setIdx((i) => (i >= photos.length - 1 ? 0 : i + 1))}
              style={[styles.arrow, styles.arrowRight]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Next photo of ${rv.title}`}>
              <Text style={styles.arrowText}>›</Text>
            </Pressable>
          </>
        ) : null}

        <Pressable
          onPress={onToggleSave}
          style={[styles.favBtn, saved && styles.favBtnSaved]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
          accessibilityLabel={saved ? `Remove ${rv.title} from favorites` : `Save ${rv.title} to favorites`}>
          <Text style={{ color: saved ? Colors.onAccent : Colors.text, fontSize: 15, fontWeight: '700' }}>
            {saved ? '♥' : '♡'}
          </Text>
        </Pressable>
      </View>

      <Pressable
        onPress={onOpen}
        style={styles.caption}
        accessibilityRole="button"
        accessibilityLabel={`View details for ${rv.title}`}>
        <Text style={[Type.titleMedium, { color: Colors.text }]} numberOfLines={2}>
          {rv.title}
        </Text>
        <View style={styles.captionRow}>
          <Text style={[Type.titleLarge, { color: Colors.accent }]}>{formatPrice(rv.priceUsd)}</Text>
          {rv.rvType ? (
            <Text style={[Type.labelSmall, { color: Colors.textMuted }]}>{rvTypeLabel(rv.rvType)}</Text>
          ) : null}
        </View>
        {rv.dealer || rv.dealerState ? (
          <Text style={[Type.bodySmall, { color: Colors.textMuted }]} numberOfLines={1}>
            {[rv.dealer, rv.dealerState].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

export default function GalleryScreen() {
  const d = useDiscover();
  const { isSaved, saveRv, removeSavedRv, saveAlert } = useUserData();
  const [searchText, setSearchText] = useState(d.filter.query || d.filter.location);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const wide = useIsWide();
  const page = usePageWidth();
  const contentWidth = useContentWidth();
  const columns = wide ? Math.max(3, Math.min(4, Math.floor(contentWidth / 300))) : contentWidth >= 560 ? 2 : 1;
  const tileWidth = (contentWidth - Spacing.md * (columns - 1)) / columns;
  const filterCount = activeFilterCount(d.filter);

  const submitSearch = () => {
    d.applyFilter(applyQuickSearch(d.filter, searchText));
  };

  const toggleType = (type: RvType) => {
    const exists = d.filter.rvTypes.includes(type);
    const rvTypes = exists ? d.filter.rvTypes.filter((t) => t !== type) : [type];
    d.applyFilter({ ...d.filter, rvTypes });
  };

  const toggleSave = (rv: RvSummary) => {
    if (isSaved(rv.unitId)) {
      void removeSavedRv(rv.unitId);
    } else {
      void saveRv(rv);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={[{ flex: 1 }, page]}>
        <View style={[styles.header, wide && { paddingTop: Spacing.lg }]}>
          <View style={{ flex: 1 }}>
            <Text style={[Type.headlineLarge, { color: Colors.text }]} accessibilityRole="header">
              RV Gallery
            </Text>
            <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
              Browse live dealer photos — tap arrows on any card to flip through views.
            </Text>
          </View>
          <Pressable
            onPress={() => setFiltersOpen(true)}
            style={styles.filterBtn}
            accessibilityRole="button"
            accessibilityLabel="Open filters">
            <Text style={[Type.labelLarge, { color: Colors.accent }]}>
              Filters{filterCount > 0 ? ` (${filterCount})` : ''}
            </Text>
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={submitSearch}
            returnKeyType="search"
            placeholder="Search RV name, make, or city/ZIP…"
            placeholderTextColor={Colors.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Search RV gallery by name or location"
          />
          {searchText.length > 0 ? (
            <Pressable
              onPress={() => {
                setSearchText('');
                d.applyFilter({ ...d.filter, query: '', location: '', radiusMiles: null });
              }}
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel="Clear search">
              <Text style={[Type.labelMedium, { color: Colors.textMuted }]}>✕</Text>
            </Pressable>
          ) : null}
          <Button title="Search" compact onPress={submitSearch} />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeChips}
          style={{ flexGrow: 0 }}>
          <Chip
            label="All"
            selected={d.filter.rvTypes.length === 0}
            onPress={() => d.applyFilter({ ...d.filter, rvTypes: [] })}
          />
          {RV_TYPE_OPTIONS.map((opt) => (
            <Chip
              key={opt.wireValue}
              label={opt.displayLabel}
              selected={d.filter.rvTypes.includes(opt.wireValue)}
              onPress={() => toggleType(opt.wireValue)}
            />
          ))}
        </ScrollView>

        {d.isLoading ? (
          <Loading label="Loading RV gallery…" />
        ) : d.errorMessage ? (
          <Centered>
            <Notice tone="error" title="Couldn't load RVs">
              {d.errorMessage}
            </Notice>
            <Button title="Retry" onPress={d.reload} />
          </Centered>
        ) : d.deck.length === 0 ? (
          <Centered>
            <Text style={[Type.titleLarge, { color: Colors.text, textAlign: 'center' }]}>
              No matching RVs found
            </Text>
            <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.lg }}>
              <Button title="Reset Filters" variant="outline" onPress={d.resetFilters} />
              <Button title="Refresh" onPress={d.reload} />
            </View>
          </Centered>
        ) : (
          <FlatList
            key={`gallery-${columns}`}
            data={d.deck}
            keyExtractor={(item) => item.unitId}
            numColumns={columns}
            columnWrapperStyle={columns > 1 ? { gap: Spacing.md } : undefined}
            contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.md }}
            renderItem={({ item }) => (
              <GalleryTile
                rv={item}
                width={tileWidth}
                saved={isSaved(item.unitId)}
                onOpen={() => openRv(item.unitId)}
                onToggleSave={() => toggleSave(item)}
              />
            )}
            ListFooterComponent={
              <View style={{ marginTop: Spacing.md }}>
                <Button
                  title={d.isPrefetching ? 'Loading more dealer units…' : 'Load More RVs'}
                  variant="outline"
                  loading={d.isPrefetching}
                  onPress={d.loadMore}
                />
                <SiteFooter />
              </View>
            }
          />
        )}
      </View>

      <FilterSheet
        visible={filtersOpen}
        filter={d.filter}
        onDismiss={() => setFiltersOpen(false)}
        onApply={(f) => d.applyFilter(f)}
        onSaveAlert={(f) => {
          setFiltersOpen(false);
          void saveAlert(f, d.deck.map((u) => u.unitId));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  filterBtn: {
    borderWidth: 1,
    borderColor: Colors.accent,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  searchInput: {
    flex: 1,
    backgroundColor: Colors.surfaceRaised,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    color: Colors.text,
    ...Type.bodyMedium,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  typeChips: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  tile: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  countPill: {
    position: 'absolute',
    bottom: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: 'rgba(4,11,18,0.72)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(4,11,18,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: Spacing.xs },
  arrowRight: { right: Spacing.xs },
  arrowText: { color: Colors.text, fontSize: 22, lineHeight: 24, fontWeight: '600', marginTop: -2 },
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
  favBtnSaved: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  caption: { padding: Spacing.md, gap: 4 },
  captionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
});
