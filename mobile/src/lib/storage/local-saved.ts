import { Platform } from 'react-native';

import type { SavedRvRecord } from '../models/firestore';
import type { RvDetail, RvSummary } from '../models/rv';

const STORAGE_KEY = 'matchrv:saved-rvs:v1';

let memoryStore: SavedRvRecord[] = [];

function canUseLocalStorage(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadLocalSavedRvs(): SavedRvRecord[] {
  if (!canUseLocalStorage()) return memoryStore;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedRvRecord[]) : [];
  } catch {
    return [];
  }
}

export function persistLocalSavedRvs(records: SavedRvRecord[]): void {
  memoryStore = records;
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore quota/private-mode storage errors
  }
}

export function buildLocalSavedRecord(rv: RvSummary, detail?: RvDetail | null): SavedRvRecord {
  const price = detail?.priceUsd ?? rv.priceUsd ?? 0;
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    id: `local:${rv.unitId}`,
    userId: 'local',
    unitId: rv.unitId,
    title: detail?.title ?? rv.title,
    make: detail?.make ?? rv.make ?? '',
    rvType: detail?.rvType ?? rv.rvType ?? '',
    condition: detail?.condition ?? rv.condition ?? '',
    year: detail?.year ?? rv.year ?? null,
    savedPriceUsd: price,
    lastCheckedPriceUsd: price,
    hasPriceDrop: false,
    lengthFt: detail?.lengthFt ?? rv.lengthFt ?? null,
    sleeps: detail?.sleeps ?? rv.sleeps ?? null,
    dryWeightLbs: detail?.dryWeightLbs ?? rv.dryWeightLbs ?? null,
    gvwrLbs: detail?.gvwrLbs ?? rv.gvwrLbs ?? null,
    dealerName: detail?.dealerName ?? rv.dealer ?? '',
    dealerState: detail?.dealerState ?? rv.dealerState ?? '',
    imageUrl: detail?.images[0] ?? rv.thumbnailUrl ?? null,
    listingUrl: detail?.listingUrl ?? rv.listingUrl ?? null,
    createdAt: { seconds: nowSec },
    updatedAt: { seconds: nowSec },
  };
}
