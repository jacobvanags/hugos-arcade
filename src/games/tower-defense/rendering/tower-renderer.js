/**
 * Miniature machines: fixed foundations, swivelling turrets, articulated
 * hardpoints. Local +X is the firing direction, as in the simulation.
 */
import { config } from '../config.js';
import { TOWER_TYPES } from '../data/tower-defs.js';
import { roundedRect } from '../../../shared/canvas-utils.js';
import { isHacked } from '../systems/tower-combos.js';

const TAU = Math.PI * 2;
const INK = '#090f20';
const STEEL = '#667997';
const LIGHT = '#deecff';
const MINT = '#63ffbd';
const SIDES = [-1, 1];

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function arc(ctx, x, y, r, color, width, start = 0, end = TAU) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, start, end);
  ctx.stroke();
}

function line(ctx, color, width, ...points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

function plate(ctx, color, ...points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function glow(ctx, x, y, radius, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, `${color}00`);
  disc(ctx, x, y, radius, light);
}

function lens(ctx, x, y, r, color) {
  disc(ctx, x, y, r + 0.85, INK);
  disc(ctx, x, y, r, color);
  disc(ctx, x - r * 0.22, y - r * 0.27, r * 0.51, '#ffffff');
}

function drawLinks(ctx, gs, time) {
  for (const { from, to, relay } of gs.droneLinks || []) {
    if (isHacked(from, gs) || isHacked(to, gs)) continue;
    const selected = gs.selectedTower === from || gs.selectedTower === to;
    const dx = to.x - from.x, dy = to.y - from.y;
    const phase = (time * (relay ? 0.85 : 1.3) + from.col * 0.19) % 1;
    ctx.globalAlpha = selected ? 0.95 : relay ? 0.68 : 0.26;
    if (relay) line(ctx, '#073640', 3.6, from.x, from.y, to.x, to.y);
    line(ctx, relay ? MINT : '#67eade', relay ? 1.6 : 1, from.x, from.y, to.x, to.y);
    disc(ctx, from.x + dx * phase, from.y + dy * phase, relay ? 2 : 1.35, '#defffa');
  }
  ctx.globalAlpha = 1;
}

function drawBase(ctx, art, tower) {
  const { tier, accent, color, time, path, side, deploy } = art;
  const r = tier >= 3 ? 9.3 : 8.4;
  if (tier === 5) glow(ctx, 0, 0, 17 + Math.sin(time * 3), accent);
  disc(ctx, 0, 1.6, r + 0.7, '#030716c9');
  disc(ctx, 0, 0, r, INK);
  arc(ctx, 0, 0, r - 0.7, '#475671', 1.2);
  arc(ctx, 0, 0, r - 0.7, '#a6bfde', 1, 3.25, 5.35);
  // Fixed retaining shoes. Successive upgrades add a striped bus, side
  // fairings, a second deck, travelling capacitors and a split halo.
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    plate(ctx, '#25334d', -3, -6, -2, -r, 2, -r, 3, -6);
    line(ctx, tier ? accent : color, 1.4, -1.8, -r + 0.8, 1.8, -r + 0.8);
    if (tier >= 3) {
      line(ctx, STEEL, 2.2, 4, -6.5, 6.5, -4);
      disc(ctx, 5.2, -5.2, 0.85, side || LIGHT);
    }
    if (tier >= 4) {
      const a = time * 1.45;
      arc(ctx, 0, 0, r + 0.8, accent, 1.25, a, a + (tier === 5 ? 1 : 0.35));
      disc(ctx, Math.cos(a) * (r + 0.8), Math.sin(a) * (r + 0.8), 0.85, '#ffffff');
    }
  }
  if (deploy > 0) arc(ctx, 0, 0, 10 + 9 * (1 - deploy), accent, 2 * deploy);
  if (tower.buffed) arc(ctx, 0, 0, 10, '#70ffc899', 1);
  if (tower.abilityActive) arc(ctx, 0, 0, 11 + Math.sin(time * 6), '#ffe082', 1.6);
  // The three paths fit different kits: swept blades, reinforced pods,
  // or scanning optics. Cross-paths add their own inset enamel.
  ctx.rotate(tower.angle || 0);
  for (const s of SIDES) {
    ctx.save();
    ctx.scale(1, s);
    ctx.translate(0, deploy * 2);
    if (tier >= 2 && path === 0) {
      plate(ctx, accent, -9, 7.8, -4, 3, 6, 4.5, 2, 6);
      line(ctx, LIGHT, 0.8, -7.8, 7.3, -2, 5.6);
    } else if (tier >= 2 && path === 1) {
      roundedRect(ctx, -6, 4.2, 10, 3.8, 1.3, accent, INK, 0.7);
      for (let j = 0; j < 3; j++) line(ctx, INK, 0.9, -4 + j * 2, 5, -5 + j * 2, 7);
    } else if (tier >= 2) {
      line(ctx, STEEL, 2, -5, 3, -6, 6, 5, 6);
      lens(ctx, 5, 6, 1.4, accent);
      arc(ctx, 5, 6, 2.5 + Math.sin(time * 4), accent, 0.7, -0.6, 0.6);
    }
    if (side) line(ctx, side, 1.6, -6, 4.2, -3, 6, 0, 6);
    ctx.restore();
  }
}

