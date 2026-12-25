import test from 'node:test';
import assert from 'node:assert/strict';
import { initSociety, wellBeing, advanceSociety, scanSignal, societyPanel, societyAction } from './society.js';

const worlds = Array.from({ length: 12 }, (_, i) => ({ name: `Haven ${i}`, type: 'Moon' }));
const buildings = {
  hub: { name: 'Lander', beds: 4 }, home: { name: 'Habitat', beds: 8 },
  farm: { name: 'Dome' }, school: { name: 'School' },
};
function landing(people = 4) {
  const sites = Array(441).fill(null);
  sites[220] = 'hub';
  for (let i = 0; 4 + i * 8 < people; i++) sites[221 + i] = 'home';
  return { people, sites, food: 12, water: 12, alloy: 12, chips: 0, discovered: false };
}
function start(people, mode = 'campaign') {
  const s = {
    seed: 123, active: 0, sol: 1, mode, credits: 20, science: 0, tech: { biology: 0 },
    colonies: [landing(people), ...Array(11).fill(null)],
  };
  initSociety(s);
  return s;
}
function forecast(c) {
  const stats = { power: 2, jobs: 0, health: 0, education: 0, safety: 0, ...c.stats };
  const b = wellBeing(c, stats);
  return { ...stats, morale: 70 + b.morale, growth: 2 + b.growth };
}
function step(s) {
  s.sol++;
  return advanceSociety(s, worlds, buildings, forecast);
}
function panel(s, page) {
  const result = societyPanel(s, typeof page === 'string' ? { id: page } : page, worlds, buildings, forecast);
  for (const r of result.rows) {
    assert.ok(r.title.length < 42 && r.detail.length < 78);
    if (r.action) assert.ok(['open', 'society'].includes(r.action.type));
  }
  return result;
}
function get(s, key, page = 'journal') {
  const action = panel(s, page).rows.find(r => r.action?.key === key)?.action;
  assert.ok(action, `Expected ${key} in ${page}`);
  return action;
}
function accept(s, action) {
  assert.equal(societyAction(s, action, worlds, buildings, forecast), null);
}
function reject(s, action) {
  const before = structuredClone(s);
  assert.equal(typeof societyAction(s, action, worlds, buildings, forecast), 'string');
  assert.deepEqual(s, before);
}

test('landing, growth, emigration and save reload keep stable family and site links', () => {
  const s = start(), c = s.colonies[0];
  s.colonies[11] = landing();
  initSociety(s);
  const ids = c.residents.map(p => p.id);
  assert.equal(new Set([...ids, ...s.colonies[11].residents.map(p => p.id)]).size, 8);
  const child = c.residents[3];
  assert.ok(child.age < 18 && child.work === -1);
  assert.deepEqual(child.parents, ids.slice(0, 2));
  const childPage = panel(s, 'people').rows.find(r => r.action?.page?.person === child.id).action.page;
  const parent = panel(s, childPage).rows.find(r => r.title.startsWith('Parent:')).action.page;
  assert.ok(panel(s, parent).rows.some(r => r.action?.page?.person === child.id));
  c.people = 2;
  initSociety(s);
  assert.deepEqual(c.residents[0].children, []);
  c.people = 12;
  c.sites[221] = 'home';
  c.sites[12] = 'farm';
  c.stats = { jobs: 2 };
  step(s);
  assert.deepEqual(c.residents.slice(0, 2).map(p => p.id), ids.slice(0, 2));
  assert.ok(c.residents.every(p => p.home === 220 || p.home === 221));
  assert.ok(c.residents.some(p => p.job === 'Farmer' && p.work === 12));
  assert.ok(!c.residents.some(p => p.id === child.id));
  const saved = JSON.parse(JSON.stringify(s));
  initSociety(saved);
  assert.deepEqual(saved, s);
});

test('small healthy outposts retain garden balance; jobs and services attract settlers to towns', () => {
  for (let n = 4; n <= 12; n++) {
    const c = start(n).colonies[0];
    for (const gardens of [0, 1, 2]) {
      const b = wellBeing(c, { gardens, jobs: gardens * 2, power: 2 });
      assert.equal(b.morale, 0);
      assert.equal(b.growth, 0);
    }
  }
  const s = start(24, 'creative'), c = s.colonies[0];
  const bare = wellBeing(c, { jobs: 0 }), busy = wellBeing(c, { jobs: 18 });
  assert.ok(bare.morale < busy.morale && bare.employment < busy.employment);
  c.stats = { education: 12, health: 12, safety: 12, jobs: 18 };
  const town = wellBeing(c, c.stats);
  assert.ok(town.safety > bare.safety && town.education > bare.education);
  assert.ok(town.growth > bare.growth && town.morale > busy.morale);
  const p = c.residents[3];
  p.health = 50;
  const age = p.age, education = p.education;
  for (let j = 0; j < 60; j++) step(s);
  assert.equal(p.age, age + 1);
  assert.ok(p.health > 50 && p.education > education);
});

