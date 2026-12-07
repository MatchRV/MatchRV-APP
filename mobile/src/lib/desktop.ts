// Electron preload bridge. Web and native Expo builds have no bridge.
export type DesktopMcpResponse = {
  status: number;
  headers: Record<string, string>;
  bodyText: string;
};

export type DesktopBridge = {
  mcpFetch: (
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string },
  ) => Promise<DesktopMcpResponse>;
  googleSignIn: (clientId: string) => Promise<{ idToken: string }>;
  openExternal?: (url: string) => Promise<void>;
};

declare global {
  interface Window {
    matchrvDesktop?: DesktopBridge;
  }
}

export function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return window.matchrvDesktop ?? null;
}

export function isDesktopApp(): boolean {
  return getDesktopBridge() != null;
}

export async function openExternalUrl(url: string): Promise<void> {
  const bridge = getDesktopBridge();
  if (bridge?.openExternal) {
    await bridge.openExternal(url);
    return;
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
