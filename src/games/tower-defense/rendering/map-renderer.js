/** One cached playfield, plus lightweight animated scenery and placement UI. */
import { config, cellToPixel } from '../config.js';
import { terrainFor } from '../data/terrain.js';
import { TOWER_TYPES } from '../data/tower-defs.js';
import { attackRange } from '../data/skills.js';
import { HERO_TYPES } from '../data/hero-defs.js';
import { getPathLength, getPositionOnPath } from '../systems/path-system.js';
import { paintEnvironment, polygon } from './environment.js';
import { paintTerrain } from './environment-terrain.js';
import { drawTowerPreview } from './tower-renderer.js';
import { drawHeroModel } from './hero-renderer.js';

const { w, h } = config.gameArea;
let bgCanvas = null;
let animateEnvironment, animateWater;
let gates, arrows;

// Everything except the placement UI uses map-local coordinates.
function enterField(ctx) {
  ctx.save();
  ctx.translate(config.gameArea.x, config.gridOffsetY);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
}

function paintGrid(ctx) {
  ctx.strokeStyle = 'rgba(198,225,255,0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0.5; x < w; x += config.cellSize) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0.5; y < h; y += config.cellSize) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

function paintRoads(ctx, traceRoads, width, theme) {
  // Stroke *all* routes together per layer to leave junctions open.
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  traceRoads(ctx);
  function layer(color, size, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, size);
    ctx.stroke();
  }
  layer('#020310', width + 13, 0.44);
  layer('#070913', width + 8);
  layer(theme.pathBorder, width + 5);
  layer(theme.accentColor, width + 4, 0.63);
  layer('#ffffff', width + 3, 0.19);
  layer('#090d1e', width);
  layer(theme.pathColor, width - 3);
  layer('#fffaff', width - 3, 0.13);
  layer('#ffffff', width - 10, 0.045);
  ctx.setLineDash([2, 9]);
  layer('#ffffff', 1.3, 0.26);
  ctx.restore();
}

function prepareMarkers(routes, width) {
  gates = [];
  arrows = [[], [], [], []];
  const occupied = [];
  for (const points of routes) {
    const length = getPathLength(points);
    if (!length) continue;
    for (const start of [true, false]) {
      const inset = Math.min(length / 4, 16);
      const p = getPositionOnPath(points, start ? inset : length - inset);
      // Converging paths can share an exit.
      if (!gates.some(g => g.start === start && Math.hypot(g.x - p.x, g.y - p.y) < 16)) {
        gates.push({ ...p, start, radius: width / 2 });
      }
    }
    for (let d = 65, i = 0; d < length - 48; d += 84, i++) {
      const p = getPositionOnPath(points, d);
      if (occupied.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 28)) continue;
      occupied.push(p);
      arrows[i % arrows.length].push({ x: p.x, y: p.y, dx: Math.cos(p.angle), dy: Math.sin(p.angle) });
    }
  }
}

function drawGate(ctx, gate, reverse, pulse) {
  const entry = gate.start !== reverse;
  const tint = entry ? '#59ffb6' : '#ff6a77';
  ctx.save();
  ctx.translate(gate.x, gate.y);
  ctx.rotate(gate.angle + (reverse ? Math.PI : 0));
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.translate(0, gate.radius);
    polygon(ctx, '#080c19', -11, -3, 7, -3, 11, 1, 7, 5, -11, 5);
    polygon(ctx, tint, -9, -1, 6, -1, 8, 1, 6, 3, -9, 3);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = pulse;
    ctx.fillRect(-8, 0, 12, 1);
    ctx.restore();
  }
  ctx.fillStyle = '#050919d9';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  if (entry) {
    for (const x of [-6, 0]) polygon(ctx, tint, x, -6, x + 3, -6, x + 8, 0, x + 3, 6, x, 6, x + 5, 0);
  } else {
    ctx.rotate(-gate.angle - (reverse ? Math.PI : 0));
    polygon(ctx, tint, 0, -7, 6, -5, 5, 3, 0, 8, -5, 3, -6, -5);
    polygon(ctx, '#691f39', 0, -4, 3.5, -3, 3, 2, 0, 5);
  }
  ctx.restore();
}

