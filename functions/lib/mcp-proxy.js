'use strict';

const DEFAULT_UPSTREAM = 'https://matchrv.com/mcp';

function applyCors(res) {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id');
  res.set('Access-Control-Expose-Headers', 'Mcp-Session-Id');
}

function requestBody(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body == null) return '{}';
  return JSON.stringify(req.body);
}

async function handleMcpProxy(req, res, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const upstreamUrl = options.upstream || process.env.MCP_UPSTREAM_URL || DEFAULT_UPSTREAM;

  applyCors(res);

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'User-Agent': 'MatchRV-Web/1.0',
  };
  const sessionId = req.get ? req.get('mcp-session-id') : req.headers['mcp-session-id'];
  if (typeof sessionId === 'string' && sessionId.trim()) {
    headers['Mcp-Session-Id'] = sessionId.trim();
  }

  try {
    const upstream = await fetchImpl(upstreamUrl, {
      method: 'POST',
      headers,
      body: requestBody(req),
    });
    const text = await upstream.text();
    const returnedSid = upstream.headers.get('mcp-session-id');
    if (returnedSid) {
      res.set('Mcp-Session-Id', returnedSid);
    }
    res.set('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    res.status(upstream.status).send(text);
  } catch (err) {
    res.status(502).json({ error: err && err.message ? err.message : 'Failed to reach MatchRV MCP' });
  }
}

module.exports = { DEFAULT_UPSTREAM, handleMcpProxy };