function muzzle(ctx, x, y, art, strength = 1) {
  const flash = art.kick * strength;
  if (flash < 0.12) return;
  glow(ctx, x, y, 3 + 5 * flash, art.accent);
  plate(ctx, '#fffadc', x - 1, y - 1.4, x + 8 * flash, y, x - 1, y + 1.4);
}

function drawBallistic(ctx, art, tower) {
  const { color, accent, tier, kick, time } = art;
  const flak = tower.type === 'flak';
  const barrels = (flak ? 2 : 1) + Number(tier >= 2) + Number(tier >= 5);
  const active = (tower.shotCount || 0) % barrels;
  for (let i = 0; i < barrels; i++) {
    const y = (i - (barrels - 1) / 2) * 2.8;
    const x = (flak ? 8 : 9.5) + tier * 0.55 - (active === i ? 2.8 * kick : 0);
    line(ctx, INK, 3.2, 0, y, x, y);
    line(ctx, LIGHT, 1.8, 0, y - 0.4, x, y - 0.4);
    line(ctx, color, 1.9, x - 1.6, y - 1.1, x - 1.6, y + 1.1);
    if (i === active) muzzle(ctx, x, y, art);
  }
  if (flak) {
    roundedRect(ctx, -6, -4.8, 10, 9.6, 2, color, INK);
    // Feed belt advances as each shell is stripped.
    for (let j = 0; j < 4; j++) {
      const y = j * 2.1 - 3.5 + kick;
      line(ctx, '#ffe68e', 1.25, -5, y, -1.5, y);
    }
    line(ctx, INK, 2, 1, -3.8, 1, 3.8);
  } else {
    disc(ctx, -1.6, 0, 5.5, INK);
    disc(ctx, -1.6, 0, 4.6, color);
    arc(ctx, -1.6, 0, 3.8, LIGHT, 1, time * 2, time * 2 + 1.9);
    lens(ctx, -1.6, 0, 2.1, accent);
  }
}

function drawAccelerator(ctx, art, gauss) {
  const { tier, kick, color, accent, time } = art;
  const x = 12 + tier * 0.8 - kick * 3.8;
  plate(ctx, color, -8, 0, -4, -5, 5, -3.5, 5, 3.5, -4, 5);
  line(ctx, INK, 5, -5, 0, x, 0);
  line(ctx, color, 1, 0, 0, x, 0);
  if (gauss) {
    for (let i = 0; i < tier + 3; i++) {
      const cx = 2 + (x - 3) * i / (tier + 3);
      const h = 2.4 + 0.8 * Math.sin(time * 8 - i);
      line(ctx, i % 2 ? LIGHT : accent, 1.35, cx, -h, cx, h);
    }
    lens(ctx, -3.5, 0, 2.4, accent);
  } else {
    for (const s of SIDES) {
      line(ctx, LIGHT, 1.25, 1, s * 2, x, s * 2);
      line(ctx, accent, 1.3, x - 2, s * 2, x, s * 3);
    }
    roundedRect(ctx, -6, -4.6, 8.5, 3.3, 1, INK);
    lens(ctx, 1.6, -3, 1.35, '#ff514a');
  }
  muzzle(ctx, x, 0, art);
}

