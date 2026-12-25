import { config } from '../config.js';
import { worldSecrets } from '../data/secret-defs.js';
import {
  shelves, chartSpots, chestReward, stashReward, stations, contains, backButton,
  pageSize, shopPage, prevPage, nextPage, modLimit, modNames, modSlotButton,
  stationButton, actionButton, tabButton, itemButton,
} from '../data/shop.js';
import { createPlayer } from './player-system.js';

const has = (list, id) => Array.isArray(list) && list.includes(id);
const multiple = slot => ['furniture', 'maps', 'hints'].includes(slot);
const charts = shelves.find(s => s.slot === 'maps').items;
const guides = shelves.find(s => s.slot === 'hints').items;
const cacheIds = [...chartSpots.keys(), ...charts.filter(m => m.spot).map(m => m.id)];

// Only this object goes into the save. Room animation and level pointers are transient.
export function createHome(saved) {
  const home = {
    cheese: Number.isSafeInteger(saved?.cheese) ? Math.max(0, saved.cheese) : 0,
    owned: [], hat: null, outfit: null, pet: null, mods: [], furniture: [], maps: [], hints: [],
    found: cacheIds.filter(id => has(saved?.found, id)),
  };
  for (const { slot, items } of shelves) {
    for (const { id } of items) {
      if (!has(saved?.owned, id)) continue;
      home.owned.push(id);
      if (slot === 'mod') continue;
      if (multiple(slot)) {
        if (has(saved[slot], id)) home[slot].push(id);
      } else if (saved[slot] === id) home[slot] = id;
    }
  }
  // Preserve slot order and accept saves from the single-mod shop.
  const equipped = Array.isArray(saved?.mods) ? saved.mods : [saved?.mod];
  home.mods = [...new Set(equipped)]
    .filter(id => home.owned.includes(id) && Object.hasOwn(modNames, id))
    .slice(0, modLimit);
  return home;
}

export function openHideout(game) {
  game.state = 'hideout';
  game.hideout = {
    time: 0, shop: false, tab: 0, item: 0, station: 2, fire: true,
    x: 530, target: 530, nap: 0, message: '', messageTime: 0, mouse: null,
    mousePlayer: { ...createPlayer(0, 0, ['pistol']), grounded: true },
  };
  game.sound('tap');
}

export function itemStatus(game, slot, item) {
  const { home } = game;
  const owned = home.owned.includes(item.id);
  const active = slot === 'mod' ? home.mods.includes(item.id)
    : multiple(slot) ? home[slot].includes(item.id) : home[slot] === item.id;
  const full = slot === 'mod' && !active && home.mods.length >= modLimit;
  const secret = slot === 'hints' && worldSecrets.find(s => s.levelIdx === item.level);
  const solved = secret && has(game.secretLevelsUnlocked, secret.reward.unlocksLevelIdx);
  const short = Math.max(0, item.cost - home.cheese);
  let label = active ? 'Unequip' : 'Equip';
  if (slot === 'furniture') label = active ? 'Store' : 'Place';
  if (slot === 'maps' || slot === 'hints') label = active ? 'Turn off' : 'Turn on';
  if (!owned) label = short ? `Need ${short} more` : `Buy for ${item.cost}`;
  if (owned && full) label = 'Slots full';
  if (solved) label = 'Solved';
  return { owned, active, solved, short, full, label };
}

function transact(game, index = game.hideout.item) {
  const { home, hideout: room } = game;
  const { slot, items } = shelves[room.tab];
  const item = items[index];
  const { id } = item;
  const { owned, active, solved, short, full } = itemStatus(game, slot, item);
  room.messageTime = 2;
  if (owned && full) {
    room.message = 'Unequip a mod to make room.';
    game.sound('warning');
    return;
  }
  if (solved || (!owned && short)) {
    room.message = solved ? 'You already found this secret!' : `Collect ${short} more cheese on a run.`;
    game.sound('warning');
    return;
  }
  if (!owned) {
    home.cheese -= item.cost;
    home.owned.push(id);
  }
  if (slot === 'mod') {
    if (active) home.mods.splice(home.mods.indexOf(id), 1);
    else if (!full) home.mods.push(id);
  } else if (multiple(slot)) {
    if (active) home[slot] = home[slot].filter(v => v !== id);
    else home[slot].push(id);
  } else {
    home[slot] = active ? null : id;
  }
  const verb = slot === 'furniture' ? ['placed', 'stored'] :
    multiple(slot) ? ['on', 'off'] : ['equipped', 'removed'];
  room.message = full ? `${item.name} purchased. Slots full.` : `${item.name} ${verb[active ? 1 : 0]}!`;
  game.saveProgress();
  game.sound(owned ? 'tap' : 'buy');
}

function browse(game, dx, dy, confirm) {
  const { hideout: room, input, home } = game;
  const { mouse, tab, item } = room;
  const { items, slot } = shelves[tab];
  const view = shopPage(tab, item);
  const pageMove = Number(input.isPressed('PageDown') || (mouse.clicked && contains(nextPage, mouse))) -
    Number(input.isPressed('PageUp') || (mouse.clicked && contains(prevPage, mouse)));
  const category = shelves.findIndex((_, i) =>
    input.isPressed(`Digit${i + 1}`) || (mouse.clicked && contains(tabButton(i), mouse)));
  const choice = view.items.findIndex((_, i) => mouse.clicked && contains(itemButton(i, view.items.length), mouse));
  if (slot === 'mod' && mouse.clicked) {
    const equipped = home.mods.findIndex((_, i) => contains(modSlotButton(i), mouse));
    if (equipped !== -1) {
      transact(game, items.findIndex(item => item.id === home.mods[equipped]));
      return;
    }
  }
  if (category >= 0 || dy) {
    room.tab = category >= 0 ? category : (tab + dy + shelves.length) % shelves.length;
    room.item = 0;
  } else if (pageMove) {
    room.item = ((view.page + pageMove + view.pages) % view.pages) * pageSize;
  } else if (choice >= 0 || dx) {
    room.item = choice >= 0 ? view.start + choice : (item + dx + items.length) % items.length;
  } else if (confirm || (mouse.clicked && contains(actionButton, mouse))) {
    transact(game);
    return;
  } else return;
  room.messageTime = 0;
  game.sound('tap');
}

