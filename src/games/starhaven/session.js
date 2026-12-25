import { act, forecast, goods, buildings, siteError, terrain, modes, newGame, restore, serialize } from './colony.js';
import { camera, follow, neighbor, zoom } from './landscape.js';
import { controls, speeds } from './interface.js';
import { worldAt } from './planets.js';
import { open } from './panels.js';
import { allowed, foundation } from './phases.js';
import { guiding, suggestedTile } from './guide.js';

const wrap = (i, count) => count ? (i + count) % count : 0;

// Keep the simulation clock separate from drawing and from the profile's
// play-time counter. Never accrue catch-up time in a menu or suspended tab.
export function session({ load, save, exit, notify }) {
  const original = load('colony');
  const legacy = !!original?.colonies && !original.phased;
  const settings = load('settings');
  const slot = mode => mode === 'legacy' || (mode === 'campaign' && !legacy) ? 'colony' : `colony-${mode}`;
  function read(mode) {
    const data = load(slot(mode));
    return data?.colonies ? restore(data) : newGame(mode, Math.floor(Math.random() * 0xffffffff));
  }
  const last = settings?.mode;
  let selected = legacy && (last === 'legacy' || !settings?.expeditions && (!last || last === 'campaign'))
    ? 'legacy' : Object.hasOwn(modes, last) ? last : 'campaign';
  let state = read(selected);
  const ui = controls(state);
  ui.guide = load(`guide-${selected}`)?.enabled;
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
  if (selected === 'legacy' && !settings?.expeditions && !state.event) {
    ui.stack.push({ id: 'welcome', offset: 0, previous: 0 });
  }
  function store() {
    save(slot(selected), serialize(state));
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
    if (state.event) return exit();
    if (ui.stack.length) {
      ui.row = ui.stack.pop().previous;
      ui.note = ui.error = '';
    } else if (ui.map) cancel();
    else if (ui.tab !== 0) select({ type: 'tab', tab: 0 });
    else exit();
  }
  function plan(kind) {
    if (ui.kind === kind && !ui.stack.length) return cancel();
    const w = worldAt(state), c = state.colonies[state.active], b = buildings[kind];
    if (!b || !allowed(c, w, kind, b)) { ui.error = 'Complete the current colony phase first.'; return; }
    const error = i => siteError(c, w, kind, i, state);
    const preferred = ui.stack.find(p => p.id === 'site')?.tile;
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
    ui.map = true;
    ui.tile = tile;
    follow(ui.cam, tile);
  }
  function select(action) {
    if (!action) return;
    const { type, tile } = action;
    const colony = state.colonies[state.active];
    ui.error = ui.note = '';
    if (type === 'exit') return exit();
    if (state.event && type !== 'society') return;
    switch (type) {
      case 'cancel': return cancel();
      case 'close': return close();
      case 'back': return back();
      case 'guide':
      case 'finishGuide':
        if (!colony.phase) return;
        close();
        cancel();
        ui.guide = type === 'guide' && action.enabled;
        save(`guide-${selected}`, { enabled: ui.guide });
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
        ui.stack.push({ ...action.page, previous: ui.row, offset: 0 });
        ui.row = 0;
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
        ui.tab = action.tab;
        ui.row = 0;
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
        if (action.mode !== selected) {
          store();
          selected = action.mode;
          state = read(selected);
          Object.assign(ui, controls(state), { touch: ui.touch, pad: ui.pad });
          ui.guide = load(`guide-${selected}`)?.enabled;
          focusFoundation();
          store();
        } else close();
        save('settings', { mode: selected, expeditions: true });
        return;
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
        ui.tile = tile;
        if (ui.kind) return select({ type: 'build', kind: ui.kind, tile });
        if (worldAt(state).land[tile] === '?' && !colony.discovered) return select({ type: 'scan', tile });
        return select(open('site', { tile }));
    }
    const before = colony.phase, won = state.won;
    const error = act(state, action);
    if (error) { ui.error = error; notify('error', state); return; }
    if (before !== colony.phase || ['depart', 'survey', 'invite'].includes(type)) {
      close();
      cancel();
      ui.row = 0;
      ui.speed = 0;
      ui.tab = 0;
      ui.tile = colony.base ?? 24;
    }
    if (type === 'next') ui.progress = 0;
    if (type === 'visit') {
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
    if (modal) {
      if (key === 'a') return select(ui.menu[ui.row]);
      if (key === 'lb' || key === 'rb' || (ui.columns === 1 && ['left', 'right'].includes(key))) {
        return select({ type: 'page', step: key === 'lb' || key === 'left' ? -1 : 1 });
      }
      const step = { up: -ui.columns, down: ui.columns, left: -1, right: 1 }[key];
      if (step) ui.row = wrap(ui.row + step, ui.menu.length);
      return;
    }
    if (key === 'start') return select(open('command'));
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