function drawLauncher(ctx, art, tower) {
  const { tier, color, accent, kick } = art;
  const missile = tower.type === 'missile';
  roundedRect(ctx, -7, -6.3, 13, 12.6, 2, '#273348', INK);
  if (missile) {
    const count = tier >= 3 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const y = (i - (count - 1) / 2) * 4.2;
      const firing = (tower.shotCount || 0) % count === i;
      const x = 6 + tier * 0.45 - (firing ? kick * 4 : 0);
      roundedRect(ctx, -6.5, y - 2.1, 13, 4.2, 1, color, INK, 0.8);
      line(ctx, LIGHT, 2.2, -2, y, x, y);
      plate(ctx, '#ff604c', x - 1, y - 1.7, x + 2.2, y, x - 1, y + 1.7);
      if (firing && kick > 0.1) glow(ctx, -6, y, 8 * kick, '#ffaf4f');
    }
  } else {
    const x = 7.4 + tier * 0.65 - kick * 4;
    const r = 3.1 + tier * 0.32;
    for (const s of SIDES) {
      line(ctx, color, 3, -5, s * 5.2, 4, s * 5.2);
      for (let i = 0; i < 3; i++) disc(ctx, -5 + i * 2.7 + kick, s * 5.2, 1, '#ffc466');
    }
    line(ctx, STEEL, r * 2, -4, 0, x, 0);
    line(ctx, LIGHT, 1.1, -3, -r + 1, x, -r + 1);
    line(ctx, accent, 2.5, -1, -r, -1, r);
    disc(ctx, x, 0, r + 0.9, '#d6b385');
    disc(ctx, x, 0, r, INK);
    disc(ctx, x, 0, 1.2 + kick * 2, '#ff953f');
    muzzle(ctx, x, 0, art, 1.5);
  }
}

// Faceted crystals with a bright spine, used by the cold and beam machines.
function crystal(ctx, x, length, width, color) {
  plate(ctx, color, x - length, 0, x, -width, x + length, 0, x, width);
  plate(ctx, '#ffffffab', x - length, 0, x, -width, x + length, 0, x, -width * 0.24);
  plate(ctx, '#14205266', x, 0, x + length, 0, x, width);
}

function drawElemental(ctx, art, type) {
  const { color, tier, accent, kick, time } = art;
  const x = 8 + tier * 0.55 - kick * 2.5;
  line(ctx, STEEL, 4, -2, 0, x, 0);
  line(ctx, LIGHT, 1, -2, -1, x, -1);
  if (type === 'cryo') {
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      crystal(ctx, 4.5, 2.8 + Math.sin(time * 3) * 0.65 + tier * 0.32, 2, color);
    }
    lens(ctx, 0, 0, 3, '#9efbff');
    crystal(ctx, x, 3.2, 2.3, accent);
  } else if (type === 'venom') {
    for (const s of SIDES) {
      const y = s * 3;
      roundedRect(ctx, -6.8, y - 2.6, 10.5, 5.2, 2.4, '#194439', LIGHT, 0.75);
      roundedRect(ctx, -6, y - 1.9, 8 - 3 * kick, 3.8, 1.8, color);
      disc(ctx, -5 + (time * 3 + s + 1) % 6, y - 0.45, 0.9, '#d5ff95');
      line(ctx, accent, 1.25, 2, y, x, s * 1.6, x + 1, 0);
    }
    lens(ctx, x, 0, 1.4, color);
  } else {
    disc(ctx, -1, 0, 6.5, '#82311b');
    const angle = time * 1.8;
    for (let i = 0; i < 3; i++) {
      const a = angle + i * TAU / 3;
      arc(ctx, -1, 0, 5.2, color, 2.7, a, a + 1.6);
      arc(ctx, -1, 0, 5.9, '#ffe5b4', 0.9, a, a + 1.2);
    }
    for (const s of SIDES) line(ctx, accent, 1.7, 4, s * 3, x, s * (2 + kick));
    lens(ctx, -1, 0, 3, '#ffb54a');
    glow(ctx, x, 0, 5 + 0.9 * Math.sin(time * 6), '#ff9625');
    disc(ctx, x, 0, 2, '#fff4ca');
  }
  muzzle(ctx, x, 0, art);
}

function drawField(ctx, art, tesla) {
  const { time, tier, color, accent, kick } = art;
  const count = (tesla ? 3 : 4) + (tier >= 3 ? 1 : 0) + (tier >= 5 ? 1 : 0);
  const radius = 6.3 + 1.4 * kick;
  arc(ctx, 0, 0, radius, color, 1.2);
  ctx.rotate(time * (tesla ? 0.95 : -1.2));
  for (let i = 0; i < count; i++) {
    ctx.rotate(TAU / count);
    if (tesla) {
      line(ctx, '#e69938', 3, 3, 0, radius, 0);
      line(ctx, '#ffffd9', 1, 1, 0, 4.4, Math.sin(time * 24 + i) * 2, radius, 0);
      lens(ctx, radius, 0, 1.6, accent);
    } else {
      const start = -Math.PI * 0.7 / count;
      arc(ctx, 0, 0, radius, accent, 2.5, start, -start);
      disc(ctx, radius, 0, 0.9, '#ffffff');
    }
  }
  glow(ctx, 0, 0, 7 + 6 * kick, color);
  lens(ctx, 0, 0, 2.6 + kick, color);
  if (!tesla) arc(ctx, 0, 0, 2 + (time * 5) % 6, '#f4dfff95', 0.9);
}

