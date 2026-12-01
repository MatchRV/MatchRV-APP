'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const DEFAULT_OAUTH_PORT = 41740;
const OAUTH_CALLBACK_PATH = '/oauth-callback';
const DEFAULT_OAUTH_TIMEOUT_MS = 180_000;
const MCP_TIMEOUT_MS = 30_000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
};

function isAllowedMcpUrl(rawUrl, extraAllowedOrigin) {
  try {
    const parsed = new URL(String(rawUrl));
    if (extraAllowedOrigin) {
      const allowed = new URL(extraAllowedOrigin);
      if (parsed.origin === allowed.origin) return true;
    }
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'matchrv.com' || host.endsWith('.matchrv.com');
  } catch {
    return false;
  }
}

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl));
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

async function mcpFetchProxy(payload, options = {}) {
  const { url, init = {} } = payload || {};
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const extraAllowedOrigin = options.extraAllowedOrigin || process.env.MATCHRV_MCP_URL || null;

  if (!isAllowedMcpUrl(url, extraAllowedOrigin)) {
    throw new Error(`Blocked MCP request to disallowed URL: ${String(url)}`);
  }

  const method = String(init.method || 'POST').toUpperCase();
  if (!['POST', 'GET', 'DELETE'].includes(method)) {
    throw new Error(`Unsupported MCP HTTP method: ${method}`);
  }

  const incomingHeaders = init.headers && typeof init.headers === 'object' ? init.headers : {};
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'User-Agent': 'MatchRV-Desktop/1.0',
  };
  for (const [k, v] of Object.entries(incomingHeaders)) {
    if (typeof v !== 'string') continue;
    const lower = k.toLowerCase();
    if (lower === 'content-type') headers['Content-Type'] = v;
    else if (lower === 'accept') headers.Accept = v;
    else if (lower === 'mcp-session-id') headers['Mcp-Session-Id'] = v;
  }

  const response = await fetchImpl(url, {
    method,
    headers,
    body: method === 'GET' ? undefined : typeof init.body === 'string' ? init.body : undefined,
    signal: AbortSignal.timeout(options.timeoutMs || MCP_TIMEOUT_MS),
  });

  const bodyText = await response.text();
  const responseHeaders = {};
  response.headers.forEach((value, key) => {
    responseHeaders[key.toLowerCase()] = value;
  });

  return {
    status: response.status,
    headers: responseHeaders,
    bodyText,
  };
}

