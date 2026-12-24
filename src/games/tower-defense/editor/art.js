import { circle, line, roundedRect as box } from '../../../shared/canvas-utils.js';
import { WIDTH, HEIGHT, COLS, CELL, PATH_WIDTH, THEME, TILES, EXAMPLE } from './model.js';

export const BOARD = { x: 20, y: 87, scale: 0.9, w: WIDTH * 0.9, h: HEIGHT * 0.9 };
export const INK = '#0a1625', WHITE = '#f1f8ff', MUTED = '#adc2d9';
export const CYAN = '#69e3ff', GREEN = '#66f1bc', RED = '#ff8298', GOLD = '#ffcf74';

export function text(ctx, value, x, y, size, color = WHITE, align = 'left', width = 960, weight = 650) {
  ctx.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(String(value), x, y, width);
}

function polygon(ctx, fill, ...points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Icons use a 20-unit square centred on the origin, also used for terrain tiles.
function tileArt(ctx, type) {
  if (type === 'forest') {
    ctx.fillStyle = '#154440';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = '#e0ae76';
    ctx.fillRect(-2, 3, 4, 6);
    polygon(ctx, '#21ac7d', 0, -8, 9, 6, -9, 6);
    polygon(ctx, '#63e898', 0, -10, 7, 1, -7, 1);
    polygon(ctx, '#168765', 0, -10, 7, 1, 6, 1, 9, 6, 0, 6);
  } else if (type === 'rock') {
    polygon(ctx, '#7c86ad', -9, 3, -5, -6, 3, -9, 9, -2, 8, 6, -3, 9);
    polygon(ctx, '#c6d2ed', -9, 3, -5, -6, 3, -9, 1, -2);
    polygon(ctx, '#56658c', 1, -2, 9, -2, 8, 6, -3, 9);
  } else if (type === 'water') {
    ctx.fillStyle = '#1375bc';
    ctx.fillRect(-10, -10, 20, 20);
    for (const y of [-4, 4]) {
      ctx.strokeStyle = y > 0 ? '#49b5ec' : '#8eedff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, y);
      ctx.bezierCurveTo(-4, y - 7, 4, y + 7, 10, y);
      ctx.stroke();
    }
  }
}

export function icon(ctx, type, x, y, size = 24, color = CYAN) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  if (type === 'robot') {
    line(ctx, 0, -4, 0, -9, color, 1.5);
    circle(ctx, 0, -9, 2, color);
    box(ctx, -10, -6, 20, 15, 5, color);
    box(ctx, -8, -3, 16, 9, 4, INK);
    for (const dx of [-4, 4]) circle(ctx, dx, 1, 1.7, WHITE);
  } else if (type === 'path') {
    ctx.beginPath();
    ctx.moveTo(-8, 7);
    ctx.bezierCurveTo(10, 8, -10, -7, 8, -7);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    circle(ctx, -8, 7, 3, GREEN);
    circle(ctx, 8, -7, 3, RED);
  } else if (type === 'erase') {
    ctx.rotate(Math.PI / 4);
    box(ctx, -6, -9, 12, 18, 2, '#ff94b5');
    ctx.fillStyle = WHITE;
    ctx.fillRect(-6, 1, 12, 6);
  } else if (type === 'flag') {
    line(ctx, -5, -8, -5, 8, color, 2);
    polygon(ctx, color, -5, -8, 9, -4, -5, 1);
  } else if (type === 'pencil') {
    ctx.rotate(Math.PI / 4);
    box(ctx, -3, -10, 6, 14, 1, color);
    polygon(ctx, color, -3, 6, 3, 6, 0, 11);
  } else if (type === 'play') {
    polygon(ctx, color, -6, -9, 9, 0, -6, 9);
  } else if (type === 'save') {
    box(ctx, -9, -9, 18, 18, 3, color);
    box(ctx, -5, -9, 10, 6, 1, INK);
    box(ctx, -5, 1, 10, 7, 1, INK);
  } else {
    tileArt(ctx, type);
  }
  ctx.restore();
}

function drawTiles(ctx, tiles, mini) {
  tiles.forEach((tile, i) => {
    if (!tile) return;
    const x = i % COLS * CELL, y = Math.floor(i / COLS) * CELL;
    if (mini) {
      ctx.fillStyle = ['', '#1d9fe5', '#28b789', '#97a5cb'][tile];
      ctx.fillRect(x, y, CELL, CELL);
    } else {
      icon(ctx, TILES[tile], x + CELL / 2, y + CELL / 2, CELL);
    }
  });
}