function visit(game, station, use) {
  const room = game.hideout;
  room.station = station;
  room.target = stations[station].stop;
  room.nap = 0;
  if (use) {
    if (station === 0) {
      room.x = room.target;
      room.nap = 4;
    } else if (station === 1) room.fire = !room.fire;
    else {
      room.shop = true;
      room.x = room.target;
    }
  }
  game.sound('tap');
}

export function updateHideout(game, dt) {
  const { hideout: room, input } = game;
  room.time += dt;
  room.nap = Math.max(0, room.nap - dt);
  room.messageTime = Math.max(0, room.messageTime - dt);
  const mouse = input.getMouse();
  room.mouse = mouse; // Game.init normalizes pointer coordinates to the canvas.
  const pressed = (...keys) => keys.some(key => input.isPressed(key));
  if (pressed('Escape', 'Backspace') || (mouse.clicked && contains(backButton, room.mouse))) {
    if (room.shop) room.shop = false;
    else game.state = 'map';
    room.messageTime = 0;
    game.sound('tap');
    return;
  }
  const dx = Number(pressed('ArrowRight', 'KeyD')) - Number(pressed('ArrowLeft', 'KeyA'));
  const dy = Number(pressed('ArrowDown', 'KeyS', 'KeyE')) - Number(pressed('ArrowUp', 'KeyW', 'KeyQ'));
  const confirm = pressed('Enter', 'Space', 'KeyZ');
  if (room.shop) {
    browse(game, dx, dy, confirm);
    return;
  }
  const hit = stations.findIndex((area, i) => mouse.clicked &&
    (contains(area, room.mouse) || contains(stationButton(i), room.mouse)));
  if (room.nap && (confirm || hit === 0)) {
    room.nap = 0;
    game.sound('tap');
  } else if (hit >= 0 || confirm) visit(game, hit >= 0 ? hit : room.station, true);
  else if (dx) visit(game, (room.station + dx + stations.length) % stations.length, false);
  else if (mouse.clicked && room.mouse.y >= 356 && room.mouse.y < 528) {
    room.nap = 0;
    room.target = Math.max(80, Math.min(720, room.mouse.x));
    room.station = room.target < 268 ? 0 : room.target < 496 ? 1 : 2;
  }
  const distance = room.target - room.x;
  const player = room.mousePlayer;
  player.vx = Math.sign(distance) * 460;
  if (distance) player.facing = Math.sign(distance);
  room.x += Math.sign(distance) * Math.min(Math.abs(distance), 460 * dt);
}

// The chart adds a separate, once-only cache, never a regular pickup or puzzle trigger.
export function setupTreasure(game) {
  const { currentLevelIdx: index, currentLevel, home } = game;
  game.treasure = null;
  game.caches = [];
  if (currentLevel.secret || !chartSpots[index]) return;
  for (const chart of charts) {
    if (!home.maps.includes(chart.id)) continue;
    const applies = chart.spot ? chart.level === index : index >= chart.start && index < chart.start + 6;
    const id = chart.spot ? chart.id : index;
    if (!applies || home.found.includes(id)) continue;
    const [col, row] = chart.spot ?? chartSpots[index];
    game.caches.push({
      index, id, x: (col + 0.5) * config.tileSize, y: row * config.tileSize - 12,
      reward: chart.spot ? stashReward : chestReward, open: false, elapsed: 0,
    });
  }
  game.caches.sort((a, b) => a.x - b.x);
  game.treasure = game.caches[0] ?? null;
}

export function updateTreasure(game, dt) {
  const { caches, player, home } = game;
  if (!caches?.length || game.state === 'bonus') return;
  for (const treasure of caches) {
    if (treasure.open) {
      treasure.elapsed += dt;
      continue;
    }
    if (!player.alive || Math.hypot(treasure.x - player.x, treasure.y - player.y) >= 28) continue;
    treasure.open = true;
    home.found.push(treasure.id);
    home.cheese += treasure.reward;
    game.saveProgress();
    game.sound('pickup');
  }
  game.treasure = caches.find(cache => !cache.open) ?? null;
}

// Read live puzzle state: the marker follows a moving object, then switches to the door.
export function secretHint(game) {
  const hint = guides.find(i => i.level === game.currentLevelIdx);
  const enabled = hint && game.home.hints.includes(hint.id);
  if (enabled && hint.heart) {
    const heart = game.pickups.find(p => p.type === 'heart' && !p.collected);
    return heart ? { x: heart.x, y: heart.y, text: 'Heart', heart: true } : null;
  }
  if (!enabled && game.player?.pet !== 'bat') return null;
  const s = game.secretState;
  if (!s || s.entered) return null;
  if (s.doorOpen) return { x: s.doorX, y: s.doorY, text: 'Enter the secret door' };
  const trigger = s.def.trigger;
  const text = trigger.type === 'key' ? `Grab the ${trigger.label}` :
    `Push the ${trigger.objectVisual} ${trigger.pushDir > 0 ? 'right' : 'left'}`;
  return { x: s.triggerX, y: s.triggerY, text };
}
