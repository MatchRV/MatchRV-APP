'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const {
  isAllowedExternalUrl,
  mcpFetchProxy,
  startGoogleLoopbackSignIn,
  startStaticWebServer,
} = require('./lib/ipc-handlers');

const SMOKE_TEST = process.argv.includes('--smoke-test') || process.env.MATCHRV_SMOKE_TEST === '1';

let mainWindow = null;
let staticServer = null;
let appOrigin = null;

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'mobile', 'assets', 'images', 'icon.png'),
    path.join(__dirname, 'web', 'favicon.ico'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function registerIpc() {
  ipcMain.handle('matchrv:mcp-fetch', async (_event, payload) => {
    return mcpFetchProxy(payload);
  });

  ipcMain.handle('matchrv:google-sign-in', async (_event, payload) => {
    const clientId = payload && typeof payload.clientId === 'string' ? payload.clientId : '';
    return startGoogleLoopbackSignIn({
      clientId,
      openUrl: (authUrl) => shell.openExternal(authUrl),
      onFocusWindow: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.focus();
        }
      },
    });
  });

  ipcMain.handle('matchrv:open-external', async (_event, payload) => {
    const url = payload && typeof payload.url === 'string' ? payload.url : '';
    if (!isAllowedExternalUrl(url)) {
      throw new Error(`Blocked external URL: ${url}`);
    }
    await shell.openExternal(url);
  });
}

async function createWindow() {
  let startUrl = process.env.MATCHRV_DEV_URL?.trim();
  if (!startUrl) {
    const webDir = path.join(__dirname, 'web');
    const preferredPort = Number(process.env.MATCHRV_DESKTOP_PORT || 0);
    staticServer = await startStaticWebServer(webDir, Number.isInteger(preferredPort) ? preferredPort : 0);
    startUrl = staticServer.url;
  }
  appOrigin = new URL(startUrl).origin;

  const icon = resolveIconPath();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 680,
    title: 'MatchRV',
    backgroundColor: '#040B12',
    show: !SMOKE_TEST,
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      if (new URL(url).origin !== appOrigin) {
        event.preventDefault();
        if (isAllowedExternalUrl(url)) {
          void shell.openExternal(url);
        }
      }
    } catch {
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(startUrl);

  if (SMOKE_TEST) {
    const bridgeCheck = await mainWindow.webContents.executeJavaScript(
      '({ hasBridge: Boolean(window.matchrvDesktop), hasMcp: typeof window.matchrvDesktop?.mcpFetch === "function", hasGoogle: typeof window.matchrvDesktop?.googleSignIn === "function", hasOpenExternal: typeof window.matchrvDesktop?.openExternal === "function", title: document.title, rootLen: document.body?.innerHTML?.length || 0 })',
    );
    console.log('SMOKE_TEST_RESULT=' + JSON.stringify(bridgeCheck));
    if (!bridgeCheck.hasBridge || !bridgeCheck.hasMcp || !bridgeCheck.hasGoogle || !bridgeCheck.hasOpenExternal) {
      console.error('SMOKE_TEST_FAILED: Desktop bridge missing on window.matchrvDesktop');
      app.exit(1);
      return;
    }
    app.exit(0);
  }
}

app.whenReady().then(async () => {
  registerIpc();
  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
}).catch((err) => {
  console.error('[matchrv-desktop] Startup failed:', err);
  app.exit(1);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (staticServer) {
    void staticServer.close();
    staticServer = null;
  }
});
