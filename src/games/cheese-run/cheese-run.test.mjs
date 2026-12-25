// Run with: node --test src/games/cheese-run/cheese-run.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from './index.js';
import { levels } from './data/levels.js';
import { mapNodes } from './data/map-data.js';
import { worldSecrets } from './data/secret-defs.js';
import { shelves, shopPage, itemButton, tabButton, nextPage, prevPage, actionButton, modSlotButton } from './data/shop.js';
import { updateTreasure, secretHint } from './systems/hideout-system.js';
import { updateCheesePad } from './gamepad.js';
import { config } from './config.js';
import { createPlayer, updatePlayer, damagePlayer, getCurrentWeapon } from './systems/player-system.js';
import { createEnemy, updateEnemies } from './systems/enemy-system.js';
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

test('all 90 shop cards can be previewed, purchased by touch and restored', () => {
  const { game, tap, press, render, save } = harness();
  const click = r => tap(r.x + r.w / 2, r.y + r.h / 2);
  assert.deepEqual(shelves.map(s => s.items.length), [13, 13, 13, 12, 13, 13, 13]);
  const all = shelves.flatMap(s => s.items);
  assert.equal(new Set(all.map(i => i.id)).size, 90);
  game.home.cheese = all.reduce((sum, item) => sum + item.cost, 0);
  press('KeyH');
  press('Enter');
  for (const [tab, shelf] of shelves.entries()) {
    click(tabButton(tab));
    for (const [index, item] of shelf.items.entries()) {
      const page = shopPage(tab, index);
      if (index && index === page.start) click(nextPage);
      const rect = itemButton(index - page.start, page.items.length);
      assert.ok(rect.x >= 0 && rect.x + rect.w <= 800);
      click(rect);
      assert.equal(game.hideout.item, index);
      render();
      click(actionButton);
      assert.ok(game.home.owned.includes(item.id), item.id);
      render();
    }
    click(nextPage);
    assert.equal(game.hideout.item, 0);
    click(prevPage);
    assert.equal(shopPage(tab, game.hideout.item).page, shopPage(tab, 0).pages - 1);
  }
  assert.equal(game.home.cheese, 0);
  assert.equal(game.home.owned.length, 90);
  assert.deepEqual(harness(save()).game.home, game.home);
  press('Escape');
  render(); // All furniture placed at once
});

test('shoulder buttons change pages and keyboard selection crosses page boundaries', () => {
  const { game, press } = harness();
  press('KeyH');
  press('Enter');
  press('Digit2');
  updateCheesePad(game, { pressed: { rb: true } });
  game.update(frame);
  assert.equal(game.hideout.item, 3);
  press('ArrowLeft');
  assert.equal(game.hideout.item, 2);
  press('ArrowRight');
  assert.equal(game.hideout.item, 3);
  updateCheesePad(game, { pressed: { lb: true } });
  game.update(frame);
  assert.equal(game.hideout.item, 0);
});

const worldsOpen = { routes: [{ unlockedLevels: 19 }, { unlockedLevels: 19 }] };

function withPet(pet, mod = null) {
  const { game } = harness({ ...worldsOpen, home: { owned: [pet, mod].filter(Boolean), pet, mod } });
  game.loadLevel(0);
  assert.equal(game.player.pet, pet);
  return game;
}

test('only Bumble attracts cheese; Bubbles counts pickups, not their value; Ember pays per kill', () => {
  const pets = shelves.find(s => s.slot === 'pet').items;
  assert.equal(new Set(pets.map(p => p.detail)).size, pets.length);
  for (const { id } of pets) {
    const game = withPet(id, 'cheese');
    const p = game.player;
    const far = { type: 'cheese', x: p.x + 80, y: p.y };
    game.pickups = [far];
    game.collect(frame);
    assert.equal(far.x < p.x + 80, id === 'bee', id);
    p.hp = 1;
    for (let i = 1; i <= 4; i++) {
      game.pickups = [{ type: 'cheese', x: p.x, y: p.y }];
      game.collect(frame);
      assert.equal(p.hp, id === 'fish' && i === 4 ? 2 : 1);
    }
    game.onEnemyKilled({ x: p.x, y: p.y, score: 25 }, p);
    assert.equal(game.home.cheese, id === 'fox' ? 9 : 8);
    assert.equal(game.runCheese, game.home.cheese);
  }
});

