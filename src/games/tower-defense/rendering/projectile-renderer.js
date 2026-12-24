/**
 * Renders projectiles — bullets, plasma, missiles, beams, lightning chains.
 */
import { withContext } from '../../../shared/canvas-utils.js';

export function renderProjectiles(ctx, gs) {
  ctx.save();
  for (const p of gs.projectiles) {
    if (!p.alive) continue;
    switch (p.type) {
      case 'bullet': drawBullet(ctx, p); break;
      case 'plasma': drawPlasma(ctx, p); break;
      case 'missile': drawMissile(ctx, p); break;
      default: drawBullet(ctx, p);
    }
  }

  // Lightning chains (instant, visual-only)
  for (const chain of gs.lightningChains || []) {
    drawLightning(ctx, chain);
  }

  // Beams (continuous)
  for (const beam of gs.beams || []) {
    drawBeam(ctx, beam);
  }
  ctx.restore();
}

function drawBullet(ctx, p) {
  withContext(ctx, () => {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle || 0);
    ctx.fillStyle = p.color || '#fff';
    if (p.sourceType === 'cryo') {
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-1, 3.5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-1, -3.5);
      ctx.fill();
      ctx.fillStyle = '#c7fbff';
      ctx.fillRect(-4, -1, 7, 1.6);
    } else if (p.sourceType === 'venom') {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(-i * 4, i % 2, 3.5 - i, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#eaff9f';
      ctx.fillRect(0, -2, 2, 2);
    } else {
      const length = p.speed >= 750 ? 19 : 7;
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.lineTo(2, -2.2);
      ctx.lineTo(2, 2.2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-length * 0.4, -0.85, length * 0.4 + 3, 1.7);
    }
  });
}

function drawPlasma(ctx, p) {
  withContext(ctx, () => {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle || 0);
    if (p.sourceType === 'mortar') {
      ctx.fillStyle = '#352922';
      ctx.strokeStyle = '#f7c982';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 3.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffb637';
      ctx.fillRect(-2, -3, 2.5, 6);
      ctx.fillRect(-9, -1, 4, 2);
      return;
    }
    // Glow
    ctx.fillStyle = 'rgba(255,136,0,0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    // Core
    ctx.fillStyle = p.color || '#ff8800';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6ad';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.7, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawMissile(ctx, p) {
  withContext(ctx, () => {
    ctx.translate(p.x, p.y);
    // Rotate toward movement direction
    if (p.angle != null) {
      ctx.rotate(p.angle + Math.PI / 2);
    }
    // Body
    ctx.fillStyle = p.color || '#cc4444';
    ctx.fillRect(-2, -5, 4, 10);
    // Nose
    ctx.fillStyle = '#ff6666';
    ctx.beginPath();
    ctx.moveTo(-2, -5);
    ctx.lineTo(0, -8);
    ctx.lineTo(2, -5);
    ctx.closePath();
    ctx.fill();
    // Trail
    ctx.fillStyle = 'rgba(255,200,100,0.4)';
    ctx.beginPath();
    ctx.moveTo(-2, 5);
    ctx.lineTo(0, 10);
    ctx.lineTo(2, 5);
    ctx.closePath();
    ctx.fill();
  });
}

function drawLightning(ctx, chain) {
  const alpha = Math.min(1, chain.timer / 0.15);
  if (alpha <= 0) return;
  const color = chain.color || '#ffd700';
  ctx.lineJoin = 'round';

  for (let i = 0; i < chain.points.length - 1; i++) {
    const a = chain.points[i];
    const b = chain.points[i + 1];

    // Jagged lightning between points
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segments = 6;
    for (let j = 1; j < segments; j++) {
      const t = j / segments;
      const phase = Math.floor(chain.timer * 36) + i * 19 + j * 8;
      ctx.lineTo(
        a.x + dx * t + Math.sin(phase * 9) * 4,
        a.y + dy * t + Math.cos(phase * 2) * 4
      );
    }
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha * 0.24;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Glow at each strike point
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * 0.45;
  for (const pt of chain.points) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

function drawBeam(ctx, beam) {
  const alpha = Math.min(1, beam.timer / 0.1);
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha * 0.24;

  // Outer glow
  ctx.strokeStyle = beam.color || '#ff44ff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(beam.x1, beam.y1);
  ctx.lineTo(beam.x2, beam.y2);
  ctx.stroke();

  // Core beam
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.globalAlpha = 1;
}
