import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceFleet, fleetAction, fleetPanel, initFleet } from './fleet.js';

const worlds = Array.from({ length: 12 }, (_, i) => ({
  name: `World ${i}`, system: `System ${Math.floor(i / 3)}`, tier: Math.floor(i / 3),
}));
const goods = ['alloy', 'water', 'food', 'fuel', 'crystal', 'steel', 'chips', 'machinery',
  'oxygen', 'materials', 'uranium', 'hydrogen', 'silicon', 'iron'];
const forecast = (c, w, s) => {
  assert.equal(s.colonies[worlds.indexOf(w)], c);
  return { power: c.power, beds: c.beds };
};

function colony() {
  return {
    ...Object.fromEntries(goods.map(g => [g, 0])),
    alloy: 100, steel: 20, chips: 10, fuel: 50, water: 80,
    sites: ['port'], power: 0, people: 10, beds: 16,
  };
}

function game(mode = 'campaign') {
  const colonies = worlds.map((_, i) => i < 2 ? colony() : null);
  const s = { sol: 1, active: 0, colonies, credits: 200, mode, news: '' };
  initFleet(s);
  return s;
}

function command(s, op, fields = {}) {
  return fleetAction(s, { type: 'fleet', home: s.ships[0]?.home ?? 0, ship: 1, op, ...fields }, worlds, goods, forecast);
}

function ok(s, op, fields) {
  assert.equal(command(s, op, fields), null);
  assert.ok(s.news);
}

function reject(s, op, fields, message = /./) {
  const before = structuredClone(s);
  assert.match(command(s, op, fields), message);
  assert.deepEqual(s, before);
}

function build(s, hull, ...mods) {
  ok(s, 'build', { home: s.active, hull, mods });
  return s.ships.at(-1);
}

function tick(s) {
  s.sol++;
  return advanceFleet(s, worlds, goods, forecast);
}

function land(s, ship = s.ships[0]) {
  const { arrival } = ship.trip;
  assert.ok(arrival > s.sol);
  while (s.sol + 1 < arrival) tick(s);
  return tick(s);
}

test('initialize old saves without overwriting technology, surveys or ships', () => {
  const s = game();
  assert.deepEqual(s.surveyed, worlds.map((_, i) => i < 3));
  s.surveyed[6] = true;
  s.tech.space = 2;
  build(s, 'explorer');
  const before = structuredClone(s);
  initFleet(s);
  assert.deepEqual(s, before);
});

test('shipyard validates designs, payment, location and power before spending', () => {
  const s = game('survival'), c = s.colonies[0], design = { hull: 'cargo', mods: ['hold', 'armor'] };
  for (const mods of [null, ['foo'], ['armor', 'armor'], ['hold', 'drive', 'armor']]) {
    reject(s, 'build', { ...design, mods });
  }
  reject(s, 'build', { ...design, hull: 'constructor' });
  reject(s, 'build', { ...design, home: 1 });
  reject(s, 'build', { hull: 'mining', mods: ['drill'] });
  c.sites = [];
  reject(s, 'build', design, /shipyard/);
  c.sites.push('port');
  c.power = -1;
  reject(s, 'build', design, /power/);
  c.power = 0;
  s.credits = 33;
  reject(s, 'build', design, /credits/);
  s.credits++;
  ok(s, 'build', design);
  assert.equal(c.alloy, 80);
  assert.equal(s.credits, 0);
  assert.equal(s.ships[0].trip, null);
  assert.deepEqual(s.ships[0].mods, ['hold', 'armor']);
});

