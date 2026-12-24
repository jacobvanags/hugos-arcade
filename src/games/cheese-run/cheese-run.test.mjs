// Run with: node --test src/games/cheese-run/cheese-run.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from './index.js';
import { levels } from './data/levels.js';
import { worldSecrets } from './data/secret-defs.js';
import { createPlayer, updatePlayer, damagePlayer, getCurrentWeapon } from './systems/player-system.js';
import { updateBoss, bossLocked, hurtBoss } from './systems/boss-system.js';
import { updateSecret } from './systems/secret-system.js';

const frame = 1 / 60;
const noop = () => {};
const keys = (down = [], pressed = []) => ({
  isDown: k => down.includes(k), isPressed: k => pressed.includes(k),
});
const flat = () => Array.from({ length: 12 }, (_, i) => Array(32).fill(i === 11 ? 1 : 0));

test('jump height, coyote time, late landing buffer and air steering', () => {
  const tiles = flat();
  function height(held) {
    const p = createPlayer(55, 340);
    p.grounded = true;
    let apex = p.y;
    for (let i = 0; i < 60; i++) {
      updatePlayer(p, keys(i < held ? ['Space'] : [], i ? [] : ['Space']), tiles, frame);
      apex = Math.min(p.y, apex);
    }
    return 340 - apex;
  }
  assert.ok(height(40) > height(3) + 40);
  const jump = keys(['Space'], ['Space']);
  const p = createPlayer(48, 340);
  p.grounded = true;
  tiles[11][1] = 0;
  updatePlayer(p, keys(), tiles, frame);
  assert.equal(p.grounded, false);
  updatePlayer(p, jump, tiles, frame);
  assert.equal(p.motion, 'jump');
  assert.ok(p.canDoubleJump);
  updatePlayer(p, jump, tiles, frame);
  assert.equal(p.motion, 'double');
  Object.assign(p, { x: 100, y: 328, vy: 380 });
  updatePlayer(p, jump, tiles, frame);
  updatePlayer(p, keys(['Space']), tiles, frame);
  updatePlayer(p, keys(['Space']), tiles, frame);
  assert.equal(p.motion, 'jump');
  assert.ok(p.vy < -400);
  updatePlayer(p, keys(['ArrowRight']), tiles, frame);
  const initial = p.vx;
  updatePlayer(p, keys(['ArrowRight']), tiles, frame);
  assert.ok(initial > 0 && p.vx > initial);
});

test('wall kick has committed horizontal impulse; dash dodges but stops at solids', () => {
  const tiles = flat();
  for (const row of tiles) row[5] = 1;
  const p = createPlayer(150, 250);
  p.vy = 320;
  updatePlayer(p, keys(['ArrowRight']), tiles, frame);
  assert.equal(p.onWall, 1);
  assert.ok(p.vy < 90);
  updatePlayer(p, keys(['ArrowRight', 'Space'], ['Space']), tiles, frame);
  for (let i = 0; i < 5; i++) updatePlayer(p, keys(['ArrowRight', 'Space']), tiles, frame);
  assert.ok(p.vx < -200 && p.vy < -300);
  updatePlayer(p, keys(['ArrowRight'], ['KeyC']), tiles, frame);
  assert.equal(damagePlayer(p, 1), false);
  for (let i = 0; i < 10; i++) updatePlayer(p, keys(['ArrowRight']), tiles, frame);
  assert.equal(p.x, 150);
  assert.ok(p.dashCooldown > 0);
  assert.equal(damagePlayer(p, 1), true);
});

// Canvas command smoke checks, not raster comparisons. Reject invalid
// transforms/coordinates and catch unbalanced drawing state.
globalThis.window = {};
globalThis.Path2D = class {};
function harness(saved = {}) {
  let depth = 0;
  const ctx = new Proxy({
    save() { depth++; }, restore() { assert.ok(depth-- > 0); },
    measureText: text => ({ width: String(text).length * 8 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    globalAlpha: 1,
  }, { get(obj, key) {
    return obj[key] ?? ((...args) => {
      if (args.some(v => typeof v === 'number' && !Number.isFinite(v))) assert.fail(`Invalid ${String(key)} ${args}`);
    });
  } });
  const game = new Game();
  const canvas = Object.assign(new EventTarget(), {
    getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }),
  });
  game.init(canvas, {
    settings: { screenShake: true, particles: true }, audio: { playSFX: noop },
    scores: { submit: noop }, achievements: { unlock: noop }, exitToMenu: noop,
    progress: { load: () => saved, save: (_, data) => { saved = data; } },
  });
  function render() { game.render(ctx); assert.equal(depth, 0); }
  function press(code) {
    game.input.pressVirtualKey(code);
    game.update(.05);
    game.input.releaseVirtualKey(code);
  }
  function tap(x, y) {
    for (const event of ['mousemove', 'mousedown', 'mouseup']) {
      canvas.dispatchEvent(Object.assign(new Event(event), { button: 0, clientX: x / 2, clientY: y / 2 }));
    }
    game.update(frame);
  }
  return { game, render, press, tap, save: () => saved };
}

