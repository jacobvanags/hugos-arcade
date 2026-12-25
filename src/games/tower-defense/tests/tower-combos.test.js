import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { config } from '../config.js';
import { TOWER_TYPES } from '../data/tower-defs.js';
import { createEnemySystem } from '../systems/enemy-system.js';
import { drawTowerPreview, renderTowers } from '../rendering/tower-renderer.js';
import { renderProjectiles } from '../rendering/projectile-renderer.js';
import { renderEffects, updateEffects } from '../rendering/effects-renderer.js';
import { buildPlacedTowerTooltip, buildTowerButtonTooltip, getHoveredTowerButton } from '../ui/tooltip.js';

// Exercise the actual towers, collision logic and enemies, without Web Audio.
const mockSound = registerHooks({
  load(url, context, next) {
    if (url.endsWith('/sounds/td-sounds.js')) {
      return { shortCircuit: true, format: 'module', source: 'export function playShoot(){} export function playImpact(){}' };
    }
    return next(url, context);
  },
});
const { createTowerSystem } = await import('../systems/tower-system.js');
const { createProjectileSystem } = await import('../systems/projectile-system.js');
mockSound.deregister();

function setup() {
  const gs = {
    mode: 'sandbox', cash: Infinity, gameTime: 10, totalCashEarned: 0,
    towersBuilt: 0, enemiesKilled: 0, bossesKilled: 0,
    enemies: [], towers: [], effects: [], projectiles: [], lightningChains: [], beams: [],
    grid: Array.from({ length: config.gridRows }, () => Array(config.gridCols).fill(0)),
    mapDef: { terrain: [] }, enemySystem: createEnemySystem(),
  };
  const towers = createTowerSystem();
  const shots = createProjectileSystem();
  let id = 0;
  function enemy(x = 50, y = 90, hp = 500) {
    const e = { id: ++id, type: 'scout', x, y, hp, maxHp: hp, size: 6, armor: 0, speed: 50,
      slowFactor: 1, slowDuration: 0, dots: [], pathProgress: 0, reward: 10 };
    gs.enemies.push(e);
    return e;
  }
  const place = (type, col = gs.towers.length, row = 1) => towers.placeTower(gs, type, col, row);
  function hit(tower, e) {
    towers.fire(tower, e, gs);
    const p = gs.projectiles.pop();
    p.x = e.x;
    p.y = e.y;
    shots.onHit(p, e, gs);
  }
  return { gs, enemy, place, shots, towers, hit };
}

test('Cryo splash primes a single shatter per enemy, retains slow and expires', () => {
  const { gs, place, shots, towers, enemy, hit } = setup();
  const ice = place('cryo'), mortar = place('mortar');
  towers.upgrade(ice, 1, gs);
  const a = enemy(), b = enemy(70), c = enemy(95);
  c.slowDuration = 1; // non-Cryo slow
  hit(ice, a);
  hit(mortar, a);
  assert.deepEqual([a.hp, b.hp, c.hp], [437, 468.5, 485]);
  assert.ok(a.slowDuration && !a.frostTime);
  assert.equal(gs.effects.filter(fx => fx.kind === 'shatter' && fx.label).length, 1);
  hit(mortar, a);
  assert.equal(a.hp, 407);
  hit(ice, a);
  shots.update(1.6, gs);
  hit(mortar, a);
  assert.equal(a.hp, 374);
});

test('water uses canvas coordinates, amplifies only wet hits and forks twice without duplicates', () => {
  const { gs, place, towers, enemy } = setup();
  const tesla = place('tesla');
  tesla.chainCount = 2;
  gs.mapDef.terrain = [2, 3, 4, 5, 10].map(col => ({ col, row: 2, type: 'water' }));
  const dry = enemy(30), wet = enemy(50), extra = enemy(70), next = enemy(90);
  const capped = enemy(110), far = enemy(210), shore = enemy(50, 130);
  towers.fire(tesla, dry, gs);
  assert.deepEqual([dry, wet, extra, next, capped, far, shore].map(e => e.hp),
    [485, 477.5, 477.5, 477.5, 500, 500, 500]);
  assert.equal(gs.lightningChains.length, 3);
  assert.ok(gs.effects.some(fx => fx.kind === 'conduct'));
});

