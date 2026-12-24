import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_TYPES, getScaledHp } from '../data/enemy-defs.js';
import { createEnemySystem } from '../systems/enemy-system.js';
import { findTarget } from '../systems/targeting.js';
import { renderEnemies } from '../rendering/enemy-renderer.js';

const bosses = ['carrier', 'worm', 'hacker', 'aegis', 'fortress'];
const legacy = ['boss', 'veia', 'titan', 'phantom', 'broodmother'];

function setup(mode = 'classic') {
  const system = createEnemySystem();
  const gs = {
    mode, gameTime: 40, enemies: [], towers: [], lives: 240, cash: 0,
    totalCashEarned: 0, enemiesKilled: 0, bossesKilled: 0,
    paths: [
      { waypoints: [{ x: 0, y: 140 }, { x: 700, y: 140 }, { x: 700, y: 600 }] },
      { waypoints: [{ x: 400, y: 40 }, { x: 400, y: 620 }] },
    ],
  };
  const spawn = (type, path = 0, wave = 1) => system.spawnEnemy(gs, type, path, wave);
  const tick = (frames = 1) => {
    for (let i = 0; i < frames; i++) {
      system.update(1 / 60, gs);
      gs.gameTime += 1 / 60;
    }
  };
  const kill = e => system.damageEnemy(e, 1e6, gs);
  return { system, gs, spawn, tick, kill };
}

test('boss definitions, internal-only units and wave scaling', () => {
  const { gs, spawn } = setup('sandbox');
  for (const type of [...bosses, ...legacy]) {
    assert.equal(ENEMY_TYPES[type].isBoss, true);
    assert.ok(ENEMY_TYPES[type].hint);
  }
  for (const type of ['fighter', 'generator', 'drive', 'plating']) {
    assert.equal(ENEMY_TYPES[type].internal, true);
    assert.equal(spawn(type), undefined);
  }
  assert.equal(gs.enemies.length, 0);
  for (const type of bosses) {
    const hp = ENEMY_TYPES[type].baseHp;
    assert.ok(hp >= 1100 && hp <= 2200);
    assert.equal(spawn(type, 0, 12).hp, getScaledHp(hp, 12));
  }
});

test('mode-specific leaks clean up attached parts without extra drain or kills', () => {
  for (const mode of ['arena', 'story', 'quick', 'classic', 'endless', 'custom', 'sandbox', 'test']) {
    for (const type of [...bosses, ...legacy]) {
      const { gs, spawn, tick } = setup(mode);
      const boss = spawn(type);
      boss.pathDistance = boss.pathLength;
      tick();
      const cost = mode === 'arena' && bosses.includes(type) ? 100 : ENEMY_TYPES[type].liveDrain;
      assert.equal(gs.lives, ['quick', 'story'].includes(mode) ? 0 : 240 - cost, `${mode} ${type}`);
      assert.equal(gs.enemies.length, 0);
      assert.equal(gs.bossesKilled, 0);
      assert.ok(!gs.bossEffects.some(fx => fx.kind === 'death'));
    }
  }
});

test('carrier wings launch on the correct path and persist independently', () => {
  const { gs, spawn, tick, kill } = setup();
  const carrier = spawn('carrier', 1, 7);
  tick(150);
  const ships = gs.enemies.filter(e => e.type === 'fighter');
  assert.equal(ships.length, 2);
  assert.notEqual(ships[0].x, ships[1].x);
  assert.equal(ships[0].maxHp, getScaledHp(ENEMY_TYPES.fighter.baseHp, 7));
  assert.equal(ships[0].waypoints, carrier.waypoints);
  assert.ok(ships.every(e => e.pathDistance > carrier.pathDistance));
  kill(carrier);
  tick(80);
  assert.deepEqual(gs.enemies, ships);
  assert.ok(ships.every(e => e.x === 400));
  assert.ok(ships[1].pathDistance > ships[0].pathDistance);
});

test('worm escapes targeting and damage underground, then resurfaces before the exit', () => {
  const { gs, system, spawn, tick, kill } = setup();
  const tower = { x: 0, y: 140, range: 2000, detectCloaked: true };
  const worm = spawn('worm');
  tick(285);
  assert.ok(worm.burrowed);
  assert.ok(worm.currentSpeed > worm.speed);
  assert.equal(findTarget(tower, gs.enemies, 'first'), null);
  assert.equal(kill(worm), false);
  assert.equal(worm.hp, worm.maxHp);
  system.applyDot(worm, 10, 4);
  assert.equal(worm.dots.length, 0);
  tick(100);
  assert.equal(findTarget(tower, gs.enemies, 'strongest'), worm);
  assert.equal(worm.currentSpeed, worm.speed);
  worm.pathDistance = worm.pathLength - 90;
  worm.actionTimer = 0;
  tick(40);
  assert.ok(!worm.burrowed);
  assert.ok(kill(worm));
});