test('scaled map and shop taps, per-profile persistence, equipment, treasure and old saves', () => {
  const { game, press, tap, render, save } = harness({
    unlockedLevels: 8, totalScore: 123, unlockedWeapons: ['pistol', 'shotgun'], secretLevelsUnlocked: [18],
  });
  render();
  assert.equal(game.totalScore, 123);
  assert.deepEqual(game.secretLevelsUnlocked, [18]);
  assert.equal(game.home.cheese, 0);
  tap(120, 281);
  assert.equal(game.state, 'hideout');
  render();
  tap(630, 256);
  render();
  assert.ok(game.hideout.shop);
  press('Enter');
  assert.equal(game.home.hat, null);
  game.home.cheese = 100;
  for (let i = 1; i <= 6; i++) {
    press(`Digit${i}`);
    if (i === 6) {
      press('Enter'); // already solved the pot puzzle on this profile
      assert.equal(game.home.cheese, 59);
      press('ArrowRight');
    }
    press('Enter');
    render();
  }
  assert.equal(game.home.cheese, 54);
  assert.deepEqual(game.home.hints, ['tomato']);
  const other = harness(save());
  assert.deepEqual(other.game.home, game.home);
  assert.equal(harness().game.home.cheese, 0);
  other.game.loadLevel(0);
  const p = other.game.player;
  assert.equal(p.hat, 'cap');
  assert.equal(p.pet, 'bee');
  assert.ok(getCurrentWeapon(p).fireRate < .2);
  const chest = other.game.treasure;
  p.x = chest.x; p.y = chest.y;
  other.game.update(frame);
  assert.ok(other.game.home.cheese >= 60);
  other.game.loadLevel(0);
  assert.equal(other.game.treasure, null);
  other.press('KeyF');
  assert.ok(other.game.player.autoFire);
  other.press('KeyP');
  other.render();
  other.tap(400, 326);
  assert.equal(other.game.state, 'playing');
});

test('outfits can be previewed, equipped with a hat and restored without repurchasing', () => {
  const { game, press, render, save } = harness();
  game.home.cheese = 40;
  press('KeyH');
  press('Enter');
  press('Enter');
  press('Digit7');
  render();
  press('Enter');
  press('ArrowRight');
  press('Enter');
  press('ArrowRight');
  press('Enter');
  assert.equal(game.home.cheese, 2);
  press('Enter');
  assert.equal(game.home.outfit, null);
  press('Enter');
  assert.equal(game.home.cheese, 2);
  const restored = harness(save());
  restored.game.loadLevel(0);
  assert.equal(restored.game.player.hat, 'cap');
  assert.equal(restored.game.player.outfit, 'comet');
  restored.render();
});

test('all courses, moving terrain, checkpoint retry and bonus rooms can update and draw', () => {
  const before = JSON.stringify(levels);
  const { game, render } = harness();
  const kinds = new Set();
  for (const [index, level] of levels.entries()) {
    game.loadLevel(index);
    assert.ok(game.flags.length, `checkpoint on ${level.name}`);
    game.input.pressVirtualKey('ArrowRight');
    for (let i = 0; i < 45; i++) game.update(frame);
    game.input.releaseVirtualKey('ArrowRight');
    render();
    for (const item of game.worldState.items) {
      kinds.add(item.kind);
      game.camera.x = Math.max(0, item.x - 320);
      render();
    }
    const flag = game.flags[0];
    Object.assign(game.player, { x: flag.x + 1, y: flag.y, vx: 0 });
    game.update(frame);
    assert.ok(flag.lit);
    game.player.alive = false;
    game.update(frame);
    render();
    assert.equal(game.state, 'dead');
    for (let i = 0; i < 7; i++) game.update(.1);
    assert.equal(game.state, 'playing');
    assert.ok(game.player.alive && game.player.invincibleTimer > 0);
    assert.ok(Math.abs(game.player.x - flag.x) < 35);
  }
  assert.equal(kinds.size, 17);
  assert.equal(JSON.stringify(levels), before);
  for (const def of worldSecrets) {
    game.loadLevel(def.levelIdx);
    const s = game.secretState;
    if (def.trigger.type === 'push') {
      const p = game.player;
      Object.assign(p, { x: s.triggerX - 28, y: s.triggerY + 20, grounded: true });
      for (let i = 0; i < 90 && !s.doorOpen; i++) {
        updatePlayer(p, keys(['ArrowRight']), game.currentLevel.tiles, frame);
        updateSecret(s, p, frame);
      }
      assert.ok(s.doorOpen);
    }
    game.loadBonusRoomFromSecret(s);
    game.update(frame);
    render();
    assert.equal(game.state, 'bonus');
  }
});

