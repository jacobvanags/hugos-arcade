import { renderPlayer } from '../../games/cheese-run/rendering/player-renderer';
import { renderLevel, renderPickups } from '../../games/cheese-run/rendering/level-renderer';
import { renderTowers } from '../../games/tower-defense/rendering/tower-renderer';
import { renderEnemies } from '../../games/tower-defense/rendering/enemy-renderer';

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

function defend(ctx, t) {
  ctx.scale(3, 3);
  ctx.fillStyle = '#151638';
  ctx.fillRect(0, 0, 160, 120);
  ctx.lineJoin = 'round';
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = i % 4 ? '#5865be' : '#cdeeff';
    ctx.fillRect(i * 89 % 160, i ** 3 % 119, .75, .75);
  }
  const route = new Path2D('M-8 33H80V87H170');
  ctx.strokeStyle = '#2277bc';
  ctx.lineWidth = 22;
  ctx.stroke(route);
  ctx.strokeStyle = '#19315a';
  ctx.lineWidth = 19;
  ctx.stroke(route);
  const enemies = Array.from({ length: 7 }, (_, i) => {
    const d = (i * 34 + t * 42) % 238 - 10;
    return {
      type: 'scout', color: '#ff496b', hp: 6, maxHp: 6, size: 7,
      x: d < 80 ? d : Math.max(80, d - 54), y: Math.max(33, Math.min(87, d - 47)),
      angle: d > 80 && d < 134 ? Math.PI / 2 : 0,
    };
  });
  const towers = [[45, 65], [117, 52]].map(([x, y], i) => {
    const target = enemies.reduce((a, b) => Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b);
    const color = i ? '#fea658' : '#00e3ff';
    const age = (t + i * .26) % .52;
    if (age < .16) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      target.flashTimer = .1;
    }
    return {
      type: 'blaster', x, y, size: 19, color, upgrades: [3, 1, 0], fireRate: .52,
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
