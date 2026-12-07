// Strict shopper-only Market Pulse HTTP client for matchrv.com.
// Aligned with matchrv.com Express coexistence:
//   - Express owns /api/listings*, /api/leads, /api/inquiries*, /mcp
//   - Market Pulse shopper surface uses /api/pulse, /api/market-pulse/*, /api/alerts*,
//     POST /api/closing-verifications, and GET /api/closing-verifications/mine.
// Enforces a path allowlist so the consumer app can NEVER call dealer, ingestion,
// global PII ledger, or persona-switching endpoints.

import type { RvDetail } from '@/lib/models/rv';

import type {
  ClosingVerificationInput,
  ClosingVerificationReceipt,
  MarketPulseReport,
  MarketPulseUnitIntel,
  VinAlertInput,
} from './types';

const ALLOWED_SHOPPER_PREFIXES = [
  '/api/pulse',
  '/api/market-pulse/pulse',
  '/api/market-pulse/listings/match',
  '/api/market-pulse/health',
  '/api/closing-verifications',
  '/api/alerts',
] as const;

const BLOCKED_PREFIXES = [
  '/api/dealer',
  '/api/ingestion',
  '/api/leads',
  '/api/auth/personas',
  '/api/auth/switch',
  '/api/market-pulse/dealer',
  '/api/market-pulse/ingestion',
  '/api/market-pulse/leads',
  '/api/market-pulse/auth/personas',
  '/api/market-pulse/auth/switch',
] as const;

export function assertShopperSafePath(path: string, method = 'GET'): void {
  const cleanPath = path.split('?')[0].trim().toLowerCase();
  const normMethod = method.trim().toUpperCase();

  if (BLOCKED_PREFIXES.some((prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))) {
    throw new Error(`Blocked non-customer Market Pulse path: ${cleanPath}`);
  }
  // Never call the admin-only global closing-verifications ledger from customer surface
  if (cleanPath === '/api/closing-verifications' && normMethod === 'GET') {
    throw new Error('Blocked global closing-verifications ledger on customer surface; use /api/closing-verifications/mine');
  }
  const allowed = ALLOWED_SHOPPER_PREFIXES.some(
    (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`),
  );
  if (!allowed) {
    throw new Error(`Unapproved Market Pulse path for customer surface: ${cleanPath}`);
  }
}

export interface MarketPulseClientOptions {
  baseUrl?: string | null;
  fetchImpl?: typeof fetch;
}

export class MarketPulseClient {
  readonly baseUrl: string | null;
  private readonly fetchImpl: typeof fetch;

  constructor(options: MarketPulseClientOptions = {}) {
    const trimmed = options.baseUrl?.trim().replace(/\/+$/, '') ?? '';
    this.baseUrl = trimmed.length > 0 ? trimmed : null;
    // Wrap the global so it is never called with `this` bound to the client:
    // browsers throw "Illegal invocation" when window.fetch loses its receiver.
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  get isConfigured(): boolean {
    return this.baseUrl !== null;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    assertShopperSafePath(path, init.method ?? 'GET');
    if (!this.baseUrl) {
      throw new Error('Market Pulse service URL is not configured (EXPO_PUBLIC_MARKET_PULSE_URL).');
    }

    const headers = new Headers(init.headers ?? {});
    // Never send demo persona headers from the customer surface.
    headers.delete('X-Demo-Persona');
    headers.delete('x-demo-persona');
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      cache: 'no-store',
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Market Pulse request failed (${res.status}): ${body || res.statusText}`);
    }
    return (await res.json()) as T;
  }

  getMarketPulse(condition: 'ALL' | 'USED' | 'NEW' = 'ALL'): Promise<MarketPulseReport> {
    return this.request<MarketPulseReport>(`/api/pulse?condition=${encodeURIComponent(condition)}`);
  }

  matchUnitIntel(
    unit: Pick<
      RvDetail,
      | 'unitId'
      | 'vin'
      | 'rvType'
      | 'condition'
      | 'year'
      | 'make'
      | 'model'
      | 'floorplanCode'
      | 'lengthFt'
      | 'slideouts'
      | 'priceUsd'
    >,
  ): Promise<MarketPulseUnitIntel> {
    const params = new URLSearchParams();
    if (unit.unitId) params.set('unit_id', unit.unitId);
    if (unit.vin) params.set('vin', unit.vin);
    if (unit.rvType) params.set('rv_class', unit.rvType);
    if (unit.condition) params.set('condition', unit.condition);
    if (unit.year != null) params.set('year', String(unit.year));
    if (unit.make) params.set('make', unit.make);
    if (unit.model) params.set('model', unit.model);
    if (unit.floorplanCode) params.set('floorplan_code', unit.floorplanCode);
    if (unit.lengthFt != null) params.set('length_ft', String(unit.lengthFt));
    if (unit.slideouts != null) params.set('slide_outs', String(unit.slideouts));
    if (unit.priceUsd != null && unit.priceUsd > 0) {
      params.set('asking_price', String(unit.priceUsd));
    } else {
      params.set('is_call_for_price', 'true');
    }
    return this.request<MarketPulseUnitIntel>(`/api/market-pulse/listings/match?${params.toString()}`);
  }

  submitClosingVerification(
    input: ClosingVerificationInput,
    authToken?: string | null,
  ): Promise<ClosingVerificationReceipt> {
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    return this.request<ClosingVerificationReceipt>('/api/closing-verifications', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        listing_id: input.listingId ?? null,
        vin: input.vin.trim(),
        buyer_email: input.buyerEmail.trim(),
        closing_price: input.closingPriceUsd,
        dealer_name: input.dealerName ?? null,
        document_ref: input.documentRef.trim(),
      }),
    });
  }

  getMyClosingVerifications(authToken?: string | null): Promise<{ items: ClosingVerificationReceipt[] }> {
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    return this.request<{ items: ClosingVerificationReceipt[] }>('/api/closing-verifications/mine', {
      method: 'GET',
      headers,
    });
  }

  createVinPriceDropAlert(
    input: VinAlertInput,
    authToken?: string | null,
  ): Promise<{ id: number; label: string }> {
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    return this.request<{ id: number; label: string }>('/api/alerts', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        alert_type: 'VIN',
        listing_id: input.listingId ?? null,
        vin: input.vin,
        label: input.label,
        user_email: input.userEmail,
        min_drop_pct: input.minDropPct,
        min_drop_amount: input.minDropAmountUsd,
        channel: 'EMAIL',
      }),
    });
  }
}
