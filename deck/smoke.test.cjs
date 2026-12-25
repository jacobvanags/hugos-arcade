const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, realpath, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { _electron: electron } = require('playwright-core');
const { pack } = require('./publish.cjs');
const { selectGames } = require('./update.cjs');

test('offline app: controller navigation, all games, save across restarts and quit', { timeout: 60000 }, async t => {
  const data = await realpath(await mkdtemp(path.join(tmpdir(), 'hugos-arcade-')));
  let app;
  const problems = [];
  t.after(async () => {
    await app?.close();
    await rm(data, { recursive: true, force: true });
  });
  async function boot() {
    app = await electron.launch({
      executablePath: require('electron'),
      args: [`--user-data-dir=${data}`, __dirname],
    });
    const page = await app.firstWindow();
    page.setDefaultTimeout(6000);
    await app.evaluate(({ app, BrowserWindow }) => {
      app.focus({ steal: true });
      BrowserWindow.getAllWindows()[0].focus();
    });
    await page.waitForFunction(() => document.hasFocus());
    page.on('pageerror', err => problems.push(err.message));
    page.on('console', msg => {
      if (msg.type() === 'error') problems.push(msg.text());
    });
    await page.context().setOffline(true);
    await page.locator('.tower-defense:focus').waitFor();
    assert.equal(page.url(), 'arcade://local/');
    assert.equal(await page.evaluate(() => window.isSecureContext && typeof navigator.getGamepads === 'function'), true);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
      .some(r => /^https?:/.test(r.name))), false);
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.images, img => img.decode()));
      await document.fonts.ready;
      const pad = { connected: true, index: 0, mapping: 'standard', axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
      Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
      const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.tapPad = async index => {
        await frame();
        pad.buttons[index].pressed = true;
        await frame();
        pad.buttons[index].pressed = false;
        await frame();
      };
    });
    return page;
  }
  let page = await boot();
  const tap = index => page.evaluate(i => window.tapPad(i), index);
  await tap(0);
  await page.locator('.deck-defense canvas').waitFor();
  await page.evaluate(() => { navigator.getGamepads()[0].axes[0] = .75; });
  await page.locator('canvas[data-deck-pointer]').waitFor();
  // A held stick is intentionally ignored on the next menu until centered.
  await page.evaluate(() => { navigator.getGamepads()[0].axes[0] = 0; });
  await tap(1);
  await page.locator('.tower-defense:focus').waitFor();
  await tap(15);
  await page.locator('.cheese-run:focus').waitFor();
  await tap(0);
  await page.locator('canvas[width="800"]').waitFor();
  await tap(4);
  await tap(0);
  await tap(9);
  await tap(1);
  await tap(1);
  await page.locator('.tower-defense:focus').waitFor();
  const readProgress = () => page.evaluate(() => {
    const meta = JSON.parse(localStorage.getItem('hugos-arcade-meta'));
    const profile = JSON.parse(localStorage.getItem('hugos-arcade-profile-' + meta.activeProfileId));
    return profile.gameProgress;
  });
  assert.equal((await readProgress())['cheese-run'].progress.difficulty, 'medium');
  async function enterStarhaven() {
    await tap(15);
    await tap(15);
    await page.locator('.starhaven:focus').waitFor();
    await tap(0);
    await page.locator('canvas[aria-label^="Starhaven"]').waitFor();
  }
  await enterStarhaven();
  await tap(0); // New campaign
  for (let i = 0; i < 5; i++) await tap(0); // launch, fly twice, scan, land
  for (let i = 0; i < 5; i++) {
    await tap(0); // select the next required system
    await tap(0); // build on a valid tile
  }
  await tap(0); // stock supplies
  await tap(0); // invite the pioneers
  await tap(9); // Start: Main menu
  await tap(12);
  await tap(12);
  await tap(0); // Game modes
  await tap(12); // wrap to Creative
  await tap(0);
  await tap(3);
  assert.equal((await readProgress()).starhaven['colony-creative'].sol, 2);
  await tap(9);
  await tap(12);
  await tap(12);
  await tap(0);
  await tap(0); // resume campaign
  assert.equal((await readProgress()).starhaven.settings.mode, 'campaign');
  await tap(1);
  await page.locator('.tower-defense:focus').waitFor();
  const { colony } = (await readProgress()).starhaven;
  assert.equal(colony.sol, 4);
  assert.equal(colony.colonies[0].eta, 6);
  assert.equal(colony.colonies[0].people, 0);
  assert.equal(colony.colonies[0].phase, 3);
  assert.equal(colony.colonies[0].alloy, 11);
  await app.close();
  // Simulate the first update with the same bytes the website distributes.
  // The restarted renderer must then work entirely from its offline cache.
  const { bytes, sha256 } = pack(path.join(__dirname, 'web'));
  const result = await selectGames(path.join(data, 'deck-games-v1'), async url =>
    url.endsWith('latest.json') ? Response.json({ sha256 }) : new Response(bytes));
  assert.equal(result.id, sha256);
  page = await boot();
  assert.equal(await app.evaluate(({ app }) => app.getPath('userData')), data);
  assert.equal(await app.evaluate(async ({ net }) =>
    (await net.fetch('arcade://local/')).headers.get('X-Arcade-Revision')), sha256);
  assert.equal((await readProgress())['cheese-run'].progress.difficulty, 'medium');
  await enterStarhaven();
  await tap(0); // Continue
  await tap(0); // resume shuttle flight after the offline restart
  await tap(3);
  await tap(0); // the guide suggests a garden instead of the full menu's mine
  await tap(0);
  assert.ok((await readProgress()).starhaven.colony.colonies[0].sites.includes('park'));
  await tap(12); // wrap to full controls
  await tap(0);
  assert.equal((await readProgress()).starhaven['guide-campaign'].enabled, false);
  await tap(9);
  await tap(13);
  await tap(0); // New campaign, without replacing the first
  await tap(0); // launch probe
  assert.equal((await readProgress()).starhaven['colony-campaign-2'].colonies[0].eta, 3);
  await tap(9);
  await tap(13);
  await tap(13);
  await tap(0); // Saved campaigns
  await tap(13);
  await tap(0); // first campaign
  assert.equal((await readProgress()).starhaven.settings.campaign, 1);
  await tap(1);
  await page.locator('.tower-defense:focus').waitFor();
  const resumed = (await readProgress()).starhaven.colony;
  assert.equal(resumed.sol, 6);
  assert.equal(resumed.colonies[0].phase, 4);
  assert.equal(resumed.colonies[0].people, 4);
  assert.equal(resumed.colonies[0].residents.length, 4);
  await tap(12);
  await tap(15);
  await tap(15);
  await page.locator('.deck-quit:focus').waitFor();
  const closed = app.waitForEvent('close', { timeout: 6000 });
  await page.evaluate(() => { void window.tapPad(0); });
  await closed;
  app = null;
  assert.deepEqual(problems, []);
});
