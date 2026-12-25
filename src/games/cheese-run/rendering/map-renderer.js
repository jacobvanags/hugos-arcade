import { config } from '../config.js';
import { DECK } from '../../../shared/gamepad.js';
import { mapNodes, mapPaths, mapRegions } from '../data/map-data.js';
import { destinations, mainCount } from '../data/destinations.js';
import { levels } from '../data/levels.js';
import { box, button, contains, disc, label, touch, wedge } from './ui.js';
import { renderPlayer } from './player-renderer.js';
import { hotelScenes, mansionScenes } from './map-scenes.js';

const actions = {
  exit: [15, 13, 94, 42], home: [35, 247, 214, 76],
  auto: [430, 524, 146, 48], play: [594, 519, 182, 56],
};
const modes = Object.keys(config.difficulties);
const modeRect = i => [552 + i * 79, 14, 73, 39];
const worldRect = i => [237 + i * 93, 10, 88, 43];
const colors = ['#ffbe60', '#ffa781', '#9bde77', '#67e1d6', '#c8b1ff', '#ffc28f'];
const shades = ['#985047', '#824244', '#27674f', '#236067', '#49457a', '#664556'];

export function mapAction(x, y) {
  const tab = destinations.findIndex((_, i) => contains(worldRect(i), x, y));
  if (tab !== -1) return tab;
  return Object.keys(actions).find(k => contains(actions[k], x, y));
}

export function hitTestDifficultyButton(x, y) {
  return modes.find((_, i) => contains(modeRect(i), x, y));
}

export function isNodeAccessible(node, unlocked, secrets = [], offset = 0) {
  return node.type === 'secret' ? secrets.includes(offset + node.levelIdx) : node.levelIdx < unlocked;
}

export function isNodeVisible(node, unlocked, secrets = [], offset = 0) {
  return node.type !== 'secret' || isNodeAccessible(node, unlocked, secrets, offset);
}

function island(ctx, region, time, building) {
  const { world, points } = region;
  const color = colors[world];
  ctx.save();
  ctx.lineJoin = 'round';
  const shape = (dy, fill, edge) => {
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      const [nx, ny] = points[(i + 1) % points.length];
      const [px, py] = points[(i + points.length - 1) % points.length];
      if (!i) ctx.moveTo((px + x) / 2, (py + y) / 2 + dy);
      ctx.quadraticCurveTo(x, y + dy, (x + nx) / 2, (y + ny) / 2 + dy);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = edge;
    ctx.stroke();
  };
  shape(8, '#1c192f', '#12152c');
  shape(5, shades[world], '#12152c');
  shape(0, shades[world], color + 'b0');
  ctx.clip();
  const [cx, top] = region.labelPos;
  const floor = Math.max(...points.map(p => p[1])) - 14;
  const x0 = cx - 136;
  for (let i = 0; i < 14; i++) {
    disc(ctx, x0 + (i * 71) % 268, top + (i * 37) % 107, 1 + i % 3, '#fff2c017');
  }
  if (building) {
    ctx.translate(cx, floor);
    const scenes = building === 1 ? mansionScenes : hotelScenes;
    scenes[world](ctx, time);
  } else switch (world) {
    case 0:
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 5; j++) box(ctx, x0 + i * 42, top + j * 25 - 2, 40, 23, 4, '#ffe9990b');
      }
      for (const x of [73, 224]) {
        box(ctx, x - 20, floor - 19, 40, 19, 8, '#e6b078', '#533049');
        box(ctx, x - 28, floor - 18, 56, 5, 2, '#733a44');
        box(ctx, x - 7, floor - 25, 14, 6, 3, '#f49e51');
        for (let i = 0; i < 3; i++) disc(ctx, x + Math.sin(time * 3 + i) * 5, floor - 30 - (time * 10 + i * 8) % 20, 3, '#fff7ce55');
      }
      break;
    case 1:
      for (let i = 0; i < 11; i++) {
        const x = x0 + i * 26, h = 14 + i % 3 * 5;
        box(ctx, x, floor - h, 18, h, 4, ['#e89b52', '#9cdab3', '#c87878'][i % 3]);
        box(ctx, x - 1, floor - h - 2, 20, 5, 2, '#fcd790');
        box(ctx, x + 4, floor - h + 6, 10, 5, 1, '#fff0bd');
      }
      box(ctx, x0, floor, 270, 8, 3, '#542b3f');
      break;
    case 2:
      for (let i = 0; i < 16; i++) {
        const x = x0 + i * 18, y = floor - 6 + Math.cos(i * 2) * 9;
        disc(ctx, x, y + 11, 20, '#164d46');
        disc(ctx, x, y + 8, 17, '#43874d');
        if (i % 3 === 0) {
          for (let j = 0; j < 5; j++) disc(ctx, x + 5 * Math.cos(j * 1.257), y + 5 * Math.sin(j * 1.257), 4, '#ff9f9b');
          disc(ctx, x, y, 4, '#ffeb92');
        }
      }
      break;
    case 3:
      for (const x of [535, 685]) {
        box(ctx, x - 18, floor - 33, 36, 50, 5, '#3c998d', '#164053');
        box(ctx, x - 22, floor - 36, 44, 10, 4, '#82d9ae', '#164053');
        box(ctx, x - 11, floor - 25, 6, 25, 3, '#96e9c885');
      }
      for (let i = 0; i < 24; i++) disc(ctx, x0 + 13 * i, floor + 10 + 3 * Math.sin(time * 3 + i), 13, '#54bfc4');
      break;
    case 4:
      disc(ctx, 467, 331, 17, '#fff1b8');
      disc(ctx, 460, 325, 15, shades[4]);
      for (let i = 0; i < 12; i++) {
        const h = 13 + (i * 19) % 35, x = x0 + i * 24;
        box(ctx, x, floor + 15 - h, 23, h, 2, '#262950');
        for (let j = 1; j < h / 9; j++) box(ctx, x + (j % 2 ? 5 : 13), floor + 11 - j * 9, 5, 6, 1, '#ffcf81');
      }
      break;
    case 5:
      for (let i = 0; i < 8; i++) {
        const x = x0 + i * 36, y = floor - 30 + (i % 3) * 8;
        box(ctx, x, y, 34, 34, 4, '#b36848', '#402f46');
        ctx.strokeStyle = '#e19760';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + 5, y + 5); ctx.lineTo(x + 29, y + 29);
        ctx.moveTo(x + 5, y + 29); ctx.lineTo(x + 29, y + 5);
        ctx.stroke();
      }
  }
  ctx.restore();
  const ly = floor + 24;
  const w = [119, 108, 116, 119, 133, 148][world];
  box(ctx, cx - w / 2, ly - 12, w, 24, 12, '#1c1e35', shades[world]);
  label(ctx, destinations[building].rooms?.[world] ?? region.label, cx, ly, 14, color);
}

