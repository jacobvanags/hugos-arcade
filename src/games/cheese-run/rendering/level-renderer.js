import { config } from '../config.js';
import { renderScenery } from './scenery.js';
import { drawDoor, passageStyle } from './secret-door.js';
import { box, glint, glow, ink, line, oval, shape } from './sprites.js';

// Surface light, lip, exposed face, recess and mortar. Each material also
// has its own geometry; all share the same high-contrast collision edge.
const materials = [
  ['#ffefbb', '#ffb465', '#b95445', '#74354a', '#482440'],
  ['#ffe288', '#ed9049', '#a04d32', '#6f3342', '#3f2038'],
  ['#e1ff8b', '#77cd4b', '#91513b', '#663942', '#42283e'],
  ['#beffe4', '#49d3ac', '#38727b', '#254659', '#14283f'],
  ['#ffe4ff', '#ae9aff', '#665492', '#473b75', '#29234c'],
  ['#ffedab', '#ffaf37', '#68637c', '#413c54', '#242038'],
  ['#fff2bc', '#feb75e', '#a0355e', '#662549', '#331834'],
  ['#ffe7af', '#d9915a', '#94503f', '#5a2934', '#321a33'],
  ['#fff7b5', '#c4da66', '#408367', '#255352', '#172d3d'],
  ['#e3faff', '#87c0ce', '#565381', '#353359', '#211d38'],
  ['#fff1da', '#ffa485', '#993e6d', '#582857', '#362044'],
  ['#fff3aa', '#e99b45', '#8a5454', '#523451', '#301e3c'],
  ['#fff4cf', '#ffce75', '#268799', '#165372', '#112c4c'],
  ['#ffedcc', '#ff9869', '#a74256', '#6f304f', '#412041'],
  ['#eefffe', '#78fce8', '#308bc5', '#23598f', '#153858'],
  ['#e6fff9', '#93dce2', '#6482ab', '#39496d', '#232443'],
  ['#fff0fd', '#ff89d6', '#8554a4', '#513478', '#2b2044'],
  ['#fff6b4', '#ffcb63', '#375b84', '#25355c', '#121c3a'],
];

