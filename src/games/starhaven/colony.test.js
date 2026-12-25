import test from 'node:test';
import assert from 'node:assert/strict';
import { act, forecast, meteor, newGame, prices, restore, serialize, worlds } from './colony.js';
import { foundation, landingSites } from './phases.js';
import { camera, position, tileAt } from './landscape.js';

function order(state, type, fields = {}) {
  assert.equal(act(state, { type, ...fields }), null, `${type} on sol ${state.sol}: ${JSON.stringify(fields)}`);
}

function rejected(state, type, fields) {
  const before = structuredClone(state);
  assert.ok(act(state, { type, ...fields }));
  assert.deepEqual(state, before);
}

function originalSave() {
  const sites = Array(49).fill(null);
  sites[24] = 'hub';
  return restore({
    sol: 1, credits: 12, active: 0, flights: [], deliveries: 0, meteors: 0, streak: 0, won: false,
    colonies: [{ sites, people: 4, alloy: 12, water: 8, food: 8, discovered: false }, null, null],
  });
}

test('maps all 441 sites per planet; construction requires a valid deposit and payment', () => {
  for (const w of worlds) {
    assert.equal(w.land.length, 441);
    assert.equal(w.land[24], '.');
  }
  const cam = { ...camera(), zoom: 0 };
  for (let i = 0; i < 441; i++) assert.equal(tileAt(...position(i, cam), cam), i);
  for (let i = 0; i < 49; i++) assert.equal(tileAt(...position(i)), i);
  assert.equal(tileAt(25, 80), -1);
  const state = originalSave(), c = state.colonies[0];
  rejected(state, 'build', { kind: 'mine', tile: 4 });
  rejected(state, 'build', { kind: 'home', tile: 24 });
  rejected(state, 'recycle', { tile: 24 });
  order(state, 'build', { kind: 'port', tile: 3 });
  rejected(state, 'build', { kind: 'park', tile: 5 });
  order(state, 'recycle', { tile: 3 });
  assert.deepEqual(c, originalSave().colonies[0]);
});

test('power cuts halt production, drive departures and can be reversed; fertile soil adds food', () => {
  const state = originalSave(), colony = state.colonies[0];
  order(state, 'build', { kind: 'farm', tile: 15 });
  assert.equal(forecast(colony, worlds[0]).food, 5);
  order(state, 'build', { kind: 'home', tile: 2 });
  const f = forecast(colony, worlds[0]);
  assert.equal(f.problem, 'Power outage');
  assert.equal(f.food, 0);
  order(state, 'next');
  assert.equal(colony.people, 2);
  order(state, 'build', { kind: 'solar', tile: 3 });
  order(state, 'next');
  assert.equal(colony.people, 4);
  assert.equal(colony.food, 13);
  for (let i = 0; i < 12; i++) order(state, 'next');
  assert.equal(colony.water, 0);
  assert.ok(colony.people < 12);
});

test('single-use signals, market prices and meteor windows apply to the correct sol', () => {
  const s = originalSave();
  order(s, 'scan', { tile: 43 });
  assert.equal(s.credits, 20);
  rejected(s, 'scan', { tile: 43 });
  order(s, 'trade', { good: 'alloy', buy: true });
  assert.equal(s.credits, 20 - prices(1, 'alloy').buy);
  assert.equal(s.colonies[0].alloy, 17);
  order(s, 'trade', { good: 'water', buy: false });
  rejected(s, 'trade', { good: 'water', buy: false });
  rejected(s, 'catch');
  while (s.sol < 5) order(s, 'next');
  assert.equal(meteor(s).remaining, 2);
  const alloy = s.colonies[0].alloy;
  order(s, 'catch');
  assert.equal(s.colonies[0].alloy, alloy + 8);
  order(s, 'next');
  rejected(s, 'catch');
  while (s.sol < 11) order(s, 'next');
  assert.equal(meteor(s).good, 'water');
  order(s, 'next');
  assert.equal(meteor(s), null);
});

test('no colonists, incidents or advanced buildings before verified life support and shuttle arrival', () => {
  let s = newGame();
  assert.ok(s.colonies[0].sites.every(k => !k));
  rejected(s, 'build', { kind: 'solar', tile: 3 });
  rejected(s, 'survey');
  order(s, 'depart');
  order(s, 'next');
  s = restore(serialize(s));
  order(s, 'next');
  rejected(s, 'land', { tile: 24 });
  order(s, 'survey');
  rejected(s, 'land', { tile: 9 });
  order(s, 'land', { tile: 24 });
  rejected(s, 'build', { kind: 'port', tile: 2 });
  rejected(s, 'research', { branch: 'energy' });
  rejected(s, 'scan', { tile: 43 });
  for (let i = 0; i < 30; i++) order(s, 'next');
  assert.equal(s.event, null);
  assert.equal(s.credits, 12);
  for (const [i, kind] of foundation(worlds[0]).entries()) {
    rejected(s, 'invite');
    order(s, 'build', { kind, tile: [2, 4, 3, 15, 5][i] });
  }
  rejected(s, 'invite');
  order(s, 'next');
  order(s, 'invite');
  rejected(s, 'invite');
  order(s, 'recycle', { tile: 3 });
  order(s, 'next');
  s = restore(serialize(s));
  order(s, 'next');
  const c = s.colonies[0];
  assert.equal(c.people, 0);
  assert.equal(c.residents.length, 0);
  assert.equal(c.phase, 3);
  order(s, 'build', { kind: 'air', tile: 3 });
  order(s, 'next');
  assert.equal(c.people, 4);
  assert.equal(c.residents.length, 4);
  assert.ok(c.residents.every(person => person.home === 5));
  rejected(s, 'build', { kind: 'lab', tile: 8 });
});

