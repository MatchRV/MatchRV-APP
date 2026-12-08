import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FilterSheet } from '@/components/filter-sheet';
import { RvGridItem, RvListRow } from '@/components/rv-card';
import { SiteFooter } from '@/components/site-footer';
import { SwipeDeck, type SwipeDirection } from '@/components/swipe-deck';
import { Button, Centered, Chip, Loading, Notice } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { useContentWidth, useIsWide, usePageWidth } from '@/lib/layout';
import { applyQuickSearch } from '@/lib/logic/quick-search';
import { openRv as openRvRoute } from '@/lib/nav';
import { activeFilterCount, filterSummaryLabel, type RvSummary } from '@/lib/models/rv';
import { useDiscover } from '@/state/discover';
import { useUserData } from '@/state/user-data';
import { Colors, Radius, Spacing, Type } from '@/theme';

const openRv = (rv: Pick<RvSummary, 'unitId'>) => openRvRoute(rv.unitId);

export default function DiscoverScreen() {
  const d = useDiscover();
  const { isSaved, saveRv, removeSavedRv, saveAlert, track } = useUserData();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchText, setSearchText] = useState(d.filter.query || d.filter.location);
  const wide = useIsWide();
  const page = usePageWidth();
  const contentWidth = useContentWidth();
  // Phone: 2 columns, as in the app. Wide browser window: as many ~280px columns as fit (3 to 5).
  const gridColumns = wide ? Math.max(3, Math.min(5, Math.floor(contentWidth / 280))) : 2;
  const gridItemWidth = (contentWidth - Spacing.md * (gridColumns - 1)) / gridColumns;
  const filterCount = activeFilterCount(d.filter);

  const submitSearch = () => {
    d.applyFilter(applyQuickSearch(d.filter, searchText));
  };

  const clearSearch = () => {
    setSearchText('');
    d.applyFilter({ ...d.filter, query: '', location: '', radiusMiles: null });
  };

  const onSwipe = (rv: RvSummary, dir: SwipeDirection) => {
    if (dir === 'right') {
      d.removeCard(rv, false);
      void saveRv(rv, { fromSwipe: true });
    } else {
      d.removeCard(rv, true);
      track('swipe_left', { unitId: rv.unitId, rvType: rv.rvType, priceUsd: rv.priceUsd });
    }
  };

  const top = d.deck[0];

  // Website: arrow keys swipe the top card (→ save, ← pass), like the Save/Pass buttons.
  const browseMode = d.browseMode;
  useEffect(() => {
    if (Platform.OS !== 'web' || !wide || browseMode !== 'swipe' || filtersOpen || !top) return;
    const listener = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') onSwipe(top, 'right');
      else if (e.key === 'ArrowLeft') onSwipe(top, 'left');
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  });

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={[{ flex: 1 }, page]}>
        <View style={[styles.header, wide && styles.headerWide]}>
          {wide ? (
            <Text style={[Type.headlineLarge, { color: Colors.text }]} accessibilityRole="header">
              Discover RVs
            </Text>
          ) : (
            <Image source={require('../../../assets/images/logo-transparent.png')} style={styles.logo} contentFit="contain" accessibilityLabel="MatchRV" />
          )}
          <View style={{ flex: 1 }} />
          <Chip label="Swipe" selected={d.browseMode === 'swipe'} onPress={() => d.setBrowseMode('swipe')} />
          <Chip label="Grid" selected={d.browseMode === 'grid'} onPress={() => d.setBrowseMode('grid')} />
        </View>

        <View style={styles.searchBarRow}>
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={submitSearch}
            returnKeyType="search"
            placeholder="Search RVs by name, make, or city/ZIP…"
            placeholderTextColor={Colors.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Search RVs by name or location"
            testID="home-search-input"
          />
          {searchText.length > 0 ? (
            <Pressable
              onPress={clearSearch}
              style={styles.clearSearchBtn}
              accessibilityRole="button"
              accessibilityLabel="Clear search">
              <Text style={[Type.labelMedium, { color: Colors.textMuted }]}>✕</Text>
            </Pressable>
          ) : null}
          <Button title="Search" compact onPress={submitSearch} testID="home-search-submit" />
        </View>

        <View style={styles.subHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[Type.labelMedium, { color: Colors.accent }]} testID="live-count">
              {d.eligibleInventoryCount != null ? `${formatCount(d.eligibleInventoryCount)} live dealer RVs` : 'Live dealer inventory'}
            </Text>
            <Text style={[Type.bodySmall, { color: Colors.textMuted }]} numberOfLines={1}>
              {filterSummaryLabel(d.filter)}
            </Text>
          </View>
          <Pressable onPress={() => setFiltersOpen(true)} style={styles.filterBtn} accessibilityRole="button" accessibilityLabel="Open filters">
            <Text style={[Type.labelLarge, { color: Colors.accent }]}>Filters{filterCount > 0 ? ` (${filterCount})` : ''}</Text>
          </Pressable>
        </View>

        {d.aiCuratedSummary ? (
          <View style={{ paddingHorizontal: Spacing.lg }}>
            <Notice title="AI curated deck">{d.aiCuratedSummary}</Notice>
          </View>
        ) : null}

        {d.isLoading ? (
          <Loading label="Loading live MatchRV inventory…" />
        ) : d.errorMessage ? (
          <Centered>
            <Notice tone="error" title="Couldn't load RVs">{d.errorMessage}</Notice>
            <Button title="Retry" onPress={d.reload} />
          </Centered>
        ) : d.deck.length === 0 ? (
          <Centered>
            <Text style={[Type.titleLarge, { color: Colors.text, textAlign: 'center' }]}>
              {d.isPrefetching ? 'Loading more dealer units…' : 'No more RVs in this deck'}
            </Text>
            <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.lg }}>
              <Button title="Reset Filters" variant="outline" onPress={d.resetFilters} />
              <Button title="Refresh Deck" onPress={d.reload} />
            </View>
          </Centered>
        ) : d.browseMode === 'swipe' ? (
          <View style={wide ? styles.swipeWide : { flex: 1 }}>
            <View style={wide ? styles.swipeColumn : { flex: 1 }}>
              <SwipeDeck deck={d.deck} onSwipe={onSwipe} onOpen={openRv} />
              <View style={styles.actions}>
                <Button title="↶ Undo" variant="ghost" compact disabled={d.passedStack.length === 0} onPress={d.undoLastPass} />
                <Button title="✕ Pass" variant="danger" style={{ flex: 1 }} onPress={() => top && onSwipe(top, 'left')} testID="pass-button" />
                <Button title="Details" variant="outline" onPress={() => top && openRv(top)} />
                <Button title="♥ Save" style={{ flex: 1 }} onPress={() => top && onSwipe(top, 'right')} testID="save-button" />
              </View>
            </View>
            {wide ? (
              <View style={styles.sidePanel}>
                <Text style={[Type.titleLarge, { color: Colors.text }]}>Up next</Text>
                {d.deck.slice(1, 6).map((rv) => (
                  <RvListRow key={rv.unitId} rv={rv} onPress={() => openRv(rv)} />
                ))}
                {d.deck.length <= 1 ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>This is the last RV in your deck.</Text> : null}
                <View style={styles.hint}>
                  <Text style={[Type.labelMedium, { color: Colors.accent }]}>How it works</Text>
                  <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                    Drag the card right to save it or left to pass, or use the → and ← keys. Click the card for full details.
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ) : (
          <FlatList
            key={`grid-${gridColumns}`}
            data={d.deck}
            keyExtractor={(i) => i.unitId}
            numColumns={gridColumns}
            columnWrapperStyle={{ gap: Spacing.md }}
            contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.md }}
            renderItem={({ item }) => (
              <RvGridItem
                rv={item}
                width={gridItemWidth}
                detailed={wide}
                saved={isSaved(item.unitId)}
                onToggleSave={() => (isSaved(item.unitId) ? void removeSavedRv(item.unitId) : void saveRv(item))}
                onPress={() => openRv(item)}
              />
            )}
            ListFooterComponent={
              <View style={{ marginTop: Spacing.md }}>
                <Button title={d.isPrefetching ? 'Loading more dealer units…' : 'Load More Matching RVs'} variant="outline" loading={d.isPrefetching} onPress={d.loadMore} />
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
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  headerWide: { paddingTop: Spacing.lg },
  logo: { width: 130, height: 38 },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    backgroundColor: Colors.surfaceRaised,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    color: Colors.text,
    ...Type.bodyMedium,
  },
  clearSearchBtn: { paddingHorizontal: 6, paddingVertical: 6 },
  subHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingVertical: 6, gap: Spacing.md },
  filterBtn: { borderWidth: 1, borderColor: Colors.accent, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 8 },
  actions: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md, alignItems: 'center' },
  // Wide browser window: the card keeps a card-like size, with an "Up next" panel beside it.
  swipeWide: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: Spacing.xl, paddingBottom: Spacing.lg },
  swipeColumn: { width: 520, maxWidth: '60%' },
  sidePanel: { width: 360, gap: Spacing.sm, paddingTop: Spacing.sm },
  hint: { marginTop: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, gap: 4 },
});
