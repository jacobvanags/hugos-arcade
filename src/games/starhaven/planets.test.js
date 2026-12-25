import test from 'node:test';
import assert from 'node:assert/strict';
import { coordinates, makeWorlds, terrain, terrainAction, terraformPanel, tileIndex, worldAt, worlds } from './planets.js';

test('seeded worlds preserve the landing sectors, resources and single signals', () => {
  const originals = [
    'rr..i.r r.o..g. .g...gr .i....o r...o.. ..g..i. r?.r..r',
    'r.oo.rr o...ro. ..r...? ro..o.r .r....o o..o.r. rr..o.r',
    'ri..r.r i..i..? ..r..ir .i....r r...i.. i..r..i rr.i..r',
  ];
  assert.deepEqual(worlds, makeWorlds(1));
  assert.deepEqual(makeWorlds('Hugo'), makeWorlds('Hugo'));
  assert.equal(new Set(worlds.map(w => w.name)).size, 12);
  assert.equal(new Set(worlds.map(w => w.system)).size, 4);
  for (const seed of [0, 42, 'Hugo']) {
    makeWorlds(seed).forEach((w, i) => {
      assert.equal(w.tier, Math.floor(i / 3));
      assert.equal(w.land.length, 441);
      assert.notEqual(w.land, worlds[i].land);
      assert.equal(w.land[24], '.');
      assert.equal(w.land.split('?').length, 2);
      assert.ok([...w.land].every(t => terrain[t]));
      assert.equal(w.land.includes('i'), w.ice > 0);
      assert.equal(w.land.includes('o'), w.ore > 0);
      if (i < 3) assert.equal(w.land.slice(0, 49), originals[i].replaceAll(' ', ''));
      for (const deposit of 'such') {
        assert.ok([...w.land].some((t, tile) => t === deposit && coordinates(tile).every(v => Math.abs(v - 10) <= 4)));
      }
    });
  }
});

test('all 441 coordinates map exactly once, with the lander at the center', () => {
  assert.deepEqual(coordinates(24), [10, 10]);
  for (let x = 0; x < 21; x++) for (let y = 0; y < 21; y++) {
    assert.deepEqual(coordinates(tileIndex(x, y)), [x, y]);
  }
  assert.equal(tileIndex(21, 10), -1);
  assert.equal(tileIndex(10, -1), -1);
});

function game(active = 0) {
  const sites = Array(441).fill(null);
  sites[24] = 'hub';
  const colonies = Array(12).fill(null);
  colonies[active] = { sites, water: 12, alloy: 8, oxygen: 4, fuel: 6, steel: 6, food: 20, machinery: 6, crystal: 4 };
  return { worlds: makeWorlds(701), mode: 'campaign', active, colonies, credits: 12, tech: { terraform: 3 } };
}

function order(state, project, tile = 24) {
  const row = terraformPanel(state, { id: 'planet', tile }).rows.find(r => r.action?.project === project);
  assert.equal(row?.action.type, 'terrain');
  return row.action;
}

function reject(state, action) {
  const before = structuredClone(state);
  assert.equal(typeof terrainAction(state, action), 'string');
  assert.deepEqual(state, before);
}

test('climate stages charge once, preserve buildings and survive seed-based reloads', () => {
  const state = game(1), c = state.colonies[1], base = structuredClone(state.worlds[1]);
  c.sites[0] = 'wind';
  const first = order(state, 'climate');
  reject(state, { ...first, stage: 2 });
  assert.equal(terrainAction(state, first), null);
  assert.equal(state.credits, 0);
  assert.equal(c.oxygen + c.alloy, 0);
  assert.equal(worldAt(state).sun, base.sun + 1);
  reject(state, first);
  assert.equal(terrainAction(state, order(state, 'climate')), null);
  assert.equal(c.water + c.fuel + c.steel, 0);
  assert.equal(worldAt(state).ice, 2);
  assert.ok(worldAt(state).land.includes('i'));
  assert.equal(worldAt(state).land[0], 'r');
  assert.equal(terrainAction(state, order(state, 'climate')), null);
  assert.equal(c.food + c.machinery + c.crystal, 0);
  const effective = worldAt(state);
  assert.equal(effective.food, base.food + 2);
  assert.ok(effective.land.includes('g'));
  assert.equal(effective.land.indexOf('?'), base.land.indexOf('?'));
  assert.equal(effective.atmosphere, 'Breathable');
  assert.deepEqual(state.worlds[1], base);
  assert.equal(worldAt(state, 0), state.worlds[0]);
  assert.ok(!terraformPanel(state).rows.some(r => r.action?.project === 'climate'));
  const saved = JSON.parse(JSON.stringify({ ...state, worlds: undefined }));
  assert.deepEqual(worldAt({ ...saved, worlds: makeWorlds(701) }), effective);
});

