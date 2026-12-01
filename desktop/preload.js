'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('matchrvDesktop', {
  mcpFetch(url, init) {
    return ipcRenderer.invoke('matchrv:mcp-fetch', { url, init });
  },
  googleSignIn(clientId) {
    return ipcRenderer.invoke('matchrv:google-sign-in', { clientId });
  },
  openExternal(url) {
    return ipcRenderer.invoke('matchrv:open-external', { url });
  },
});