test('all six bosses gate the goal through three phases and their defeat animation', () => {
  const { game, render } = harness();
  const attacks = new Set();
  for (const index of [2, 5, 8, 11, 14, 17]) {
    game.loadLevel(index);
    const b = game.boss;
    game.completeLevel();
    assert.equal(game.state, 'playing');
    assert.equal(b.phases, 3);
    Object.assign(game.player, { x: b.x - 116, y: b.floor - 12, invincibleTimer: 300 });
    game.camera.x = Math.max(0, b.x - 400);
    const phases = new Set();
    for (let tick = 0; tick < 1800 && bossLocked(game); tick++) {
      game.levelTime += frame;
      updateBoss(game, frame);
      if (tick % 20 === 0) render();
      if (b.mode === 'windup') {
        attacks.add(b.move);
        phases.add(b.phase);
      }
      if (b.alive && !b.guarded && b.mode === 'recover') hurtBoss(game, b, 99);
      if (b.mode === 'defeat') assert.ok(bossLocked(game));
    }
    assert.equal(phases.size, 3);
    assert.equal(b.mode, 'gone');
    game.completeLevel();
    assert.equal(game.state, 'complete');
    render();
  }
  assert.ok(attacks.has('pan') && attacks.has('oil') && attacks.has('slam'));
  assert.equal(game.unlockedLevels, 19);
  assert.deepEqual(game.unlockedWeapons, ['pistol', 'shotgun', 'machinegun', 'launcher']);
});

test('a full first run with virtual keys earns cheese, advances, and can be reloaded', () => {
  const { game, press, save } = harness();
  press('KeyF');
  press('Enter');
  game.input.pressVirtualKey('ArrowRight');
  for (let i = 0; i < 600 && game.state === 'playing'; i++) {
    if (i % 50 === 0 && game.player.grounded) game.input.pressVirtualKey('Space');
    if (i % 50 === 28) game.input.releaseVirtualKey('Space');
    if (game.player.x > 2060 && game.player.grounded) {
      game.input.releaseVirtualKey('Space');
      game.input.pressVirtualKey('Space');
    }
    game.update(frame);
  }
  assert.equal(game.state, 'complete');
  assert.ok(game.home.cheese > 4);
  const { game: resumed } = harness(save());
  assert.equal(resumed.unlockedLevels, 2);
  assert.equal(resumed.selectedNode, 1);
  assert.equal(resumed.autoFire, true);
  assert.equal(resumed.home.cheese, game.home.cheese);
});

test('toast launches, collapsing shelves return, and the chef can be stunned', () => {
  const { game } = harness();
  game.loadLevel(0);
  const toast = game.worldState.items.find(i => i.kind === 'toast');
  Object.assign(game.player, { x: toast.x, y: toast.y - 12 });
  game.update(frame);
  assert.ok(game.player.vy < -600);
  game.loadLevel(3);
  const shelf = game.worldState.items.find(i => i.kind === 'shelf');
  Object.assign(game.player, { x: shelf.x, y: shelf.y - 12 });
  for (let i = 0; i < 50; i++) game.update(frame);
  assert.equal(game.currentLevel.tiles[shelf.row][shelf.col], 0);
  for (let i = 0; i < 130; i++) game.update(frame);
  assert.equal(game.currentLevel.tiles[shelf.row][shelf.col], 2);
  game.loadLevel(2);
  const b = game.boss;
  const pad = b.toaster;
  Object.assign(game.player, { x: pad.x, y: pad.y - 30, vy: 1 });
  for (let i = 0; i < 135; i++) updateBoss(game, frame);
  assert.equal(b.mode, 'stun');
  hurtBoss(game, b, 1);
  assert.equal(b.currentHP, b.hp - 2);
});
