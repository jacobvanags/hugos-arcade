const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { _electron: electron } = require('playwright-core');

test('offline app: controller navigation, both games, save across restarts and quit', { timeout: 60000 }, async t => {
  const data = await mkdtemp(path.join(tmpdir(), 'hugos-arcade-'));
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
    return profile.gameProgress['cheese-run'].progress.difficulty;
  });
  assert.equal(await readProgress(), 'medium');
  await app.close();
  page = await boot();
  assert.equal(await readProgress(), 'medium');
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
