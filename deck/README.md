# Steam Deck build

The web and Deck apps use the same game sources. `vite build --mode deck`
opts in to controller support, the on-screen name keyboard and the Exit app
control. Electron serves a local `arcade://local/` origin from its packaged
files. No server, Steamworks account, or network connection is needed to play.

From the repository root, use Node 22.12+ and npm:

```sh
npm ci
npm ci --prefix deck
npm test
npm run package:deck
npm --prefix deck test
```

The last test opens a desktop Electron window and exercises the renderer
offline with a simulated standard gamepad and temporary profile. The browser
build does not require the `deck/` dependency install.

Distribute `deck/release/HugosArcade-x86_64.AppImage` with `INSTALL.txt`
and optionally `artwork/`. Only the AppImage is required to run. It is
unsigned and is not published automatically. Keep the application ID,
profile directory and renderer origin stable across updates.

## Automatic game updates (launcher 2.2.0 and later)

Push game changes to `main` after testing. Vercel runs `npm run build`
and publishes both the browser app and `https://hugos-arcade.vercel.app/deck/v1/latest.json`.
The latter points to a compressed, content-addressed Deck renderer, built
with controller support. It does not contain saves, Electron or server code.

At launch the packaged app checks this fixed HTTPS origin, without redirects.
The web deployment is the trusted publisher; the SHA-256 digest checks
download integrity, not publisher identity. Protect access to production.
The launcher checks file names, size and entry points, then atomically
replaces `deck-games-v1/games.bin` in userData. A check taking over 2.5 s
finishes in the background for next launch. The game never changes mid-run.
The current cached version works offline, with built-in games as a fallback.
To roll back a game release, redeploy the previous working site revision.

Keep the v1 feed compatible with this launcher. Changes to Electron, the
native launcher or its security policy require a new AppImage. The first
upgrade from 2.0/2.1 also requires replacing the AppImage once.

## Optional x86-64 Linux payload test

```sh
docker build --platform linux/amd64 -t hugos-arcade-smoke:local deck/test
docker run --rm --network none --platform linux/amd64 \
  -v "$PWD/deck/release:/build:ro" hugos-arcade-smoke:local
```

The container extracts the **built** filesystem without FUSE, runs `AppRun`
as a non-root user in Xvfb, checks for a rendered arcade room and clicks
Exit app. It does not test AppImage mounting or Steam Input hardware.