test('requests are optional, charged once, and improve happiness, reputation and immigration', () => {
  const s = start(20), c = s.colonies[0], action = get(s, 'grant', 'people');
  const p = c.residents.find(r => r.id === action.by);
  const original = structuredClone(s);
  s.credits = c.alloy = c.food = c.water = 0;
  reject(s, action);
  const before = wellBeing(original.colonies[0], { jobs: 15 });
  accept(original, action);
  const served = original.colonies[0];
  assert.ok(served.residents.find(r => r.id === action.by).happiness > p.happiness);
  assert.ok(served.reputation > 0 && !served.request);
  reject(original, action);
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 6; j++) step(original);
    accept(original, get(original, 'grant', 'people'));
  }
  assert.ok(wellBeing(served, { jobs: 15 }).growth > before.growth);
});

test('mode cadence, pending save replay and no-cost escape from every incident', () => {
  for (const [mode, first] of [['campaign', 30], ['survival', 8], ['sandbox', 40], ['creative', null]]) {
    const s = start(4, mode);
    while (!s.event && s.sol < 100) step(s);
    assert.equal(s.event?.sol ?? null, first);
  }
  const s = start(4, 'survival'), c = s.colonies[0], kinds = new Set();
  s.credits = c.alloy = c.food = c.water = 0;
  let marketUntil;
  while (s.sol < 65) {
    step(s);
    if (s.sol === marketUntil) assert.equal(s.marketShift, 0);
    if (!s.event) continue;
    kinds.add(s.event.kind);
    const before = JSON.parse(JSON.stringify(s));
    initSociety(s);
    assert.deepEqual(advanceSociety(s, worlds, buildings, forecast), []);
    assert.deepEqual(s, before);
    const [paid, free] = panel(s, 'event').rows.map(r => r.action);
    reject(s, paid);
    reject(s, { ...free, sol: -1 });
    const health = c.residents[0].health;
    accept(s, free);
    assert.equal(s.event, null);
    reject(s, free);
    if (free.key === 'isolate') assert.ok(c.residents[0].health < health);
    if (free.key === 'tariff') {
      assert.equal(s.marketShift, 2);
      marketUntil = s.marketUntil;
    }
  }
  assert.equal(kinds.size, 10);
  assert.ok(marketUntil <= s.sol);
});

test('paid choices debit the incident world; staffed hospitals reduce disease damage', () => {
  const s = start(4, 'survival');
  s.colonies[11] = landing();
  for (const c of s.colonies.filter(Boolean)) {
    c.stats = { health: 18 };
    c.fuel = c.oxygen = c.steel = 10;
  }
  while (s.sol < 60) {
    step(s);
    if (!s.event) continue;
    const c = s.colonies[s.event.world], other = s.colonies[s.event.world === 11 ? 0 : 11];
    const before = structuredClone(other), health = c.residents[0].health;
    const [paid, free] = panel(s, 'event').rows.map(r => r.action);
    if (free.key === 'isolate') {
      accept(s, free);
      assert.equal(c.residents[0].health, health - 12);
    } else accept(s, paid);
    assert.deepEqual(other, before);
  }
});

test('signals, alien life, derelicts, decoded diplomacy and recurring rewards are world-local', () => {
  const s = start(), c = s.colonies[0];
  assert.equal(scanSignal(s, worlds), null);
  assert.equal(s.credits, 28);
  assert.match(s.news, /cheese/i);
  const copy = structuredClone(s);
  assert.ok(scanSignal(s, worlds));
  assert.deepEqual(s, copy);
  const decode = get(s, 'decode'), sell = get(s, 'sell');
  reject(s, decode);
  reject(s, { ...decode, key: 'trade' });
  for (const key of ['adopt', 'grow', 'restore', 'decode', 'garden']) {
    const action = get(s, key);
    accept(s, action);
    reject(s, action);
  }
  reject(s, sell);
  reject(s, { ...decode, key: 'trade' });
  assert.ok(c.residents.some(p => p.id === c.pet.owner));
  const { food, alloy } = c, science = s.science;
  s.sol = 4;
  assert.ok(step(s).length);
  assert.equal(c.chips, 1);
  assert.equal(c.food, food + 4);
  assert.equal(c.alloy, alloy + 2);
  assert.equal(s.science, science + 2);
  c.people = 2;
  initSociety(s);
  assert.ok(c.residents.some(p => p.id === c.pet.owner));
  s.colonies[11] = landing();
  s.active = 11;
  initSociety(s);
  scanSignal(s, worlds);
  assert.match(s.news, /arcade/);
  const link = panel(s, 'journal').rows.find(r => r.action?.page?.world === 0);
  assert.ok(panel(s, link.action.page).rows.some(r => r.title.includes('Moonmint')));
  accept(s, get(s, 'sell'));
  assert.equal(c.discovery.wreck, 'restore');
  assert.equal(s.colonies[11].discovery.wreck, 'sell');
});