test('all 12 planets can sustain pioneers with only the supplies in a survival lander', () => {
  for (const [i, w] of worlds.entries()) {
    const s = newGame('survival');
    const c = s.colonies[0];
    if (i) {
      s.flights.push({ from: 0, to: i, arrival: 2, probe: true });
      order(s, 'depart');
      order(s, 'next');
      order(s, 'visit', { to: i });
    } else {
      order(s, 'depart');
      order(s, 'next');
      order(s, 'next');
    }
    const local = s.colonies[i];
    order(s, 'survey');
    order(s, 'land', { tile: landingSites(w)[1].tile });
    const build = kind => order(s, 'build', { kind, tile: local.sites.findIndex((b, t) =>
      !b && (kind === 'pump' ? w.land[t] === 'i' : w.land[t] === '.')) });
    for (const kind of foundation(w)) build(kind);
    while (forecast(local, w, s).power < 0) build('solar');
    order(s, 'next');
    order(s, 'invite');
    order(s, 'next');
    order(s, 'next');
    assert.equal(local.people, 4, w.name);
    if (i) assert.equal(c.people, 0);
  }
});

test('a fresh game can settle and sustain all three worlds, including a save mid-flight', () => {
  let s = newGame();
  const build = (kind, tile) => order(s, 'build', { kind, tile });
  const days = count => { for (let i = 0; i < count; i++) order(s, 'next'); };
  const visit = to => order(s, 'visit', { to });
  const launch = (to, good) => order(s, 'launch', { to, good });
  rejected(s, 'launch', { to: 2 });
  const prepare = tiles => {
    order(s, 'survey');
    order(s, 'land', { tile: 24 });
    foundation(worlds[s.active]).forEach((kind, i) => build(kind, tiles[i]));
    days(1);
    order(s, 'invite');
    days(2);
  };
  order(s, 'depart');
  days(2);
  prepare([2, 4, 3, 15, 5]);
  build('mine', 9);
  build('solar', 17);
  order(s, 'scan', { tile: 43 });
  order(s, 'claim', { mission: 0 });
  build('park', 25);
  days(2);
  assert.equal(s.colonies[0].phase, 5);
  build('home', 23);
  build('lab', 11);
  days(3);
  assert.equal(s.colonies[0].phase, 6);
  build('solar', 29);
  build('port', 31);
  days(2);
  launch(2);
  rejected(s, 'launch', { to: 1 });
  rejected(s, 'recycle', { tile: 31 });
  days(1);
  s = restore(JSON.parse(JSON.stringify(serialize(s))));
  rejected(s, 'visit', { to: 2 });
  days(1);
  visit(2);
  assert.equal(s.colonies[2].people, 0);
  prepare([2, 10, 3, 9, 11]);
  order(s, 'scan', { tile: 13 });
  build('solar', 8);
  build('park', 5);
  assert.equal(forecast(s.colonies[2], worlds[2]).alloy, 0);
  visit(0);
  launch(2, 'alloy');
  days(1);
  assert.equal(s.colonies[2].alloy, 10); // extra parts on the ore-free moon
  days(1);
  assert.equal(s.colonies[2].alloy, 16);
  visit(2);
  build('home', 14);
  visit(0);
  launch(1);
  days(2);
  launch(2, 'food');
  visit(1);
  prepare([1, 8, 9, 10, 13]);
  order(s, 'scan', { tile: 20 });
  build('park', 15);
  build('home', 17);
  visit(0);
  launch(1, 'water');
  days(3);
  visit(1);
  assert.equal(s.deliveries, 3);
  assert.equal(s.streak, 2);
  assert.equal(s.won, false);
  days(1);
  assert.equal(s.won, true);
  assert.ok(s.colonies.slice(0, 3).every(c => c.people >= 12 && c.discovered));
  assert.ok(s.colonies.slice(3).every(c => c === null));
  order(s, 'recycle', { tile: 13 });
  days(1);
  assert.equal(s.streak, 0);
  assert.equal(s.won, true);
});