export function renderLevel(ctx, level, worldTheme, cam, totalTime) {
  const world = (level.building ?? 0) * 6 + (level.world ?? Math.max(0, config.worlds.indexOf(worldTheme)));
  renderScenery(ctx, world, cam, totalTime);
  const ts = config.tileSize;
  const { tiles, rows, cols } = level;
  const startCol = Math.max(0, Math.floor(cam.x / ts) - 1);
  const endCol = Math.min(cols, Math.ceil((cam.x + config.width) / ts) + 1);
  const startRow = Math.max(0, Math.floor(cam.y / ts) - 1);
  const endRow = Math.min(rows, Math.ceil((cam.y + config.height) / ts) + 1);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  // Many stages are shorter than the screen. Continue the foundation down
  // below solid columns only, so a real pit never looks like a safe landing.
  const floor = rows * ts;
  const depth = Math.ceil(cam.y + config.height - floor) + 8;
  if (depth > 0) {
    const fade = ctx.createLinearGradient(0, floor, 0, floor + depth);
    fade.addColorStop(0, materials[world][3]);
    fade.addColorStop(1, '#15142b');
    for (let col = startCol; col < endCol; col++) {
      if (tiles[rows - 1][col] !== 1) continue;
      const x = col * ts;
      box(ctx, x, floor, ts, depth, fade);
      box(ctx, x, floor, 2, depth, '#100b2638');
      for (let y = floor; y < floor + depth; y += ts) {
        box(ctx, x, y, ts, 2, '#100b2638');
        if ((col + y / ts) % 4 === 0) {
          box(ctx, x + 5, y + 5, 12, 3, '#fff5de10', 1);
          box(ctx, x + 19, y + 20, 7, 3, '#100b2638', 1);
        }
      }
    }
  }
  for (let r = startRow; r < endRow; r++) {
    for (let c = startCol; c < endCol; c++) {
      const tile = tiles[r][c];
      if (!tile) continue;
      ctx.save();
      ctx.translate(c * ts, r * ts);
      ctx.scale(ts / 32, ts / 32);
      if (tile === 1 || tile === 2) {
        const left = tiles[r][c - 1] !== tile;
        const right = tiles[r][c + 1] !== tile;
        const variant = (c * 7 + r * 13) % 5;
        if (tile === 1) drawBlock(ctx, world, variant, left, right);
        if (tile === 2 || tiles[r - 1]?.[c] !== 1) drawLedge(ctx, world, variant, left, right, tile === 2);
      } else if (tile === 3) drawSpikes(ctx);
      else if (tile === 4) drawSpring(ctx, totalTime);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawBlock(ctx, world, v, left, right) {
  const [, , face, shade, base] = materials[world];
  box(ctx, 0, 0, 32, 32, base);
  box(ctx, 1, 1, 30, 29, v === 3 ? shade : face, 3);
  if (world === 0) {
    // Glazed ceramic with inset diamonds.
    box(ctx, 3, 3, 26, 25, shade, 3);
    box(ctx, 4, 4, 24, 22, face, 3);
    shape(ctx, 'M16 11 L22 17 L16 23 L10 17Z', v % 2 ? shade : '#f99360');
    shape(ctx, 'M5 22 V6 H22', null, '#ffdca050', 2);
  } else if (world === 1) {
    box(ctx, 0, 14, 32, 2, base);
    shape(ctx, 'M2 19 Q11 21 15 19 T30 19 M6 26 Q13 24 25 26', null, '#ffbf714a', 1.6);
    if (v % 2 === 0) oval(ctx, 22, 23, 5, 2, shade, base, 1);
  } else if (world === 2) {
    box(ctx, 0, 0, 32, 32, shade);
    oval(ctx, 6 + v, 18, 5, 3, face, base, 1.2, .3);
    oval(ctx, 21, 23 - v, 4, 3, base);
    oval(ctx, 28 - v, 28, 2, 1.6, face);
    line(ctx, 5, 25, 10, 26, '#e3895663', 2);
  } else if (world === 3 || world === 4) {
    box(ctx, 0, 14, 32, 2, base);
    box(ctx, 15, 14, 2, 17, base);
    box(ctx, 1, 16, 13, 12, shade, 2);
    box(ctx, 17, 16, 14, 2, '#ffffff32');
    if (v === 1) shape(ctx, 'M24 16 L21 21 L26 23 L23 29', null, base, 1.2);
  } else if (world >= 12) {
    shape(ctx, 'M1 12 L16 27 L31 12 M1 19 L12 30 M31 19 L20 30', null, base, 2);
    shape(ctx, 'M10 11 H22 L16 18Z', materials[world][1]);
  } else if (world >= 6) {
    box(ctx, 4, 10, 24, 17, shade, 4, base, 1);
    shape(ctx, 'M16 10 L23 18 L16 26 L9 18Z', face);
    oval(ctx, 16, 18, 2, 3, materials[world][1]);
  } else {
    box(ctx, 4, 5, 24, 22, shade, 2, base);
    shape(ctx, 'M6 7 L26 25 M26 7 L6 25', null, '#918799', 3);
    oval(ctx, 16, 16, 3, 3, face, base);
  }
  if (left) box(ctx, 0, 0, 2, 32, base);
  if (right) box(ctx, 29, 0, 3, 32, base);
}

function drawLedge(ctx, world, v, left, right, floating) {
  const [highlight, lip, face, shade, base] = materials[world];
  const edge = floating ? ink : base;
  if (floating) {
    if (left) shape(ctx, 'M4 8 H16 L6 18 H4Z', shade, ink, 1.5);
    if (right) shape(ctx, 'M16 8 H28 V18 H26Z', shade, ink, 1.5);
  }
  box(ctx, 0, 0, 32, 11, edge);
  box(ctx, left ? 1 : 0, 1, 32 - Number(left) - Number(right), 7, lip);
  if (world === 0) {
    box(ctx, 1, 5, 30, 3, face);
    box(ctx, 4, 6, 12, 1, '#ffdb9a');
    box(ctx, 30, 2, 2, 6, shade);
  } else if (world === 1) {
    line(ctx, 4, 6, 15 + v * 2, 5, '#af553b', 1.7);
    if (!v) oval(ctx, 26, 5, 3, 1.5, shade);
  } else if (world === 2) {
    for (let i = 0; i < 4; i++) {
      const length = 5 + (i * 3 + v) % 5;
      oval(ctx, 4 + i * 8, 6, 4.5, length, '#3d904b', '#234638', 1.1);
      oval(ctx, 4 + i * 8, 4, 4.5, length - 2, lip);
    }
    if (v === 0) shape(ctx, 'M5 1 L2 -5 L8 -2 L10 -7 L12 -2 L17 -4 L14 1Z', lip, '#32683c', 1.2);
  } else if (world === 3) {
    box(ctx, 0, 6, 32, 2, '#078284');
    if (!v || left || right) box(ctx, left ? 2 : 24, 0, 6, 11, '#6eaca9', 1.5, base, 1);
  } else if (world === 4) {
    shape(ctx, 'M1 4 L4 8 H14 L17 4 L20 8 H30 L32 4', null, '#645198', 2);
  } else if (world >= 12) {
    box(ctx, 0, 5, 32, 2, face);
    box(ctx, 14, 4, 4, 4, highlight, 1);
  } else if (world >= 6) {
    shape(ctx, 'M0 5 Q8 13 16 5 Q24 13 32 5', null, face, 2);
  } else {
    shape(ctx, 'M2 8 L8 2 H15 L9 8Z M18 8 L24 2 H31 L25 8Z', base);
  }
  box(ctx, 0, 0, 32, 2.5, highlight);
  if (left || right) {
    if (left) oval(ctx, 5, 6, 1.6, 1.6, highlight, edge, 1);
    if (right) oval(ctx, 27, 6, 1.6, 1.6, highlight, edge, 1);
  }
}

function drawSpikes(ctx) {
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(5.4 + i * 10.6, 29);
    shape(ctx, 'M-5.5 0 L0 -24 L5.5 0Z', '#ff415d', '#541c3d', 1.6);
    shape(ctx, 'M-3.5 -3 L0 -23 L0 -8Z', '#fff3cc');
    shape(ctx, 'M0 -8 L3 -2 H0Z', '#a9234b');
    ctx.restore();
  }
  box(ctx, 0, 28, 32, 4, '#571c40');
  box(ctx, 0, 28, 32, 1.5, '#ff6071');
}

function drawSpring(ctx, t) {
  const y = 7 + Math.sin(t * 6) * 2;
  box(ctx, 2, 26, 28, 6, '#5b6077', 2, ink);
  ctx.save();
  ctx.translate(0, y);
  ctx.scale(1, (26 - y) / 20);
  const coil = 'M8 20 L24 16 L8 12 L24 8 L8 4';
  shape(ctx, coil, null, ink, 5);
  shape(ctx, coil, null, '#ffe068', 2.5);
  ctx.restore();
  box(ctx, 1, y, 30, 7, '#fa6239', 3, ink, 2);
  box(ctx, 3, y + 1, 26, 2, '#ffcb59', 1);
  line(ctx, 11, y - 3, 16, y - 7, '#fff6bb', 2.5);
  line(ctx, 16, y - 7, 21, y - 3, '#fff6bb', 2.5);
}

function wedge(ctx, silver) {
  const shadow = silver ? '#5c749c' : '#bd5b1e';
  const face = silver ? '#b6d6ef' : '#ffb527';
  const top = silver ? '#f2ffff' : '#ffec69';
  shape(ctx, 'M-9 -1 L4 -7 Q9 -6 9 -2 V5 Q3 8 -9 5Z', face, ink, 1.6);
  shape(ctx, 'M-8 -1 L4 -6.4 Q8 -6 8.5 -2 Q2 1 -8 -1Z', top);
  shape(ctx, 'M-8 4 Q1 6 8 3 V5 Q3 7 -8 5Z', shadow);
  oval(ctx, 2, -3.4, 2.3, 1.15, shadow);
  oval(ctx, -3.6, 2, 1.85, 1.8, shadow);
  oval(ctx, 5, 1.8, 1.4, 1.45, shadow);
  line(ctx, -6, -1.5, -1, -4, '#fffbd0', 1.3);
}

export function renderPickups(ctx, pickups, totalTime) {
  for (const p of pickups) {
    if (p.collected) continue;
    const phase = totalTime * 3 + p.x * .03;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.translate(p.x, p.y + Math.sin(phase) * 2.6);
    if (p.type === 'cheese') {
      oval(ctx, 0, 0, 13, 12, '#ffe25531');
      ctx.rotate(Math.sin(phase * .75) * .11);
      wedge(ctx, false);
    } else if (p.type === 'heart') {
      glow(ctx, 0, 0, 19, '#ff4068ad');
      shape(ctx, 'M0 8 C-19 -3 -6 -14 0 -6 C6 -14 19 -3 0 8Z', '#ff3763', ink, 1.8);
      shape(ctx, 'M-7 -3 Q-6 -7 -3 -6', null, '#ffe4db', 2.1);
      shape(ctx, 'M-4 3 L0 5 L7 -1 Q5 3 0 7Z', '#c71d50');
    } else if (p.type === 'reward') {
      glow(ctx, 0, 0, 28, '#ffdc65cc');
      ctx.rotate(Math.sin(phase) * .2);
      shape(ctx, 'M0 -12 L4 -4 L12 -4 L6 2 L8 11 L0 7 L-8 11 L-6 2 L-12 -4 L-4 -4Z', '#ffc03c', ink, 1.8);
      glint(ctx, 0, -.5, 7);
    }
    if (Math.cos(phase) > .25) glint(ctx, 7, -6, Math.cos(phase) * 4.5);
    ctx.restore();
  }
}

export function renderGoal(ctx, goal, totalTime, isSecret) {
  ctx.save();
  ctx.translate(goal.x + 16, goal.y + 16);
  ctx.lineCap = ctx.lineJoin = 'round';
  const warm = isSecret ? '#b7faff' : '#ffe466';
  const dark = isSecret ? '#617fb8' : '#d1762a';
  const t = totalTime;
  glow(ctx, 0, -4, 52 + Math.sin(t * 4) * 5, warm + 'cf');
  oval(ctx, 0, 14, 20, 4, dark, ink);
  oval(ctx, 0, 12, 18, 3, warm);
  ctx.translate(0, -5 + Math.sin(t * 3) * 2);
  ctx.save();
  ctx.rotate(t * .44);
  for (let i = 0; i < 10; i++) {
    ctx.rotate(Math.PI / 5);
    shape(ctx, 'M-5 -10 L0 -40 L5 -10Z', warm + '52');
  }
  ctx.restore();
  for (let i = 0; i < 6; i++) {
    const a = t * 1.4 + i * Math.PI / 3;
    glint(ctx, Math.cos(a) * 24, Math.sin(a) * 21, 3.5 + Math.sin(i + t * 6) * 1.8);
  }
  shape(ctx, 'M-8 -13 L-11 -24 L-4 -20 L0 -28 L4 -20 L11 -24 L8 -13Z', warm, ink, 1.8);
  oval(ctx, 0, -18, 2.4, 3, '#f04465');
  ctx.scale(1.7, 1.7);
  ctx.rotate(.1 * Math.sin(t * 2));
  wedge(ctx, isSecret);
  glint(ctx, -4, -3, 2.8 + Math.sin(t * 6));
  ctx.restore();
}

export function renderSecretObjects(ctx, secret, t, level) {
  if (!secret) return;
  const { trigger, door } = secret.def;
  // Original House doors were placed above their platforms. Sit the art
  // on the ledge without moving the puzzle's collision targets.
  const tile = config.tileSize;
  const col = Math.floor(secret.doorX / tile);
  let row = Math.ceil((secret.doorY + 10) / tile);
  while (row < level.rows && !level.tiles[row][col]) row++;
  const floor = row * tile;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (secret.triggerActive) {
    ctx.save();
    if (trigger.type === 'key') {
      ctx.translate(trigger.x, trigger.y + Math.sin(t * 3) * 2);
      const { light, wall } = passageStyle(door.visual);
      glow(ctx, 0, 0, 26, light + 'c9');
      ctx.rotate(-.24 + Math.sin(t * 3) * .08);
      if (door.visual === 'mansion') {
        shape(ctx, 'M-4 -2 H12 V5 H9 V2 H7 V6 H4 V2 H-4Z', '#ffbc42', ink, 1.6);
        oval(ctx, -6, 0, 6, 6, '#ffdb66', ink, 1.7);
        oval(ctx, -6, 0, 2.7, 2.7, '#ff6681', ink, 1.1);
        line(ctx, 0, -.7, 10, -.7, '#fffbd3', 1.2);
      } else {
        box(ctx, -11, -8, 22, 16, light, 3, ink, 2);
        box(ctx, -10, -5, 20, 3, wall);
        box(ctx, -8, 0, 6, 5, '#ffcb54', 1, ink, 1);
        line(ctx, 1, 1, 7, 1, wall, 1.5);
        line(ctx, 1, 4, 5, 4, wall, 1.5);
      }
    } else {
      ctx.translate(secret.triggerX, floor - 14);
      oval(ctx, 0, 14, 16, 3, '#20153588');
      if (trigger.objectVisual === 'pot') {
        oval(ctx, 0, 0, 19, 4, null, ink, 4);
        box(ctx, -14, -6, 28, 19, '#506080', 6, ink, 2);
        box(ctx, -10, -2, 4, 10, '#97bad0', 2);
        oval(ctx, 0, -7, 15, 5, '#9db8d1', ink, 2);
        box(ctx, -4, -15, 8, 5, '#f08048', 2, ink);
      } else {
        oval(ctx, 0, 1, 15, 13, '#e73743', ink, 2);
        oval(ctx, -4, -1, 9, 10, '#ff594a');
        oval(ctx, -8, -4, 2.5, 4, '#ffb392', null, 0, .6);
        shape(ctx, 'M0 -17 L2 -12 L11 -13 L5 -9 L8 -6 L0 -8 L-7 -5 L-4 -10 L-11 -12 L-2 -12Z', '#79c84d', ink, 1.3);
      }
    }
    glint(ctx, 10, -9, 2.8 + Math.sin(t * 4) * 2);
    ctx.restore();
  }
  if (secret.doorOpen || trigger.type === 'key') {
    const threshold = Math.min(floor, secret.doorY + tile);
    ctx.translate(secret.doorX, threshold - 15);
    if (floor > threshold) {
      const { trim, wall } = passageStyle(door.visual);
      const bottom = floor - threshold + 15;
      for (const x of [-12, 12]) box(ctx, x - 3, 15, 6, bottom - 15, trim, 1, ink, 2);
      for (let y = 21; y < bottom; y += 9) box(ctx, -11, y, 22, 4, wall, 1, ink, 1.5);
    }
    drawDoor(ctx, door.visual, secret.doorOpen, t);
  }
  ctx.restore();
}