function drawOptics(ctx, art, tower) {
  const { tier, time, color, accent, kick } = art;
  const ramp = (tower._rampBonus || 0) / (tower.maxRamp || 1);
  if (tower.type === 'disruptor') {
    // Parabolic reflector and a telescoping feed.
    arc(ctx, 4, 0, 7, color, 3.2, 1.9, 4.38);
    arc(ctx, 4, 0, 6, LIGHT, 1, 1.9, 4.38);
    line(ctx, STEEL, 1.8, -5, 0, 6, 0);
    lens(ctx, 6, 0, 2, accent);
    for (let i = 0; i < 2; i++) {
      arc(ctx, 3, 0, 5 + ((time * 5 + i * 2.5) % 5), color, 1, -0.5, 0.5);
    }
  } else {
    for (const s of SIDES) {
      const h = 4 + tier * 0.35 + kick;
      plate(ctx, color, -8, s * h, -3, s * 1.5, 8, s * 2.8, 2, s * h);
      line(ctx, LIGHT, 0.9, -6, s * h, 2, s * h, 6, s * 3.4);
      if (tower.type === 'particle') {
        line(ctx, accent, 1.7, -5, s * h, -4 + ramp * 7, s * h);
      }
    }
    if (tower.type === 'particle') {
      crystal(ctx, 0, 7.5, 3 + ramp, accent);
      glow(ctx, 4, 0, 4 + 7 * ramp, color);
    } else {
      lens(ctx, -1, 0, 3.9, color);
      for (let i = 0; i <= Math.floor(tier / 2); i++) {
        const x = 3 + i * 2 + 0.6 * Math.sin(time * 5 + i);
        line(ctx, accent, 1.4, x, -2.8, x, 2.8);
      }
    }
    lens(ctx, 8, 0, 1.7 + kick, color);
  }
}

function drawDrone(ctx, art, linked) {
  const { time, tier, color, accent } = art;
  ctx.translate(0, Math.sin(time * 3) * 0.85);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    line(ctx, STEEL, 2, 1, 1, 5, 5);
    const a = time * 11 * (i % 2 ? 1 : -1);
    disc(ctx, 5, 5, 2.6, INK);
    arc(ctx, 5, 5, 2.2, accent, 1, a, a + 4.3);
    line(ctx, LIGHT, 1, 5 - 1.8 * Math.cos(a), 5 - 1.8 * Math.sin(a),
      5 + 1.8 * Math.cos(a), 5 + 1.8 * Math.sin(a));
  }
  plate(ctx, color, -6, 0, 0, -6, 6, 0, 0, 6);
  plate(ctx, '#126e61', -5, 0, 0, 2.5, 5, 0, 0, 5);
  lens(ctx, 0, 0, 2.4 + tier * 0.17, linked ? '#e7fff0' : accent);
  if (linked) arc(ctx, 0, 0, 4 + (time * 5) % 5, MINT, 0.8);
}

function drawQuarry(ctx, art) {
  const { time, tier, color, accent } = art;
  for (const s of SIDES) {
    roundedRect(ctx, -6, s * 5 - 1.65, 12, 3.3, 1, '#b87525', INK);
    for (let i = 0; i < 4; i++) {
      const x = -5 + ((i * 3 + time * 4) % 11);
      line(ctx, '#ffe8ae', 1, x, s * 4, x - 1, s * 6);
    }
  }
  ctx.rotate(time * 1.9);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 6);
    plate(ctx, color, 2, -3, 6.5, -2, 4, 2, 1, 2);
    line(ctx, LIGHT, 0.8, 3, -2.7, 6.5, -2);
  }
  lens(ctx, 0, 0, 2.4 + tier * 0.22, accent);
  crystal(ctx, 0, 2.7, 1.9, '#ffde67');
}