test('one-way freight honors capacity, wear, launch fuel and serialized arrival exactly once', () => {
  let s = game('sandbox');
  const ship = build(s, 'cargo', 'hold', 'armor');
  const order = { to: 1, good: 'water' };
  reject(s, 'freight', { ...order, good: 'credits' });
  for (const to of [0, -1, 2, '1', 12]) reject(s, 'freight', { ...order, to });
  ok(s, 'freight', order);
  assert.deepEqual([ship.home, ship.trip.to, ship.trip.departure, ship.trip.arrival], [0, 1, 1, 4]);
  assert.deepEqual([ship.health, s.colonies[0].water, s.colonies[0].fuel], [96, 46, 48]);
  for (const op of ['freight', 'repair', 'upgrade']) reject(s, op, order);
  assert.deepEqual(tick(s), []);
  s = JSON.parse(JSON.stringify(s));
  initFleet(s);
  assert.match(land(s)[0], /34 water/);
  assert.deepEqual(tick(s), []);
  assert.equal(s.colonies[1].water, 114);
  assert.equal(s.deliveries, 1);
  reject(s, 'freight', { home: 0, ...order });
  s.colonies[1].fuel = 2;
  reject(s, 'freight', { to: 0, good: 'fuel' });
  s.colonies[1].fuel++;
  ok(s, 'freight', { to: 0, good: 'fuel' });
  assert.equal(s.colonies[1].fuel, 0);
  land(s);
  assert.equal(s.colonies[0].fuel, 49);
});

test('automatic routes retry missing stock, power and fuel; cancellation preserves loaded cargo', () => {
  const s = game(), [a, b] = s.colonies, ship = build(s, 'cargo', 'recycler');
  const order = { to: 1, good: 'water', returnGood: 'food' };
  reject(s, 'route', { ...order, returnGood: 'water' });
  reject(s, 'route', { ...order, returnGood: 'bogus' });
  ok(s, 'route', order);
  assert.equal(a.fuel, 49);
  assert.match(land(s).join(' '), /Waiting for food/);
  assert.equal(b.fuel, 50);
  assert.deepEqual(tick(s), []);
  b.food = 12;
  b.power = -1;
  assert.match(tick(s)[0], /power/);
  b.power = 0;
  b.fuel = 0;
  assert.match(tick(s)[0], /fuel/);
  b.fuel = 1;
  tick(s);
  assert.equal(ship.trip.good, 'food');
  assert.equal(b.food, 4); // leave two sols of meals for ten residents
  land(s);
  assert.equal(a.food, 8);
  assert.equal(ship.trip.good, 'water');
  ok(s, 'stop');
  reject(s, 'stop');
  land(s);
  assert.equal(b.water, 128);
  assert.equal(s.deliveries, 3);
  assert.equal(ship.home, 1);
  assert.equal(ship.trip, null);
  assert.equal(ship.route, null);
});

test('maintenance pauses a route; paid repair resumes it on the next sol', () => {
  const s = game(), ship = build(s, 'cargo');
  ship.health = 8;
  ok(s, 'route', { to: 1, good: 'water', returnGood: 'alloy' });
  assert.match(land(s).join(' '), /Repair/);
  assert.equal(ship.trip, null);
  reject(s, 'freight', { to: 0, good: 'alloy' });
  s.colonies[1].alloy = 9;
  reject(s, 'repair');
  s.colonies[1].alloy = 20;
  ok(s, 'repair');
  assert.equal(ship.health, 100);
  assert.equal(s.colonies[1].alloy, 10);
  tick(s);
  assert.equal(ship.trip.count, 10);
});

test('upgrade costs and belt rewards, including drill modules, stay separate from deliveries', () => {
  const s = game(), c = s.colonies[0], ship = build(s, 'mining');
  reject(s, 'mine', { to: -1, belt: 'unknown' });
  ok(s, 'upgrade');
  assert.equal(c.steel, 16);
  c.chips = 3;
  reject(s, 'upgrade');
  c.chips++;
  ok(s, 'upgrade');
  reject(s, 'upgrade');
  ok(s, 'mine', { to: -1, belt: 'inner' });
  assert.equal(ship.trip.to, -1);
  assert.equal(c.iron, 0);
  assert.match(land(s)[0], /18 iron/);
  assert.deepEqual([c.silicon, c.iron, ship.home], [6, 18, 0]);
  const hybrid = build(s, 'passenger', 'drill');
  ok(s, 'mine', { ship: hybrid.id, to: -1, belt: 'outer' });
  land(s, hybrid);
  assert.deepEqual([c.crystal, c.uranium, s.deliveries], [3, 1, 0]);
});

