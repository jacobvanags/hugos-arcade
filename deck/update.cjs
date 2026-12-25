const { createHash } = require('node:crypto');
const { mkdir, readFile, rename, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');

// Only the sandboxed game files can be updated. No remote paths, native
// modules, installers or privileged Electron code are ever loaded from a feed.
const feed = 'https://hugos-arcade.vercel.app/deck/v1/';
const maxDownload = 16 * 1024 * 1024;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const asset = /^(assets\/)?[\w-]+\.(html|css|js|webp|png|woff2?|webmanifest|txt)$/;

function decode(bytes, id) {
  if (bytes.length > maxDownload || digest(bytes) !== id) throw new Error('Incomplete Deck update');
  const files = JSON.parse(gunzipSync(bytes, { maxOutputLength: maxDownload * 3 }));
  const assets = new Map();
  for (const [name, data] of Object.entries(files)) {
    if (!asset.test(name) || typeof data !== 'string') throw new Error('Invalid game asset');
    assets.set(name, Buffer.from(data, 'base64'));
  }
  const html = assets.get('index.html')?.toString() || '';
  if (!html.includes('type="module"') || !html.includes('/assets/')) throw new Error('No game entry point');
  for (const [, name] of html.matchAll(/(?:src|href)="\/([^"]+)"/g)) {
    if (!assets.has(name)) throw new Error(`Missing ${name}`);
  }
  return { id, assets };
}

async function download(fetcher, file, limit, signal) {
  const res = await fetcher(feed + file, { redirect: 'error', cache: 'no-store', signal });
  if (!res.ok || Number(res.headers.get('content-length')) > limit) throw new Error('Feed unavailable');
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > limit) throw new Error('Update too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readCache(dir) {
  try {
    const file = await readFile(path.join(dir, 'games.bin'));
    return decode(file.subarray(64), file.toString('ascii', 0, 64));
  } catch {
    return null; // First launch or damaged cache: use the bundled games.
  }
}

async function refresh(dir, current, fetcher) {
  const signal = AbortSignal.timeout(30000);
  const { sha256 } = JSON.parse(await download(fetcher, 'latest.json', 1024, signal));
  if (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sha256)) throw new Error('Invalid revision');
  if (current?.id === sha256) return current;
  const bytes = await download(fetcher, `${sha256}.bin`, maxDownload, signal);
  const next = decode(bytes, sha256);
  await mkdir(dir, { recursive: true });
  const temp = path.join(dir, `pending-${process.pid}.bin`);
  await writeFile(temp, Buffer.concat([Buffer.from(sha256), bytes]));
  await rename(temp, path.join(dir, 'games.bin'));
  return next;
}

async function selectGames(dir, fetcher, budget = 2500) {
  const current = await readCache(dir);
  if (!fetcher) return current;
  // Never swap assets during play. A slower download finishes in the
  // background and is picked up on the next launch, even if then offline.
  let timer;
  try {
    return await Promise.race([
      refresh(dir, current, fetcher).catch(() => current),
      new Promise(resolve => { timer = setTimeout(() => resolve(current), budget); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { asset, decode, digest, selectGames };
