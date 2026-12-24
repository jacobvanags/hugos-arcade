const { app, BrowserWindow, Menu, protocol, session } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

// A fixed origin and userData directory keep saves independent of where
// Steam mounts the AppImage, including when it is replaced by a newer build.
const origin = 'arcade://local/';
const web = path.join(__dirname, 'web');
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
    return new Response(await readFile(path.join(web, file)), {
      headers: {
        'Content-Type': mime,
        'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'none'; object-src 'none'; base-uri 'none'",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

app.whenReady().then(() => {
  protocol.handle('arcade', serve);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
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
  win.loadURL(origin);
});
app.on('window-all-closed', () => app.quit());