function marker(ctx, node, open, selected, t) {
  const { x, y, type, world } = node;
  const ink = '#231c34';
  const color = open ? (type === 'boss' ? '#ff897e' : colors[world]) : '#343049';
  if (selected) {
    disc(ctx, x, y, 24 + Math.sin(t * 4) * 2, '#ffe46b68');
    disc(ctx, x, y, 21, '#fff6ba');
  }
  disc(ctx, x, y + 2, 18, ink);
  disc(ctx, x, y, 15.5, open ? '#fff2cc' : '#74667b');
  disc(ctx, x, y + 1, 14, color);
  if (type === 'boss') {
    ctx.fillStyle = open ? ink : '#eaafb2';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 6); ctx.lineTo(x - 10, y - 6);
    ctx.lineTo(x - 4, y - 2); ctx.lineTo(x, y - 9);
    ctx.lineTo(x + 4, y - 2); ctx.lineTo(x + 10, y - 6);
    ctx.lineTo(x + 8, y + 6); ctx.fill();
    disc(ctx, x, y + 1, 2, color);
  } else if (!open) {
    disc(ctx, x, y - 3, 6, '#c7bbca');
    disc(ctx, x, y - 3, 3.5, color);
    box(ctx, x - 7, y - 2, 14, 10, 3, '#c7bbca');
    disc(ctx, x, y + 2, 1.5, color);
  } else label(ctx, type === 'secret' ? '★' : node.levelIdx + 1, x, y, 15, ink);
}

