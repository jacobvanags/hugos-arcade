/**
 * Renders visual effects — explosions, auras, shield breaks.
 */
import { config } from '../config.js';
import { roundedRect } from '../../../shared/canvas-utils.js';

export function renderEffects(ctx, gs) {
  ctx.save();
  const time = gs.gameTime ?? 0;
  for (const cloud of gs.venomClouds || []) drawCloud(ctx, cloud, time);
  const labels = [];
  // Splash indicators (from projectile hits)
  for (const fx of gs.effects) {
    switch (fx.type) {
      case 'combo':
        drawCombo(ctx, fx);
        if (fx.label) labels.push(fx);
        break;
      case 'explosion': drawExplosion(ctx, fx); break;
      case 'slow_ring': drawSlowRing(ctx, fx); break;
      case 'heal_pulse': drawHealPulse(ctx, fx); break;
      default: drawExplosion(ctx, fx);
    }
  }

  // Pulse rings (Pulse Emitter)
  if (gs.pulseRings) {
    for (const ring of gs.pulseRings) {
      const progress = 1 - ring.timer / ring.maxTimer;
      const alpha = (1 - progress) * 0.4;
      const r = ring.radius * (0.2 + progress * 0.8);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2 - progress;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // DOT indicators on poisoned enemies
  for (const e of gs.enemies) {
    if (e.hp <= 0) continue;
    if (e.frostTime > 0 && (!e.cloaked || e.revealed)) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(time * 0.85);
      ctx.globalAlpha = Math.min(1, e.frostTime * 3);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        shard(ctx, e.size + 2, 4, 2.4, '#a3edff');
      }
      ctx.restore();
    }
    if (e.dots && e.dots.length > 0) {
      ctx.fillStyle = '#44cc44';
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 10);
      ctx.beginPath();
      ctx.arc(e.x, e.y - e.size - 3, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Damage amp indicator
    if (e.damageAmp > 0 && e.damageAmpDuration > 0) {
      ctx.strokeStyle = '#44dddd';
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
  drawLabels(ctx, labels);
  ctx.restore();
}

export function updateEffects(dt, gs) {
  for (let i = gs.effects.length - 1; i >= 0; i--) {
    const fx = gs.effects[i];
    // Older abilities use timer/maxTimer, projectile effects use age/duration.
    fx.duration ??= fx.maxTimer || fx.timer || 0.3;
    fx.age = (fx.age || 0) + dt;
    fx.progress = fx.age / fx.duration;
    if (fx.progress >= 1) {
      gs.effects.splice(i, 1);
    }
  }
}

export function spawnExplosion(gs, x, y, radius, color = '#ff8800') {
  gs.effects.push({
    type: 'explosion',
    x, y, radius, color,
    age: 0,
    duration: 0.3,
    progress: 0,
  });
}

export function spawnSlowRing(gs, x, y, radius) {
  gs.effects.push({
    type: 'slow_ring',
    x, y, radius,
    age: 0,
    duration: 0.4,
    progress: 0,
  });
}

export function spawnHealPulse(gs, x, y, radius) {
  gs.effects.push({
    type: 'heal_pulse',
    x, y, radius,
    age: 0,
    duration: 0.5,
    progress: 0,
  });
}

// --- Drawing ---

function shard(ctx, x, length, width, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - length * 0.5, 0);
  ctx.lineTo(x, -width);
  ctx.lineTo(x + length, 0);
  ctx.lineTo(x, width);
  ctx.fill();
}

function drawCloud(ctx, cloud, time) {
  const { x, y, radius, life } = cloud;
  ctx.save();
  ctx.translate(x, y);
  const mist = ctx.createRadialGradient(0, 0, 1, 0, 0, radius);
  mist.addColorStop(0, '#abff493b');
  mist.addColorStop(0.75, '#58e83243');
  mist.addColorStop(1, '#56ee4714');
  ctx.globalAlpha = Math.min(1, life * 3);
  ctx.fillStyle = mist;
  ctx.strokeStyle = '#abff7399';
  ctx.setLineDash([4, 6]);
  ctx.lineDashOffset = -time * 8;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#d4ff8cbe';
  for (let i = 0; i < 8; i++) {
    const phase = (time * 0.78 + i * 0.38) % 1;
    const a = i * 2.4 + time * 0.3;
    const d = radius * (0.42 + 0.24 * (i % 2));
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d + (0.5 - phase) * 17,
      0.5 + 2 * Math.sin(Math.PI * phase), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCombo(ctx, fx) {
  const p = Math.min(1, fx.age / 0.45);
  if (p >= 1) return;
  const r = fx.radius * (1 - (1 - p) ** 3);
  ctx.save();
  ctx.translate(fx.x, fx.y);
  ctx.globalAlpha = 1 - p;
  ctx.lineWidth = 2.6 - p * 2;
  ctx.strokeStyle = fx.color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  if (fx.kind === 'ignite') {
    const fire = ctx.createRadialGradient(0, 0, 0, 0, 0, r + 1);
    fire.addColorStop(0, '#fff6bd');
    fire.addColorStop(0.5, '#ff9627dc');
    fire.addColorStop(1, '#ff3a1420');
    ctx.fillStyle = fire;
    ctx.fill();
  }
  if (fx.kind === 'conduct') {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.82, r * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 10; i++) {
    ctx.rotate(Math.PI / 5);
    const d = r * (i % 2 ? 0.67 : 1.04);
    if (fx.kind === 'conduct') {
      ctx.beginPath();
      ctx.moveTo(d * 0.28, 0);
      ctx.lineTo(d * 0.6, -4);
      ctx.lineTo(d * 0.55, 2);
      ctx.lineTo(d, 0);
      ctx.stroke();
    } else if (fx.kind !== 'link') {
      const ice = fx.kind === 'shatter';
      shard(ctx, d, ice ? 8 : 5, ice ? 3 : 1.75, i % 2 ? '#fff' : fx.color);
    }
  }
  ctx.restore();
}

function drawLabels(ctx, labels) {
  if (!labels.length) return;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const placed = [];
  const top = config.gameArea.y + 10;
  for (const fx of labels) {
    const width = ctx.measureText(fx.label).width + 12;
    const x = Math.max(width / 2 + 2, Math.min(config.gameArea.w - width / 2 - 2, fx.x));
    let y = Math.max(top, fx.y - 22 - 25 * fx.progress);
    // Stagger simultaneous reactions at the same crossing.
    const dy = y < top + 58 ? 18 : -18;
    while (placed.some(pt => Math.abs(pt.x - x) < 96 && Math.abs(pt.y - y) < 17)) y += dy;
    if (y < top || y > config.height - 10) continue;
    placed.push({ x, y });
    ctx.globalAlpha = Math.min(1, (1 - fx.progress) * 3);
    roundedRect(ctx, x - width / 2, y - 8, width, 16, 4, '#080e1ef2', fx.color, 0.9);
    ctx.fillStyle = fx.color;
    ctx.fillText(fx.label, x, y + 0.5);
  }
}

function drawExplosion(ctx, fx) {
  const alpha = 1 - fx.progress;
  const r = fx.radius * (0.3 + fx.progress * 0.7);

  ctx.globalAlpha = alpha * 0.5;
  ctx.fillStyle = fx.color;
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Bright core
  ctx.globalAlpha = alpha * 0.8;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, r * 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
}

function drawSlowRing(ctx, fx) {
  const alpha = 1 - fx.progress;
  const r = fx.radius * fx.progress;

  ctx.globalAlpha = alpha * 0.4;
  ctx.strokeStyle = '#00ccff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
}

function drawHealPulse(ctx, fx) {
  const alpha = 1 - fx.progress;
  const r = fx.radius * (0.5 + fx.progress * 0.5);

  ctx.globalAlpha = alpha * 0.2;
  ctx.fillStyle = '#44ff88';
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
}
