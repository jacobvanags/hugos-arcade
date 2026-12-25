import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerStore } from '../../context/profile-store.js';
import { act, forecast, newGame, population, restore, serialize } from './colony.js';
import { session } from './session.js';
import { open, panelFor } from './panels.js';
import { worldAt, tileIndex } from './planets.js';

function play(player) {
  return session({
    load: key => player?.loadGameProgress('starhaven', key),
    save: (key, value) => player?.saveGameProgress('starhaven', key, value),
    notify() {}, exit() {},
  });
}

function order(s, type, fields = {}) {
  assert.equal(act(s, { type, ...fields }), null, `${type} at sol ${s.sol}`);
}

function establish(s) {
  order(s, 'depart');
  order(s, 'next');
  order(s, 'next');
  order(s, 'survey');
  order(s, 'land', { tile: 24 });
  for (const [kind, tile] of [['solar', 2], ['pump', 4], ['air', 3], ['farm', 15], ['home', 5]]) {
    order(s, 'build', { kind, tile });
  }
  order(s, 'next');
  order(s, 'invite');
  order(s, 'next');
  order(s, 'next');
}

test('original saves keep their buildings, signals and landers; modes and profiles survive restart independently', () => {
  const storage = new class extends Map {
    get length() { return this.size; }
    key(i) { return [...this.keys()][i]; }
    getItem(k) { return this.get(k) ?? null; }
    setItem(k, v) { this.set(k, v); }
    removeItem(k) { this.delete(k); }
  }();
  const { getSnapshot: current } = createPlayerStore(storage);
  current().createProfile('Hugo');
  const player = current();
  const sites = Array(49).fill(null);
  sites[9] = 'mine';
  sites[24] = 'hub';
  player.saveGameProgress('starhaven', 'colony', {
    sol: 11, credits: 100, active: 0, deliveries: 1, meteors: 2, won: false, streak: 0, news: 'In flight',
    colonies: [{ sites, people: 4, alloy: 9, water: 7, food: 8, discovered: true }, null, null],
    flights: [{ from: 0, to: 1, good: null, arrival: 12 }],
  });
  const game = play(player);
  assert.equal(game.ui.stack[0].id, 'welcome');
  game.select({ type: 'mode', mode: 'legacy' });
  assert.equal(game.state.colonies[0].sites.length, 441);
  assert.equal(game.state.colonies[0].sites[9], 'mine');
  assert.equal(game.state.colonies[0].discovered, true);
  game.input('y');
  assert.equal(game.state.colonies[1].people, 4);
  assert.equal(game.state.colonies[0].alloy, 13);
  const campaign = serialize(game.state);
  for (const mode of ['campaign', 'sandbox', 'survival', 'creative']) {
    game.select({ type: 'mode', mode });
    assert.equal(game.state.sol, 1);
    if (mode !== 'creative') game.select({ type: 'depart' });
    game.input('y');
    assert.equal(game.state.sol, 2);
  }
  game.select({ type: 'build', kind: 'dyson', tile: 2 });
  assert.equal(game.state.colonies[0].sites[2], 'dyson');
  current().signOut();
  current().createProfile('Guest');
  assert.equal(play(current()).state.sol, 1);
  current().signOut();
  current().switchProfile(player.activeProfileId);
  const resumed = play(createPlayerStore(storage).getSnapshot());
  assert.equal(resumed.state.mode, 'creative');
  assert.equal(resumed.state.colonies[0].sites[2], 'dyson');
  resumed.select({ type: 'mode', mode: 'campaign' });
  assert.equal(resumed.state.sol, 2);
  assert.equal(resumed.state.colonies[0].people, 0);
  resumed.select({ type: 'mode', mode: 'legacy' });
  assert.deepEqual(serialize(resumed.state), campaign);
});

test('the clock respects pause, speed, building, menu and emergency choices', () => {
  const game = play();
  const { input, tick, select } = game;
  tick(8000);
  assert.equal(game.state.sol, 1);
  establish(game.state);
  for (const speed of [1, 2, 5, 10]) {
    const sol = game.state.sol;
    input('view');
    tick(8000 / speed);
    assert.equal(game.state.sol, sol + 1);
  }
  input('start');
  tick(8000);
  input('b');
  select({ type: 'plan', kind: 'mine' });
  tick(800);
  assert.equal(game.state.sol, 10);
  input('a');
  assert.equal(game.state.colonies[0].sites[9], 'mine');
  game.state.sol = 29;
  tick(800);
  assert.ok(game.state.event);
  assert.ok(act(game.state, { type: 'next' }));
  tick(800);
  assert.equal(game.state.sol, 30);
  select(panelFor(game.state, { id: 'event' }).rows[1].action);
  tick(800);
  assert.equal(game.state.sol, 31);
  input('view');
  assert.equal(game.ui.speed, 0);
});