export function renderWorldMap(ctx, game, t) {
  ctx.save();
  const { unlockedLevels, secretLevelsUnlocked, home, selectedNode, difficulty, building, levelOffset } = game;
  const pointer = game.input.getMouse();
  const selected = mapNodes[selectedNode];
  const visible = n => isNodeVisible(n, unlockedLevels, secretLevelsUnlocked, levelOffset);
  const open = n => isNodeAccessible(n, unlockedLevels, secretLevelsUnlocked, levelOffset);
  const bg = ctx.createLinearGradient(0, 0, 800, 600);
  bg.addColorStop(0, ['#21364c', '#592e54', '#156270'][building]);
  bg.addColorStop(.65, '#222644'); bg.addColorStop(1, '#162139');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 800, 600);
  for (let i = 0; i < 98; i++) {
    const x = i * 113 % 800, y = (i * 197 % 600) + Math.sin(i + t * .5) * 4;
    disc(ctx, x, y, i % 4 ? 1.3 : 2.5, '#c4f9ff35');
  }
  for (const r of mapRegions) island(ctx, r, t, building);
  for (const [a, b] of mapPaths) {
    const start = mapNodes[a], end = mapNodes[b];
    if (!visible(start) || !visible(end)) continue;
    const active = open(start) && open(end);
    ctx.lineWidth = active ? 5 : 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = active ? '#ffe98d' : '#e9edf376';
    ctx.setLineDash(active ? [5, 6] : [2, 7]);
    ctx.lineDashOffset = active ? -t * 10 : 0;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const n of mapNodes) if (visible(n)) marker(ctx, n, open(n), n === selected, t);
  ctx.save();
  ctx.translate(game.mouseMapX, game.mouseMapY - 31 + Math.sin(t * 4) * 2);
  ctx.scale(.9, .9);
  renderPlayer(ctx, { x: 0, y: 0, width: 20, height: 24, alive: true, facing: 1, grounded: true,
    vx: 0, vy: 0, invincibleTimer: 0, animTime: 0, clock: t, weapons: ['pistol'], currentWeaponIdx: 0,
    hat: home.hat, outfit: home.outfit });
  ctx.restore();

  box(ctx, 0, 0, 800, 65, 0, '#16192e');
  button(ctx, actions.exit, DECK ? 'B  Arcade' : touch ? '‹  Arcade' : '‹  Esc', pointer);
  wedge(ctx, 131, 32, .94);
  label(ctx, home.cheese, 150, 33, home.cheese >= 10000 ? 13 : 17, '#ffe68f', 'left');
  destinations.forEach(({ name }, i) => {
    const rect = worldRect(i);
    if (i >= game.openWorldCount) {
      const x = rect[0] + 44;
      box(ctx, ...rect, 13, '#24263d', '#474b69');
      disc(ctx, x - 30, 22, 5, '#c4c7dd');
      disc(ctx, x - 30, 22, 3, '#24263d');
      box(ctx, x - 36, 22, 12, 8, 2, '#c4c7dd');
      label(ctx, name, x + 8, 24, 14, '#d3d5eb');
      label(ctx, `Beat ${destinations[i - 1].name}`, x, 42, 11, '#ffe095');
      return;
    }
    const active = i === building;
    const color = ['#ffda75', '#e3b4ff', '#8ce7dc'][i];
    button(ctx, rect, '', pointer, active ? color : null);
    label(ctx, name, rect[0] + 44, 24, 15, active ? '#231c34' : '#fff6de');
    label(ctx, `${game.routes[i].unlockedLevels - 1} / ${mainCount}`, rect[0] + 44, 42, 12, active ? '#392346' : color);
  });
  if (!touch || DECK) label(ctx, DECK ? 'X' : 'Q/E', 217, 34, 12, '#ffe480');
  if (DECK) label(ctx, 'LB', 529, 34, 14, '#ffe480');
  modes.forEach((k, i) => button(ctx, modeRect(i), config.difficulties[k].label, pointer,
    difficulty === k ? config.difficulties[k].color : null, 13));

  const [hx, hy, hw, hh] = actions.home;
  box(ctx, hx, hy + 5, hw, hh, 20, '#17152b');
  box(ctx, hx, hy, hw, hh, 20, '#693e46', contains(actions.home, pointer.x, pointer.y) ? '#fff6bb' : '#ffc063');
  box(ctx, hx + 14, hy + 13, 48, 50, [24, 24, 5, 5], '#382032', '#ea994e');
  box(ctx, hx + 22, hy + 21, 32, 42, [16, 16, 2, 2], '#bf693a');
  disc(ctx, hx + 38, hy + 34, 9, '#ffde83');
  disc(ctx, hx + 48, hy + 51, 3, '#fff9b3');
  label(ctx, 'Hideout', hx + 77, hy + 29, 22, '#ffeebb', 'left');
  label(ctx, DECK ? 'Y   Visit & shop' : touch ? 'Visit & shop  ›' : 'H   Visit & shop', hx + 78, hy + 53, 14, '#ffd69d', 'left');

  box(ctx, 12, 504, 776, 88, 21, '#16192ef5', '#414463');
  const room = destinations[building].rooms?.[selected.world] ?? config.worlds[selected.world].name;
  label(ctx, `${room}   /   ${selected.type === 'secret' ? 'Secret' : 'Level ' + (selected.levelIdx + 1)}`,
    35, 530, 14, colors[selected.world], 'left');
  label(ctx, levels[levelOffset + selected.levelIdx].name, 34, 560, 25, '#fff5db', 'left');
  button(ctx, actions.auto, `${DECK ? 'RB  ' : touch ? '' : 'F  '}Auto: ${game.autoFire ? 'On' : 'Off'}`, pointer, game.autoFire ? '#9fe7ce' : null, 15);
  button(ctx, actions.play, DECK ? 'A   Play' : touch ? 'Play  ▶' : 'Play   ↵', pointer, '#ffd45f', 22);
  ctx.restore();
}
