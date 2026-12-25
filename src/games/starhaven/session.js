import { act, forecast, goods, buildings, siteError, terrain, modes, newGame, restore, serialize } from './colony.js';
import { camera, center, follow, neighbor, zoom } from './landscape.js';
import { controls, speeds } from './interface.js';
import { worldAt } from './planets.js';
import { open } from './panels.js';
import { allowed, foundation } from './phases.js';
import { guiding, suggestedTile } from './guide.js';
import { pipeSites, waterSites } from './industry.js';
import { branches, scienceStatus } from './discovery.js';
import { technology } from './researchView.js';

const wrap = (i, count) => count ? (i + count) % count : 0;

// Keep the simulation clock separate from drawing and from the profile's
// play-time counter. Never accrue catch-up time in a menu or suspended tab.
export function session({ load, save, exit, notify }) {
  const original = load('colony');
  const legacy = !!original?.colonies && !original.phased;
  const settings = load('settings');
  let campaign = settings?.campaign ?? 1;
  function slot(mode, number = campaign) {
    if (mode === 'campaign' && number > 1) return `colony-campaign-${number}`;
    return mode === 'legacy' || (mode === 'campaign' && !legacy) ? 'colony' : `colony-${mode}`;
  }
  const guideKey = () => `guide-${selected}${selected === 'campaign' && campaign > 1 ? `-${campaign}` : ''}`;
  function read(mode) {
    const data = load(slot(mode));
    return data?.colonies ? restore(data) : newGame(mode, Math.floor(Math.random() * 0xffffffff));
  }
  const last = settings?.mode;
  let selected = legacy && (last === 'legacy' || !settings?.expeditions && (!last || last === 'campaign'))
    ? 'legacy' : Object.hasOwn(modes, last) ? last : 'campaign';
  let state = read(selected);
  const ui = controls(state);
  ui.guide = load(guideKey())?.enabled;
  function focusFoundation() {
    if (guiding(state, ui)) { ui.row = 0; return; }
    const c = state.colonies[state.active], w = worldAt(state);
    if (c.phase !== 3) return;
    const list = foundation(w);
    const next = list.findIndex(kind => !c.sites.includes(kind));
    ui.row = forecast(c, w, state).power < 0 ? 0 : next < 0 ? list.length : next;
  }
  focusFoundation();
  ui.legacy = legacy;
  function mainMenu(entry) {
    ui.speed = 0;
    const saves = [];
    // Existing saves stay at their original keys. New campaigns only append.
    for (let number = 1; ; number++) {
      const data = load(slot('campaign', number));
      if (!data?.colonies) break;
      saves.unshift({ number, sol: data.sol, world: state.worlds[data.active].name });
    }
    ui.saves = saves;
    ui.current = selected === 'campaign' ? `Campaign ${campaign}` : selected === 'legacy' ? 'Original campaign' : selected;
    ui.stack = [{ id: 'start', entry, resume: !entry || !!load(slot(selected))?.colonies, previous: ui.row, offset: 0 }];
    ui.row = 0;
  }
  mainMenu(true);
  function store() {
    return save(slot(selected), serialize(state));
  }
  function switchGame(mode, number = campaign, fresh = false) {
    if (mode === selected && number === campaign && !fresh) return close();
    if (!ui.stack[0]?.entry && store() === false) {
      ui.error = 'Could not save this colony. Free some space before switching.';
      return;
    }
    if (fresh) {
      const key = slot(mode, number);
      if (load(key)?.colonies || save(key, serialize(newGame('campaign', Math.floor(Math.random() * 0xffffffff)))) === false) {
        ui.error = 'Could not create a save. Your current colony is safe.';
        return;
      }
    }
    selected = mode;
    campaign = number;
    state = read(mode);
    Object.assign(ui, controls(state), { touch: ui.touch, pad: ui.pad, guide: load(guideKey())?.enabled });
    focusFoundation();
    if (!fresh) store();
    save('settings', { mode, campaign, expeditions: true });
  }
  function cancel() {
    ui.kind = null;
    ui.map = false;
    ui.note = ui.error = '';
  }
  function close() {
    ui.row = ui.stack[0]?.previous ?? ui.row;
    ui.stack.length = 0;
    ui.note = ui.error = '';
  }
  function back() {
    if (ui.stack.at(-1)?.entry || (state.event && !ui.stack.length)) return exit();
    const page = ui.stack.at(-1);
    if (page?.confirm) { page.confirm = false; return; }
    if (ui.stack.length) {
      ui.row = ui.stack.pop().previous;
      ui.note = ui.error = '';
    } else if (ui.map) cancel();
    else if (ui.water !== null || ui.buildList) select({ type: 'tab', tab: 0 });
    else if (ui.tab !== 0) select({ type: 'tab', tab: 0 });
    else exit();
  }
  function water(tile) {
    const c = state.colonies[state.active], w = worldAt(state);
    if (c.phase < 4) return;
    const sources = waterSites(c);
    close();
    cancel();
    ui.tab = ui.row = ui.speed = 0;
    ui.buildList = false;
    ui.water = sources.includes(tile) ? tile :
      sources.find(i => pipeSites(c, w, i).length) ?? sources[0] ?? -1;
    if (ui.water >= 0) {
      ui.tile = ui.water;
      ui.cam = camera();
      center(ui.cam, ui.tile);
    }
  }
  function plan(kind) {
    if (ui.kind === kind && !ui.stack.length) return cancel();
    const w = worldAt(state), c = state.colonies[state.active], b = buildings[kind];
    if (!b || !allowed(c, w, kind, b)) { ui.error = 'Complete the current colony phase first.'; return; }
    if (!(c.phase < 4) && ((kind === 'reclaimer' && c.sites.includes(kind)) || (kind === 'pump' && !w.ice))) return water();
    const error = i => siteError(c, w, kind, i, state);
    const preferred = ui.stack.find(p => p.id === 'site')?.tile;
    if (kind === 'pipeline') {
      if (ui.water === null) water(waterSites(c).find(i => pipeSites(c, w, i).includes(preferred)));
      if (ui.water < 0) { ui.error = 'Build a water source first.'; return; }
      const spots = pipeSites(c, w, ui.water);
      if (!spots.length) { ui.error = 'No open edge. Upgrade the source instead.'; return; }
      const tile = spots.includes(preferred) ? preferred : spots[0];
      if (error(tile)) { ui.error = error(tile); return; }
      ui.kind = kind;
      ui.map = true;
      ui.tile = tile;
      return;
    }
    let tile = preferred ?? (guiding(state, ui) ? suggestedTile(state, w, kind) : c.sites.findIndex((_, i) => !error(i)));
    if (tile < 0) {
      tile = c.sites.findIndex((v, i) => !v && (b.site ? w.land[i] === b.site : '.gd'.includes(w.land[i])));
      ui.error = tile >= 0 ? error(tile) : `No free ${b.site ? terrain[b.site].toLowerCase() : 'building'} sites on ${w.name}.`;
      return;
    }
    if (error(tile)) { ui.error = error(tile); return; }
    close();
    cancel();
    ui.tab = 0;
    ui.kind = kind;
    if (b.makes !== 'water') ui.water = null;
    ui.map = true;
    ui.tile = tile;
    follow(ui.cam, tile);
  }
  function acknowledge(key, persist = true) {
    state.learned ??= {};
    state.learned[key] = true;
    if (key === 'lab' || key === 'science') {
      state.reviewedTech = scienceStatus(state).ready.map(o => o.key);
      if (state.colonies[state.active].sites.includes('lab')) state.learned.lab = true;
    }
    if (persist) store();
  }
  function select(action) {
    if (!action) return;
    const { type, tile } = action;
    const colony = state.colonies[state.active];
    ui.error = ui.note = '';
    if (type === 'exit') return exit();
    if (state.event && !ui.stack.length && type !== 'society' && type !== 'main') return;
    switch (type) {
      case 'tip':
        ui.row = 0;
        if (action.action?.page?.id !== 'research') acknowledge(action.key);
        return select(action.action);
      case 'previewTech': {
        const page = ui.stack.at(-1);
        if (page?.id !== 'research') return;
        ui.row = action.index;
        page.confirm = false;
        return;
      }
      case 'research':
        if (action.level !== undefined && (action.level !== state.tech[action.branch] ||
            ui.stack.at(-1)?.id !== 'research' || ui.row !== action.level * branches.length + branches.indexOf(action.branch))) return;
        break;
      case 'main':
        cancel();
        return mainMenu(false);
      case 'resume': return close();
      case 'newCampaign': return switchGame('campaign', (ui.saves[0]?.number ?? 0) + 1, true);
      case 'loadCampaign':
        if (ui.saves.some(s => s.number === action.number)) return switchGame('campaign', action.number);
        return;
      case 'water': return water(tile);
      case 'buildList':
        cancel();
        ui.water = null;
        ui.buildList = true;
        ui.row = 0;
        return;
      case 'cancel': return cancel();
      case 'close': return close();
      case 'back': return back();
      case 'guide':
      case 'finishGuide':
        if (!colony.phase) return;
        close();
        cancel();
        ui.guide = type === 'guide' && action.enabled;
        ui.water = null;
        ui.buildList = false;
        save(guideKey(), { enabled: ui.guide });
        ui.speed = 0;
        ui.tab = type === 'finishGuide' ? 1 : 0;
        ui.row = ui.tab;
        ui.sector = Math.floor(state.active / 3);
        focusFoundation();
        return;
      case 'inspect':
        ui.map = true;
        follow(ui.cam, ui.tile);
        return;
      case 'open':
        if (ui.stack[0]?.id === 'start' && action.page.id === 'command') close();
        if (action.page.id === 'research' && colony.phase < 5) return;
        ui.stack.push({ ...action.page, previous: ui.row, offset: 0 });
        ui.row = 0;
        if (action.page.id === 'research') {
          const { ready, next } = scienceStatus(state);
          const branch = action.page.branch ?? ready[0]?.branch ?? next?.branch ?? branches[0];
          ui.row = Math.min(2, state.tech[branch]) * branches.length + branches.indexOf(branch);
          acknowledge('science');
        }
        return;
      case 'page': {
        const p = ui.stack.at(-1);
        if (p) p.offset = wrap(p.offset + action.step, ui.pages);
        ui.row = 0;
        return;
      }
      case 'tab':
        if (action.tab === 2 && colony.phase < 4) return;
        if (action.tab === 1 && colony.phase < 5 && !state.active) return;
        cancel();
        ui.water = null;
        ui.buildList = false;
        ui.tab = action.tab;
        ui.row = 0;
        if (action.tab === 2 && goods.includes(action.good)) {
          const index = goods.indexOf(action.good);
          ui.market = Math.floor(index / 3);
          ui.row = (index % 3) * 2;
        }
        return;
      case 'zoom':
        if (colony.phase < 3) return;
        zoom(ui.cam, action.step);
        if (ui.map) follow(ui.cam, ui.tile);
        return;
      case 'center':
        ui.cam = camera();
        ui.tile = colony.base ?? 24;
        follow(ui.cam, ui.tile);
        return;
      case 'mode':
        if (!Object.hasOwn(modes, action.mode) && !(legacy && action.mode === 'legacy')) return;
        return switchGame(action.mode);
      case 'speed':
        if (speeds.includes(action.speed)) ui.speed = action.speed;
        return;
      case 'sector':
        ui.sector = action.number;
        ui.row = 0;
        return;
      case 'market':
        ui.market = wrap(ui.market + action.step, Math.ceil(goods.length / 3));
        ui.row = 0;
        return;
      case 'cargo':
        ui.cargo = action.good;
        return close();
      case 'plan': return plan(action.kind);
      case 'site':
        if (colony.phase < 3) {
          if (colony.phase === 2 && colony.scanned) return select({ type: 'land', tile });
          return;
        }
        if (ui.water >= 0 && ui.water !== null && !ui.kind && pipeSites(colony, worldAt(state), ui.water).includes(tile)) {
          plan('pipeline');
          if (ui.kind) ui.tile = tile;
          return;
        }
        if (ui.kind === 'pipeline' && !pipeSites(colony, worldAt(state), ui.water).includes(tile)) {
          ui.error = 'Pick a blue tile beside the water source.';
          return;
        }
        ui.tile = tile;
        if (ui.kind) return select({ type: 'build', kind: ui.kind, tile });
        if (buildings[colony.sites[tile]]?.makes === 'water' && !(colony.phase < 4)) return water(tile);
        if (worldAt(state).land[tile] === '?' && !colony.discovered) return select({ type: 'scan', tile });
        return select(open('site', { tile }));
    }
    const before = colony.phase, won = state.won;
    // Leave room for news even if the player just keeps playing. Only retire
    // what was visible before advancing, not freshly affordable upgrades.
    const expired = type === 'next' && ui.tip && state.sol - ui.tip.sol >= 4 &&
      ui.menu.some(m => m.type === 'tip' && m.key === ui.tip.key);
    const reviewed = expired && scienceStatus(state).ready.map(o => o.key);
    const error = act(state, action);
    if (error) { ui.error = error; notify('error', state); return; }
    if (expired) {
      acknowledge(ui.tip.key, false);
      if (ui.tip.key === 'lab' || ui.tip.key === 'science') state.reviewedTech = reviewed;
      ui.tip = null;
    }
    if (type === 'research' && ui.stack.at(-1)?.id === 'research') {
      ui.stack.at(-1).confirm = false;
    }
    // Re-arm alerts when spending drops the balance below an unlock cost.
    if (state.reviewedTech?.length) {
      state.reviewedTech = scienceStatus(state).ready.map(o => o.key).filter(k => state.reviewedTech.includes(k));
    }
    if (type === 'build' && ['lab', 'port'].includes(action.kind)) {
      ui.buildList = false;
      ui.row = 0;
    }
    if (before !== colony.phase || ['depart', 'survey', 'invite'].includes(type)) {
      close();
      cancel();
      ui.row = 0;
      ui.speed = 0;
      ui.tab = 0;
      ui.water = null;
      ui.buildList = false;
      ui.tile = colony.base ?? 24;
    }
    if (type === 'next') ui.progress = 0;
    if (type === 'visit') {
      ui.water = null;
      ui.buildList = false;
      ui.tab = 0;
      ui.tile = state.colonies[state.active].base ?? 24;
      ui.cam = camera();
      follow(ui.cam, ui.tile);
      ui.sector = Math.floor(state.active / 3);
    }
    if (state.event || ['visit', 'build', 'recycle', 'scan'].includes(type)) {
      close();
      cancel();
      if (type === 'visit' || state.event) ui.row = 0;
    } else if (action.back) {
      // Return to the fleet or ship, not a stale module or destination picker.
      do { back(); } while (ui.stack.at(-1)?.id === 'fleet' && ui.stack.at(-1).view && ui.stack.at(-1).view !== 'ship');
    }
    if (!state.event && ['build', 'recycle', 'invite', 'visit'].includes(type)) focusFoundation();
    if (ui.water !== null && ['build', 'recycle', 'upgrade'].includes(type)) {
      water(type === 'build' && action.kind !== 'pipeline' ? tile : ui.water);
    }
    if (!state.event && !ui.stack.length && guiding(state, ui)) {
      ui.row = 0;
      if (type === 'next' && !action.auto) ui.speed = 0;
    }
    if (type === 'scan') select(open('journal'));
    if (state.mode === 'campaign' && !won && state.won) {
      ui.speed = 0;
      select(open('goal'));
    }
    if (ui.stack.length) ui.note = state.news;
    store();
    notify(action.auto ? 'auto' : type, state);
  }
  function input(key) {
    ui.pointer = null;
    ui.error = '';
    const modal = ui.stack.length || state.event;
    if (key === 'b') return back();
    const page = ui.stack.at(-1);
    if (page?.id === 'research') {
      const col = ui.row % branches.length, level = Math.floor(ui.row / branches.length);
      const branch = branches[col];
      if (key === 'a') {
        if (!technology(state, branch, level).ready) return;
        if (page.confirm) return select({ type: 'research', branch, level });
        page.confirm = true;
      } else {
        page.confirm = false;
        if (key === 'left' || key === 'right') ui.row = level * branches.length + wrap(col + (key === 'left' ? -1 : 1), branches.length);
        if (key === 'up' || key === 'down') ui.row = wrap(level + (key === 'up' ? -1 : 1), 3) * branches.length + col;
      }
      ui.note = '';
      return;
    }
    if (modal) {
      if (key === 'a') return select(ui.menu[ui.row]);
      if (key === 'lb' || key === 'rb' || (ui.columns === 1 && ['left', 'right'].includes(key))) {
        return select({ type: 'page', step: key === 'lb' || key === 'left' ? -1 : 1 });
      }
      const step = { up: -ui.columns, down: ui.columns, left: -1, right: 1 }[key];
      if (step) ui.row = wrap(ui.row + step, ui.menu.length);
      return;
    }
    if (key === 'start') return select({ type: 'main' });
    if (key === 'rs') {
      if (!ui.map && ui.water === null) select(open('research'));
      return;
    }
    if (ui.water !== null && ['view', 'lt', 'rt', 'x', 'y'].includes(key)) return;
    if (key === 'view') return select({ type: 'speed', speed: speeds[wrap(speeds.indexOf(ui.speed) + 1, speeds.length)] });
    if (key === 'lt' || key === 'rt') return select({ type: 'zoom', step: key === 'lt' ? -1 : 1 });
    if (key === 'x') {
      if (state.colonies[state.active].phase < 3) return;
      if (ui.map) cancel();
      else {
        ui.tab = 0;
        ui.map = true;
        follow(ui.cam, ui.tile);
      }
    } else if (key === 'y') select({ type: 'next' });
    else if (key === 'a') select(ui.map ? { type: 'site', tile: ui.tile } : ui.menu[ui.row]);
    else if (key === 'lb' || key === 'rb' || (!ui.map && ['left', 'right'].includes(key))) {
      const local = state.colonies[state.active];
      const tabs = [0];
      if (state.active || !(local.phase < 5)) tabs.push(1);
      if (!(local.phase < 4)) tabs.push(2);
      const step = key === 'lb' || key === 'left' ? -1 : 1;
      select({ type: 'tab', tab: tabs[wrap(tabs.indexOf(ui.tab) + step, tabs.length)] });
    } else if (ui.kind === 'pipeline') {
      const spots = pipeSites(state.colonies[state.active], worldAt(state), ui.water);
      ui.tile = spots[wrap(spots.indexOf(ui.tile) + (['left', 'up'].includes(key) ? -1 : 1), spots.length)];
    } else if (ui.map) {
      ui.tile = neighbor(ui.tile, key);
      follow(ui.cam, ui.tile);
    } else ui.row = wrap(ui.row + (key === 'up' ? -1 : 1), ui.menu.length);
  }
  function tick(ms) {
    const c = state.colonies[state.active];
    if (!ui.speed || ui.map || ui.stack.length || state.event || (!state.active && c.phase < 3 && !c.eta)) return;
    ui.progress += ms * ui.speed / 8000;
    if (ui.progress >= 1) {
      const rest = ui.progress - 1;
      select({ type: 'next', auto: true });
      ui.progress = rest;
    }
  }
  return { get state() { return state; }, ui, input, select, tick };
}
