// Where the app sends inventory (MCP) and Market Pulse requests, per surface.
//
// - matchrv.com/app (the production website): same server as /mcp and /api/pulse,
//   so calls are same-origin and need no proxy.
// - Firebase Hosting preview (*.web.app / *.firebaseapp.com): the browser cannot
//   call matchrv.com/mcp cross-origin, so MCP goes through the /api/mcp function.
// - Desktop (Electron): MCP goes through the IPC bridge to https://matchrv.com/mcp.
// - Native and local dev: the configured URL.

const MATCHRV_HOSTS = new Set(['matchrv.com', 'www.matchrv.com']);
const MATCHRV_ORIGIN = 'https://matchrv.com';

const isLocal = (host: string) => host === '' || host === 'localhost' || host === '127.0.0.1';

export function resolveMcpEndpoint(opts: { desktop: boolean; host: string | null; configured: string }): string {
  if (opts.desktop || opts.host == null || isLocal(opts.host)) return opts.configured;
  if (MATCHRV_HOSTS.has(opts.host)) return `${MATCHRV_ORIGIN}/mcp`;
  return '/api/mcp';
}

/**
 * Null hides Market Pulse (no service to ask). Native apps (host null) and the
 * matchrv.com website use matchrv.com. Other web hosts (Firebase preview,
 * desktop's local server) stay off until they are allowed cross-origin.
 */
export function resolveMarketPulseBase(opts: { host: string | null; configured: string | null }): string | null {
  if (opts.configured) return opts.configured;
  if (opts.host == null || MATCHRV_HOSTS.has(opts.host)) return MATCHRV_ORIGIN;
  return null;
}

/**
 * Server-backed Ask AI parse endpoint (uses the server's GEMINI_API_KEY, no Firebase required).
 * Enabled on matchrv.com, desktop (via IPC fetch), and native apps; off on other web hosts unless configured.
 */
export function resolveAskAiEndpoint(opts: { desktop: boolean; host: string | null; configured: string | null }): string | null {
  if (opts.configured) return opts.configured;
  if (opts.desktop || opts.host == null || MATCHRV_HOSTS.has(opts.host)) return `${MATCHRV_ORIGIN}/api/agent/parse-query`;
  return null;
}
