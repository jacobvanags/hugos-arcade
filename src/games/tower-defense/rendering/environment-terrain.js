import { config } from '../config.js';
import { polygon, randomFor } from './environment.js';

const { cellSize: size, gridCols, gridRows } = config;

function outcrop(ctx, rand) {
  const peak = 6 + rand() * 7;
  polygon(ctx, '#111324', 0, 14, 4, 5, 12, 1, 19, 6, 20, 16, 13, 20, 3, 19);
  polygon(ctx, '#565970', 1, 14, 5, 5, peak, 9, 7, 17);
  polygon(ctx, '#9599ae', 5, 5, 12, 2, 18, 6, peak, 9);
  polygon(ctx, '#36354c', peak, 9, 18, 6, 19, 15, 13, 18, 7, 17);
  polygon(ctx, '#646378', peak, 9, 18, 6, 14, 12);
  polygon(ctx, '#dddbd9', 5, 5, 12, 2, 11, 3.5);
}

function grove(ctx, rand) {
  ctx.fillStyle = '#092021';
  ctx.fillRect(1, 3, 18, 16);
  for (const x of [5, 15, 10]) {
    const y = x === 10 ? 2 : rand() * 4;
    for (let j = 0; j < 3; j++) {
      const top = y + (2 - j) * 4, b = 5 - j;
      polygon(ctx, '#106058', x - b, top + 8, x, top, x + b, top + 8, x, top + 10);
      polygon(ctx, j === 2 ? '#78dca1' : '#38a67a', x - b, top + 8, x, top, x, top + 6);
    }
  }
}

// Clip all cells as a single lake, rounding only exposed corners. The second
// pass skips shared edges, so a painted river doesn't look like blue tiles.
function shoreline(ctx, water, outline) {
  ctx.beginPath();
  for (const { col, row, edges } of water) {
    const x = col * size, y = row * size;
    const [n, e, s, w] = edges;
    const tl = n && w ? 7 : 0, tr = n && e ? 7 : 0;
    const bl = s && w ? 7 : 0, br = s && e ? 7 : 0;
    ctx.moveTo(x + tl, y);
    if (n || !outline) ctx.lineTo(x + size - tr, y);
    else ctx.moveTo(x + size, y);
    if (tr) ctx.quadraticCurveTo(x + size, y, x + size, y + tr);
    if (e || !outline) ctx.lineTo(x + size, y + size - br);
    else ctx.moveTo(x + size, y + size);
    if (br) ctx.quadraticCurveTo(x + size, y + size, x + size - br, y + size);
    if (s || !outline) ctx.lineTo(x + bl, y + size);
    else ctx.moveTo(x, y + size);
    if (bl) ctx.quadraticCurveTo(x, y + size, x, y + size - bl);
    if (w || !outline) ctx.lineTo(x, y + tl);
    else ctx.moveTo(x, y);
    if (tl) ctx.quadraticCurveTo(x, y, x + tl, y);
  }
}

function paintWater(ctx, rand, water, traceRoads, width) {
  const glints = [], bolts = [];
  ctx.save();
  shoreline(ctx, water, false);
  ctx.clip();
  ctx.fillStyle = '#075e99';
  ctx.fillRect(0, 0, config.gameArea.w, config.gameArea.h);

  // The submerged lane is broken up by light on the surface. Keep its
  // shoulders and a guide line even through multi-way crossings.
  traceRoads(ctx);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#37bcde';
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = '#0d82b6';
  ctx.lineWidth = Math.max(1, width - 3);
  ctx.stroke();
  ctx.strokeStyle = '#bcfaff99';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 7]);
  ctx.stroke();
  ctx.setLineDash([]);

  const stride = Math.ceil(water.length / 28);
  for (let i = 0; i < water.length; i++) {
    const { col, row, edges } = water[i];
    const x = (col + 0.5) * size, y = (row + 0.5) * size;
    const v = y + rand() * 11 - 5;
    polygon(ctx, '#4ddaf335', x - 15, v + 2, x + 4, v - 4, x + 13, v, x, v + 5);
    polygon(ctx, '#022d742e', x - 10, v + 4, x + 5, v + 2, x + 10, v + 7);
    ctx.strokeStyle = '#a8fbff91';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 6, v);
    ctx.quadraticCurveTo(x - 4, v - 2, x, v);
    ctx.quadraticCurveTo(x + 3, v + 2, x + 6, v);
    ctx.stroke();
    if (i % stride === 0) glints.push({ x, y, phase: rand() * 6.28 });
    if (edges[0] && bolts.every(p => Math.hypot(p.x - x, p.y - y) > 150)) bolts.push({ x, y });
  }

  shoreline(ctx, water, true);
  ctx.strokeStyle = '#082b60aa';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#49dfff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#e5ffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const { x, y } of bolts) {
    polygon(ctx, '#063354', x - 7, y, x - 4, y - 7, x + 4, y - 7, x + 7, y, x + 4, y + 7, x - 4, y + 7);
    polygon(ctx, '#ffec91', x, y - 5, x + 4, y - 5, x + 1, y - 1, x + 4, y - 1,
      x - 2, y + 6, x - 1, y + 1, x - 4, y + 1);
  }
  ctx.restore();
  return (ctx, time, tesla) => {
    ctx.strokeStyle = tesla ? '#fff2a3' : '#d4ffffb0';
    ctx.lineWidth = tesla ? 1.8 : 1.1;
    ctx.beginPath();
    for (const p of glints) {
      const a = time * 2 + p.phase;
      const x = p.x + 2 * Math.cos(a), y = p.y + 5 * Math.sin(a);
      const r = 3 + 2 * Math.cos(a);
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y + 2, x + r, y);
    }
    ctx.stroke();
  };
}

export function paintTerrain(ctx, cells, traceRoads, width) {
  const rand = randomFor('terrain');
  const water = [];
  const wet = new Set();
  for (const { col, row, type } of cells) {
    if (col < 0 || col >= gridCols || row < 0 || row >= gridRows) continue;
    if (type === 'water') {
      wet.add(row * gridCols + col);
      water.push({ col, row });
    } else {
      ctx.save();
      ctx.translate(col * size, row * size);
      if (type === 'rock') outcrop(ctx, rand);
      if (type === 'forest') grove(ctx, rand);
      ctx.restore();
    }
  }
  if (!water.length) return null;
  for (const cell of water) {
    const key = cell.row * gridCols + cell.col;
    cell.edges = [
      !wet.has(key - gridCols), cell.col === gridCols - 1 || !wet.has(key + 1),
      !wet.has(key + gridCols), cell.col === 0 || !wet.has(key - 1),
    ];
  }
  return paintWater(ctx, rand, water, traceRoads, width);
}