function trace(ctx, points) {
  ctx.beginPath();
  for (const { x, y } of points) ctx.lineTo(x, y);
}

function drawRoad(ctx, points) {
  if (!points.length) return;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace(ctx, points);
  ctx.strokeStyle = THEME.pathBorder;
  ctx.lineWidth = PATH_WIDTH + 4;
  ctx.stroke();
  ctx.strokeStyle = THEME.pathColor;
  ctx.lineWidth = PATH_WIDTH;
  ctx.stroke();
}

// Keep the route readable even through a lake or under the brush preview.
function drawMarkers(ctx, points, time) {
  if (!points.length) return;
  trace(ctx, points);
  ctx.save();
  ctx.setLineDash([5, 15]);
  ctx.lineDashOffset = -time * 22;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0d3958';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#b5efff';
  ctx.stroke();
  ctx.restore();

  const start = points[0], end = points.at(-1);
  circle(ctx, start.x, start.y, 19, INK, GREEN, 3);
  icon(ctx, 'robot', start.x, start.y, 21, GREEN);
  if (points.length > 1) {
    circle(ctx, end.x, end.y, 19, INK, RED, 3);
    icon(ctx, 'flag', end.x, end.y, 23, RED);
  }
}

function drawGuide(ctx) {
  ctx.save();
  ctx.setLineDash([9, 10]);
  trace(ctx, EXAMPLE);
  ctx.strokeStyle = '#375674';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  icon(ctx, 'robot', 26, 170, 27, GREEN);
  icon(ctx, 'flag', 733, 490, 27, RED);
  box(ctx, 126, 272, 508, 116, 22, '#102841', '#335877', 2);
  text(ctx, 'Draw a path for the robots', 380, 310, 27, WHITE, 'center');
  text(ctx, 'Drag anywhere from start to finish', 380, 351, 21, CYAN, 'center');
}

export function thumbnail(ctx, map, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.12, 0.12);
  box(ctx, 0, 0, WIDTH, HEIGHT, 60, THEME.background, '#456688', 9);
  ctx.clip();
  drawTiles(ctx, map.tiles, true);
  trace(ctx, map.points);
  ctx.strokeStyle = CYAN;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 22;
  ctx.stroke();
  circle(ctx, map.points[0].x, map.points[0].y, 31, GREEN);
  circle(ctx, map.points.at(-1).x, map.points.at(-1).y, 31, RED);
  ctx.restore();
}

export function drawBoard(ctx, state) {
  const { x, y, scale, w, h } = BOARD;
  const { map, tool, size, hover, stroke, time } = state;
  ctx.save();
  box(ctx, x, y, w, h, 14, THEME.background, '#345270', 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  for (let i = CELL; i < WIDTH; i += CELL) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, HEIGHT);
  }
  for (let i = CELL; i < HEIGHT; i += CELL) {
    ctx.moveTo(0, i);
    ctx.lineTo(WIDTH, i);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#1a354e';
  ctx.stroke();
  for (let i = 80; i < WIDTH; i += 80) {
    for (let j = 80; j < HEIGHT; j += 80) circle(ctx, i, j, 1.7, '#375674');
  }

  const points = stroke?.points || map.points;
  if (!points.length && tool === 'path' && !map.tiles.some(Boolean)) drawGuide(ctx);
  drawRoad(ctx, points);
  // Cache the detailed terrain between strokes, including while a modal is open.
  if (state.layer) {
    if (state.tilesDirty) {
      const layer = state.layer.getContext('2d');
      layer.clearRect(0, 0, WIDTH, HEIGHT);
      drawTiles(layer, map.tiles, false);
      state.tilesDirty = false;
    }
    ctx.drawImage(state.layer, 0, 0);
  } else drawTiles(ctx, map.tiles, false);
  drawMarkers(ctx, points, time);

  if (hover && !state.modal && tool !== 'path') {
    const radius = (size - 1) / 2;
    const cx = (Math.floor(hover.x / CELL) - radius) * CELL;
    const cy = (Math.floor(hover.y / CELL) - radius) * CELL;
    box(ctx, cx, cy, CELL * size, CELL * size, 3, '#ffffff24', WHITE, 2);
  }
  ctx.restore();
}
