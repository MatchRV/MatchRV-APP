'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { handleMcpProxy } = require('../lib/mcp-proxy');

function mockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    set(k, v) {
      headers[String(k).toLowerCase()] = v;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('OPTIONS returns 204 and exposes Mcp-Session-Id', async () => {
  const res = mockRes();
  await handleMcpProxy({ method: 'OPTIONS', headers: {}, get: () => undefined }, res, {
    fetchImpl: async () => {
      throw new Error('fetch should not run');
    },
  });
  assert.equal(res.statusCode, 204);
  assert.equal(res.headers['access-control-expose-headers'], 'Mcp-Session-Id');
});

test('GET is rejected', async () => {
  const res = mockRes();
  await handleMcpProxy({ method: 'GET', headers: {}, get: () => undefined }, res);
  assert.equal(res.statusCode, 405);
});

test('POST forwards session header and body, returns upstream status and session', async () => {
  const res = mockRes();
  let seen;
  await handleMcpProxy(
    {
      method: 'POST',
      body: { jsonrpc: '2.0', method: 'initialize', id: 1 },
      headers: { 'mcp-session-id': 'sess-1' },
      get: (name) => (name.toLowerCase() === 'mcp-session-id' ? 'sess-1' : undefined),
    },
    res,
    {
      upstream: 'https://matchrv.com/mcp',
      fetchImpl: async (url, init) => {
        seen = { url, init };
        return {
          status: 200,
          headers: new Headers({
            'content-type': 'text/event-stream',
            'mcp-session-id': 'sess-2',
          }),
          text: async () => 'ok',
        };
      },
    },
  );
  assert.equal(seen.url, 'https://matchrv.com/mcp');
  assert.equal(seen.init.headers['Mcp-Session-Id'], 'sess-1');
  assert.match(seen.init.body, /initialize/);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, 'ok');
  assert.equal(res.headers['mcp-session-id'], 'sess-2');
});
