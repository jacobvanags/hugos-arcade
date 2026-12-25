import { circle, line, roundedRect as box } from '../../../shared/canvas-utils.js';
import { ARENA_BOSSES, MODE_NAMES, REGIONS, unlockedRegions, missionFor } from '../data/missions.js';
import { ENEMY_TYPES } from '../data/enemy-defs.js';
import { BRANCHES, SKILLS, canUnlock, missionSkills, startingBonus } from '../data/skills.js';
import { ALL_MAPS } from './map-select.js';

const mint = '#61f3c3', sky = '#66d5ff', gold = '#ffce67', ink = '#081223';
const white = '#eff8ff', muted = '#a8bdd6';
const modeCards = [
  ['story', 46, 169, 446, 152, mint, 'Rescue Pip across 8 regions'],
  ['quick', 508, 169, 446, 152, gold, '10 waves • One final boss'],
  ['classic', 46, 337, 292, 148, sky, '80 waves • Saves & challenges'],
  ['endless', 354, 337, 292, 148, '#c0a2ff', 'Survive a growing swarm'],
  ['arena', 662, 337, 292, 148, '#ff826c', 'Stop all 5 bosses in a row'],
  ['sandbox', 46, 501, 446, 136, '#8ab9ff', 'Free builds • Spawn enemies'],
  ['editor', 508, 501, 446, 136, '#ffabd9', 'Draw, test & save your own maps'],
];
const combos = [
  ['Cryo  +  Mortar', 'Shatter', '#79ddff', 'Shell an ice-marked target for double damage. Cryo can freeze it again.'],
  ['Tesla  +  Water', 'Conduction', '#a6acff', 'Wet targets take 50% more damage. Bolts jump to two more in the water.'],
  ['Venom  +  Plasma', 'Ignition', '#ffbd74', 'Overlap their ranges. Plasma sparks an explosion in a poison cloud.'],
  ['Support  +  Support', 'Network', mint, 'Linked drones share their best boosts. Extra drones add 5% damage each, up to 15%.'],
];

function text(ctx, value, x, y, size, color = white, align = 'left', width, weight = 700) {
  ctx.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.fillText(value, x, y, width || 1000);
}

