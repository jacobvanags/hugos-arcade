import { circle, line, withContext } from '../../../shared/canvas-utils.js';
import { halo } from './boss-renderer.js';

const TAU = Math.PI * 2;
const durations = { entry: 1.35, death: 1.45, break: 0.6, breach: 0.55, pulse: 0.45 };

// All motion is a function of game time so pauses, speed changes and the
// transition into the victory screen need no separate particle simulation.
function entrance(ctx, fx, p) {
  const radius = fx.size * (0.7 + 1.5 * Math.sin(Math.PI * p));
  ctx.rotate(fx.angle);
  ctx.globalAlpha *= 1 - p * p;
  halo(ctx, 0, 0, radius * 1.65, fx.color);
  for (let i = 0; i < 24; i++) {
    const h = ((i * 13) % 25 - 12) * radius / 13;
    const x = (1 - p) ** 3 * (85 + (i * 47) % 70);
    line(ctx, x, h, x + 35 * (1 - p), h, i % 3 ? fx.color : '#fff', 1.5);
  }
  ctx.scale(0.48, 1);
  circle(ctx, 0, 0, radius, null, fx.color, 5);
  circle(ctx, 0, 0, radius - 2, null, '#fff', 1.5);
  ctx.setLineDash([5, 8]);
  ctx.lineDashOffset = p * 75;
  circle(ctx, 0, 0, radius + 8, null, fx.color, 3);
}

function explosion(ctx, fx, p) {
  const big = fx.kind === 'death';
  const extent = fx.size * (big ? 4.2 : 2);
  const r = extent * (1 - (1 - p) ** 3);
  ctx.globalAlpha *= 1 - p * p;
  circle(ctx, 0, 0, r + 2, null, fx.color, 6 * (1 - p));
  circle(ctx, 0, 0, r, null, '#fff6d1', 2 * (1 - p));
  if (big) {
    // A staggered chain reaction inside the initial pressure wave.
    for (let i = 0; i < 7; i++) {
      const age = (p - i * 0.075) * 3.2;
      if (age < 0 || age >= 1) continue;
      const x = Math.cos(i * 2.4) * i * 8, y = Math.sin(i * 2.4) * i * 8;
      const s = fx.size * (1 - age);
      halo(ctx, x, y, s * 2.5, fx.color);
      circle(ctx, x, y, s * 0.75, '#fffcd6', '#ffac54', s * 0.23);
    }
    ctx.rotate(fx.angle);
    line(ctx, -r * 1.25, 0, r * 1.25, 0, '#fff9cd', 8 * (1 - p) ** 5);
  }
  const count = big ? 40 : 12;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + fx.angle;
    const d = r * (0.35 + (i * 37 % 79) / 80);
    const x = Math.cos(a) * d, y = Math.sin(a) * d + p * p * extent * 0.42;
    const length = (1 - p) * (big ? 18 : 7);
    line(ctx, x, y, x - Math.cos(a) * length, y - Math.sin(a) * length,
      i % 3 ? fx.color : '#fff3be', 1 + i % 3);
    if (big && i % 4 === 0) {
      const spin = a + p * (8 + i);
      line(ctx, x, y, x + Math.cos(spin) * 8, y + Math.sin(spin) * 8, '#332b40', 4);
    }
  }
}

export function renderBossEffects(ctx, gs) {
  const effects = gs.bossEffects;
  if (!effects?.length) return;
  for (let i = effects.length - 1; i >= 0; i--) {
    const fx = effects[i];
    const p = ((gs.gameTime ?? 0) - fx.start) / durations[fx.kind];
    if (p >= 1 || p < 0) {
      effects.splice(i, 1);
      continue;
    }
    withContext(ctx, () => {
      ctx.translate(fx.x, fx.y);
      if (fx.kind === 'entry') entrance(ctx, fx, p);
      else if (fx.kind === 'pulse') {
        ctx.globalAlpha *= 1 - p;
        ctx.setLineDash([9, 3]);
        circle(ctx, 0, 0, 155 * p, null, fx.color, 3);
      } else explosion(ctx, fx, p);
    });
  }
}

// Scars stay fixed to a particular hull. Critical damage adds sparks and smoke.
export function drawHullDamage(ctx, e, t) {
  const lost = 1 - e.hp / e.maxHp;
  if (lost <= 0 || e.burrowed) return;
  const r = e.size;
  const seed = e.id * 2.4;
  const x = Math.cos(seed) * r * 0.3, y = Math.sin(seed) * r * 0.3;
  const scale = Math.max(2, r * (0.19 + 0.38 * lost));
  withContext(ctx, () => {
    ctx.translate(x, y);
    ctx.rotate(seed);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-scale, -0.5 * scale);
    ctx.lineTo(0, 0.15 * scale);
    ctx.lineTo(-0.18 * scale, -0.3 * scale);
    ctx.lineTo(scale, 0.43 * scale);
    ctx.strokeStyle = '#180e20';
    ctx.lineWidth = 1.8 + scale * 0.18;
    ctx.stroke();
    ctx.strokeStyle = lost > 0.55 ? '#ff873c' : '#ffe7af';
    ctx.lineWidth = Math.max(0.75, scale * 0.09);
    ctx.stroke();
  });
  if (lost < 0.48) return;
  const count = lost > 0.75 ? 5 : 2;
  for (let i = 0; i < count; i++) {
    const p = (t * 1.55 + i / count + seed) % 1;
    const dx = Math.sin(seed + p * 5) * p * r * 0.55;
    const dy = -p * r * 1.5;
    circle(ctx, x + dx, y + dy, r * (0.1 + p * 0.2), `rgba(22,18,32,${0.75 * (1 - p)})`);
    if (lost > 0.7) circle(ctx, x - dx, y + dy, 1.5 - p, i % 2 ? '#ff6538' : '#ffe179');
  }
}
