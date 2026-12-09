import { Platform } from 'react-native';

import { emptyFilter, type RvSearchFilter } from '../models/rv';

const STORAGE_KEY = 'matchrv:arrival-alerts:v1';

export interface ArrivalAlertRecord {
  id: string;
  query: string;
  location: string;
  maxPriceUsd: number | null;
  email: string;
  phone: string;
  createdAtMs: number;
  lastCheckedAtMs: number | null;
  matchedUnitIds: string[];
  newMatchUnitIds: string[];
  serverRegistered: boolean;
}

export interface ArrivalAlertInput {
  query: string;
  location?: string;
  maxPriceText?: string;
  email: string;
  phone?: string;
}

let memoryAlerts: ArrivalAlertRecord[] = [];

function canUseLocalStorage(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadArrivalAlerts(): ArrivalAlertRecord[] {
  if (!canUseLocalStorage()) return memoryAlerts;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ArrivalAlertRecord[]) : [];
  } catch {
    return [];
  }
}

export function persistArrivalAlerts(alerts: ArrivalAlertRecord[]): void {
  memoryAlerts = alerts;
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  } catch {
    // ignore private-mode or quota errors
  }
}

export function parseMaxPriceInput(raw: string | undefined): number | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return null;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function validateArrivalAlertInput(input: ArrivalAlertInput): string | null {
  if (input.query.trim().length < 2) {
    return 'Enter the RV model or name you want to watch (for example, Tiffin Allegro Open Road 36UA).';
  }
  const email = input.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter a valid email address so we know where to send alerts.';
  }
  return null;
}

export function arrivalAlertToFilter(alert: Pick<ArrivalAlertRecord, 'query' | 'location' | 'maxPriceUsd'>): RvSearchFilter {
  const loc = alert.location.trim();
  return emptyFilter({
    query: alert.query.trim(),
    location: loc,
    radiusMiles: loc ? 250 : null,
    priceMaxUsd: alert.maxPriceUsd,
  });
}

export function createArrivalAlertRecord(
  input: ArrivalAlertInput,
  initialUnitIds: string[],
  serverRegistered: boolean,
  now: () => number = Date.now,
): ArrivalAlertRecord {
  const ts = now();
  const uniqueIds = Array.from(new Set(initialUnitIds));
  return {
    id: `watch_${ts}_${Math.random().toString(36).slice(2, 7)}`,
    query: input.query.trim(),
    location: (input.location ?? '').trim(),
    maxPriceUsd: parseMaxPriceInput(input.maxPriceText),
    email: input.email.trim().toLowerCase(),
    phone: (input.phone ?? '').trim(),
    createdAtMs: ts,
    lastCheckedAtMs: ts,
    matchedUnitIds: uniqueIds,
    newMatchUnitIds: [],
    serverRegistered,
  };
}

export function computeArrivalAlertUpdate(
  alert: ArrivalAlertRecord,
  liveUnitIds: string[],
  now: () => number = Date.now,
): ArrivalAlertRecord {
  const prev = new Set(alert.matchedUnitIds);
  const uniqueLive = Array.from(new Set(liveUnitIds));
  const newlyArrived = uniqueLive.filter((id) => !prev.has(id));
  return {
    ...alert,
    lastCheckedAtMs: now(),
    matchedUnitIds: Array.from(new Set([...alert.matchedUnitIds, ...uniqueLive])),
    newMatchUnitIds: newlyArrived,
  };
}
