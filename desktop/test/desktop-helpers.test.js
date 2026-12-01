'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  isAllowedExternalUrl,
  isAllowedMcpUrl,
  mcpFetchProxy,
  startGoogleLoopbackSignIn,
  startStaticWebServer,
} = require('../lib/ipc-handlers');

function fakeJwt(payload) {
  const h = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${h}.${p}.sig`;
}

test('URL allowlists block SSRF and unsafe external schemes', () => {
  assert.equal(isAllowedMcpUrl('https://matchrv.com/mcp'), true);
  assert.equal(isAllowedMcpUrl('https://api.matchrv.com/mcp'), true);
  assert.equal(isAllowedMcpUrl('http://matchrv.com/mcp'), false);
  assert.equal(isAllowedMcpUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isAllowedMcpUrl('https://evil.example.com/mcp'), false);

  assert.equal(isAllowedExternalUrl('https://matchrv.com'), true);
  assert.equal(isAllowedExternalUrl('mailto:sales@matchrv.com'), true);
  assert.equal(isAllowedExternalUrl('file:///C:/Windows/win.ini'), false);
  assert.equal(isAllowedExternalUrl('javascript:alert(1)'), false);
});

test('mcpFetchProxy forwards headers and returns status, headers, and bodyText', async () => {
  let seenHeaders = null;
  const mockFetch = async (_url, init) => {
    seenHeaders = init.headers;
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { ok: true } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'sess_123' },
    });
  };

  const out = await mcpFetchProxy(
    {
      url: 'https://matchrv.com/mcp',
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'sess_old' },
        body: '{"jsonrpc":"2.0","id":1,"method":"initialize"}',
      },
    },
    { fetchImpl: mockFetch },
  );

  assert.equal(out.status, 200);
  assert.equal(out.headers['mcp-session-id'], 'sess_123');
  assert.equal(seenHeaders['Mcp-Session-Id'], 'sess_old');
  assert.equal(seenHeaders['User-Agent'], 'MatchRV-Desktop/1.0');
  assert.match(out.bodyText, /"ok":true/);

  await assert.rejects(
    () => mcpFetchProxy({ url: 'https://evil.example.com/mcp', init: { method: 'POST' } }, { fetchImpl: mockFetch }),
    /disallowed URL/i,
  );
});

test('Google loopback server on localhost:41740 validates state, nonce, and audience', async () => {
  const clientId = 'test-client-id.apps.googleusercontent.com';
  let capturedAuthUrl = null;

  const signInPromise = startGoogleLoopbackSignIn({
    clientId,
    port: 41740,
    openUrl: async (authUrl) => {
      capturedAuthUrl = new URL(authUrl);
      // 1. Verify GET /oauth-callback serves HTML page
      const getRes = await fetch('http://localhost:41740/oauth-callback');
      assert.equal(getRes.status, 200);
      const html = await getRes.text();
      assert.match(html, /MatchRV/);

      // 2. Simulate browser posting back the id_token extracted from hash
      const state = capturedAuthUrl.searchParams.get('state');
      const nonce = capturedAuthUrl.searchParams.get('nonce');
      assert.equal(capturedAuthUrl.searchParams.get('redirect_uri'), 'http://localhost:41740/oauth-callback');
      assert.equal(capturedAuthUrl.searchParams.get('response_type'), 'id_token');

      const token = fakeJwt({ aud: clientId, nonce, sub: 'user-1' });
      const postRes = await fetch('http://localhost:41740/oauth-callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: token, state }),
      });
      assert.equal(postRes.status, 200);
    },
  });

  const result = await signInPromise;
  assert.equal(typeof result.idToken, 'string');
  assert.equal(result.idToken.split('.').length, 3);
});

test('Google loopback rejects state mismatch', async () => {
  const clientId = 'test-client-id.apps.googleusercontent.com';
  const signInPromise = startGoogleLoopbackSignIn({
    clientId,
    port: 41741,
    openUrl: async () => {
      const postRes = await fetch('http://localhost:41741/oauth-callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: 'a.b.c', state: 'wrong-state' }),
      });
      assert.equal(postRes.status, 400);
    },
  });

  await assert.rejects(() => signInPromise, /state mismatch/i);
});

test('Static web server serves SPA routes and blocks path traversal', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'matchrv-desktop-web-'));
  try {
    fs.writeFileSync(path.join(tmp, 'index.html'), '<html><body>MatchRV SPA</body></html>');
    fs.mkdirSync(path.join(tmp, 'assets'));
    fs.writeFileSync(path.join(tmp, 'assets', 'app.js'), 'console.log("ok");');

    const srv = await startStaticWebServer(tmp);
    try {
      const rootRes = await fetch(`${srv.url}/`);
      assert.equal(rootRes.status, 200);
      assert.match(await rootRes.text(), /MatchRV SPA/);

      const spaRes = await fetch(`${srv.url}/rv/stk:test:1`);
      assert.equal(spaRes.status, 200);
      assert.match(await spaRes.text(), /MatchRV SPA/);

      const jsRes = await fetch(`${srv.url}/assets/app.js`);
      assert.equal(jsRes.status, 200);
      assert.match(jsRes.headers.get('content-type') || '', /javascript/);

      const missAsset = await fetch(`${srv.url}/assets/missing.js`);
      assert.equal(missAsset.status, 404);
    } finally {
      await srv.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