test('Echo tracks all secret triggers and open doors without buying or unlocking them', () => {
  const game = withPet('bat');
  for (const secret of worldSecrets) {
    game.loadLevel(secret.levelIdx);
    assert.equal(secretHint(game).x, game.secretState.triggerX);
    game.secretState.doorOpen = true;
    assert.equal(secretHint(game).x, game.secretState.doorX);
    game.player.pet = 'bird';
    assert.equal(secretHint(game), null);
  }
  assert.deepEqual(game.home.hints, []);
  assert.deepEqual(game.secretLevelsUnlocked, []);
});

test('Pip restores air dash, Mochi extends ledge jumps and Flutter boosts steering', () => {
  const tiles = flat();
  const jump = keys(['Space'], ['Space']);
  const pip = withPet('bird').player;
  Object.assign(pip, { x: 100, y: 100, dashCooldown: .5, airDash: false });
  updatePlayer(pip, jump, tiles, frame);
  assert.equal(pip.motion, 'double');
  assert.ok(pip.airDash && !pip.dashCooldown);
  for (const pet of ['bunny', 'butterfly']) {
    const p = withPet(pet).player;
    Object.assign(p, { x: 100, y: 100, grounded: true });
    for (let i = 0; i < 12; i++) updatePlayer(p, keys(), tiles, frame);
    updatePlayer(p, keys(['Space', 'KeyD'], ['Space']), tiles, frame);
    assert.equal(p.motion, pet === 'bunny' ? 'jump' : 'double');
    assert.equal(p.vx, pet === 'butterfly' ? 50 : 25);
  }
});

test('Boo Bean blocks only the first real hit, even across checkpoint retries', () => {
  const game = withPet('ghost');
  const p = game.player;
  assert.equal(game.hurtPlayer(), false); // spawn safety
  p.invincibleTimer = 0;
  assert.equal(game.hurtPlayer(2), false);
  assert.equal(p.hp, p.maxHP);
  assert.equal(p.damageTaken, false);
  game.spawnPlayer(game.checkpoint, p);
  game.player.invincibleTimer = 0;
  assert.equal(game.hurtPlayer(), true);
  game.loadLevel(1);
  game.player.invincibleTimer = 0;
  assert.equal(game.hurtPlayer(), false);
});

test('Sprig boosts stomps and Inky slows only nearby patrols and their firing timers', () => {
  const game = withPet('frog');
  const p = game.player;
  Object.assign(p, { x: 100, y: 207, vy: 80 });
  const cat = createEnemy({ type: 'heavy', x: 100, y: 230 });
  game.patrols = game.enemies = [cat];
  game.currentLevel.tiles = flat();
  game.updatePlaying(frame);
  assert.equal(cat.currentHP, 1);
  assert.ok(p.vy < -config.player.enemyBounceForce);
  for (const x of [150, 400]) {
    Object.assign(cat, { x, vx: 60, shootTimer: 1, patrolRight: 500 });
    updateEnemies([cat], flat(), 100, 200, .1, 'octopus');
    assert.equal(cat.x - x, x === 150 ? 3 : 6);
    assert.equal(cat.shootTimer, x === 150 ? .95 : .9);
  }
});

test('Beep intercepts the nearest hostile shot, then waits three seconds', () => {
  const game = withPet('bot');
  const p = game.player;
  const shot = dx => ({ x: p.x + dx, y: p.y, vx: 0, vy: 0, width: 6, height: 6, life: 4, fromEnemy: true });
  const friendly = { ...shot(0), fromEnemy: false }, far = shot(55);
  game.projectiles = [friendly, far, shot(30)];
  game.updatePlaying(frame);
  assert.deepEqual(game.projectiles, [friendly, far]);
  assert.equal(p.zapReady, p.clock + 3);
  game.updatePlaying(frame);
  assert.equal(game.projectiles.length, 2);
  p.clock += 3;
  game.updatePlaying(frame);
  assert.deepEqual(game.projectiles, [friendly]);
});

test('Cinder counts volleys, not pellets, and doubles every fourth cannon blast', () => {
  const game = withPet('dragon', 'spread');
  const p = game.player;
  game.input.pressVirtualKey('KeyZ');
  for (const weapon of ['pistol', 'launcher']) {
    p.weapons = [weapon];
    for (let volley = 1; volley <= 4; volley++) {
      game.projectiles = [];
      p.fireCooldown = 0;
      game.shoot();
      assert.equal(game.projectiles.length, 3);
      const radius = weapon === 'launcher' ? [48, 96] : [0, 64];
      for (const b of game.projectiles) assert.equal(b.splashRadius, radius[Number(volley === 4)]);
    }
  }
});

