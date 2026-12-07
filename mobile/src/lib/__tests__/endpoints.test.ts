import { resolveMarketPulseBase, resolveMcpEndpoint } from '../endpoints';

const configured = 'https://matchrv.com/mcp';

describe('MCP endpoint per surface', () => {
  it('matchrv.com website calls /mcp on matchrv.com directly (same server, no proxy)', () => {
    expect(resolveMcpEndpoint({ desktop: false, host: 'matchrv.com', configured })).toBe('https://matchrv.com/mcp');
    expect(resolveMcpEndpoint({ desktop: false, host: 'www.matchrv.com', configured })).toBe('https://matchrv.com/mcp');
  });

  it('Firebase preview uses the /api/mcp function', () => {
    expect(resolveMcpEndpoint({ desktop: false, host: 'matchrv-app.web.app', configured })).toBe('/api/mcp');
  });

  it('desktop, native and local dev use the configured URL', () => {
    expect(resolveMcpEndpoint({ desktop: true, host: 'localhost', configured })).toBe(configured);
    expect(resolveMcpEndpoint({ desktop: false, host: null, configured })).toBe(configured);
    expect(resolveMcpEndpoint({ desktop: false, host: 'localhost', configured })).toBe(configured);
  });
});

describe('Market Pulse base per surface', () => {
  it('is on for matchrv.com and native apps, off elsewhere unless configured', () => {
    expect(resolveMarketPulseBase({ host: 'matchrv.com', configured: null })).toBe('https://matchrv.com');
    expect(resolveMarketPulseBase({ host: null, configured: null })).toBe('https://matchrv.com');
    expect(resolveMarketPulseBase({ host: 'matchrv-app.web.app', configured: null })).toBeNull();
    expect(resolveMarketPulseBase({ host: 'localhost', configured: 'http://127.0.0.1:10000' })).toBe('http://127.0.0.1:10000');
  });
});
