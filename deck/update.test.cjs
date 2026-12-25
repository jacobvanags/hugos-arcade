const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, rm, writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { decode, digest, selectGames } = require('./update.cjs');

async function cache(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'deck-update-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

function release(version) {
  const bytes = gzipSync(JSON.stringify({
    'index.html': Buffer.from('<script type="module" src="/assets/main.js"></script>').toString('base64'),
    'assets/main.js': Buffer.from(version).toString('base64'),
  }));
  const sha256 = digest(bytes);
  return async (url, options) => {
    assert.equal(options.redirect, 'error');
    const feed = 'https://hugos-arcade.vercel.app/deck/v1/';
    if (url === feed + 'latest.json') return Response.json({ sha256 });
    assert.equal(url, feed + sha256 + '.bin');
    return new Response(bytes);
  };
}

const offline = async () => { throw new Error('offline'); };

test('first launch offline, automatic revisions, no repeat download and offline replay', async t => {
  const dir = await cache(t);
  assert.equal(await selectGames(dir, offline), null);
  const a = release('game one');
  const first = await selectGames(dir, a);
  assert.equal(first.assets.get('assets/main.js').toString(), 'game one');
  let calls = 0;
  await selectGames(dir, (...args) => { calls++; return a(...args); });
  assert.equal(calls, 1);
  const second = await selectGames(dir, release('game two'));
  assert.notEqual(first.id, second.id);
  assert.deepEqual(await selectGames(dir, offline), second);
  assert.equal(first.assets.get('assets/main.js').toString(), 'game one');
});

test('invalid feeds and interrupted downloads leave the working offline copy intact', async t => {
  const dir = await cache(t);
  const good = await selectGames(dir, release('good'));
  for (const bad of [
    async () => new Response('<html>login</html>'),
    async () => Response.json({ sha256: '../bad' }),
    async url => url.endsWith('.json') ? Response.json({ sha256: 'a'.repeat(64) }) : new Response('truncated'),
    async () => new Response('not found', { status: 404 }),
  ]) {
    assert.deepEqual(await selectGames(dir, bad), good);
    assert.deepEqual(await selectGames(dir, null), good);
  }
  await writeFile(path.join(dir, 'games.bin'), 'corrupt');
  assert.equal(await selectGames(dir, offline), null);
});

test('slow Wi-Fi does not block launch or swap code during a game', async t => {
  const dir = await cache(t);
  const good = await selectGames(dir, release('first'));
  const next = release('later');
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  const initial = await selectGames(dir, async (...args) => { await gate; return next(...args); }, 5);
  assert.deepEqual(initial, good);
  resume();
  await t.waitFor(async () => assert.notEqual((await selectGames(dir, null)).id, good.id));
  assert.equal((await selectGames(dir, offline)).assets.get('assets/main.js').toString(), 'later');
});

test('reject unknown paths, native code and missing game assets even when checksums match', () => {
  for (const file of ['../escape.js', 'main.cjs', 'native.node', 'assets/not-main.js']) {
    const bytes = gzipSync(JSON.stringify({
      'index.html': Buffer.from('<script type="module" src="/assets/main.js"></script>').toString('base64'),
      [file]: 'YQ==',
    }));
    assert.throws(() => decode(bytes, digest(bytes)));
  }
});