test('three equipped mods survive shopping, profile reload, pause and respawn', () => {
  const { game, press, tap, save, render } = harness({ home: { cheese: 100, owned: ['rapid'], mod: 'rapid' } });
  assert.deepEqual(game.home.mods, ['rapid']);
  press('KeyH');
  press('Enter');
  press('Digit2');
  for (let i = 0; i < 3; i++) {
    press('ArrowRight');
    press('Enter');
  }
  // Buying a fourth mod stores it without replacing any equipped item.
  assert.deepEqual(game.home.mods, ['rapid', 'jump', 'triple']);
  assert.ok(game.home.owned.includes('glide'));
  press('Enter');
  assert.equal(game.home.cheese, 54);
  assert.deepEqual(game.home.mods, ['rapid', 'jump', 'triple']);
  render();
  const slot = modSlotButton(0);
  tap(slot.x + 20, slot.y + 20);
  assert.deepEqual(game.home.mods, ['jump', 'triple']);
  assert.equal(game.hideout.item, 3); // Keep the replacement selected.
  press('Enter');
  const restored = harness(save());
  assert.deepEqual(restored.game.home.mods, ['jump', 'triple', 'glide']);
  assert.equal(restored.game.home.cheese, 54);
  restored.game.loadLevel(0);
  restored.game.spawnPlayer(restored.game.checkpoint, restored.game.player);
  const p = restored.game.player;
  assert.deepEqual(p.mods, ['jump', 'triple', 'glide']);
  restored.press('KeyP');
  restored.render();
  const jump = keys(['Space'], ['Space']);
  Object.assign(p, { grounded: true, x: 100, y: 180 });
  for (const motion of ['jump', 'double', 'double']) {
    updatePlayer(p, jump, flat(), frame);
    assert.equal(p.motion, motion);
    assert.ok(p.vy < -config.player.jumpForce);
  }
  p.vy = 500;
  updatePlayer(p, keys(['Space']), flat(), frame);
  assert.equal(p.vy, 140);
});

test('loadouts discard duplicate, unowned, non-mod and excess entries', () => {
  const owned = ['cap', 'dash', 'guard', 'heart', 'jump'];
  const mods = ['cap', 'triple', 'guard', 'guard', 'heart', 'dash', 'jump'];
  const { game } = harness({ home: { owned, mods } });
  assert.deepEqual(game.home.mods, ['guard', 'heart', 'dash']);
  game.loadLevel(0);
  assert.equal(game.player.hp, 4);
  game.player.invincibleTimer = 0;
  damagePlayer(game.player, 1);
  assert.equal(game.player.invincibleTimer, 2 * config.player.invincibleTime);
  updatePlayer(game.player, keys([], ['KeyC']), flat(), frame);
  assert.equal(game.player.dashCooldown, config.player.dashCooldown / 2);
});

test('three weapon mods stack in any order without modifying the base weapon', () => {
  const p = createPlayer(60, 340, ['shotgun']);
  p.mods = ['rapid', 'spread', 'power'];
  const weapon = getCurrentWeapon(p);
  assert.equal(weapon.pellets, 5);
  assert.equal(weapon.damage, 2);
  assert.equal(weapon.fireRate, .5 / (1.3 * .8));
  p.mods.reverse();
  assert.deepEqual(getCurrentWeapon(p), weapon);
  p.mods = [];
  assert.equal(getCurrentWeapon(p).pellets, 3);
  assert.equal(getCurrentWeapon(p).damage, 1);
});

test('pickup, score and completion multipliers work in the same run', () => {
  const mods = ['points', 'cheese', 'prize'];
  const { game } = harness({ home: { owned: mods, mods } });
  game.loadLevel(0);
  game.pickups = [{ x: game.player.x, y: game.player.y, type: 'cheese' }];
  game.collect(frame);
  assert.equal(game.player.score, 2 * config.pickups.cheese);
  assert.equal(game.home.cheese, 2);
  game.completeLevel();
  assert.equal(game.home.cheese, 10);
});

