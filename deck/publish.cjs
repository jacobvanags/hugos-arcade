const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { asset, decode, digest } = require('./update.cjs');

// Vercel runs this after both Vite builds. The AppImage and its native
// dependencies are not needed to publish a new game revision.
function pack(web) {
  const files = {};
  for (const name of fs.readdirSync(web, { recursive: true }).sort()) {
    const key = name.replaceAll(path.sep, '/');
    if (!asset.test(key)) continue;
    files[key] = fs.readFileSync(path.join(web, name)).toString('base64');
  }
  const bytes = gzipSync(JSON.stringify(files), { level: 9 });
  const sha256 = digest(bytes);
  decode(bytes, sha256);
  return { bytes, sha256 };
}

if (require.main === module) {
  const { bytes, sha256 } = pack(path.join(__dirname, 'web'));
  const out = path.join(__dirname, '../dist/deck/v1');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, `${sha256}.bin`), bytes);
  fs.writeFileSync(path.join(out, 'latest.json'), JSON.stringify({ sha256 }));
  console.log(`Deck games: ${sha256} (${bytes.length} bytes)`);
}

module.exports = { pack };