test('missions, research and deep-space surveys lead to a real fourth settlement', () => {
  const s = newGame();
  const c = s.colonies[0];
  assert.ok(act(s, { type: 'claim', mission: 0 }));
  establish(s);
  for (const [kind, tile] of [['mine', 9], ['solar', 10], ['park', 8]]) order(s, 'build', { kind, tile });
  const claim = panelFor(s, { id: 'missions' }).rows[0].action;
  assert.equal(act(s, claim), null);
  assert.ok(act(s, claim));
  order(s, 'next');
  order(s, 'next');
  order(s, 'build', { kind: 'lab', tile: 11 });
  order(s, 'next');
  order(s, 'next');
  order(s, 'research', { branch: 'space' });
  order(s, 'build', { kind: 'home', tile: 14 });
  order(s, 'build', { kind: 'solar', tile: 16 });
  order(s, 'next');
  order(s, 'next');
  order(s, 'build', { kind: 'port', tile: 17 });
  order(s, 'scan', { tile: 43 });
  for (let i = 0; i < 3; i++) order(s, 'next');
  order(s, 'fleet', { home: 0, op: 'build', hull: 'explorer', mods: [] });
  order(s, 'trade', { good: 'fuel', buy: true });
  assert.ok(act(s, { type: 'launch', to: 3 }));
  order(s, 'fleet', { home: 0, ship: 1, op: 'survey', to: 3 });
  for (let i = 0; i < 5; i++) order(s, 'next');
  assert.equal(s.surveyed[3], true);
  assert.ok(c.alloy >= 8);
  order(s, 'trade', { good: 'alloy', buy: false });
  order(s, 'trade', { good: 'alloy', buy: false });
  order(s, 'launch', { to: 3 });
  for (let i = 0; i < 3; i++) order(s, 'next');
  order(s, 'visit', { to: 3 });
  assert.equal(worldAt(s).name, 'Waverly');
  assert.equal(s.colonies[3].phase, 2);
});

test('a passenger keeps their identity in transit and does not lose a reserved bed', () => {
  let s = newGame('creative');
  order(s, 'launch', { to: 1 });
  order(s, 'next');
  order(s, 'next');
  order(s, 'visit', { to: 1 });
  order(s, 'build', { kind: 'cabin', tile: 1 });
  order(s, 'visit', { to: 0 });
  order(s, 'fleet', { home: 0, op: 'build', hull: 'passenger', mods: [] });
  const id = s.colonies[0].residents.at(-1).id;
  order(s, 'fleet', { home: 0, op: 'move', ship: 1, to: 1, count: 1 });
  s = restore(serialize(s));
  order(s, 'next');
  assert.ok(s.colonies[1].residents.some(p => p.id === id));
  assert.ok(!s.colonies[0].residents.some(p => p.id === id));
  assert.equal(s.colonies[1].people, 7);
  order(s, 'visit', { to: 1 });
  assert.doesNotThrow(() => panelFor(s, { id: 'people', person: id }));
});

test('districts grow only with supplies, power and access; grid adjacency crosses sector edges', () => {
  const s = newGame('creative');
  const c = s.colonies[0];
  c.sites[tileIndex(13, 10)] = 'grid';
  c.sites[tileIndex(14, 10)] = 'solar';
  assert.equal(forecast(c, worldAt(s), s).power, 12);
  for (const [kind, tile] of [['dyson', 2], ['elevator', 3], ['ring', 5]]) order(s, 'build', { kind, tile });
  order(s, 'next');
  assert.equal(c.orbital, 2500);
  assert.equal(population(s), c.people + c.orbital);
  c.oxygen = 0;
  order(s, 'next');
  assert.equal(c.orbital, 0);
  order(s, 'next');
  order(s, 'recycle', { tile: 3 });
  order(s, 'next');
  assert.equal(c.orbital, 0);
});

test('Command pages and categories link every blueprint, plus people, cargo and the galaxy', () => {
  const s = newGame('creative');
  const catalog = panelFor(s, open('catalog').page);
  const entries = catalog.rows.flatMap(row => panelFor(s, row.action.page).rows);
  assert.equal(new Set(entries.map(r => r.action.kind)).size, 70);
  for (const r of panelFor(s, { id: 'command' }).rows) {
    assert.ok(panelFor(s, r.action.page).rows.length);
  }
});
