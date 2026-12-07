import { Platform } from 'react-native';

import { FirebaseAiProvider } from '@/lib/ai/firebase-provider';
import { LocalKeywordProvider } from '@/lib/ai/local-parser';
import { ServerAskAiProvider } from '@/lib/ai/server-provider';
import { config } from '@/lib/config';
import { getDesktopBridge } from '@/lib/desktop';
import { getDb, getFirebaseApp } from '@/lib/firebase/app';
import { MatchRvFirestoreRepository } from '@/lib/firebase/repository';
import { MarketPulseClient } from '@/lib/market-pulse/client';
import { MatchRvMcpClient } from '@/lib/mcp/client';
import { resolveAskAiEndpoint, resolveMarketPulseBase, resolveMcpEndpoint } from '@/lib/endpoints';

function webHostname(): string | null {
  if (Platform.OS !== 'web') return null;
  const loc = (globalThis as unknown as { location?: { hostname?: string } }).location;
  return loc?.hostname ?? '';
}

const platformFetch: typeof fetch = async (input, init) => {
  const bridge = getDesktopBridge();
  if (!bridge) return fetch(input, init);
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const headers: Record<string, string> = {};
  if (init?.headers) {
    new Headers(init.headers).forEach((v, k) => {
      headers[k] = v;
    });
  }
  const res = await bridge.mcpFetch(url, {
    method: init?.method ?? 'POST',
    headers,
    body: typeof init?.body === 'string' ? init.body : undefined,
  });
  const body = [204, 205, 304].includes(res.status) ? null : res.bodyText;
  return new Response(body, { status: res.status, headers: res.headers });
};

const desktop = getDesktopBridge() != null;
const host = webHostname();

export const mcp = new MatchRvMcpClient({
  endpoint: resolveMcpEndpoint({ desktop, host, configured: config.mcpUrl }),
  fetchImpl: platformFetch,
  clientName: desktop ? 'matchrv-desktop' : Platform.OS === 'web' ? 'matchrv-web' : 'matchrv-expo',
  userAgent: desktop ? 'MatchRV-Desktop/1.0' : 'MatchRV-Expo/1.0',
});

export const marketPulse = new MarketPulseClient({
  baseUrl: resolveMarketPulseBase({ host, configured: config.marketPulseUrl }),
});

let repo: MatchRvFirestoreRepository | null | undefined;
export function getRepository(): MatchRvFirestoreRepository | null {
  if (repo === undefined) {
    const db = getDb();
    repo = db ? new MatchRvFirestoreRepository(db) : null;
  }
  return repo;
}

export const askAiServer = new ServerAskAiProvider(
  resolveAskAiEndpoint({ desktop, host, configured: config.askAiUrl }),
  platformFetch,
);
export const askAiPrimary = new FirebaseAiProvider(getFirebaseApp, config.geminiModel);
export const askAiProviders = [askAiServer, askAiPrimary];
export const askAiFallback = new LocalKeywordProvider();
