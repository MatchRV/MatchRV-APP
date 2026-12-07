import { Platform } from 'react-native';

import { FirebaseAiProvider } from '@/lib/ai/firebase-provider';
import { LocalKeywordProvider } from '@/lib/ai/local-parser';
import { config } from '@/lib/config';
import { getDesktopBridge } from '@/lib/desktop';
import { getDb, getFirebaseApp } from '@/lib/firebase/app';
import { MatchRvFirestoreRepository } from '@/lib/firebase/repository';
import { MatchRvMcpClient } from '@/lib/mcp/client';

function resolveMcpEndpoint(): string {
  if (getDesktopBridge()) return config.mcpUrl;
  if (Platform.OS === 'web') {
    const loc = (globalThis as unknown as { location?: { hostname?: string } }).location;
    const host = loc?.hostname ?? '';
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '';
    // matchrv.com/app is served by the same server as matchrv.com/mcp, so it
    // calls that endpoint directly. Other hosts (Firebase Hosting) use the
    // /api/mcp Cloud Function proxy.
    if (host === 'matchrv.com' || host === 'www.matchrv.com') return '/mcp';
    if (!isLocal) return '/api/mcp';
  }
  return config.mcpUrl;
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

export const mcp = new MatchRvMcpClient({
  endpoint: resolveMcpEndpoint(),
  fetchImpl: platformFetch,
  clientName: getDesktopBridge() ? 'matchrv-desktop' : Platform.OS === 'web' ? 'matchrv-web' : 'matchrv-expo',
  userAgent: getDesktopBridge() ? 'MatchRV-Desktop/1.0' : 'MatchRV-Expo/1.0',
});

let repo: MatchRvFirestoreRepository | null | undefined;
export function getRepository(): MatchRvFirestoreRepository | null {
  if (repo === undefined) {
    const db = getDb();
    repo = db ? new MatchRvFirestoreRepository(db) : null;
  }
  return repo;
}

export const askAiPrimary = new FirebaseAiProvider(getFirebaseApp, config.geminiModel);
export const askAiFallback = new LocalKeywordProvider();
