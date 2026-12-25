import test from 'node:test';
import assert from 'node:assert/strict';
import { act, forecast, meteor, newGame, prices, restore, serialize, worlds } from './colony.js';
import { camera, position, tileAt } from './landscape.js';

function order(state, type, fields = {}) {
  assert.equal(act(state, { type, ...fields }), null, `${type} on sol ${state.sol}: ${JSON.stringify(fields)}`);
}

function rejected(state, type, fields) {
  const before = structuredClone(state);
  assert.ok(act(state, { type, ...fields }));
  assert.deepEqual(state, before);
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
  const state = newGame(), c = state.colonies[0];
  rejected(state, 'build', { kind: 'mine', tile: 4 });
  rejected(state, 'build', { kind: 'home', tile: 24 });
  rejected(state, 'recycle', { tile: 24 });
  order(state, 'build', { kind: 'port', tile: 3 });
  rejected(state, 'build', { kind: 'park', tile: 5 });
  order(state, 'recycle', { tile: 3 });
  assert.deepEqual(c, newGame().colonies[0]);
});

test('power cuts halt production, drive departures and can be reversed; fertile soil adds food', () => {
  const state = newGame(), colony = state.colonies[0];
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
  const s = newGame();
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

test('a fresh game can settle and sustain all three worlds, including a save mid-flight', () => {
  let s = newGame();
  const build = (kind, tile) => order(s, 'build', { kind, tile });
  const days = count => { for (let i = 0; i < count; i++) order(s, 'next'); };
  const visit = to => order(s, 'visit', { to });
  const launch = (to, good) => order(s, 'launch', { to, good });
  rejected(s, 'launch', { to: 2 });
  build('mine', 9);
  build('solar', 17);
  build('home', 23);
  order(s, 'scan', { tile: 43 });
  days(1);
  build('pump', 22);
  days(1);
  build('farm', 12);
  days(1);
  build('solar', 29);
  days(1);
  order(s, 'catch');
  build('park', 25);
  build('port', 31);
  rejected(s, 'launch', { to: 2 });
  days(2);
  launch(2);
  rejected(s, 'launch', { to: 1 });
  rejected(s, 'recycle', { tile: 31 });
  days(1);
  s = restore(JSON.parse(JSON.stringify(serialize(s))));
  rejected(s, 'visit', { to: 2 });
  days(1);
  visit(2);
  order(s, 'scan', { tile: 13 });
  build('solar', 2);
  build('home', 3);
  build('park', 5);
  assert.equal(forecast(s.colonies[2], worlds[2]).alloy, 0);
  visit(0);
  launch(2, 'alloy');
  days(1);
  assert.equal(s.colonies[2].alloy, 0);
  days(1);
  assert.equal(s.colonies[2].alloy, 6);
  launch(2, 'alloy');
  days(2);
  visit(2);
  build('pump', 10);
  build('solar', 8);
  build('farm', 9);
  visit(0);
  launch(1);
  days(2);
  visit(1);
  order(s, 'scan', { tile: 20 });
  build('mine', 2);
  build('solar', 1);
  build('home', 8);
  days(1);
  visit(0);
  launch(1, 'water');
  days(1);
  visit(1);
  build('park', 9);
  build('farm', 10);
  days(2);
  assert.equal(s.deliveries, 3);
  assert.equal(s.streak, 2);
  assert.equal(s.won, false);
  days(1);
  assert.equal(s.won, true);
  assert.ok(s.colonies.slice(0, 3).every(c => c.people === 12 && c.discovered));
  assert.ok(s.colonies.slice(3).every(c => c === null));
  days(5);
  assert.equal(s.streak, 0);
  assert.equal(s.won, true);
});