test('Venom pulses, ignites once per cloud through armor, and expires without frame-rate scaling', () => {
  const { gs, place, hit, enemy, shots } = setup();
  const venom = place('venom'), plasma = place('plasma'), mortar = place('mortar');
  const a = enemy(), b = enemy(73);
  hit(venom, a);
  hit(venom, a);
  assert.equal(gs.venomClouds.length, 1);
  assert.equal(a.dots.length, 2);
  shots.update(1, gs);
  assert.equal(b.hp, 497);
  hit(mortar, a);
  assert.equal(gs.venomClouds.length, 1);
  b.armor = 50;
  hit(plasma, a);
  assert.equal(b.hp, 497 - 15 - 1 - 32);
  assert.equal(gs.venomClouds.length, 0);
  hit(plasma, a);
  assert.equal(gs.effects.filter(fx => fx.kind === 'ignite').length, 1);
  b.armor = 0;
  for (const fps of [10, 30, 60, 144, 240]) {
    hit(venom, a);
    const before = b.hp;
    for (let i = 0; i < fps * 2.5; i++) shots.update(1 / fps, gs);
    assert.equal(gs.venomClouds.length, 0);
    assert.equal(before - b.hp, 7.5, `${fps} fps`);
  }
});

test('a plasma shell detonates on a lost target and splash kills do not skip neighbours', () => {
  const { gs, place, hit, enemy, towers, shots } = setup();
  const a = enemy();
  hit(place('venom'), a);
  towers.fire(place('plasma'), a, gs);
  gs.enemies.length = 0;
  for (let i = 0; i < 4; i++) enemy(68 + i, 90, 5);
  shots.update(0.3, gs);
  assert.equal(gs.enemies.length, 0);
  assert.equal(gs.enemiesKilled, 4);
  assert.equal(gs.venomClouds.length, 0);
  assert.equal(gs.cash, Infinity);
  assert.equal(gs.totalCashEarned, 40);
});

test('relay chain shares best stats, caps its bonus, and splits on hack or sale', () => {
  const { gs, place, towers } = setup();
  const drones = [0, 4, 8, 12, 16].map(col => place('support', col));
  const bot = place('blaster', 20);
  towers.upgrade(drones[0], 0, gs);
  towers.upgrade(drones[1], 1, gs);
  towers.upgrade(drones[2], 2, gs);
  towers.applyBuffs(gs);
  assert.equal(bot.networkSize, 5);
  assert.equal(bot.effectiveDamage, 10.4);
  assert.equal(bot.effectiveRange, 110);
  assert.ok(Math.abs(bot.effectiveFireRate - 0.36) < 0.001);
  assert.equal(gs.droneLinks.length, 5);
  drones[2].hackedUntil = 12;
  towers.applyBuffs(gs);
  assert.equal(bot.networkSize, 2);
  assert.equal(bot.effectiveDamage, 9.2);
  assert.equal(bot.effectiveRange, 100);
  assert.equal(drones[2].detectCloaked, false);
  gs.gameTime = 12;
  towers.applyBuffs(gs);
  assert.equal(bot.networkSize, 5);
  towers.sellTower(drones[4], gs);
  towers.applyBuffs(gs);
  assert.equal(bot.buffed, false);
  assert.equal(bot.detectCloaked, false);
  assert.equal(gs.cash, Infinity);
});

