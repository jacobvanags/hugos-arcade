import test from 'node:test';
import assert from 'node:assert/strict';
import { forecast, newGame, serialize, system } from './colony.js';
import { branches, scienceStatus } from './discovery.js';
import { buildings, techs } from './industry.js';
import { draw, target } from './interface.js';
import { panelFor } from './panels.js';
import { technology } from './researchView.js';
import { session } from './session.js';

// Exercise the same canvas hit targets and focus order as the Deck.
const context = new Proxy({
  createRadialGradient: () => ({ addColorStop() {} }),
  measureText: str => ({ width: str.length * 10 }),
}, { get: (o, k) => o[k] ?? (() => {}) });

function settlement() {
  const s = newGame(), c = s.colonies[0];
  Object.assign(c, { phase: 5, people: 12, alloy: 23, oxygen: 20, water: 35, food: 20 });
  Object.assign(c.sites, { 24: 'hub', 17: 'solar', 10: 'solar', 2: 'solar', 9: 'mine', 4: 'pump',
    5: 'home', 23: 'home', 15: 'farm', 25: 'park', 3: 'air' });
  return s;
}

function play(s, guided = false) {
  const slots = { colony: serialize(s), 'guide-campaign': { enabled: guided } };
  function resume() {
    const game = session({
      load: key => slots[key] ?? {}, save: (key, value) => { slots[key] = value; }, notify() {}, exit() {},
    });
    const { ui } = game;
    ui.pad = true;
    function render(...keys) {
      for (const key of [null, ...keys]) {
        if (key) game.input(key);
        draw(context, game.state, ui, 0);
      }
      return ui.menu.find(m => m.type === 'tip');
    }
    render('a');
    return Object.assign(game, { render, resume });
  }
  return resume();
}

test('a powered lab leads into research in both layouts; the first affordable upgrade alerts again', () => {
  for (const guided of [false, true]) {
    const g = play(settlement(), guided);
    if (!guided) g.select({ type: 'buildList' });
    g.select({ type: 'build', kind: 'lab', tile: 11 });
    const first = g.render();
    assert.equal(first.key, 'lab');
    assert.equal(g.ui.buildList, false);
    g.ui.row = g.ui.menu.indexOf(first);
    g.render('a', 'a', 'a');
    assert.equal(g.ui.stack.at(-1).id, 'research');
    assert.equal(g.state.science, 0);
    assert.equal(g.state.tech.engineering, 0);
    const alert = g.render('b', 'y', 'y', 'y');
    assert.equal(g.state.science, 6);
    assert.equal(alert.key, 'science');
    g.select(alert);
    assert.equal(g.ui.stack.at(-1).id, 'research');
    assert.equal(g.state.science, 6);
    assert.equal(g.resume().state.learned.lab, true);
  }
});

test('controller previews all tiers, cancels and confirms exactly once; saves retain the purchase', () => {
  const s = settlement();
  s.science = 60;
  const g = play(s);
  g.render('rs', 'down', 'a', 'a');
  assert.equal(g.ui.row, 5);
  assert.equal(g.state.science, 60);
  g.render('up', 'left', 'a', 'b');
  assert.equal(g.ui.row, 4);
  assert.equal(g.state.science, 60);
  g.render('a', 'a', 'a', 'a');
  assert.equal(g.state.tech.terraform, 1);
  assert.equal(g.state.science, 54);
  const loaded = g.resume();
  assert.equal(loaded.state.tech.terraform, 1);
  assert.equal(loaded.state.science, 54);
  const next = loaded.render();
  assert.equal(next.key, 'science');
  loaded.select(next);
  assert.equal(loaded.ui.row, 9);
  const project = loaded.render('b');
  assert.equal(project.key, 'climate0');
  loaded.select(project);
  assert.equal(loaded.ui.stack.at(-1).id, 'planet');
  assert.equal(loaded.state.colonies[0].terraform ?? 0, 0);
});

