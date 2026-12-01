const UPSTREAM = process.env.MCP_UPSTREAM_URL || 'https://matchrv.com/mcp';

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id');
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': 'MatchRV-Web/1.0',
    };
    const sessionId = req.headers['mcp-session-id'];
    if (typeof sessionId === 'string' && sessionId.trim()) {
      headers['Mcp-Session-Id'] = sessionId;
    }

    const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const upstream = await fetch(UPSTREAM, { method: 'POST', headers, body });
    const text = await upstream.text();

    const returnedSid = upstream.headers.get('mcp-session-id');
    if (returnedSid) {
      res.setHeader('Mcp-Session-Id', returnedSid);
      res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
    }
    const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    return res.status(upstream.status).send(text);
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Failed to reach MatchRV MCP' });
  }
};