test('new movement and protection mods change the player, not the weapon', () => {
  const tiles = flat();
  const jump = keys(['Space'], ['Space']);
  function make(mod) {
    const p = Object.assign(createPlayer(60, 340), { grounded: true, mods: [mod] });
    assert.equal(getCurrentWeapon(p), config.weapons.pistol);
    return p;
  }
  const high = make('jump');
  updatePlayer(high, jump, tiles, frame);
  assert.ok(high.vy < -config.player.jumpForce);
  const triple = make('triple');
  for (const motion of ['jump', 'double', 'double', null]) {
    updatePlayer(triple, jump, tiles, frame);
    assert.equal(triple.motion, motion);
  }
  const glide = Object.assign(make('glide'), { grounded: false, y: 100, vy: 550 });
  updatePlayer(glide, keys(['Space']), tiles, frame);
  assert.equal(glide.vy, 140);
  updatePlayer(glide, keys(), tiles, frame);
  assert.ok(glide.vy > 140);
  const fast = make('sprint');
  for (let i = 0; i < 12; i++) updatePlayer(fast, keys(['ArrowRight']), tiles, frame);
  assert.equal(fast.vx, config.player.speed * 1.2);
  const dash = make('dash');
  updatePlayer(dash, keys([], ['KeyC']), tiles, frame);
  assert.equal(dash.dashCooldown, config.player.dashCooldown / 2);
  const guard = make('guard');
  damagePlayer(guard, 1);
  assert.equal(guard.invincibleTimer, config.player.invincibleTime * 2);
});

test('heart, pickup, score and finish bonuses work independently and persist across respawn', () => {
  for (const mod of ['heart', 'cheese', 'points', 'prize']) {
    const { game } = harness({ home: { owned: [mod], mod } });
    game.loadLevel(0);
    game.spawnPlayer(game.checkpoint, game.player);
    const p = game.player;
    assert.equal(p.hp, mod === 'heart' ? 4 : 3);
    game.pickups = [{ x: p.x, y: p.y, type: 'cheese' }];
    game.collect(frame);
    game.onEnemyKilled({ x: p.x, y: p.y, score: 25 }, p);
    assert.equal(p.score, (config.pickups.cheese + 25) * (mod === 'points' ? 2 : 1));
    game.completeLevel();
    assert.equal(game.home.cheese, (mod === 'cheese' ? 2 : 1) + (mod === 'prize' ? 8 : 4));
    assert.equal(game.runCheese, game.home.cheese);
  }
});

