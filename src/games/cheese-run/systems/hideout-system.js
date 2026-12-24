import { config } from '../config.js';
import { worldSecrets } from '../data/secret-defs.js';
import {
  shelves, chartSpots, chestReward, stations, contains, backButton,
  stationButton, actionButton, tabButton, itemButton,
} from '../data/shop.js';
import { createPlayer } from './player-system.js';

const has = (list, id) => Array.isArray(list) && list.includes(id);
const multiple = slot => ['furniture', 'maps', 'hints'].includes(slot);

// Only this object goes into the save. Room animation and level pointers are transient.
export function createHome(saved) {
  const home = {
    cheese: Number.isSafeInteger(saved?.cheese) ? Math.max(0, saved.cheese) : 0,
    owned: [], hat: null, outfit: null, pet: null, mod: null, furniture: [], maps: [], hints: [],
    found: chartSpots.map((_, i) => i).filter(i => has(saved?.found, i)),
  };
  for (const { slot, items } of shelves) {
    for (const { id } of items) {
      if (!has(saved?.owned, id)) continue;
      home.owned.push(id);
      if (multiple(slot)) {
        if (has(saved[slot], id)) home[slot].push(id);
      } else if (saved[slot] === id) home[slot] = id;
    }
  }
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
  const active = multiple(slot) ? home[slot].includes(item.id) : home[slot] === item.id;
  const secret = slot === 'hints' && worldSecrets.find(s => s.levelIdx === item.level);
  const solved = secret && has(game.secretLevelsUnlocked, secret.reward.unlocksLevelIdx);
  const short = Math.max(0, item.cost - home.cheese);
  let label = active ? 'Unequip' : 'Equip';
  if (slot === 'furniture') label = active ? 'Store' : 'Place';
  if (slot === 'maps' || slot === 'hints') label = active ? 'Turn off' : 'Turn on';
  if (!owned) label = short ? `Need ${short} more` : `Buy for ${item.cost}`;
  if (solved) label = 'Solved';
  return { owned, active, solved, short, label };
}

function transact(game) {
  const { home, hideout: room } = game;
  const { slot, items } = shelves[room.tab];
  const item = items[room.item];
  const { id } = item;
  const { owned, active, solved, short } = itemStatus(game, slot, item);
  room.messageTime = 2;
  if (solved || (!owned && short)) {
    room.message = solved ? 'You already found this secret!' : `Collect ${short} more cheese on a run.`;
    game.sound('warning');
    return;
  }
  if (!owned) {
    home.cheese -= item.cost;
    home.owned.push(id);
  }
  if (multiple(slot)) {
    if (active) home[slot] = home[slot].filter(v => v !== id);
    else home[slot].push(id);
  } else {
    home[slot] = active ? null : id;
  }
  const verb = slot === 'furniture' ? ['placed', 'stored'] :
    multiple(slot) ? ['on', 'off'] : ['equipped', 'removed'];
  room.message = `${item.name} ${verb[active ? 1 : 0]}!`;
  game.saveProgress();
  game.sound(owned ? 'tap' : 'buy');
}

function browse(game, dx, dy, confirm) {
  const { hideout: room, input } = game;
  const { mouse, tab, item } = room;
  const { items } = shelves[tab];
  const category = shelves.findIndex((_, i) =>
    input.isPressed(`Digit${i + 1}`) || (mouse.clicked && contains(tabButton(i), mouse)));
  const choice = items.findIndex((_, i) => mouse.clicked && contains(itemButton(i, items.length), mouse));
  if (category >= 0 || dy) {
    room.tab = category >= 0 ? category : (tab + dy + shelves.length) % shelves.length;
    room.item = 0;
  } else if (choice >= 0 || dx) {
    room.item = choice >= 0 ? choice : (item + dx + items.length) % items.length;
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
  if (currentLevel.secret || !chartSpots[index] || home.found.includes(index)) return;
  const chart = shelves.find(s => s.slot === 'maps').items.find(m => index >= m.start && index < m.start + 6);
  if (!chart || !home.maps.includes(chart.id)) return;
  const [col, row] = chartSpots[index];
  game.treasure = {
    index, x: (col + 0.5) * config.tileSize, y: row * config.tileSize - 12,
    open: false, elapsed: 0,
  };
}

export function updateTreasure(game, dt) {
  const { treasure, player, home } = game;
  if (!treasure || treasure.index !== game.currentLevelIdx || game.state === 'bonus') return;
  if (treasure.open) {
    treasure.elapsed += dt;
    return;
  }
  if (player.alive && Math.hypot(treasure.x - player.x, treasure.y - player.y) < 28) {
    treasure.open = true;
    home.found.push(treasure.index);
    home.cheese += chestReward;
    game.saveProgress();
    game.sound('pickup');
  }
}

// Read live puzzle state: the marker follows a moving object, then switches to the door.
export function secretHint(game) {
  const s = game.secretState;
  if (!s || s.entered) return null;
  const hint = shelves.find(v => v.slot === 'hints').items.find(i => i.level === game.currentLevelIdx);
  if (!hint || !game.home.hints.includes(hint.id)) return null;
  if (s.doorOpen) return { x: s.doorX, y: s.doorY, text: 'Enter the secret door' };
  const trigger = s.def.trigger;
  const text = trigger.type === 'key' ? `Grab the ${trigger.label}` :
    `Push the ${trigger.objectVisual} ${trigger.pushDir > 0 ? 'right' : 'left'}`;
  return { x: s.triggerX, y: s.triggerY, text };
}