test('hacker telegraphs a pair, ignores distant towers and preserves longer hacks', () => {
  const { gs, spawn, tick } = setup();
  const hacker = spawn('hacker');
  gs.towers = [70, 100, 110, 500].map(x => ({ x, y: 145 }));
  tick(125);
  assert.deepEqual(hacker.hackTargets, gs.towers.slice(0, 2));
  assert.equal(gs.towers[0].hackedUntil, undefined);
  gs.towers[1].hackedUntil = 100;
  tick(50);
  assert.ok(Math.abs(gs.towers[0].hackedUntil - gs.gameTime - 2.6) < 0.1);
  assert.equal(gs.towers[1].hackedUntil, 100);
  assert.equal(gs.towers[2].hackedUntil, undefined);
  assert.equal(gs.towers[3].hackedUntil, undefined);
  tick(165);
  assert.ok(gs.towers[0].hackedUntil < gs.gameTime);
});

test('generator absorbs even lethal hull impacts; only the core pays and counts', () => {
  const { gs, spawn, tick, kill } = setup();
  const core = spawn('aegis');
  const { generator } = core.parts;
  const tower = { x: 100, y: 100, range: 220 };
  tick(60);
  assert.ok(Math.abs(Math.hypot(generator.x - core.x, generator.y - core.y) - 46) < 1e-6);
  for (const mode of ['first', 'last', 'closest', 'strongest']) {
    assert.equal(findTarget(tower, gs.enemies, mode), generator);
  }
  assert.equal(kill(core), false);
  assert.equal(core.hp, core.maxHp);
  assert.equal(generator.hp, 0);
  assert.equal(gs.enemiesKilled, 0);
  assert.equal(findTarget(tower, gs.enemies, 'strongest'), core);
  assert.ok(kill(core));
  assert.equal(kill(core), false);
  assert.equal(gs.cash, core.reward);
  assert.equal(gs.bossesKilled, 1);
  assert.equal(gs.enemies.length, 0);
});

test('fortress parts reduce damage and preserve speed until individually destroyed', () => {
  const { gs, system, spawn, tick, kill } = setup();
  const boss = spawn('fortress');
  const { plating, drive } = boss.parts;
  system.damageEnemy(boss, 100, gs, 999);
  assert.equal(boss.maxHp - boss.hp, 40);
  kill(plating);
  system.damageEnemy(boss, 100, gs, 999);
  assert.equal(boss.maxHp - boss.hp, 140);
  system.applyDot(drive, 50000, 1);
  system.slowEnemy(boss, 0.5, 0.2);
  tick();
  assert.equal(drive.hp, 0);
  assert.equal(boss.currentSpeed, boss.speed * 0.5 * 0.65);
  tick(20);
  assert.equal(boss.currentSpeed, boss.speed * 0.65);
  kill(boss);
  const next = spawn('fortress');
  kill(next);
  assert.equal(gs.enemies.length, 0);
  assert.equal(gs.enemiesKilled, 2);
  assert.equal(gs.bossesKilled, 2);
});

// Exercise the canvas command stream under Node, including animation bounds.
function recordingContext() {
  let depth = 0;
  const ctx = {
    globalAlpha: 1, draws: 0,
    save() { depth++; },
    restore() { assert.ok(--depth >= 0); },
    get depth() { return depth; },
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
  };
  for (const name of [
    'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'bezierCurveTo',
    'quadraticCurveTo', 'fill', 'stroke', 'setLineDash', 'translate', 'rotate',
    'scale', 'fillRect', 'strokeText', 'fillText',
  ]) {
    ctx[name] = (...args) => {
      if (name === 'arc') assert.ok(args[2] >= 0);
      for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg), name);
      ctx.draws++;
    };
  }
  return ctx;
}

test('all damaged units render; final boss FX run and expire without simulation updates', () => {
  const { gs, spawn, tick } = setup();
  gs.towers.push({ x: 100, y: 140 });
  for (const [type, def] of Object.entries(ENEMY_TYPES)) if (!def.internal) spawn(type);
  for (const e of gs.enemies) e.hp *= 0.2;
  const ctx = recordingContext();
  for (const frames of [1, 150, 150, 100]) {
    tick(frames);
    renderEnemies(ctx, gs);
    assert.equal(ctx.depth, 0);
  }
  const end = setup('arena');
  end.kill(end.spawn('fortress'));
  assert.equal(end.gs.enemies.length, 0);
  end.gs.state = 'victory';
  end.gs.gameTime += 1;
  ctx.draws = 0;
  renderEnemies(ctx, end.gs);
  assert.ok(ctx.draws > 0);
  assert.equal(end.gs.bossEffects[0].kind, 'entry');
  assert.ok(end.gs.bossEffects.some(fx => fx.kind === 'death'));
  end.gs.gameTime += 1;
  renderEnemies(ctx, end.gs);
  assert.equal(end.gs.bossEffects.length, 0);
  assert.equal(ctx.depth, 0);
});