test('extra maps coexist with original chests, pay once, and heart hints follow real pickups', () => {
  const maps = shelves.find(s => s.slot === 'maps').items;
  const hints = shelves.find(s => s.slot === 'hints').items.filter(h => h.heart);
  const home = { maps: maps.map(m => m.id), hints: hints.map(h => h.id) };
  home.owned = [...home.maps, ...home.hints];
  const { game, render, save } = harness({ home });
  for (const map of maps.filter(m => m.spot)) {
    game.loadLevel(map.level);
    assert.equal(game.caches.length, 2);
    render();
    for (const cache of game.caches) {
      Object.assign(game.player, { x: cache.x, y: cache.y });
      updateTreasure(game, frame);
      updateTreasure(game, frame);
    }
    assert.equal(game.treasure, null);
  }
  assert.equal(game.home.cheese, 180);
  const restored = harness(save()).game;
  for (const map of maps.filter(m => m.spot)) {
    restored.loadLevel(map.level);
    assert.equal(restored.caches.length, 0);
  }
  for (const hint of hints) {
    game.loadLevel(hint.level);
    const heart = game.pickups.find(p => p.type === 'heart');
    assert.equal(secretHint(game).x, heart.x);
    render();
    heart.collected = true;
    assert.equal(secretHint(game), null);
  }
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

test('each destination has 18 main courses, six bosses and three secret routes', () => {
  assert.equal(levels.length, 63);
  assert.equal(new Set(levels.map(level => level.name)).size, 63);
  assert.equal(new Set(levels.map(level => JSON.stringify(level.tiles))).size, 63);
  for (const offset of [0, 21, 42]) {
    const courses = levels.slice(offset, offset + 21);
    assert.equal(courses.filter(l => !l.secret).length, 18);
    assert.equal(courses.filter(l => l.entities.some(e => e.type === 'boss')).length, 6);
    const rewards = worldSecrets.filter(s => s.levelIdx >= offset && s.levelIdx < offset + 21);
    assert.deepEqual(rewards.map(s => s.reward.unlocksLevelIdx), [offset + 18, offset + 19, offset + 20]);
    for (const [i, level] of courses.entries()) {
      assert.equal(level.id, offset + i + 1);
      assert.equal(level.building ?? 0, offset / 21);
      assert.equal(Boolean(level.secret), i >= 18);
      if (offset) {
        const floor = level.tiles.at(-1);
        assert.ok(!floor.join('').includes('0000'), `unreachable gap in ${level.name}`);
        assert.equal(floor[level.goal.x / 32], 1);
      }
    }
  }
});

test('worlds require the prior finale, not just access to it or all its secret levels', () => {
  const { game, tap, press, render, save } = harness({
    unlockedLevels: 18, secretLevelsUnlocked: [18, 19, 20],
  });
  render();
  tap(374, 32);
  tap(466, 32);
  press('KeyQ');
  press('KeyE');
  updateCheesePad(game, { pressed: { x: true } });
  game.update(frame);
  game.loadLevel(21);
  game.loadLevel(42);
  assert.equal(game.state, 'map');
  assert.equal(game.building, 0);
  game.loadLevel(20);
  game.completeLevel();
  assert.equal(game.openWorldCount, 1);
  game.loadLevel(17);
  game.completeLevel();
  assert.equal(game.openWorldCount, 1);
  game.boss.mode = 'gone';
  game.completeLevel();
  assert.equal(game.lastWorldUnlock, 'Mansion');
  assert.equal(game.openWorldCount, 2);
  render();
  const resumed = harness(save());
  resumed.tap(466, 32);
  assert.equal(resumed.game.building, 0);
  resumed.press('KeyQ');
  assert.equal(resumed.game.building, 1);
  resumed.press('KeyE');
  assert.equal(resumed.game.building, 0);
});

test('old out-of-order saves keep later progress but resume in an open world', () => {
  const { game, save } = harness({
    building: 2, routes: [18, 19, 6].map(unlockedLevels => ({ unlockedLevels })),
    secretLevelsUnlocked: [39, 60],
  });
  assert.equal(game.building, 0);
  assert.equal(game.openWorldCount, 1);
  game.saveProgress();
  const resumed = harness(save());
  assert.deepEqual(resumed.game.routes.map(r => r.unlockedLevels), [18, 19, 6]);
  assert.deepEqual(resumed.game.secretLevelsUnlocked, [39, 60]);
  resumed.game.loadLevel(17);
  resumed.game.boss.mode = 'gone';
  resumed.game.completeLevel();
  resumed.press('Enter');
  resumed.tap(466, 32);
  assert.equal(resumed.game.building, 2);
  assert.equal(resumed.game.unlockedLevels, 6);
});

test('old House saves, independent map selections, gear and keyboard, controller and tap switching', () => {
  const { game, tap, press, save, render } = harness({
    unlockedLevels: 19, unlockedWeapons: ['pistol', 'shotgun'], secretLevelsUnlocked: [18], selectedNode: 3,
  });
  assert.equal(game.selectedNode, 3);
  tap(374, 32);
  render();
  assert.equal(game.building, 1);
  assert.equal(game.unlockedLevels, 1);
  tap(mapNodes[3].x, mapNodes[3].y);
  assert.equal(game.selectedNode, 0);
  tap(680, 547);
  assert.equal(game.currentLevelIdx, 21);
  assert.deepEqual(game.player.weapons, ['pistol', 'shotgun']);
  game.completeLevel();
  press('Enter');
  tap(466, 32);
  assert.equal(game.building, 1);
  game.unlockedLevels = 18;
  game.loadLevel(38);
  assert.equal(game.openWorldCount, 2);
  game.boss.mode = 'gone';
  game.completeLevel();
  assert.equal(game.lastWorldUnlock, 'Hotel');
  press('Enter');
  updateCheesePad(game, { pressed: { x: true }, held: {} });
  game.update(frame);
  assert.equal(game.building, 2);
  render();
  press('Enter');
  assert.equal(game.currentLevelIdx, 42);
  game.completeLevel();
  const resumed = harness(save());
  assert.equal(resumed.game.building, 2);
  assert.deepEqual(resumed.game.routes.map(r => r.unlockedLevels), [19, 19, 2]);
  assert.equal(resumed.game.home.cheese, game.home.cheese);
  resumed.press('KeyQ');
  assert.equal(resumed.game.selectedNode, 1);
  resumed.tap(275, 32);
  assert.equal(resumed.game.selectedNode, 3);
  resumed.press('KeyE');
  resumed.press('Enter');
  assert.equal(resumed.game.currentLevelIdx, 22);
});

test('new keycards open the correct bonus rooms and persist only their own secret level', () => {
  for (const def of worldSecrets.slice(3)) {
    const { game, save } = harness(worldsOpen);
    game.loadLevel(def.levelIdx);
    const parent = mapNodes.find(n => n.levelIdx === def.levelIdx % 21);
    game.unlockedLevels = parent.levelIdx + 1;
    game.selectedNode = parent.id;
    const { trigger, door, reward } = def;
    for (const point of [trigger, door]) {
      assert.equal(game.currentLevel.tiles[Math.ceil(point.y / 32)][Math.floor(point.x / 32)], point === door ? 1 : 2);
      Object.assign(game.player, { x: point.x, y: point.y });
      game.update(frame);
    }
    assert.equal(game.state, 'tunnel');
    game.updateTunnel(4);
    assert.equal(game.state, 'bonus');
    const prize = game.pickups.find(p => p.type === 'reward');
    Object.assign(game.player, { x: prize.x, y: prize.y });
    game.update(frame);
    const resumed = harness(save());
    assert.deepEqual(resumed.game.secretLevelsUnlocked, [reward.unlocksLevelIdx]);
    const node = mapNodes.find(n => n.levelIdx === reward.unlocksLevelIdx % 21);
    assert.equal(resumed.game.selectedNode, node.id);
    resumed.press('ArrowUp');
    assert.equal(resumed.game.selectedNode, parent.id);
    resumed.press('ArrowDown');
    resumed.press('Enter');
    assert.equal(resumed.game.currentLevelIdx, reward.unlocksLevelIdx);
    resumed.game.completeLevel();
    assert.equal(resumed.game.unlockedLevels, parent.levelIdx + 1);
  }
});

test('Mansion and Hotel opening levels can be cleared with the starter gear using movement inputs', () => {
  for (const index of [21, 42]) {
    const { game, press } = harness({ routes: worldsOpen.routes.slice(0, index / 21) });
    press('KeyF');
    press(index === 21 ? 'KeyE' : 'KeyQ');
    press('Enter');
    game.input.pressVirtualKey('ArrowRight');
    for (let tick = 0; tick < 1100 && game.state === 'playing'; tick++) {
      const p = game.player;
      const remaining = game.currentLevel.goal.x - p.x;
      if (remaining < 10) game.input.releaseVirtualKey('ArrowRight');
      if (p.grounded || (p.vy > 20 && p.canDoubleJump)) {
        game.input.releaseVirtualKey('Space');
        if (remaining > 160) game.input.pressVirtualKey('Space');
      }
      game.update(frame);
    }
    assert.equal(game.state, 'complete', `${levels[index].name} at ${game.player.x}`);
    assert.equal(game.unlockedLevels, 2);
  }
});

test('all courses, moving terrain, checkpoint retry and bonus rooms can update and draw', () => {
  const before = JSON.stringify(levels);
  const { game, render } = harness(worldsOpen);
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
    assert.ok(flag.lit, level.name);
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
    render();
    if (def.trigger.type === 'push') {
      const p = game.player;
      Object.assign(p, { x: s.triggerX - 28, y: s.triggerY + 20, grounded: true });
      for (let i = 0; i < 90 && !s.doorOpen; i++) {
        updatePlayer(p, keys(['ArrowRight']), game.currentLevel.tiles, frame);
        updateSecret(s, p, frame);
      }
    } else {
      updateSecret(s, { x: s.triggerX, y: s.triggerY }, frame);
    }
    assert.ok(s.doorOpen);
    render();
    Object.assign(game.player, { hat: 'pirate', outfit: 'comet', pet: 'bee' });
    const beforeTunnel = { ...game.player };
    game.startTunnel(s);
    for (const fraction of [0, .1, .5, .95]) {
      game.activeTunnel.timer = fraction * def.tunnel.duration;
      render();
    }
    assert.deepEqual(game.player, beforeTunnel);
    game.updateTunnel(.1 * def.tunnel.duration);
    game.update(frame);
    render();
    assert.equal(game.state, 'bonus');
    game.collectSecretReward();
    render();
  }
});

test('all 18 bosses gate the goal through three phases and their defeat animation', () => {
  const { game, render } = harness();
  const attacks = new Set();
  for (const [index, level] of levels.entries()) {
    if (level.secret) continue;
    game.loadLevel(index);
    if (index % 3 !== 2) {
      game.completeLevel();
      continue;
    }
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
  assert.deepEqual(game.routes.map(r => r.unlockedLevels), [19, 19, 19]);
  assert.equal(game.openWorldCount, 3);
  assert.deepEqual(game.secretLevelsUnlocked, []);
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
