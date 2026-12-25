import { renderPlayer } from '../../games/cheese-run/rendering/player-renderer';
import { renderLevel, renderPickups } from '../../games/cheese-run/rendering/level-renderer';
import { renderTowers } from '../../games/tower-defense/rendering/tower-renderer';
import { renderEnemies } from '../../games/tower-defense/rendering/enemy-renderer';
import { ENEMY_TYPES } from '../../games/tower-defense/data/enemy-defs';
import { TOWER_TYPES } from '../../games/tower-defense/data/tower-defs';

// Attract sequences use the same sprites as the games without initialising
// input, audio or save systems while the machines are idle.
const kitchen = {
  world: 0, rows: 8, cols: 32,
  tiles: Array.from({ length: 8 }, (_, row) =>
    Array.from({ length: 32 }, (_, col) => row === 7 ? 1 : row === 6 && col % 5 === 1 ? 3 : 0)),
};

function kitchenRun(ctx, t) {
  const x = 112 + t * 120;
  const cam = { x: x - 75, y: 78 };
  const phase = ((x + 32) % 160) / 160;
  const jump = phase > .12 && phase < .88 ? Math.sin((phase - .12) / .76 * Math.PI) : 0;
  ctx.scale(2, 2);
  ctx.translate(-cam.x, -cam.y);
  renderLevel(ctx, kitchen, null, cam, t);
  renderPickups(ctx, Array.from({ length: 6 }, (_, i) => ({
    type: 'cheese', x: 48 + i * 160, y: 140, collected: x >= 44 + i * 160,
  })), t);
  renderPlayer(ctx, {
    x, y: 206 - jump * 68, vx: 120, vy: (phase - .5) * 500,
    width: 30, height: 36, animTime: t, alive: true, grounded: !jump,
  });
}

const convoy = ['scout', 'grunt', 'warper', 'tank', 'scout', 'splitter', 'sprinter'];
const route = 'M-16 33H80V87H176';
const defenders = [['blaster', 44, 65], ['laser', 117, 52]];

function defend(ctx, t) {
  ctx.scale(3, 3);
  ctx.fillStyle = '#151638';
  ctx.fillRect(0, 0, 160, 120);
  ctx.lineJoin = 'round';
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = i % 4 ? '#5865be' : '#cdeeff';
    ctx.fillRect(i * 89 % 160, i ** 3 % 119, .75, .75);
  }
  const lane = new Path2D(route);
  for (const [width, color] of [[32, '#090d23'], [29, '#3876a6'], [27, '#10233e'], [22, '#223960']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(lane);
  }
  ctx.setLineDash([3, 9]);
  ctx.lineDashOffset = -t * 16;
  ctx.strokeStyle = '#5993b7';
  ctx.lineWidth = 1;
  ctx.stroke(lane);
  ctx.setLineDash([]);
  const enemies = convoy.map((type, i) => {
    const d = (i * 36 + t * 42) % 252 - 19;
    const { color, size, baseHp } = ENEMY_TYPES[type];
    return {
      id: i, type, color, hp: baseHp, maxHp: baseHp, size,
      x: d < 80 ? d : Math.max(80, d - 54), y: Math.max(33, Math.min(87, d - 47)),
      angle: d > 80 && d < 134 ? Math.PI / 2 : 0,
    };
  });
  const towers = defenders.map(([type, x, y], i) => {
    const target = enemies.reduce((a, b) => Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b);
    const { color, size } = TOWER_TYPES[type];
    const age = (t + i * .26) % .52;
    if (age < .16) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
      target.flashTimer = .1;
    }
    return {
      type, x, y, size, color, upgrades: [3, 1, 0], fireRate: .52,
      angle: Math.atan2(target.y - y, target.x - x), lastShotAt: t - age,
    };
  });
  const scene = { towers, enemies, gameTime: t, effects: [] };
  renderEnemies(ctx, scene);
  renderTowers(ctx, scene);
}

export function drawDemo(ctx, id, time) {
  ctx.save();
  try {
    if (id === 'cheese-run') kitchenRun(ctx, time);
    else defend(ctx, time);
  } finally {
    ctx.restore();
  }
}
