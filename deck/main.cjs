const { app, BrowserWindow, Menu, protocol, session } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { selectGames } = require('./update.cjs');

// A fixed origin and userData directory keep saves independent of where
// Steam mounts the AppImage, including when it is replaced by a newer build.
const origin = 'arcade://local/';
const web = path.join(__dirname, 'web');
let games;
const pages = new Set(['/', '/profile', '/settings', '/achievements']);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css',
  '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json',
};
app.setName("Hugo's Arcade");
if (app.isPackaged) app.setPath('userData', path.join(app.getPath('appData'), 'hugos-arcade'));
app.enableSandbox();
protocol.registerSchemesAsPrivileged([{
  scheme: 'arcade',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
}]);

async function serve(request) {
  const { pathname } = new URL(request.url);
  const file = pages.has(pathname) ? 'index.html' : pathname.slice(1);
  const mime = types[path.extname(file)];
  if (request.method !== 'GET' || !request.url.startsWith(origin) ||
      !mime || !/^(assets\/)?[\w-]+\.[\w]+$/.test(file)) {
    return new Response(null, { status: 404 });
  }
  try {
    const data = games ? games.assets.get(file) : await readFile(path.join(web, file));
    if (!data) return new Response(null, { status: 404 });
    return new Response(data, {
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'no-store',
        'X-Arcade-Revision': games?.id ?? 'bundled',
        'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'none'; object-src 'none'; base-uri 'none'",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

app.whenReady().then(async () => {
  const cache = path.join(app.getPath('userData'), 'deck-games-v1');
  const selected = selectGames(cache, app.isPackaged ? fetch : null);
  protocol.handle('arcade', serve);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
  // The update check uses Node HTTPS. The game itself stays offline.
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] },
    (_details, respond) => respond({ cancel: true }));
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1280, height: 800, fullscreen: app.isPackaged, frame: false,
    backgroundColor: '#080621', icon: path.join(__dirname, 'artwork', 'Icon.png'),
    webPreferences: {
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      // A controller press, unlike a click, isn't a Chromium audio gesture.
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(origin)) event.preventDefault();
  });
  games = await selected;
  if (win.isDestroyed()) return;
  if (games) {
    try {
      await win.loadURL(origin);
      const ready = await win.webContents.executeJavaScript(`new Promise(resolve => {
        const check = () => {
          if (document.querySelector('#root > *')) resolve(true);
          else if (performance.now() > 4000) resolve(false);
          else setTimeout(check, 50);
        };
        check();
      })`);
      if (ready) return;
    } catch { /* A broken renderer must not strand the player. */ }
    games = null;
  }
  if (!win.isDestroyed()) win.loadURL(origin);
});
app.on('window-all-closed', () => app.quit());
