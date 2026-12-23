// First-party website analytics for matchrv.com/app (web only, same origin as /api).
// Sends the same anonymous events as the homepage and listing pages to
// POST /api/analytics/product, so the view -> click -> inquiry funnel covers /app.
// Off when the browser sends Global Privacy Control or the visitor opted out
// (localStorage "mrv_privacy_optout", shared with the rest of matchrv.com).
import { Platform } from 'react-native';

export const OPT_OUT_KEY = 'mrv_privacy_optout';
const SESSION_KEY = 'orv_session_id';
const ENDPOINT = '/api/analytics/product';
const MATCHRV_HOSTS = new Set(['matchrv.com', 'www.matchrv.com']);

export type WebEvent =
  | { event: 'website_page_view'; path: string }
  | { event: 'website_card_viewed'; listingId: string; surface: 'swipe' | 'discover' }
  | { event: 'website_listing_view'; listingId: string }
  | { event: 'website_dealer_click'; listingId: string }
  | { event: 'website_inventory_attention'; listingId: string; action: 'like' | 'detail_open' | 'save' }
  | { event: 'website_cta_click'; cta: 'contact_dealer' | 'contact_dealer_send'; listingId?: string };

type Env = {
  host: string | null;
  gpc: boolean;
  optedOut: boolean;
};

function browserEnv(): Env | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  let optedOut = false;
  try {
    optedOut = window.localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    // If privacy preferences cannot be read, fail closed.
    return null;
  }
  const nav = window.navigator as Navigator & { globalPrivacyControl?: boolean };
  return { host: window.location?.hostname ?? null, gpc: nav.globalPrivacyControl === true, optedOut };
}

/** Only on the live website, and never with GPC or an opt-out. */
export function webTrackingAllowed(env: Env | null = browserEnv()): boolean {
  if (!env || !env.host || !MATCHRV_HOSTS.has(env.host)) return false;
  return !env.gpc && !env.optedOut;
}

/** Route path without ids: "/rv/vin:123" -> "/app/rv". The server rejects ids in paths. */
export function cleanAppPath(pathname: string): string {
  const parts = pathname.split('?')[0].split('#')[0].split('/').filter(Boolean);
  const first = parts[0];
  if (!first) return '/app';
  if (first === 'rv' || first === 'inquiry' || first === 'tow-fit') return `/app/${first}`;
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(first)) return '/app';
  return `/app/${first}`;
}

function sessionId(): string | undefined {
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,80}$/.test(id)) {
      const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '') : `${Date.now()}${Math.random().toString(36).slice(2)}`;
      id = `s_${rand}`.slice(0, 40);
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

/** Server payload for one event (exported for tests). */
export function toPayload(e: WebEvent, session?: string): Record<string, unknown> {
  const base: Record<string, unknown> = { event: e.event, source: 'website', ...(session ? { session_id: session } : {}) };
  switch (e.event) {
    case 'website_page_view':
      return { ...base, path: e.path, surface: 'app' };
    case 'website_card_viewed':
      return { ...base, listing_id: e.listingId, surface: e.surface };
    case 'website_listing_view':
    case 'website_dealer_click':
      return { ...base, listing_id: e.listingId, surface: 'listing_detail' };
    case 'website_inventory_attention':
      return { ...base, listing_id: e.listingId, action: e.action, surface: 'swipe' };
    case 'website_cta_click':
      return { ...base, cta: e.cta, surface: 'app', ...(e.listingId ? { listing_id: e.listingId } : {}) };
  }
}

/** Fire and forget; never throws and never blocks the screen. */
export function trackWeb(e: WebEvent): void {
  try {
    if (!webTrackingAllowed()) return;
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toPayload(e, sessionId())),
      keepalive: true,
      credentials: 'same-origin',
      referrerPolicy: 'no-referrer',
    }).catch(() => {});
  } catch {
    // Analytics must never break the app.
  }
}
