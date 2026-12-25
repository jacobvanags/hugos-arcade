import test from 'node:test';
import assert from 'node:assert/strict';
import { act, forecast, newGame, objective, restore, serialize, siteError, worlds } from './colony.js';
import { foundation } from './phases.js';
import { session } from './session.js';
import { panelFor } from './panels.js';
import { pipeSites } from './industry.js';

// Use ordinary ground, no research or fertility bonuses, and no imports.
function settlement(index, people, mode = 'campaign') {
  const s = newGame(mode), w = s.worlds[index];
  s.active = index;
  const c = s.colonies[index] = structuredClone(s.colonies[0]);
  Object.assign(c, { phase: 5, people, alloy: 100, water: 8, food: 8, oxygen: 8 });
  c.sites[24] = 'hub';
  const stats = () => forecast(c, w, s);
  function build(kind) {
    const tile = c.sites.findIndex((_, i) => w.land[i] !== 'g' && !siteError(c, w, kind, i, s));
    assert.equal(act(s, { type: 'build', kind, tile }), null, `${w.name}: ${kind}`);
  }
  function power() {
    while (stats().power < 0) build(w.sun < 3 ? 'wind' : 'solar');
  }
  for (const kind of foundation(w)) build(kind);
  while (stats().beds < people) build('home');
  power();
  return { s, c, stats, build, power };
}

test('all planets support 12 residents on basic life support and 24 after upgrades', () => {
  for (const [i, w] of worlds.entries()) {
    const { s, c, stats, power, build } = settlement(i, 12);
    const basic = stats();
    assert.ok(basic.water >= 0 && basic.food >= 0 && basic.oxygen >= 0, w.name);
    assert.equal(basic.income, 3);
    build('home');
    for (const kind of [w.ice ? 'pump' : 'reclaimer', 'farm', 'air']) {
      assert.equal(act(s, { type: 'upgrade', tile: c.sites.indexOf(kind) }), null);
    }
    power();
    for (let day = 0; day < 24; day++) {
      assert.equal(act(s, { type: 'next' }), null);
      assert.equal(stats().problem, '', w.name);
    }
    assert.equal(c.people, 24, w.name);
    assert.ok(c.water >= 8 && c.food >= 8 && c.oxygen >= 8, w.name);
    assert.ok(s.credits > 12, w.name);
  }
});

test('Cinder and Sirocco support 16 on a single reclaimer without market purchases, including saved games', () => {
  for (const index of [1, 4]) {
    const { s, c, power } = settlement(index, 16);
    assert.equal(act(s, { type: 'upgrade', tile: c.sites.indexOf('farm') }), null);
    power();
    const saved = restore(serialize(s));
    for (let day = 0; day < 24; day++) assert.equal(act(saved, { type: 'next' }), null);
    assert.equal(saved.colonies[index].water, 8);
    assert.equal(saved.colonies[index].people, 16);
    assert.equal(saved.credits, 12 + 24 * 4);
    assert.equal(saved.deliveries, 0);
  }
});

test('Cinder warns before depletion, pauses arrivals and lets the player fix the deficit locally', () => {
  const { s, c, stats, power } = settlement(1, 20);
  c.water = 4;
  const before = stats();
  assert.deepEqual(before.risk, { good: 'water', sols: 4 });
  assert.equal(before.growth, 0);
  assert.match(objective(s), /pipeline/);
  assert.equal(act(s, { type: 'upgrade', tile: c.sites.indexOf('reclaimer') }), null);
  power();
  assert.equal(stats().water, 1);
  assert.equal(stats().risk.good, 'food');
  assert.equal(stats().growth, 0);
  for (const kind of ['farm', 'air']) {
    assert.equal(act(s, { type: 'upgrade', tile: c.sites.indexOf(kind) }), null);
  }
  power();
  assert.equal(stats().risk, null);
  assert.ok(stats().growth > 0);
});

test('industry and shuttles cannot drain the last two sols of drinking water', () => {
  const { s, c, stats, build, power } = settlement(1, 16);
  s.tech.energy = 1;
  build('electrolyzer');
  build('port');
  power();
  c.water = 6;
  assert.equal(stats().hydrogen, 2);
  assert.equal(stats().water, -2);
  assert.equal(act(s, { type: 'next' }), null);
  assert.equal(c.water, 4);
  assert.equal(stats().water, 0);
  assert.equal(stats().hydrogen, 0);
  assert.equal(stats().reserved, 'water');
  s.colonies[0].phase = 4;
  c.water = 9;
  assert.match(act(s, { type: 'launch', to: 0, good: 'water' }), /Keep 4 water/);
  c.water++;
  assert.equal(act(s, { type: 'launch', to: 0, good: 'water' }), null);
  assert.equal(c.water, 4);
});

test('Survival remains tighter, but the first eight settlers are sustainable everywhere', () => {
  for (const [i, w] of worlds.entries()) {
    const { stats } = settlement(i, 8, 'survival');
    const f = stats();
    assert.deepEqual(f.demand, { water: 2, food: 2, oxygen: 1 });
    assert.ok(f.water >= 0 && f.food >= 0 && f.oxygen >= 0, w.name);
  }
});

test('water controls solve the 19-person Cinder deficit without purchases or a disconnected pipe', () => {
  const { s, c } = settlement(1, 19);
  c.sites[c.sites.indexOf('reclaimer')] = null;
  c.sites[17] = 'reclaimer';
  c.water = 35;
  s.credits = 0;
  const game = session({ load: key => key === 'colony' ? serialize(s) : {}, save() {}, notify() {}, exit() {} });
  game.select({ type: 'resume' });
  const local = game.state.colonies[1], w = game.state.worlds[1];
  const water = () => forecast(local, w, game.state).water;
  const resources = panelFor(game.state, { id: 'catalog', group: 'Resources' });
  assert.ok(!resources.rows.some(r => r.action.kind === 'pump'));
  assert.equal(water(), -1);
  game.select({ type: 'water' });
  assert.equal(game.ui.water, 17);
  game.select({ type: 'plan', kind: 'pipeline' });
  const spots = pipeSites(local, w, 17);
  assert.ok(spots.includes(game.ui.tile));
  const alloy = local.alloy;
  game.select({ type: 'site', tile: 25 });
  assert.match(game.ui.error, /blue tile/);
  assert.equal(local.alloy, alloy);
  game.input('right');
  assert.ok(spots.includes(game.ui.tile));
  game.input('a');
  assert.equal(local.alloy, alloy - 2);
  assert.equal(water(), 0);
  game.select({ type: 'upgrade', tile: 17 });
  assert.equal(water(), 3);
  assert.equal(game.state.credits, 0);
});