function paragraph(ctx, value, x, y, width, size = 18, color = muted) {
  ctx.font = `500 ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  let row = '';
  for (const word of value.split(' ')) {
    if (ctx.measureText(`${row} ${word}`).width > width && row) {
      text(ctx, row, x, y, size, color, 'left', width, 500);
      row = '';
      y += size + 6;
    }
    row = row ? `${row} ${word}` : word;
  }
  text(ctx, row, x, y, size, color, 'left', width, 500);
}

const contains = (rect, x, y) => x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
export const deckAction = (gs, x, y) => gs.buttons?.find(b => contains(b, x, y))?.action;

// Register hit areas at draw time so dynamic labels and the input layout
// never drift apart. Only the topmost screen owns the current hit areas.
function button(ctx, gs, action, label, x, y, w, h, color = sky, solid = false) {
  const rect = { action, x, y, w, h };
  gs.buttons.push(rect);
  const hover = contains(rect, gs.mx, gs.my);
  box(ctx, x, y, w, h, 12, solid ? (hover ? white : color) : hover ? color + '38' : color + '14',
    solid || hover ? color : color + '70', hover ? 2 : 1);
  text(ctx, label, x + w / 2, y + h / 2, 17, solid ? ink : color, 'center', w - 18);
  return hover;
}

function space(ctx, t) {
  const skyGlow = ctx.createRadialGradient(520, -160, 30, 480, 60, 780);
  skyGlow.addColorStop(0, '#184568');
  skyGlow.addColorStop(0.65, '#101932');
  skyGlow.addColorStop(1, '#070d1b');
  ctx.fillStyle = skyGlow;
  ctx.fillRect(0, 0, 1000, 700);
  for (let i = 0; i < 155; i++) {
    ctx.fillStyle = i % 5 ? '#d6f8ff58' : '#79b7ffad';
    ctx.fillRect((i * 193 + t * (1 + i % 3)) % 1000, (i ** 2 * 7 + 113) % 700, i % 2 + 1, 1.5);
  }
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(533, 849, 840 + i * 31, 300 + i * 25, -0.28, 0, 2 * Math.PI);
    ctx.strokeStyle = '#87b9ff19';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// Pip, the lost relay bot. Separate housings, visor highlights and antenna.
function pip(ctx, x, y, t, scale = 1) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2.7) * 3);
  ctx.rotate(-0.09);
  ctx.scale(scale, scale);
  line(ctx, 0, -22, 4, -39, '#b2cada', 4);
  circle(ctx, 4, -39, 10, '#53ffcb30');
  circle(ctx, 4, -39, 5, mint);
  box(ctx, -41, -11, 82, 24, 8, '#68acde', ink, 4);
  box(ctx, -32, -26, 64, 53, 16, '#70b0dc', ink, 4);
  box(ctx, -31, -24, 62, 45, 15, '#d6f2ff');
  box(ctx, -26, -16, 52, 32, 12, '#0b233d', '#6496b0', 2);
  box(ctx, -22, -13, 42, 6, 3, '#ffffff15');
  for (const side of [-1, 1]) {
    const h = t % 4.2 < 0.12 ? 2 : 13;
    box(ctx, side * 11 - 3, -h / 2, 6, h, 2, mint);
    circle(ctx, side * 17, 20, 2, '#6391ac');
  }
  line(ctx, -4, 6, 4, 6, mint, 2);
  ctx.restore();
}

function icon(ctx, kind, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  function path(points, fill = false) {
    ctx.beginPath();
    for (const [a, b] of points) ctx.lineTo(a, b);
    if (fill) ctx.fill();
    else ctx.stroke();
  }
  if (kind === 'story') {
    circle(ctx, 0, 0, 25, color + '38', color, 3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 43, 10, -0.45, 0, Math.PI * 2);
    ctx.stroke();
    circle(ctx, -11, -8, 4, color);
    circle(ctx, 28, -28, 4, gold);
  } else if (kind === 'quick') {
    path([[6, -33], [-25, 5], [-4, 5], [-9, 34], [25, -8], [4, -8]], true);
  } else if (kind === 'classic') {
    path([[-17, -11], [0, -17], [17, -11], [14, 6], [0, 18], [-14, 6], [-17, -11]]);
    path([[0, -10], [9, -6], [7, 3], [0, 10]], true);
  } else if (kind === 'endless') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-32, -40, -32, 40, 0, 0);
    ctx.bezierCurveTo(32, -40, 32, 40, 0, 0);
    ctx.stroke();
  } else if (kind === 'arena') {
    path([[-17, -18], [-11, -8], [11, -8], [17, -18], [17, 4], [7, 14], [-7, 14], [-17, 4], [-17, -18]]);
    for (const side of [1, -1]) line(ctx, side * 10, -1, side * 4, 2, color, 4);
    line(ctx, -4, 9, 4, 9, color, 2);
  } else if (kind === 'sandbox') {
    path([[0, -26], [-26, -12], [0, 2], [26, -12], [0, -26]]);
    path([[-26, -12], [-26, 15], [0, 29], [26, 15], [26, -12]]);
    path([[0, 2], [0, 29]]);
  } else {
    path([[-25, 25], [-21, 9], [13, -25], [25, -13], [-9, 21], [-25, 25]]);
    path([[-21, 9], [-9, 21]]);
    path([[6, -18], [18, -6]]);
    path([[0, 25], [28, 25]]);
  }
  ctx.restore();
}

function skillButton(ctx, gs, x, y) {
  const points = gs.tree.points;
  button(ctx, gs, 'skills', points ? `Skill Tree  •  ${points}` : 'Skill Tree', x, y, 158, 50, gold, points > 0);
}

function hub(ctx, gs, t) {
  space(ctx, t);
  button(ctx, gs, 'exit', '‹  Arcade', 46, 53, 125, 52);
  skillButton(ctx, gs, 796, 27);
  button(ctx, gs, 'guide', 'Field guide', 796, 87, 158, 50, mint);
  pip(ctx, 294, 82, t);
  text(ctx, 'ROBOT DEFENSE', 355, 75, 46, white, 'left', 400, 900);
  text(ctx, 'Choose your mission', 357, 115, 19, '#b8dcf1');
  for (const [id, x, y, w, h, color, subtitle] of modeCards) {
    const compact = w < 300;
    const rect = { action: id, x, y, w, h };
    gs.buttons.push(rect);
    const hover = contains(rect, gs.mx, gs.my);
    const gradient = ctx.createLinearGradient(x, y, x + w, y + h);
    gradient.addColorStop(0, color + (hover ? '50' : '28'));
    gradient.addColorStop(1, color + '08');
    box(ctx, x, y + 5, w, h, 20, '#030916');
    box(ctx, x, y, w, h, 20, '#101a30');
    box(ctx, x, y, w, h, 20, gradient, hover ? color : color + '80', hover ? 3 : 1.5);
    const ix = x + (compact ? 47 : 63), iy = y + (compact ? 40 : h / 2);
    circle(ctx, ix, iy, compact ? 27 : 44, ink + '8c', color + '42');
    icon(ctx, id, ix, iy, color);
    const tx = x + (compact ? 22 : 124);
    text(ctx, MODE_NAMES[id], tx, y + (compact ? 89 : h / 2 - 16), compact ? 25 : 29, white);
    text(ctx, subtitle, tx, y + (compact ? 120 : h / 2 + 19), 16, '#c8d9e9', 'left', compact ? 248 : 292, 500);
    text(ctx, '›', x + w - 30, y + (compact ? 39 : h / 2 - 16), 31, color, 'center');
  }
  text(ctx, 'Hold a tower to inspect  •  Open the field guide for tower combos', 500, 668, 15, muted, 'center');
}

// Small circuit emblems share the same strokes at every canvas scale.
function skillIcon(ctx, id, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = ctx.lineJoin = 'round';
  const stroke = (...coords) => {
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  };
  const ring = r => circle(ctx, 0, 0, r, null, color, 2.3);
  switch (id) {
    case 'power':
      stroke(3,-12, -9,2, -1,2, -3,12, 9,-2, 1,-2, 3,-12);
      break;
    case 'range':
      ring(9);
      for (const d of [-1, 1]) { stroke(0,d*6, 0,d*13); stroke(d*6,0, d*13,0); }
      break;
    case 'hunter':
      stroke(-11,-10, -6,-5, 6,-5, 11,-10, 11,4, 5,10, -5,10, -11,4, -11,-10);
      stroke(-6,0,-3,2); stroke(6,0,3,2);
      break;
    case 'finisher':
      for (const dy of [-5, 3]) stroke(-10,dy, 0,dy+8, 10,dy);
      break;
    case 'hull':
    case 'shield':
      stroke(0,-11, 10,-7, 9,3, 5,8, 0,12, -5,8, -9,3, -10,-7, 0,-11);
      if (id === 'hull') { stroke(-4,0, 4,0); stroke(0,-4, 0,4); }
      else stroke(-4,0, -1,3, 5,-4);
      break;
    case 'drag':
      stroke(-8,-11, 8,-11, 8,-7, -8,7, -8,11, 8,11, 8,7, -8,-7, -8,-11);
      break;
    case 'relay':
      ring(10); stroke(0,-6, 0,0, 5,3); stroke(-3,-13,3,-13);
      break;
    case 'funds': ring(12); text(ctx, '$', 0, 1, 18, color, 'center'); break;
    case 'bonus':
      for (const dy of [-5, 1, 7]) stroke(-11,dy, 0,dy+5, 11,dy);
      stroke(-11,-5, 0,-11, 11,-5);
      break;
    case 'rush':
      for (const dx of [-10, 1]) stroke(dx,-9, dx+9,0, dx,9, dx,-9);
      break;
    case 'salvage':
      stroke(-10,-10, -10,4, -5,10, 5,10, 10,4, 10,-10, 4,-10, 4,3, -4,3, -4,-10, -10,-10);
      stroke(-10,-4,-4,-4); stroke(4,-4,10,-4);
      break;
  }
  ctx.restore();
}

function skillTree(ctx, gs, t) {
  space(ctx, t);
  const { tree, selected, confirm } = gs;
  const owns = id => tree.owned.includes(id);
  button(ctx, gs, 'back', '‹  Back', 40, 30, 132, 50);
  text(ctx, 'Skill Tree', 500, 47, 37, white, 'center');
  text(ctx, `${tree.points} skill point${tree.points === 1 ? '' : 's'} available`, 500, 87, 19, gold, 'center');
  if (tree.owned.length) button(ctx, gs, 'resetSkills', confirm ? 'Cancel' : 'Free reset', 820, 30, 140, 50, '#ffaea0');
  else text(ctx, 'Free resets', 952, 55, 16, muted, 'right');

  BRANCHES.forEach(({ name, color, skills }, col) => {
    const cx = 190 + col * 310;
    text(ctx, name.toUpperCase(), cx, 137, 18, color, 'center');
    for (const side of [-1, 1]) {
      line(ctx, cx + side * 77, 137, cx + side * 129, 137, color + '70', 2);
      circle(ctx, cx + side * 129, 137, 3, color);
    }
    const nodes = [[cx, 166, 174], [cx - 75, 293, 139], [cx + 75, 293, 139], [cx, 420, 174]];
    for (const [from, to] of [[0, 1], [0, 2], [1, 3], [2, 3]]) {
      const [x, y] = nodes[from], [end, bottom] = nodes[to];
      const lit = owns(skills[from].id);
      const wire = lit ? color : '#435774';
      const mid = bottom - 19;
      line(ctx, x, y + 87, x, mid, wire, 3);
      line(ctx, x, mid, end, mid, wire, 3);
      line(ctx, end, mid, end, bottom, wire, 3);
      circle(ctx, (x + end) / 2, mid, 4, wire);
    }
    skills.forEach((skill, i) => {
      const [x, y, w] = nodes[i];
      const rect = { action: `skill:${skill.id}`, x: x - w / 2, y, w, h: 89 };
      gs.buttons.push(rect);
      const active = skill === selected && !confirm;
      const hover = contains(rect, gs.mx, gs.my);
      const learned = owns(skill.id), locked = !skill.requires.every(owns);
      const accent = locked ? '#91a6c0' : color;
      if (active) box(ctx, rect.x - 5, y - 5, w + 10, 99, 18, color + '28', color, 2);
      box(ctx, rect.x, y, w, 89, 14, '#0e1a30');
      box(ctx, rect.x, y, w, 89, 14, color + (learned ? '32' : hover || active ? '22' : '06'),
        hover ? white : learned || active ? color : locked ? '#3d506a' : color + 'aa', hover ? 2 : 1.5);
      skillIcon(ctx, skill.id, x, y + 22, accent);
      text(ctx, skill.title, x, y + 49, 17, locked ? muted : white, 'center', w - 10);
      const status = learned ? '✓ Active' : `${skill.cost} pt${skill.cost > 1 ? 's' : ''}`;
      text(ctx, status, x, y + 72, 15, learned ? mint : accent, 'center');
      if (locked) {
        const lx = rect.x + w - 19;
        box(ctx, lx - 4, y + 11, 8, 11, 4, null, accent, 2);
        box(ctx, lx - 6, y + 16, 12, 9, 2, accent);
      }
    });
  });

  const color = confirm ? '#ffaea0' : selected.color;
  box(ctx, 40, 538, 920, 114, 18, '#101f36', color + 'aa', 1.5);
  const missing = selected.requires.filter(id => !owns(id)).map(id => SKILLS.find(s => s.id === id).title);
  const ready = canUnlock(tree, selected);
  const hint = missing.length ? `Unlock ${missing.join(' and ')} first.` :
    owns(selected.id) ? 'Active in new missions.' : 'Earn 1 point for each new Campaign star.';
  text(ctx, confirm ? 'Reset all skills?' : selected.title, 68, 564, 22, color);
  text(ctx, confirm ? `Get all ${tree.total} points back. You keep your stars.` : selected.effect, 68, 595, 18, white, 'left', 600, 500);
  text(ctx, gs.saveError ? 'Could not save. Try again.' : confirm ? 'Saved battles keep their current skills.' : hint,
    68, 625, 16, gs.saveError ? '#ffaea0' : muted);
  if (confirm) button(ctx, gs, 'refund', 'Confirm reset', 696, 565, 238, 60, color, true);
  else if (ready) button(ctx, gs, 'unlock', `Unlock  •  ${selected.cost} pt${selected.cost > 1 ? 's' : ''}`, 696, 565, 238, 60, color, true);
  else {
    const status = owns(selected.id) ? '✓ Unlocked' : missing.length ? 'Locked' : `Need ${selected.cost - tree.points} more`;
    text(ctx, status, 815, 595, 20, owns(selected.id) ? mint : muted, 'center');
  }
  text(ctx, 'Skills apply to new Campaign, Quick Battle, Classic, Endless and Boss Arena runs. Challenges stay unchanged.',
    500, 676, 15, muted, 'center', 920, 500);
}

function campaign(ctx, gs, t) {
  space(ctx, t);
  button(ctx, gs, 'back', '‹  Missions', 44, 33, 144, 50);
  text(ctx, 'Campaign  /  The lost signal', 500, 53, 30, white, 'center');
  const unlocked = unlockedRegions(gs.stars);
  const clears = REGIONS.filter(({ map }) => gs.stars[map] > 0).length;
  text(ctx, `${clears} of 8 rescued`, 500, 85, 16, mint, 'center');
  skillButton(ctx, gs, 794, 33);
  const coords = REGIONS.map((_, i) => [53 + (i < 4 ? i : 7 - i) * 231, i < 4 ? 112 : 268]);
  for (let i = 1; i < coords.length; i++) {
    const [x, y] = coords[i], [px, py] = coords[i - 1];
    line(ctx, px + 100, py + 62, x + 100, y + 62, i < unlocked ? mint : '#354461', 4);
  }
  REGIONS.forEach(({ map }, i) => {
    const [x, y] = coords[i];
    const def = ALL_MAPS.find(m => m.id === map);
    const locked = i >= unlocked;
    const active = i === gs.chapter;
    const color = locked ? '#7790ac' : active ? mint : sky;
    const rect = { x, y, w: 201, h: 123, action: `region:${i}` };
    if (!locked) gs.buttons.push(rect);
    box(ctx, x, y, rect.w, rect.h, 16, active ? '#153b42' : '#111f36',
      active || (!locked && contains(rect, gs.mx, gs.my)) ? color : '#3a506d', active ? 3 : 1.5);
    text(ctx, `REGION 0${i + 1}`, x + 16, y + 24, 13, color);
    text(ctx, def.name, x + 16, y + 59, 21, locked ? muted : white, 'left', 172);
    text(ctx, locked ? 'Locked' : gs.stars[map] ? '★'.repeat(gs.stars[map]) : 'Ready to defend',
      x + 16, y + 94, 16, gs.stars[map] ? gold : color);
  });
  const region = REGIONS[gs.chapter];
  const map = ALL_MAPS.find(m => m.id === region.map);
  const boss = ENEMY_TYPES[region.boss];
  const mission = missionFor('story', map);
  box(ctx, 53, 420, 894, 245, 20, '#112039', '#355677', 1.5);
  pip(ctx, 122, 482, t, 0.92);
  text(ctx, region.title, 187, 463, 26);
  paragraph(ctx, region.brief, 187, 503, 495);
  const bonus = startingBonus(missionSkills(gs.tree.owned));
  text(ctx, `${mission.waves.length} waves  •  $${mission.cash + bonus.cash}  •  ${mission.lives + bonus.lives} lives`, 914, 465, 16, muted, 'right');
  button(ctx, gs, 'launch', 'Defend  ›', 706, 493, 208, 62, mint, true);
  line(ctx, 82, 570, 914, 570, '#345170');
  text(ctx, `BOSS  /  ${boss.name}`, 85, 600, 17, gold);
  text(ctx, boss.hint, 85, 631, 17, white, 'left', 824, 500);
}

function guide(ctx, gs) {
  box(ctx, 51, 38, 898, 624, 22, '#101e35', '#416584', 2);
  text(ctx, 'Field guide', 87, 87, 34);
  button(ctx, gs, 'close', '‹  Back', 774, 62, 138, 50);
  const bosses = gs.guideTab === 'bosses';
  button(ctx, gs, 'combos', 'Tower combos', 86, 136, 405, 51, mint, !bosses);
  button(ctx, gs, 'bosses', 'Boss intel', 507, 136, 405, 51, gold, bosses);
  if (bosses) {
    ARENA_BOSSES.forEach((id, i) => {
      const def = ENEMY_TYPES[id], y = 227 + i * 86;
      text(ctx, def.name, 88, y, 21, gold);
      text(ctx, def.hint, 88, y + 29, 17, white, 'left', 818, 500);
    });
  } else {
    combos.forEach(([pair, name, color, desc], i) => {
      const y = 232 + i * 93;
      text(ctx, pair, 88, y, 21, color);
      text(ctx, name, 913, y, 18, color, 'right');
      text(ctx, desc, 88, y + 30, 18, white, 'left', 820, 500);
    });
    text(ctx, 'Tap a tower, then open ground to build. Tap it again to upgrade.', 500, 611, 17, muted, 'center');
  }
}

function spawner(ctx, gs) {
  const s = gs.spawn;
  box(ctx, 32, 22, 936, 656, 22, '#101e35', '#416584', 2);
  text(ctx, 'Spawn enemies', 62, 64, 29);
  button(ctx, gs, 'close', '‹  Back', 808, 40, 132, 48);
  const enemies = Object.entries(ENEMY_TYPES).filter(([, def]) => !def.internal);
  enemies.forEach(([id, def], i) => {
    const x = 60 + (i % 5) * 177, y = 109 + Math.floor(i / 5) * 59;
    button(ctx, gs, `enemy:${id}`, def.name, x, y, 167, 50, def.isBoss ? gold : sky, s.type === id);
  });
  const def = ENEMY_TYPES[s.type];
  text(ctx, s.error || def.hint || `${def.name}  •  ${def.spawnCount ? `${def.spawnCount} per pack` : `Base health ${def.baseHp}`}`,
    62, 423, 16, s.error ? '#ff9788' : muted, 'left', 864);
  text(ctx, 'Count', 64, 476, 18);
  [1, 3, 5, 10].forEach((n, i) => button(ctx, gs, `count:${n}`, `×${n}`, 150 + i * 80, 451, 70, 50, mint, s.count === n));
  text(ctx, 'Lane', 513, 476, 18);
  gs.paths.forEach((_, i) => button(ctx, gs, `path:${i}`, `${i + 1}`, 582 + i * 80, 451, 70, 50, mint, s.path === i));
  text(ctx, 'Power', 64, 540, 18);
  [1, 10, 25, 50, 80].forEach((level, i) => button(ctx, gs, `level:${level - 1}`, `Wave ${level}`, 150 + i * 132, 515, 122, 50, sky, s.level === level - 1));
  button(ctx, gs, 'clear', 'Clear enemies', 62, 595, 224, 56, '#ffa899');
  button(ctx, gs, 'spawn', `Spawn  ${s.count} × ${def.name}`, 402, 595, 531, 56, gold, true);
}

function pauseMenu(ctx, gs) {
  box(ctx, 219, 132, 562, 436, 22, '#101e35', '#416584', 2);
  text(ctx, 'Paused', 500, 190, 37, white, 'center');
  text(ctx, `${MODE_NAMES[gs.mode]}  /  ${gs.mapDef.name}`, 500, 236, 18, muted, 'center', 480);
  button(ctx, gs, 'close', 'Resume', 265, 275, 470, 64, mint, true);
  button(ctx, gs, 'guide', 'Field guide', 265, 355, 228, 58);
  button(ctx, gs, 'restart', gs.confirm ? 'Confirm restart' : 'Restart', 507, 355, 228, 58, gold);
  const leave = gs.mode === 'classic' ? 'Save & leave' : gs.mode === 'custom' || gs.mode === 'test' ? 'Back to editor' : 'Leave mission';
  button(ctx, gs, 'leave', leave, 265, 432, 470, 60, '#ffaea0');
  text(ctx, gs.mode === 'classic' ? 'Return to map selection' : 'Leaving ends this run.', 500, 530, 16, muted, 'center');
}

function result(ctx, gs) {
  const won = gs.gameResult === 'victory', story = gs.mode === 'story';
  const custom = gs.mode === 'test' || gs.mode === 'custom';
  const color = won ? mint : '#ff9e8a';
  box(ctx, 141, 114, 718, 472, 24, '#101e35', color + '90', 2);
  text(ctx, `${MODE_NAMES[gs.mode]}   /   ${gs.mapDef.name}`, 500, 167, 18, muted, 'center', 625);
  const title = gs.mode === 'test' ? (won ? 'Test cleared' : 'Test ended') :
    won ? story && gs.chapter === REGIONS.length - 1 ? 'Pip rescued!' : 'Mission complete!' : 'Defenses breached';
  text(ctx, title, 500, 221, 42, color, 'center');
  text(ctx, `${gs.currentWave} waves cleared    •    ${gs.enemiesKilled} kills    •    ${gs.bossesKilled} bosses`, 500, 278, 19, white, 'center');
  if (story && won) {
    text(ctx, '★'.repeat(gs.rating), 500, 331, 29, gold, 'center');
    paragraph(ctx, REGIONS[gs.chapter].ending, 212, 377, 576, 18, white);
    if (gs.pointsEarned) text(ctx, `+${gs.pointsEarned} skill point${gs.pointsEarned === 1 ? '' : 's'}  •  Spend in the Skill Tree`, 500, 441, 18, gold, 'center');
  } else {
    const note = gs.mode === 'endless' ? `Best on this map: ${gs.endlessBest} waves` :
      custom ? 'Return to the workshop to change the map or waves.' :
      won ? `${gs.lives} lives left   •   ${gs.towersBuilt} towers built` : 'Try overlapping tower ranges. Check the field guide for combos.';
    text(ctx, note, 500, 369, 18, muted, 'center', 624);
  }
  button(ctx, gs, 'restart', 'Play again', 191, 475, 191, 61, sky);
  button(ctx, gs, 'guide', 'Field guide', 396, 475, 191, 61);
  button(ctx, gs, 'leave', story ? 'Campaign  ›' : custom ? 'Editor  ›' : 'Missions  ›', 601, 475, 208, 61, mint, true);
}

export function renderDeck(ctx, gs) {
  gs.buttons = [];
  ctx.save();
  const t = performance.now() / 1000;
  if (gs.state === 'hub') hub(ctx, gs, t);
  else if (gs.state === 'campaign') campaign(ctx, gs, t);
  else if (gs.state === 'skills') skillTree(ctx, gs, t);
  if (gs.dialog || gs.gameResult) {
    ctx.fillStyle = 'rgba(2, 7, 20, 0.79)';
    ctx.fillRect(0, 0, 1000, 700);
    gs.buttons = [];
    if (gs.dialog === 'guide') guide(ctx, gs);
    else if (gs.dialog === 'spawn') spawner(ctx, gs);
    else if (gs.gameResult) result(ctx, gs);
    else pauseMenu(ctx, gs);
  }
  ctx.restore();
}