test('hacks suspend weapon, phantom, salvage, field, plague and cooldown-ready ability until expiry', () => {
  const { gs, place, towers, enemy } = setup();
  const [bot, field, plague, laser, ice] = ['blaster', 'support', 'venom', 'laser', 'cryo'].map(type => place(type));
  const e = enemy();
  for (const t of gs.towers) {
    for (let i = 0; i < 4; i++) towers.upgrade(t, t === laser ? 1 : 0, gs);
    if (t !== ice) assert.equal(towers.activateAbility(t, gs), true);
    t.hackedUntil = 12;
  }
  assert.equal(towers.activateAbility(ice, gs), false);
  towers.fire(bot, e, gs);
  towers.update(0.1, gs);
  assert.equal(gs.projectiles.length + gs.beams.length, 0);
  assert.equal(e.hp, 500);
  assert.equal(gs.bonusCashPctTotal, 0);
  assert.ok(!gs.plagueCloudActive && !gs.supportOverchargeActive && !gs.goldRushActive);
  assert.ok(gs.towers.every(t => !t.buffed && !t.detectCloaked));
  assert.match(buildPlacedTowerTooltip(field).map(l => l.text).join(' '), /HACKED/);
  gs.gameTime = 12;
  towers.update(0.1, gs);
  assert.ok(gs.projectiles.length >= 6 && gs.beams.length === 1);
  assert.ok(gs.plagueCloudActive && gs.supportOverchargeActive && gs.goldRushActive);
  assert.ok(plague.buffed && gs.bonusCashPctTotal > 0);
  assert.ok(towers.activateAbility(ice, gs));
  assert.equal(e.frostTime, 4);
});

test('classic still charges finite prices and the panel resolves actual combo tooltips', () => {
  const { gs, place, towers } = setup();
  gs.mode = 'classic';
  gs.cash = 300;
  const bot = place('blaster');
  assert.equal(place('plasma'), null);
  towers.upgrade(bot, 0, gs);
  towers.sellTower(bot, gs);
  assert.equal(gs.cash, 120 + Math.floor(180 * config.sellRefund));
  const rightColumn = new Set();
  for (let y = 48; y < config.height; y += 8) {
    rightColumn.add(getHoveredTowerButton(config.sidebar.x + 140, y));
  }
  assert.ok(rightColumn.has('cryo') && rightColumn.has('venom'));
  for (const key of ['cryo', 'mortar', 'venom', 'plasma', 'tesla', 'support']) {
    assert.ok(buildTowerButtonTooltip(key).some(l => /SHATTER|IGNITION|CONDUCT|LINK/.test(l.text)));
  }
});

test('all tower paths, combo effects and hacks draw finite canvas coordinates and expire', () => {
  const { gs, place, hit, enemy, towers } = setup();
  let depth = 0;
  const labels = [];
  const ctx = new Proxy({
    save() { depth++; }, restore() { depth--; },
    measureText(text) { return { width: text.length * 6 }; },
    fillText(text) { labels.push(text); },
  }, {
    get(obj, name) {
      return obj[name] ?? ((...args) => {
        for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg), name);
        return { addColorStop() {} };
      });
    },
  });
  for (const type of Object.keys(TOWER_TYPES)) {
    place(type);
    drawTowerPreview(ctx, type, 17, 20, 1.42, 0);
    assert.equal(depth, 0);
  }
  const target = enemy();
  for (const t of gs.towers) if (t.fireRate) towers.fire(t, target, gs);
  renderProjectiles(ctx, gs);
  for (let path = 0; path < 3; path++) {
    for (let stage = 0; stage <= 5; stage++) {
      for (const t of gs.towers) {
        t.upgrades = [0, 0, 0];
        t.upgrades[path] = stage;
        if (stage >= 3) t.upgrades[(path + 1) % 3] = 2;
        towers.recalcStats(t);
        drawTowerPreview(ctx, t.type, 37, 80, 1.84, gs.gameTime, t);
      }
      towers.applyBuffs(gs);
      renderTowers(ctx, gs);
    }
  }
  const byType = type => gs.towers.find(t => t.type === type);
  hit(byType('cryo'), target);
  hit(byType('mortar'), target);
  hit(byType('venom'), target);
  byType('tesla').hackedUntil = gs.gameTime + 2.6;
  renderTowers(ctx, gs);
  gs.effects.push({ type: 'explosion', x: 90, y: 90, timer: 0.5, maxTimer: 0.5, radius: 45 });
  updateEffects(0.1, gs);
  renderEffects(ctx, gs);
  assert.ok(labels.includes('3s') && labels.includes('SHATTER ×2'));
  assert.equal(depth, 0);
  updateEffects(1, gs);
  assert.equal(gs.effects.length, 0);
});