function drawFlow(ctx, time, reverse) {
  const sign = reverse ? -1 : 1;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < arrows.length; i++) {
    ctx.globalAlpha = 0.47 + 0.23 * Math.cos(time * 2.5 - sign * i * Math.PI / 2);
    ctx.beginPath();
    for (const { x, y, dx, dy } of arrows[i]) {
      const u = sign * 2.5 * dx, v = sign * 2.5 * dy;
      ctx.moveTo(x - u - 2 * v, y - v + 2 * u);
      ctx.lineTo(x + u, y + v);
      ctx.lineTo(x - u + 2 * v, y - v - 2 * u);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const pulse = 0.55 + 0.35 * Math.sin(time * 3);
  for (const gate of gates) drawGate(ctx, gate, reverse, pulse);
}

export function initMapRenderer(mapDef) {
  if (!bgCanvas) {
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = config.width;
    bgCanvas.height = config.height;
  }
  const ctx = bgCanvas.getContext('2d');
  const theme = {
    background: config.colors.background, pathColor: config.colors.pathFill,
    pathBorder: config.colors.pathBorder, accentColor: '#76cfff', ...mapDef.theme,
  };
  const width = mapDef.pathWidth || 28;
  const routes = mapDef.paths.map(p => p.waypoints).filter(points => points.length > 1);
  const traceRoads = c => {
    c.beginPath();
    for (const points of routes) {
      c.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
    }
  };
  ctx.clearRect(0, 0, config.width, config.height);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, config.width, config.height);
  enterField(ctx);
  animateEnvironment = paintEnvironment(ctx, mapDef.id, theme);
  paintGrid(ctx);
  paintRoads(ctx, traceRoads, width, theme);
  animateWater = paintTerrain(ctx, terrainFor(mapDef), traceRoads, width);
  prepareMarkers(routes, width);
  ctx.restore();

  // Sidebar background
  ctx.fillStyle = config.colors.sidebarBg;
  ctx.fillRect(config.sidebar.x, config.sidebar.y, config.sidebar.w, config.sidebar.h);
  ctx.strokeStyle = config.colors.sidebarBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(config.sidebar.x, 0);
  ctx.lineTo(config.sidebar.x, config.height);
  ctx.stroke();
}

export function renderMap(ctx, gs) {
  if (bgCanvas) {
    ctx.drawImage(bgCanvas, 0, 0);
    const time = gs.gameTime || 0;
    enterField(ctx);
    animateEnvironment(ctx, time);
    animateWater?.(ctx, time, gs.selectedTowerType === 'tesla' || gs.selectedTower?.type === 'tesla');
    drawFlow(ctx, time, !!gs.reversePath);
    ctx.restore();
  }

  ctx.save();
  // Hover highlight for tower or hero placement
  const placingType = gs.selectedTowerType || gs.selectedHeroType;
  if (gs.hoveredCell && placingType) {
    const { col, row } = gs.hoveredCell;
    const canPlace = gs.grid[row] && gs.grid[row][col] === config.EMPTY;
    const x = col * config.cellSize;
    const y = row * config.cellSize + config.gridOffsetY;
    ctx.fillStyle = canPlace ? config.colors.cellHoverValid : config.colors.cellHoverInvalid;
    ctx.fillRect(x, y, config.cellSize, config.cellSize);

    // Range preview
    if (canPlace) {
      const center = cellToPixel(col, row);
      const def = gs.selectedTowerType
        ? TOWER_TYPES[gs.selectedTowerType]
        : HERO_TYPES[gs.selectedHeroType];
      if (def) {
        const previewRange = def.baseBuffRadius || attackRange(def.baseRange, gs.selectedTowerType && gs.skills);
        ctx.strokeStyle = config.colors.rangeCircle;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(center.x, center.y, previewRange, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.globalAlpha = .8;
        if (gs.selectedTowerType) drawTowerPreview(ctx, placingType, center.x, center.y, 1, gs.gameTime ?? 0);
        else {
          ctx.translate(center.x, center.y);
          drawHeroModel(ctx, { type: placingType, size: def.size, color: def.color });
        }
        ctx.restore();
      }
    }
  }

  // Selected tower range circle
  if (gs.selectedTower) {
    const t = gs.selectedTower;
    const displayRange = t.type === 'support'
      ? t.buffRadius
      : (t.effectiveRange || t.range);
    ctx.strokeStyle = config.colors.rangeCircleActive;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(t.x, t.y, displayRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Selected hero range circle
  if (gs.selectedHero) {
    const h = gs.selectedHero;
    ctx.strokeStyle = config.colors.rangeCircleActive;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
