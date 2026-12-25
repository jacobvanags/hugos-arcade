import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildings, goods, prices, output, industryForecast, siteError, construct, upgrade, recycle,
  blueprintInfo, upgradeInfo, techs, research, researchPanel,
} from './industry.js';

function setup(sites = {}) {
  const c = {
    ...Object.fromEntries(goods.map(g => [g, 0])),
    sites: Array(441).fill(null), levels: {}, people: 4, alloy: 12,
  };
  c.sites[24] = 'hub';
  Object.assign(c.sites, sites);
  const w = { land: '.'.repeat(441), sun: 5, ore: 3, ice: 4, food: 3 };
  const state = {
    colonies: [c], active: 0, mode: 'campaign', credits: 12, science: 0,
    tech: { engineering: 0, biology: 0, energy: 0, space: 0, terraform: 0 },
  };
  return { c, w, state, forecast: () => industryForecast(c, w, state) };
}

function reject(state, operation, reason) {
  const before = structuredClone(state);
  assert.match(operation(), reason);
  assert.deepEqual(state, before);
}

test('original rates, yields and prices exclude lander supplies, settlers and taxes', () => {
  const old = ['hub', 'mine', 'solar', 'pump', 'farm', 'home', 'park', 'port'];
  assert.deepEqual(Object.keys(buildings).slice(0, 8), old);
  assert.deepEqual(goods.slice(0, 3), ['alloy', 'water', 'food']);
  const { w, forecast } = setup({ 0: 'farm', 1: 'mine', 2: 'pump', 3: 'solar', 4: 'solar', 5: 'home', 6: 'park', 7: 'port' });
  w.land = 'goi' + w.land.slice(3);
  assert.equal(output(w, 'farm', 8), 3);
  const f = forecast();
  assert.equal(f.power, 2);
  assert.equal(f.beds, 12);
  assert.equal(f.gardens, 1);
  assert.equal(f.morale, 0);
  assert.equal(f.income, 0);
  assert.equal(f.science, 0);
  for (const g of goods) assert.equal(f.net[g], ({ alloy: 3, water: 4, food: 5 })[g] ?? 0);
  for (let sol = 1; sol <= 4; sol++) {
    goods.forEach((g, i) => {
      const { buy, sell } = prices(sol, g);
      if (i < 3) assert.equal(buy, [9, 6, 6][i] + (sol + i) % 4);
      assert.ok(sell > 0 && buy - sell === 3);
    });
  }
});

test('every blueprint builds on its terrain, works, upgrades twice and recycles', () => {
  assert.ok(Object.keys(buildings).length > 50);
  const art = Object.keys(buildings).slice(0, 8);
  for (const [kind, b] of Object.entries(buildings)) {
    assert.ok(art.includes(b.art) && b.name && b.text && b.group && Number.isFinite(b.power), kind);
    if (kind === 'hub') continue;
    const { c, w, state, forecast } = setup({ 1: 'solar' });
    w.sun = 100;
    w.land = (b.site ?? 'd') + w.land.slice(1);
    for (const key of Object.keys(techs)) state.tech[key] = 3;
    for (const g of goods) c[g] = 500;
    const before = structuredClone(c);
    assert.ok(b.cost > 0);
    assert.equal(construct(c, w, kind, 0, state), null, kind);
    assert.equal(c.alloy, 500 - b.cost);
    assert.equal(upgrade(c, 0, state), null);
    assert.equal(upgrade(c, 0, state), null);
    assert.equal(c.levels[0], 3);
    const f = forecast();
    assert.ok(f.power >= 0 && f.jobs >= 0, kind);
    if (b.makes) assert.ok(f.net[b.makes] > 0, kind);
    for (const [g, n] of Object.entries(b.inputs ?? {})) assert.equal(f.net[g], -3 * n, kind);
    assert.match(upgradeInfo(c, 0, state), /max/i);
    reject(state, () => upgrade(c, 0, state), /max/i);
    assert.equal(recycle(c, 0, state), null);
    assert.deepEqual(c, before, kind);
  }
});

test('invalid placement, research locks and prices are atomic; creative still respects terrain', () => {
  const { c, w, state } = setup();
  w.land = 'dos?' + w.land.slice(4);
  assert.equal(siteError(c, w, 'lab', 0, state), null);
  assert.equal(siteError(c, w, 'mine', 1, state), null);
  for (const tile of [-1, 0.5, '1', 441, 1, 2, 3, 24]) {
    reject(state, () => construct(c, w, 'home', tile, state), /./);
  }
  for (const kind of ['hub', 'bogus', 'constructor', 'pump']) reject(state, () => construct(c, w, kind, 0, state), /./);
  reject(state, () => recycle(c, 24, state), /recycle/);
  reject(state, () => upgrade(c, 24, state), /upgrade/);
  assert.match(blueprintInfo(state, 'dyson'), /100 alloy.*crystal.*Energy 3.*Space 3/);
  reject(state, () => construct(c, w, 'dyson', 0, state), /Energy 3/);
  state.tech.energy = state.tech.space = 3;
  c.alloy = 100;
  reject(state, () => construct(c, w, 'dyson', 0, state), /materials/);
  state.mode = 'creative';
  c.alloy = state.tech.energy = state.tech.space = 0;
  reject(state, () => construct(c, w, 'dyson', 2, state), /open ground/);
  assert.equal(construct(c, w, 'dyson', 0, state), null);
  reject(state, () => construct(c, w, 'dyson', 5, state), /One/);
  assert.equal(upgrade(c, 0, state), null);
  assert.equal(industryForecast(c, w, state).power, 402);
  assert.equal(recycle(c, 0, state), null);
  for (const g of goods) assert.equal(c[g], 0);
  state.mode = 'sandbox';
  reject(state, () => construct(c, w, 'lab', 0, state), /5 more alloy/);
});