test('passengers reserve beds, respect seat and population limits and never count as cargo', () => {
  const s = game(), [a, b] = s.colonies;
  build(s, 'passenger');
  build(s, 'cargo', 'cabin');
  for (const count of [-2, 0, 1.5, 9]) reject(s, 'move', { to: 1, count });
  reject(s, 'move', { to: 1, count: 5, ship: 2 });
  reject(s, 'move', { to: 1, count: 7 }, /beds/);
  ok(s, 'move', { to: 1, count: 5 });
  assert.deepEqual([a.people, b.people], [5, 10]);
  reject(s, 'move', { to: 1, count: 4, ship: 2 }, /behind/);
  reject(s, 'move', { to: 1, count: 2, ship: 2 }, /beds/);
  ok(s, 'move', { to: 1, count: 1, ship: 2 });
  land(s);
  assert.deepEqual([a.people, b.people, s.deliveries], [4, 16, 0]);
});

test('surveys require the matching space tier, reveal on arrival and do not settle', () => {
  const s = game(), ship = build(s, 'explorer', 'drive');
  build(s, 'cargo', 'scanner');
  reject(s, 'survey', { to: 2 });
  for (const to of [3, 6, 9]) {
    reject(s, 'survey', { to }, /Research/);
    s.tech.space++;
    ok(s, 'survey', { to });
    assert.equal(s.surveyed[to], false);
    reject(s, 'survey', { to, ship: 2 }, /progress/);
    assert.match(land(s)[0], /lander/);
    assert.equal(s.surveyed[to], true);
    assert.equal(s.colonies[to], null);
    assert.equal(ship.home, 0);
    reject(s, 'survey', { to });
  }
  ok(s, 'survey', { to: 4, ship: 2 });
  assert.equal(s.ships[1].trip.arrival - s.sol, 3);
  assert.equal(s.deliveries, 0);
});

test('creative unlocks all worlds and covers construction, fuel, repairs and upgrades', () => {
  const s = game('creative'), c = s.colonies[0];
  c.sites = [];
  c.fuel = c.steel = c.alloy = s.credits = 0;
  assert.ok(s.surveyed.every(Boolean));
  build(s, 'mining');
  ok(s, 'upgrade');
  ok(s, 'mine', { to: -1, belt: 'outer' });
  land(s);
  ok(s, 'repair');
  assert.deepEqual([s.credits, c.fuel, c.steel, c.alloy], [0, 0, 0, 0]);
});

test('panel actions build a hybrid, run routes, reopen stale navigation and show reports', () => {
  const s = game(), root = { id: 'fleet' };
  function pick(page, title) {
    const before = structuredClone(s);
    const p = fleetPanel(s, page, worlds, goods);
    assert.deepEqual(s, before);
    assert.ok(p.title.length <= 40 && p.subtitle.length <= 78);
    for (const r of p.rows) {
      assert.ok(r.title.length <= 40 && r.detail.length <= 78);
      if (r.action?.type === 'open') assert.equal(r.action.page.id, 'fleet');
      else if (r.action) assert.equal(r.action.type, 'fleet');
    }
    const match = p.rows.find(r => title.test(r.title));
    assert.ok(match, `${title} in ${p.title}`);
    return match.action;
  }
  function run(action) {
    assert.equal(fleetAction(s, action, worlds, goods, forecast), null);
  }
  const hulls = pick(root, /Design/).page;
  const design = pick(hulls, /Atlas/).page;
  const scanner = pick(design, /Survey/).page;
  run(pick(pick(scanner, /Rock drill/).page, /Build/));
  const ship = pick(root, /Atlas/).page;
  assert.equal(pick(pick(ship, /Survey/).page, /Signal 4/).to, 3);
  assert.equal(pick(pick(ship, /Mine/).page, /Iron/).to, -1);
  const route = pick(ship, /repeating/).page;
  const cargo = pick(route, /World 1/).page;
  const returns = pick(cargo, /water/).page;
  run(pick(returns, /alloy/));
  run(pick(returns, /Stop/));
  land(s);
  assert.equal(pick(cargo, /Send freight/).page.home, 1);
  pick(pick(root, /reports/).page, /Sol/);
  pick({ ...ship, ship: 999 }, /Design/);
});