test('tapping the science counter and nodes only previews, and a stale buy cannot spend twice', () => {
  const s = settlement();
  s.science = 50;
  s.colonies[0].sites[11] = 'lab';
  const g = play(s);
  const tap = hit => {
    const action = target(g.ui, { x: hit.x + hit.width / 2, y: hit.y + hit.height / 2 });
    g.select(action);
    g.render();
    return action;
  };
  tap(g.ui.targets.find(h => h.action.page?.id === 'research'));
  tap(g.ui.targets.find(h => h.action.index === 1));
  assert.equal(g.state.science, 50);
  const buy = tap(g.ui.targets.find(h => h.action.type === 'research'));
  g.select(buy);
  assert.equal(g.state.tech.biology, 1);
  assert.equal(g.state.science, 44);
  assert.equal(panelFor(g.state, { id: 'site', tile: 11 }).rows[0].action.page.id, 'research');
});

test('preview prerequisites match real blueprints, including shared requirements; science totals all colonies', () => {
  const s = settlement();
  s.colonies[0].sites[11] = 'lab';
  s.colonies[1] = structuredClone(s.colonies[0]);
  const stats = system(s).map((w, i) => s.colonies[i] && forecast(s.colonies[i], w, s));
  assert.equal(scienceStatus(s, stats).rate, 4);
  for (const branch of branches) {
    techs[branch].tiers.forEach(({ cost }, level) => {
      const info = technology(s, branch, level);
      assert.equal(info.cost, cost);
      for (const b of Object.values(buildings).filter(b => b.requires?.[branch] === level + 1)) {
        assert.ok(info.unlocks.some(name => name.startsWith(b.name)));
      }
    });
  }
  assert.ok(technology(s, 'energy', 2).unlocks.some(name => name.endsWith('+ Space 3')));
  s.tech.space = 3;
  assert.ok(!technology(s, 'energy', 2).unlocks.some(name => name.endsWith('+ Space 3')));
});

test('outpost, resource, trade and fleet tips lead to real actions without spending', () => {
  const s = settlement(), c = s.colonies[0];
  c.phase = 4;
  let g = play(s);
  assert.equal(g.render('rs').action.page.id, 'people');
  assert.equal(g.ui.stack.length, 0);
  c.food = 1;
  c.sites[15] = null;
  g = play(s);
  const food = g.render();
  assert.equal(food.key, 'food');
  g.select(food);
  assert.equal(g.ui.kind, 'farm');
  assert.equal(g.state.colonies[0].alloy, c.alloy);
  assert.equal(g.render(), undefined);
  c.alloy = 0;
  g = play(s);
  g.select(g.render());
  assert.equal(g.ui.tab, 2);
  assert.equal(g.render(), undefined);
  assert.equal(g.ui.menu[g.ui.row].good, 'alloy');
  assert.equal(g.state.credits, s.credits);
  c.phase = 6;
  c.alloy = 24;
  Object.assign(c.sites, { 15: 'farm', 16: 'port' });
  g = play(s);
  assert.equal(g.render().action.tab, 1);
  s.colonies[1] = structuredClone(c);
  g = play(s);
  g.select(g.render());
  assert.equal(g.ui.stack.at(-1).view, 'hulls');
  s.ships.push({ home: 0, id: 1 });
  g = play(s);
  g.select(g.render());
  g.render();
  assert.equal(g.ui.menu[g.ui.row].good, 'fuel');
});

test('skip is campaign-local and ignoring a lab alert leaves room for news', () => {
  const s = settlement();
  s.colonies[0].sites[11] = 'lab';
  const g = play(s);
  const skip = g.ui.menu.find(m => m.type === 'tip' && !m.action);
  g.select(skip);
  assert.notEqual(g.resume().render()?.key, 'lab');
  g.select({ type: 'newCampaign' });
  assert.equal(g.state.learned, undefined);
  const ignored = play(s);
  for (let i = 0; i < 9; i++) ignored.render('y');
  assert.equal(ignored.state.learned.lab, true);
  assert.equal(ignored.state.tech.engineering, 0);
});