test('sector and row edges never wrap; adjacent infrastructure scales with upgrades', () => {
  const { c, state, forecast } = setup({
    6: 'home', 7: 'road', 42: 'road', 48: 'road', 49: 'home', 50: 'road',
    100: 'rail', 101: 'mine', 150: 'pump', 157: 'pipeline', 200: 'solar', 201: 'solar',
  });
  assert.equal(forecast().beds, 22);
  assert.equal(forecast().net.alloy, 4);
  assert.equal(forecast().net.water, 5);
  for (const tile of [50, 100, 157]) assert.equal(upgrade(c, tile, state), null);
  assert.equal(forecast().beds, 24);
  assert.equal(forecast().net.alloy, 5);
  assert.equal(forecast().net.water, 6);
  c.alloy = 0;
  reject(state, () => upgrade(c, 50, state), /alloy/);
});

test('factories process same-sol raw output in dependency order, regardless of tile order', () => {
  const { w, state, forecast } = setup({
    0: 'foundry', 1: 'assembly', 2: 'refinery', 3: 'smelter', 4: 'fab', 5: 'electrolyzer',
    6: 'iron', 7: 'silicon', 8: 'river', 9: 'solar', 10: 'quantum', 11: 'crystal',
  });
  w.sun = 50;
  const before = structuredClone(state);
  const f = forecast();
  assert.deepEqual(state, before);
  assert.deepEqual(f.net, {
    alloy: 0, water: 2, food: 0, iron: 2, steel: 0, materials: 2, silicon: 2,
    chips: 0, machinery: 1, oxygen: 1, hydrogen: 0, fuel: 2, uranium: 0, crystal: 2,
  });
  assert.equal(f.science, 0); // assembly used the only chips
  state.colonies[0].chips = 1;
  assert.equal(forecast().science, 12);
  assert.equal(forecast().net.crystal, 1);
});

test('limited reserves fund only complete batches across competing plants and generators', () => {
  const { c, forecast } = setup({ 0: 'reactor', 1: 'reactor', 2: 'smelter', 3: 'smelter', 4: 'robotics' });
  c.levels[2] = 3;
  c.uranium = 1;
  c.iron = 5;
  c.materials = 1;
  const f = forecast();
  assert.equal(f.power, 20);
  assert.equal(f.net.uranium, -1);
  assert.equal(f.net.steel, 4);
  assert.equal(f.net.iron, -4);
  assert.equal(f.net.materials, 0);
  assert.equal(f.income, 0);
  for (const g of goods) assert.ok(c[g] + f.net[g] >= 0, g);
  c.uranium = 0;
  assert.equal(forecast().power, -10);
  assert.equal(forecast().net.steel, 0);
});

test('blackouts cancel production and fuel use; powered services report upkeep and benefits', () => {
  const { c, forecast } = setup({
    0: 'generator', 1: 'hospital', 2: 'school', 3: 'lab', 4: 'police',
    5: 'shield', 6: 'cinema', 7: 'mine', 8: 'arcade',
  });
  c.fuel = 1;
  const outage = forecast();
  assert.ok(outage.power < 0);
  assert.ok(Object.values(outage.net).every(n => n === 0));
  for (const key of ['science', 'health', 'safety', 'education', 'morale', 'jobs']) assert.equal(outage[key], 0);
  assert.equal(outage.income, -2);
  c.sites[9] = 'solar';
  const f = forecast();
  assert.equal(f.net.fuel, -1);
  assert.equal(f.health, 18);
  assert.equal(f.education, 6);
  assert.equal(f.safety, 28);
  assert.equal(f.science, 4);
  assert.equal(f.morale, 13);
  assert.equal(f.income, 1);
  assert.ok(f.jobs > 0);
});

test('a starting lab funds research; all five branches advance three times with real effects', () => {
  const { c, w, state, forecast } = setup();
  assert.equal(construct(c, w, 'lab', 0, state), null);
  assert.equal(forecast().science, 2);
  reject(state, () => research(state, 'engineering'), /science/);
  reject(state, () => research(state, 'constructor'), /branch/);
  for (let i = 0; i < 3; i++) state.science += forecast().science;
  Object.assign(c.sites, { 1: 'mine', 2: 'farm', 3: 'solar' });
  const base = forecast();
  const rows = researchPanel(state).rows;
  assert.deepEqual(rows.map(r => r.action.branch), ['engineering', 'biology', 'energy', 'space', 'terraform']);
  for (const { action } of rows) {
    assert.equal(action.type, 'research');
    for (let i = 0; i < 3; i++) {
      const tier = techs[action.branch].tiers[i];
      if (state.science === 0) state.science = tier.cost;
      assert.equal(research(state, action.branch), null);
      assert.equal(state.science, 0);
      assert.equal(state.tech[action.branch], i + 1);
    }
    reject(state, () => research(state, action.branch), /fully/);
  }
  assert.equal(forecast().power, base.power + 3);
  assert.equal(forecast().net.alloy, base.net.alloy + 3);
  assert.equal(forecast().net.food, base.net.food + 3);
});