function decodeJwtPayload(jwt) {
  if (typeof jwt !== 'string') return null;
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  try {
    const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function callbackHtmlPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>MatchRV Sign-In</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: #040B12; color: #EAF2F5; display: grid; place-items: center; min-height: 100vh; }
    .card { background: #07131D; border: 1px solid rgba(255,255,255,.12); border-radius: 16px; padding: 28px 32px; max-width: 420px; text-align: center; }
    h1 { margin: 0 0 8px; font-size: 20px; color: #2DE2D2; }
    p { margin: 0; font-size: 14px; color: #A3B5C1; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1 id="title">Finishing sign-in...</h1>
    <p id="msg">Returning to MatchRV Desktop.</p>
  </div>
  <script>
    (async function () {
      var hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      var query = new URLSearchParams(window.location.search);
      var payload = {
        id_token: hash.get('id_token') || query.get('id_token') || '',
        state: hash.get('state') || query.get('state') || '',
        error: hash.get('error') || query.get('error') || '',
        error_description: hash.get('error_description') || query.get('error_description') || ''
      };
      try {
        var res = await fetch('/oauth-callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        var data = await res.json().catch(function () { return {}; });
        if (res.ok && data.ok) {
          document.getElementById('title').textContent = 'Signed in to MatchRV';
          document.getElementById('msg').textContent = 'You can close this browser tab and return to MatchRV Desktop.';
        } else {
          document.getElementById('title').textContent = 'Sign-in was not completed';
          document.getElementById('msg').textContent = data.error || 'Please close this tab and try again in MatchRV.';
        }
      } catch (e) {
        document.getElementById('title').textContent = 'Sign-in error';
        document.getElementById('msg').textContent = 'Could not reach MatchRV Desktop. Please try again.';
      }
    })();
  </script>
</body>
</html>`;
}

let activeOAuthCancel = null;

function startGoogleLoopbackSignIn({
  clientId,
  openUrl,
  onFocusWindow,
  port = DEFAULT_OAUTH_PORT,
  host = '127.0.0.1',
  timeoutMs = DEFAULT_OAUTH_TIMEOUT_MS,
}) {
  const trimmedClientId = typeof clientId === 'string' ? clientId.trim() : '';
  if (!trimmedClientId) {
    return Promise.reject(new Error('Google clientId is required for desktop sign-in.'));
  }

  if (typeof activeOAuthCancel === 'function') {
    activeOAuthCancel(new Error('Superseded by a new Google sign-in attempt.'));
  }

  const state = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  const redirectUri = `http://localhost:${port}${OAUTH_CALLBACK_PATH}`;

  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = null;

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (activeOAuthCancel === cancel) activeOAuthCancel = null;
      try {
        server.close();
      } catch {
        // ignore close errors
      }
    };

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (typeof onFocusWindow === 'function') {
        try {
          onFocusWindow();
        } catch {
          // ignore
        }
      }
      if (err) reject(err);
      else resolve(value);
    };

    const cancel = (err) => finish(err || new Error('Google sign-in cancelled.'));
    activeOAuthCancel = cancel;

    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', `http://localhost:${port}`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      if (reqUrl.pathname !== OAUTH_CALLBACK_PATH) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }

      if (req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(callbackHtmlPage());
        return;
      }

      if (req.method === 'POST') {
        const chunks = [];
        let size = 0;
        req.on('data', (chunk) => {
          size += chunk.length;
          if (size <= 65_536) chunks.push(chunk);
        });
        req.on('end', () => {
          if (size > 65_536) {
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Callback payload too large.' }));
            finish(new Error('Google sign-in callback payload too large.'));
            return;
          }

          let body;
          try {
            body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Malformed callback payload.' }));
            finish(new Error('Malformed Google sign-in callback payload.'));
            return;
          }

          if (body.error) {
            const msg = body.error_description || body.error;
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: msg }));
            finish(new Error(`Google sign-in failed: ${msg}`));
            return;
          }

          if (body.state !== state) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'State mismatch.' }));
            finish(new Error('Google sign-in state mismatch.'));
            return;
          }

          const jwtPayload = decodeJwtPayload(body.id_token);
          if (!jwtPayload || jwtPayload.nonce !== nonce || jwtPayload.aud !== trimmedClientId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Invalid ID token claims.' }));
            finish(new Error('Google ID token validation failed (nonce or audience mismatch).'));
            return;
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          finish(null, { idToken: body.id_token });
        });
        return;
      }

      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method not allowed');
    });

    server.on('error', (err) => {
      finish(new Error(`Could not start Google OAuth loopback server on ${redirectUri}: ${err.message}`));
    });

    server.listen(port, host, () => {
      timer = setTimeout(() => {
        finish(new Error('Google sign-in timed out. Please try again.'));
      }, timeoutMs);

      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', trimmedClientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'id_token');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('nonce', nonce);
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('prompt', 'select_account');

      Promise.resolve(openUrl(authUrl.toString())).catch((err) => {
        finish(err instanceof Error ? err : new Error(String(err)));
      });
    });
  });
}

function startStaticWebServer(webDir, preferredPort = 0) {
  const rootDir = path.resolve(webDir);
  const indexHtml = path.join(rootDir, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    return Promise.reject(
      new Error(`Exported web bundle not found at ${indexHtml}. Run "npm run build:web" in desktop/ first.`),
    );
  }

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method not allowed');
        return;
      }

      const parsed = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname;
      try {
        pathname = decodeURIComponent(parsed.pathname);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bad request');
        return;
      }

      const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const candidate = path.resolve(rootDir, relPath);
      if (candidate !== rootDir && !candidate.startsWith(rootDir + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      let fileToServe = candidate;
      if (!fs.existsSync(fileToServe) || fs.statSync(fileToServe).isDirectory()) {
        // SPA fallback for client-side Expo Router paths (e.g. /rv/123, /account)
        if (!path.extname(relPath)) {
          fileToServe = indexHtml;
        } else {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
      }

      const ext = path.extname(fileToServe).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(fileToServe).pipe(res);
    });

    server.on('error', reject);
    server.listen(preferredPort, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : preferredPort;
      resolve({
        server,
        port,
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

module.exports = {
  DEFAULT_OAUTH_PORT,
  OAUTH_CALLBACK_PATH,
  decodeJwtPayload,
  isAllowedExternalUrl,
  isAllowedMcpUrl,
  mcpFetchProxy,
  startGoogleLoopbackSignIn,
  startStaticWebServer,
};