function drawHack(ctx, tower, time) {
  const x = tower.x, y = tower.y;
  const scan = (time * 19) % 16;
  disc(ctx, x, y, 10, '#38081ee6');
  arc(ctx, x, y, 9, '#ff426f', 1.6, time * 4, time * 4 + 4.8);
  for (const s of SIDES) {
    line(ctx, '#ffe0e6', 2.2, x - 4, y - s * 4, x + 4, y + s * 4);
  }
  line(ctx, '#ff326c', 1.7, x - 9, y - 8 + scan, x + 10, y - 8 + scan);
  const cy = y < config.gridOffsetY + 26 ? y + 15 : y - 15;
  roundedRect(ctx, x - 10, cy - 6, 20, 12, 3, '#660f30', '#ff6288', 1);
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff5f5';
  ctx.fillText(`${Math.ceil(tower.hackedUntil - time)}s`, x, cy + 0.5);
}

// Use the same model for the shop, placement ghost and selected tower.
// Keep range circles, network links and combat effects on the field only.
const stock = Object.fromEntries(Object.entries(TOWER_TYPES).map(([type, def]) =>
  [type, { type, size: def.size, color: def.color, upgrades: [0, 0, 0], angle: -.72 }]));

export function drawTowerPreview(ctx, type, x, y, scale, time, tower = stock[type]) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawModel(ctx, tower, time, false, true);
  ctx.restore();
}

function drawModel(ctx, t, time, offline, preview = false) {
  const tier = Math.max(...t.upgrades);
  const path = t.upgrades.indexOf(tier);
  const sub = t.upgrades.findIndex((n, i) => n > 0 && i !== path);
  const colors = TOWER_TYPES[t.type]?.pathAccentColors || [];
  const color = t.visual?.variedColor || t.color;
  const kickTime = Math.min(0.26, (t.effectiveFireRate || t.fireRate) * 0.8);
  const art = {
    tier, path, color, accent: tier ? colors[path] || color : color, side: colors[sub],
    kick: !preview && !offline && t.lastShotAt != null && kickTime > 0 ?
      Math.max(0, 1 - (time - t.lastShotAt) / kickTime) : 0,
    deploy: preview || t.upgradedAt == null ? 0 : Math.max(0, 1 - (time - t.upgradedAt) / 0.42),
    time: (offline ? 0 : time) + (t.visual?.panelAngle || 0),
  };
  drawBase(ctx, art, t);
  const scale = 0.94 + ((t.visual?.displaySize || t.size) - 16) * 0.018;
  ctx.scale(scale, scale);
  switch (t.type) {
    case 'blaster': case 'flak': drawBallistic(ctx, art, t); break;
    case 'railgun': case 'gauss': drawAccelerator(ctx, art, t.type === 'gauss'); break;
    case 'missile': case 'mortar': drawLauncher(ctx, art, t); break;
    case 'cryo': case 'venom': case 'plasma': drawElemental(ctx, art, t.type); break;
    case 'tesla': case 'pulse': drawField(ctx, art, t.type === 'tesla'); break;
    case 'disruptor': case 'laser': case 'particle': drawOptics(ctx, art, t); break;
    case 'support': drawDrone(ctx, art, t.networkSize > 1); break;
    case 'quarry': drawQuarry(ctx, art); break;
    default: lens(ctx, 0, 0, 5, color);
  }
}

export function renderTowers(ctx, gs) {
  const time = gs.gameTime ?? 0;
  ctx.save();
  ctx.lineJoin = 'round';
  drawLinks(ctx, gs, time);
  for (const t of gs.towers) {
    const offline = isHacked(t, gs);
    ctx.save();
    ctx.translate(t.x, t.y);
    if (offline) ctx.globalAlpha = 0.32;
    else if (t.type === 'support' || t.type === 'pulse' || t.type === 'quarry') {
      const range = t.buffRadius || t.effectiveRange || t.range;
      arc(ctx, 0, 0, range, `${t.color}${gs.selectedTower === t ? '66' : '1b'}`, 1);
    }
    drawModel(ctx, t, time, offline);
    ctx.restore();
  }
  for (const pt of gs.phantomTowers || []) {
    const parent = gs.towers.find(t => t.id === pt.parentId);
    if (!parent || isHacked(parent, gs)) continue;
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.16 * Math.sin(time * 8);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    line(ctx, LIGHT, 2.5, 0, 0, 9, 0);
    lens(ctx, 0, 0, 4.5, pt.color);
    ctx.restore();
  }
  // Countdown is above neighbouring turrets, including the top row.
  for (const t of gs.towers) if (isHacked(t, gs)) drawHack(ctx, t, time);
  ctx.restore();
}
