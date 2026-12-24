import { config } from '../config.js';
import { ENEMY_TYPES } from '../data/enemy-defs.js';
import { getPathLength, markPathOnGrid } from '../systems/path-system.js';

export const { gridCols: COLS, gridRows: ROWS, cellSize: CELL } = config;
export const WIDTH = COLS * CELL;
export const HEIGHT = ROWS * CELL;
export const PATH_WIDTH = 30;
export const MAX_WAVES = 30;
export const MAX_GROUPS = 3;
export const MAX_NAME = 24;
export const ENEMIES = Object.keys(ENEMY_TYPES).filter(key => !ENEMY_TYPES[key].internal);
export const TILES = ['erase', 'water', 'forest', 'rock'];
export const THEME = {
  background: '#0a1d30', pathColor: '#265071', pathBorder: '#568cae',
  accentColor: '#6ae6ff', decorations: [],
};
export const EXAMPLE = [
  { x: 20, y: 170 }, { x: 210, y: 170 }, { x: 210, y: 450 },
  { x: 390, y: 450 }, { x: 390, y: 210 }, { x: 570, y: 210 },
  { x: 570, y: 490 }, { x: 740, y: 490 },
];

export function newMap() {
  return {
    id: `workshop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: '', points: [], tiles: Array(COLS * ROWS).fill(0),
    cash: config.startingCash, lives: config.startingLives,
    waves: [
      { groups: [{ type: 'grunt', count: 6 }], interval: 1.2 },
      { groups: [{ type: 'scout', count: 10 }], interval: 0.8 },
      { groups: [{ type: 'grunt', count: 8 }, { type: 'tank', count: 2 }], interval: 0.8 },
    ],
  };
}

export function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

export function isPlayable(map) {
  return Array.isArray(map?.points) && map.points.length >= 2 &&
    map.points.every(p => p && p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT &&
      Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    getPathLength(map.points) >= 80 &&
    Array.isArray(map.tiles) && map.tiles.length === COLS * ROWS &&
    map.tiles.every(n => Number.isInteger(n) && n >= 0 && n < TILES.length) &&
    Number.isInteger(map.cash) && map.cash > 0 && Number.isInteger(map.lives) && map.lives > 0 &&
    Array.isArray(map.waves) && map.waves.length > 0 && map.waves.length <= MAX_WAVES &&
    map.waves.every(w => Array.isArray(w?.groups) && w.groups.length > 0 && w.groups.length <= MAX_GROUPS &&
      Number.isFinite(w.interval) && w.interval > 0 &&
      w.groups.every(g => ENEMIES.includes(g?.type) && Number.isInteger(g.count) && g.count > 0 && g.count <= 50));
}

// The game owns the HUD offset. Both the persisted drawing and exported path stay local.
export function toMapDef(map) {
  const terrain = [];
  map.tiles.forEach((tile, index) => {
    if (tile) terrain.push({ col: index % COLS, row: Math.floor(index / COLS), type: TILES[tile] });
  });
  return {
    id: map.id, name: map.name || 'Untitled map', description: 'Workshop map', difficulty: 1,
    paths: [{ id: 'main', waypoints: copy(map.points) }], pathWidth: PATH_WIDTH,
    theme: copy(THEME), terrain, startingCash: map.cash, startingLives: map.lives, cashMultiplier: 1,
    waves: map.waves.map(({ groups, interval }, i) => ({
      groups: groups.map(({ type, count }, j) => ({ type, count, interval, path: 0, delay: j * 2 })),
      prepTime: i === 0 ? 15 : 10, bonus: 50 + i * 5,
    })),
  };
}

export function roadMask(points) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  markPathOnGrid(grid, points, PATH_WIDTH, CELL, 0, 1);
  return grid.flat();
}

export function setPath(map, points) {
  map.points = points;
  const mask = roadMask(points);
  // A new road cuts through trees and rocks, but electrically active water stays.
  map.tiles = map.tiles.map((tile, index) => mask[index] && tile > 1 ? 0 : tile);
}

// Keep corners, but collapse near-straight parts of freehand strokes to reduce
// waypoint work for every robot every frame. Iterative to handle long scribbles.
export function simplify(points) {
  const keep = new Set([0, points.length - 1]);
  const segments = [[0, points.length - 1]];
  while (segments.length) {
    const [start, end] = segments.pop();
    const a = points[start], b = points[end];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    let maxError = 5, split = -1;
    for (let i = start + 1; i < end; i++) {
      const x = points[i].x - a.x, y = points[i].y - a.y;
      const t = Math.max(0, Math.min(1, (x * dx + y * dy) / len2));
      const error = Math.hypot(x - t * dx, y - t * dy);
      if (error > maxError) {
        maxError = error;
        split = i;
      }
    }
    if (split !== -1) {
      keep.add(split);
      segments.push([start, split], [split, end]);
    }
  }
  return points.filter((_, i) => keep.has(i));
}

export function paint(map, mask, tool, size, from, to) {
  const tile = TILES.indexOf(tool);
  const radius = (size - 1) / 2;
  const dx = to.x - from.x, dy = to.y - from.y;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (CELL / 2)));
  for (let i = 0; i <= steps; i++) {
    const c = Math.floor((from.x + dx * i / steps) / CELL);
    const r = Math.floor((from.y + dy * i / steps) / CELL);
    for (let row = Math.max(0, r - radius); row <= Math.min(ROWS - 1, r + radius); row++) {
      for (let col = Math.max(0, c - radius); col <= Math.min(COLS - 1, c + radius); col++) {
        const index = row * COLS + col;
        if (!mask[index] || tile <= 1) map.tiles[index] = tile;
      }
    }
  }
}