test('invalid, occupied, unaffordable and locked terrain orders are atomic', () => {
  const state = game(), c = state.colonies[0], cliff = order(state, 'level', 0);
  reject(state, { ...cliff, planet: 1 });
  reject(state, { ...cliff, tile: 441 });
  reject(state, { ...cliff, tile: 43 });
  reject(state, { ...cliff, project: 'prospect' });
  c.sites[0] = 'wind';
  reject(state, cliff);
  c.sites[0] = null;
  c.oxygen = 3;
  reject(state, order(state, 'climate'));
  state.tech.terraform = 0;
  reject(state, cliff);
  state.tech.terraform = 1;
  assert.equal(terrainAction(state, cliff), null);
  assert.equal(worldAt(state).land[0], '.');
  assert.equal(c.alloy, 4);
  reject(state, cliff);
  assert.equal(terrainAction(state, order(state, 'sow', 0)), null);
  assert.equal(worldAt(state).land[0], 'g');
  assert.equal(state.worlds[0].land[0], 'r');
});

test('creative site projects work across biomes without payment or research', () => {
  for (const [planet, from, project, result] of [
    [0, 'h', 'prospect', 'suc'], [1, 'v', 'cool', 'r'], [0, 'b', 'bridge', '.'],
    [3, 'w', 'float', '.'], [4, 'd', 'sow', 'g'], [6, 'c', 'clear', '.'],
  ]) {
    const state = game(planet), c = state.colonies[planet], tile = worldAt(state).land.indexOf(from);
    state.mode = 'creative';
    state.tech.terraform = 0;
    const inventory = { ...c };
    const action = order(state, project, tile);
    assert.equal(terrainAction(state, action), null);
    assert.ok(result.includes(worldAt(state).land[tile]));
    assert.ok(state.news);
    reject(state, action);
    assert.equal(terrainAction(state, order(state, 'climate')), null);
    for (const key in inventory) assert.equal(c[key], inventory[key]);
    assert.equal(state.credits, 12);
  }
});

test('camera follows tiles across sectors at every zoom and picks moving residents', async () => {
  const { camera, center, crewAt, follow, neighbor, pan, position, tileAt, zoom } = await import('./landscape.js');
  const cam = camera();
  for (let i = 0; i < 49; i++) assert.equal(tileAt(...position(i)), i);
  assert.equal(tileAt(25, 80), -1);
  for (const [direction, x, y] of [['left', 6, 10], ['right', 14, 10], ['up', 10, 6], ['down', 10, 14]]) {
    let tile = 24;
    for (let step = 0; step < 4; step++) tile = neighbor(tile, direction);
    assert.equal(tile, tileIndex(x, y));
  }
  assert.equal(neighbor(tileIndex(0, 0), 'left'), tileIndex(0, 0));
  pan(cam, 1, -1);
  assert.equal(tileAt(...position(24), cam), 18);
  for (let i = 0; i < 8; i++) zoom(cam, -1);
  for (let level = 0; level < 7; level++) {
    for (let i = 0; i < 441; i++) {
      if (level > 0) follow(cam, i);
      assert.equal(tileAt(...position(i, cam), cam), i);
    }
    center(cam, 24);
    const c = { residents: [{ id: 'pilot', home: 24, work: 25 }] };
    assert.equal(crewAt(c, cam, 0, ...position(24, cam)), 'pilot');
    assert.equal(crewAt(c, cam, Math.PI / .45, ...position(25, cam)), 'pilot');
    assert.equal(crewAt(c, cam, 0, 100, 100), null);
    zoom(cam, 1);
  }
});
