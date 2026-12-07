'use strict';

const { onRequest } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const { handleMcpProxy } = require('./lib/mcp-proxy');

setGlobalOptions({
  region: 'us-central1',
  maxInstances: 20,
  timeoutSeconds: 60,
  memory: '256MiB',
});

exports.mcp = onRequest(
  {
    invoker: 'public',
    cors: false,
  },
  (req, res) => handleMcpProxy(req, res),
);
