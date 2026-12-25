import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../index.js';
import { ALL_MAPS } from '../ui/map-select.js';
import { ARENA_BOSSES, ENDLESS_KEY, REGIONS, STORY_KEY, missionFor, unlockedRegions } from '../data/missions.js';
import { SKILLS, SKILL_KEY, loadTree } from '../data/skills.js';
import { ENEMY_TYPES } from '../data/enemy-defs.js';
import { WAVES } from '../data/wave-defs.js';
import { isWaterAt, terrainFor } from '../data/terrain.js';
import { config, cellToPixel } from '../config.js';
import { newMap, toMapDef, roadMask, EXAMPLE } from '../editor/model.js';
import { createWaveSystem } from '../systems/wave-system.js';

// Exercise the actual game loop, canvas hit areas and progress API without a
// browser. Only the platform (drawing, audio, pointer events) is substituted.
const noop = () => {};
function makeCanvas() {
  const ctx = new Proxy({
    measureText: text => ({ width: String(text).length * 8 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    fillText(value, ...coords) {
      assert.ok(!String(value).includes('NaN'));
      assert.ok(coords.every(Number.isFinite));
    },
  }, { get: (obj, key) => obj[key] ?? noop });
  const listeners = {};
  return {
    style: {},
    addEventListener(name, fn) { (listeners[name] ??= new Set()).add(fn); },
    removeEventListener(name, fn) { listeners[name]?.delete(fn); },
    send(name, x, y) {
      for (const fn of listeners[name] ?? []) fn({
        clientX: x, clientY: y, pointerType: 'touch', pointerId: 1, button: 0, preventDefault: noop,
      });
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }),
    getContext: () => ctx,
  };
}
const param = { setValueAtTime: noop, exponentialRampToValueAtTime: noop, linearRampToValueAtTime: noop, cancelScheduledValues: noop };
const node = () => ({ connect: noop, start: noop, stop: noop, gain: param, frequency: param, Q: param });
globalThis.window = {
  AudioContext: class {
    sampleRate = 4000;
    currentTime = 0;
    createGain = node;
    createOscillator = node;
    createBiquadFilter = node;
    createBufferSource = node;
    createBuffer = () => ({ getChannelData: () => [] });
  },
};
globalThis.document = { createElement: makeCanvas };

function setup(t) {
  const progress = { '_save_space-station': { currentWave: 41 }, 'space-station': { hardCompleted: true } };
  const initial = structuredClone(progress);
  const unlocks = [], scores = [];
  const game = new Game();
  game.init(makeCanvas(), {
    scores: { submit: value => scores.push(value) },
    achievements: { unlock: id => unlocks.push(id) },
    progress: {
      load: key => key ? progress[key] ?? {} : progress,
      save: (key, value) => { progress[key] = { ...progress[key], ...value }; },
    },
  });
  t.after(() => game.destroy());
  const render = () => game.render(game.ctx);
  function tap(x, y) {
    game.input.getMouse = () => ({ x, y, clicked: true });
    game.update(1 / 60);
    game.input.getMouse = () => ({ x, y, clicked: false });
    render();
  }
  function choose(action) {
    render();
    const target = game.gs.buttons.find(btn => btn.action === action);
    assert.ok(target, `Missing action ${action}`);
    tap(target.x + target.w / 2, target.y + target.h / 2);
  }
  return { game, progress, initial, scores, unlocks, tap, choose, render };
}

const station = ALL_MAPS[0];

test('skills cost points, require both fork nodes, and can be refunded without losing stars', t => {
  const { game, progress, choose } = setup(t);
  choose('skills');
  assert.equal(game.gs.tree.points, 1);
  choose('skill:funds');
  choose('unlock');
  assert.equal(game.gs.tree.points, 0);
  assert.ok(!game.gs.buttons.some(b => b.action === 'unlock'));
  choose('back');
  choose('story');
  choose('launch');
  assert.equal(game.gs.cash, 1000);
  finishRun(game);
  assert.equal(game.gs.pointsEarned, 3);
  game.restart();
  finishRun(game);
  assert.equal(game.gs.pointsEarned, 0);
  game.leaveMission();
  choose('region:0');
  choose('skills');
  assert.equal(game.gs.tree.points, 3);
  choose('skill:bonus');
  choose('unlock');
  choose('skill:rush');
  assert.ok(!game.gs.buttons.some(b => b.action === 'unlock'));
  choose('back');
  assert.equal(game.gs.chapter, 0);
  progress[STORY_KEY].stars[REGIONS[1].map] = 3;
  progress[STORY_KEY].stars[REGIONS[2].map] = 3;
  choose('skills');
  choose('skill:salvage');
  assert.ok(!game.gs.buttons.some(b => b.action === 'unlock'));
  choose('skill:rush');
  choose('unlock');
  choose('skill:salvage');
  choose('unlock');
  assert.equal(game.gs.tree.points, 2);
  choose('resetSkills');
  choose('back');
  assert.equal(game.gs.tree.owned.length, 4);
  choose('resetSkills');
  choose('refund');
  assert.deepEqual(loadTree(game.api.progress), { total: 10, points: 10, owned: [] });
});

function fullTree(progress) {
  progress[STORY_KEY] = { stars: Object.fromEntries(REGIONS.map(({ map }) => [map, 3])) };
  progress[SKILL_KEY] = { owned: SKILLS.map(skill => skill.id) };
}

test('Classic saves keep their skills across resets; challenges and workshop modes stay unmodified', t => {
  const { game, progress } = setup(t);
  fullTree(progress);
  assert.equal(loadTree(game.api.progress).points, 0);
  for (const mode of ['test', 'custom', 'sandbox']) {
    game.startGame(toMapDef({ ...newMap(), points: EXAMPLE }), null, 'medium', null, mode);
    assert.deepEqual(game.gs.skills, {});
  }
  game.startGame(station, null, 'hard', 'half-cash');
  assert.deepEqual(game.gs.skills, {});
  game.startGame(station);
  const gs = game.gs;
  gs.cash -= 50;
  gs.lives -= 2;
  gs.currentWave = 1;
  game.saveActiveGame();
  progress[SKILL_KEY].owned = [];
  game.startGame(station, progress['_save_' + station.id]);
  assert.equal(game.gs.skills.funds, true);
  assert.equal(game.gs.cash, gs.cash);
  assert.equal(game.gs.lives, gs.lives);
  game.saveActiveGame();
  assert.equal(progress['_save_' + station.id].cleared, false);
  game.restart();
  assert.deepEqual(game.gs.skills, {});
  assert.equal(game.gs.cash, gs.cash - 50);
  assert.equal(game.gs.lives, gs.lives - 3);
});

test('skills modify combat and payouts once, with fresh shields each wave and lethal boss escapes', t => {
  const { game, progress } = setup(t);
  fullTree(progress);
  game.startGame(station, null, 'medium', null, 'quick');
  const gs = game.gs;
  assert.equal(gs.lives, 45);
  assert.equal(gs.cash, 1000);
  const tower = game.towerSystem.placeTower(gs, 'blaster', 3, 2);
  tower.abilityCooldown = 10;
  game.towerSystem.update(1, gs);
  game.towerSystem.applyBuffs(gs);
  assert.equal(tower.effectiveDamage, Math.round(tower.damage * 108) / 100);
  assert.equal(tower.effectiveRange, Math.round(tower.range * 110) / 100);
  assert.equal(tower.abilityCooldown, 8.8);
  assert.equal(game.waveSystem.sendEarly(gs), 25 * 7);
  const spawn = type => game.enemySystem.spawnEnemy(gs, type, 0, 0);
  const enemy = spawn('grunt');
  game.enemySystem.update(0.1, gs);
  assert.ok(Math.abs(enemy.pathDistance - enemy.speed * 0.092) < 1e-6);
  gs.enemiesKilled = 9;
  const before = gs.cash;
  game.enemySystem.damageEnemy(enemy, enemy.hp * 0.9, gs, 999);
  assert.equal(enemy.hp, 0);
  assert.equal(gs.cash - before, Math.floor(enemy.reward * gs.cashMultiplier) + 30);
  function leak(e) {
    e.pathDistance = e.pathLength;
    game.enemySystem.update(0.1, gs);
  }
  leak(spawn('grunt'));
  assert.equal(gs.lives, 45);
  assert.equal(gs.shieldReady, false);
  leak(spawn('grunt'));
  assert.ok(gs.lives < 45);
  const cash = gs.cash;
  game.waveSystem.completeWave(gs);
  assert.equal(gs.cash - cash, Math.floor(95 * gs.cashMultiplier) + 20);
  assert.equal(gs.shieldReady, true);
  const boss = spawn('carrier');
  boss.hp = 120;
  game.enemySystem.damageEnemy(boss, 100, gs, 999);
  assert.ok(Math.abs(boss.hp - 5) < 1e-6);
  leak(boss);
  assert.equal(gs.lives, 0);
});

test('classic stays on its 80-wave table; other modes never consume its resume data', t => {
  const { game, choose, tap, initial, progress, unlocks } = setup(t);
  assert.equal(createWaveSystem().totalWaves, 80);
  assert.equal(missionFor('classic', station).waves, WAVES);
  choose('quick');
  tap(200, 167);
  assert.equal(game.gs.totalWaves, 10);
  assert.equal(game.gs.currentWave, 0);
  tap(540, 20);
  choose('restart');
  choose('restart');
  assert.equal(game.gs.mode, 'quick');
  game.saveActiveGame();
  game.saveProgress();
  game.clearGameSave(station.id);
  game.checkAchievements();
  assert.deepEqual(progress, initial);
  assert.deepEqual(unlocks, []);
  game.leaveMission();
  choose('classic');
  tap(200, 167);
  assert.equal(game.gs.state, 'difficultySelect');
  game.startGame(station);
  assert.equal(game.gs.waveDef, WAVES[0]);
  assert.equal(game.gs.totalWaves, 80);
});

test('all story regions unlock in order; stars and saves stay separate', t => {
  const { game, choose, progress, initial, unlocks } = setup(t);
  choose('story');
  for (let chapter = 0; chapter < REGIONS.length; chapter++) {
    assert.equal(game.gs.chapter, chapter);
    assert.equal(unlockedRegions(game.gs.stars), chapter + 1);
    choose('launch');
    assert.equal(game.gs.mapDef.id, REGIONS[chapter].map);
    finishRun(game);
    assert.equal(game.gs.gameResult, 'victory');
    assert.equal(game.gs.bossesKilled, 1);
    assert.equal(progress[STORY_KEY].stars[game.gs.mapDef.id], 3);
    for (let i = 0; i < 13; i++) game.update(0.1);
    choose('leave');
  }
  assert.deepEqual(unlocks, []);
  assert.deepEqual(progress['_save_space-station'], initial['_save_space-station']);
  assert.deepEqual(progress['space-station'], initial['space-station']);
});

// Fast-forward combat by destroying spawned units, preserving real spawn
// intervals, shields, wave transitions, income and final result handling.
function finishRun(game) {
  const gs = game.gs;
  gs.speedMultiplier = 3;
  for (let tick = 0; tick < 3000 && !gs.gameResult; tick++) {
    if (gs.wavePhase === 'prep') game.waveSystem.sendEarly(gs);
    game.update(0.1);
    for (const e of [...gs.enemies].reverse()) game.enemySystem.damageEnemy(e, 1e8, gs, 999);
  }
}

test('quick and arena progress through the expected bosses, never award classic victories', t => {
  const { game, initial, progress, unlocks, render } = setup(t);
  for (const mode of ['quick', 'arena']) {
    game.startGame(station, null, 'medium', null, mode);
    const bosses = [];
    game.gs.onEnemyKill = enemy => { if (enemy.isBoss) bosses.push(enemy.type); };
    finishRun(game);
    assert.equal(game.gs.state, 'victory');
    assert.equal(game.gs.currentWave, mode === 'quick' ? 10 : 5);
    assert.deepEqual(bosses, mode === 'quick' ? ['carrier'] : ARENA_BOSSES);
    render();
  }
  assert.deepEqual(progress, initial);
  assert.deepEqual(unlocks, []);
});

test('a legal mixed build can defend the final three-lane region in real combat', t => {
  const { game, render } = setup(t);
  game.startGame(ALL_MAPS.at(-1), null, 'medium', null, 'story');
  const gs = game.gs;
  const sites = gs.grid.flatMap((row, r) => row.map((cell, col) => {
    const { x, y } = cellToPixel(col, r);
    return { cell, col, row: r, distance: Math.hypot(x - 380, y - 380) };
  })).filter(s => !s.cell).sort((a, b) => a.distance - b.distance);
  const build = ['cryo', 'laser', 'plasma', 'venom', 'blaster', 'mortar', 'tesla', 'support', 'railgun'];
  let fortress;
  gs.speedMultiplier = 2;
  for (let tick = 0; tick < 15000 && !gs.gameResult; tick++) {
    if (gs.wavePhase === 'prep') {
      while (gs.towers.length < 18) {
        const site = sites[gs.towers.length];
        const type = build[gs.towers.length % build.length];
        if (!game.towerSystem.placeTower(gs, type, site.col, site.row)) break;
      }
      for (const type of ['support', 'cryo', 'laser', 'blaster', 'railgun', 'tesla']) {
        for (const tower of gs.towers.filter(t => t.type === type)) {
          if (tower.upgrades[0] < 3) game.towerSystem.upgrade(tower, 0, gs);
          if (tower.upgrades[1] < 2) game.towerSystem.upgrade(tower, 1, gs);
        }
      }
      game.waveSystem.sendEarly(gs);
    }
    game.update(1 / 40);
    fortress ??= gs.enemies.find(e => e.type === 'fortress');
    if (tick % 100 === 0) render();
  }
  assert.equal(gs.state, 'victory', `failed after wave ${gs.currentWave} with ${fortress?.hp} / ${fortress?.maxHp} HP left`);
  assert.equal(gs.bossesKilled, 1);
  assert.ok(gs.cash >= 0);
});

test('a lethal final leak cannot win, unlock a region, or advance the wave', t => {
  const { game, initial, progress, unlocks } = setup(t);
  for (const mode of ['quick', 'story', 'arena']) {
    game.startGame(station, null, 'medium', null, mode);
    const gs = game.gs;
    gs.currentWave = gs.totalWaves - 1;
    game.waveSystem.startPrep(gs);
    const boss = gs.waveDef.groups.find(group => ENEMY_TYPES[group.type].isBoss);
    gs.waveDef = { ...gs.waveDef, groups: [{ ...boss, delay: 0 }] };
    game.waveSystem.sendEarly(gs);
    game.update(0.01);
    gs.enemies[0].pathDistance = gs.enemies[0].pathLength;
    game.update(0.1);
    assert.equal(gs.state, 'gameOver');
    assert.equal(gs.currentWave, gs.totalWaves - 1);
  }
  assert.deepEqual(progress, initial);
  assert.deepEqual(unlocks, []);
});

test('endless scales beyond 80, never wins, and only records completed waves', t => {
  const { game, progress, initial } = setup(t);
  game.startGame(station, null, 'medium', null, 'endless');
  const gs = game.gs;
  const speed = gs.enemySpeedMult;
  gs.currentWave = 79;
  game.waveSystem.startPrep(gs);
  assert.ok(gs.enemySpeedMult > speed);
  assert.equal(gs.totalWaves, Infinity);
  gs.waveDef = { ...gs.waveDef, groups: [] };
  game.waveSystem.sendEarly(gs);
  game.update(0.1);
  assert.equal(gs.currentWave, 80);
  assert.equal(gs.state, 'playing');
  assert.ok(gs.waveDef.groups.length > 1);
  gs.lives = 0;
  game.update(0.1);
  assert.deepEqual(progress, { ...initial, [ENDLESS_KEY]: { [station.id]: 80 } });
});

test('sandbox spawner, all enemy choices, towers, free upgrades, pause and cleanup', t => {
  const { game, choose, tap, render, progress, initial, unlocks } = setup(t);
  choose('sandbox');
  tap(178, 155);
  const gs = game.gs;
  tap(345, 20);
  for (const [type, def] of Object.entries(ENEMY_TYPES)) {
    assert.equal(gs.buttons.some(button => button.action === `enemy:${type}`), !def.internal);
  }
  choose('enemy:fortress');
  choose('count:1');
  choose('level:24');
  choose('spawn');
  game.update(0.1);
  assert.equal(gs.enemies[0].type, 'fortress');
  assert.equal(gs.enemies[0].spawnWave, 24);
  render();
  tap(345, 20);
  choose('clear');
  assert.equal(gs.enemies.length, 0);
  tap(820, 90);
  tap(70, 90);
  tap(70, 90);
  assert.equal(gs.selectedTower.type, 'blaster');
  tap(948, gs._upgradeStartY + 69);
  assert.equal(gs.selectedTower.upgrades[0], 1);
  tap(881, 20);
  assert.equal(gs.selectedTower, null);
  assert.equal(gs.cash, Infinity);
  tap(450, 20);
  choose('bosses');
  const time = gs.gameTime;
  game.update(1);
  assert.equal(gs.gameTime, time);
  choose('close');
  game.update(0.1);
  assert.equal(gs.state, 'playing');
  assert.equal(gs.wavePhase, 'sandbox');
  assert.deepEqual(unlocks, []);
  assert.deepEqual(progress, initial);
});

test('editor terrain and settings survive play; returning does not touch classic progress', t => {
  const { game, choose, render, initial, progress, unlocks } = setup(t);
  choose('editor');
  const draft = { ...newMap(), cash: 1234, lives: 9, points: EXAMPLE };
  draft.tiles[0] = 2;
  draft.tiles[1] = 1;
  const map = toMapDef(draft);
  const mask = roadMask(EXAMPLE);
  for (const mode of ['custom', 'test']) {
    game.editor.setActive(false);
    game.startGame(map, null, 'medium', null, mode);
    render();
    const gs = game.gs;
    assert.equal(gs.cash, 1234);
    assert.equal(gs.lives, 9);
    assert.equal(gs.totalWaves, 3);
    assert.equal(gs.grid[0][0], config.BLOCKED);
    assert.equal(isWaterAt(map, 30, 50), true);
    assert.deepEqual(gs.grid.flat().map(x => Number(x === config.PATH)), mask);
    finishRun(game);
    choose('leave');
    assert.equal(game.gs.state, 'editor');
  }
  assert.deepEqual(progress, initial);
  assert.deepEqual(unlocks, []);
});

test('finger drawing, naming, testing, reopening and playing all use the same profile', t => {
  const { game, choose, tap, render, initial, progress, scores, unlocks } = setup(t);
  function gesture(x, y, x2 = x, y2 = y) {
    game.canvas.send('pointerdown', x, y);
    game.canvas.send('pointermove', (x + x2) / 2, (y + y2) / 2);
    game.canvas.send('pointerup', x2, y2);
    game.update(1 / 60);
    render();
  }
  choose('editor');
  gesture(76, 260, 645, 354);
  gesture(773, 35);
  assert.equal(game.gs.mode, 'test');
  const route = game.gs.mapDef.paths[0].waypoints;
  assert.ok(route.at(-1).x - route[0].x > 550);
  tap(531, 21);
  choose('leave');
  gesture(914, 35);
  gesture(121, 335); // Q on the on-screen keyboard
  gesture(780, 615);
  assert.equal(progress._workshop.maps[0].name, 'Q');
  assert.deepEqual(progress._workshop.maps[0].points, route);
  gesture(55, 35);
  assert.equal(game.gs.state, 'hub');
  choose('editor');
  gesture(624, 35);
  gesture(710, 177);
  assert.equal(game.gs.mode, 'custom');
  assert.deepEqual(game.gs.mapDef.paths[0].waypoints, route);
  game.destroy();
  assert.deepEqual(unlocks, []);
  assert.deepEqual(scores, []);
  assert.deepEqual(progress, { ...initial, _workshop: progress._workshop });
});

test('built-in maps render with Tesla crossings on every route', t => {
  const { game, render } = setup(t);
  for (const map of ALL_MAPS) {
    game.startGame(map, null, 'medium', null, 'sandbox');
    render();
    const cells = terrainFor(map);
    assert.ok(cells.length > 0);
    for (const { col, row } of cells) {
      const { x, y } = cellToPixel(col, row);
      assert.ok(isWaterAt(map, x, y));
      assert.notEqual(game.gs.grid[row][col], config.EMPTY);
    }
    for (const path of map.paths) {
      const mask = roadMask(path.waypoints);
      assert.ok(cells.some(({ col, row }) => mask[row * config.gridCols + col]), map.id);
    }
  }
});
