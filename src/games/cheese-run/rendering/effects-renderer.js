import { box, ink, line, oval, shape } from './sprites.js';

export function renderProjectiles(ctx, projectiles) {
  for (const p of projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.rotate(Math.atan2(p.vy, p.vx));
    if (p.fromEnemy) drawEnemyShot(ctx, p);
    else drawPlayerShot(ctx, p);
    ctx.restore();
  }
}

function drawPlayerShot(ctx, p) {
  const color = p.color || '#ffd632';
  const w = p.width;
  const h = p.height;
  const tail = p.weaponId === 'machinegun' ? 24 : w * 2;
  ctx.beginPath();
  ctx.moveTo(-tail, 0);
  ctx.lineTo(1, -h);
  ctx.lineTo(1, h);
  ctx.fillStyle = p.trailColor || '#ffd63270';
  ctx.fill();
  if (p.explosive) {
    shape(ctx, 'M-4 -4 L-11 -3 L-9 -1 L-19 0 L-11 3 L-4 4Z', '#ffb32c');
    line(ctx, -12, 0, -5, 0, '#fff69e', 2.5);
    shape(ctx, 'M-6 -5 L-2 -4 Q4 -5 7 0 Q4 5 -2 4 L-6 5Z', color, ink, 1.5);
    box(ctx, -3, -4, 2.5, 8, '#ffe595');
    line(ctx, 1, -2, 3, -1, '#fff', 1.4);
  } else {
    line(ctx, -tail * .7, 0, 0, 0, color, 1.4);
    oval(ctx, 0, 0, w * .62, h * .67, color, ink, 1);
    oval(ctx, .7, -.4, w * .38, h * .32, '#fffde8');
  }
}

function drawEnemyShot(ctx, p) {
  const spin = (p.life ?? 0) * -9;
  const size = (p.width || 8) / 8;
  ctx.scale(size, size);
  oval(ctx, -1, 0, 9, 7.5, '#ff364f49');
  line(ctx, -11, 0, -4, 0, '#ff8482', 1.6);
  switch (p.projectileType) {
    case 'yarn':
      shape(ctx, 'M-2 3 Q-7 6 -9 1 T-14 1', null, '#ff87bd', 1.4);
      ctx.rotate(spin);
      oval(ctx, 0, 0, 5.4, 5.4, '#d93171', ink, 1.3);
      shape(ctx, 'M-4 -2 Q0 -2 3 3 M-3 -4 Q2 -3 4 1 M-4 1 Q0 2 1 4 M-1 -1 L-3 3', null, '#ffacce', 1.25);
      break;
    case 'fishbone':
      shape(ctx, 'M-4 0 L-8 -4 L-8 4Z M1 -4 Q6 -5 8 0 Q7 4 1 4Z', '#fff8d9', ink, 1.2);
      shape(ctx, 'M-5 0 H2 M-4 -2 L-3 0 L-4 2 M-1 -3 L0 0 L-1 3', null, '#fff8d9', 1.6);
      oval(ctx, 4, -1, 1.25, 1.25, ink);
      break;
    case 'milk':
      ctx.rotate(spin * .65);
      shape(ctx, 'M-2 -6 H2 V-3 L4 -1 V5 Q0 7 -4 5 V-1 L-2 -3Z', '#fffef1', ink, 1.4);
      box(ctx, -3, -7, 6, 2.5, '#ff5471', 1, ink, 1);
      box(ctx, -3.7, 0, 7.4, 3.6, '#448aff');
      oval(ctx, 0, 1.8, 1.2, 1.3, '#f4fcff');
      break;
    default:
      ctx.rotate(spin);
      shape(ctx, 'M0 -6 L2 -4 L5 -5 L4 -2 L6 0 L4 2 L5 5 L1 4 L0 6 L-2 4 L-5 5 L-4 1 L-6 -1 L-4 -2 L-4 -5 L-1 -4Z', p.color || '#b95f3d', ink, 1.1);
      shape(ctx, 'M-3 1 Q-3 -4 2 -2 M-1 2 Q3 2 2 0', null, '#ffcd77', 1.45);
  }
}

export function renderFloatingTexts(ctx, texts) {
  if (!texts.length) return;
  ctx.save();
  const alpha = ctx.globalAlpha;
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = ink;
  for (const t of texts) {
    const pop = Math.max(0, t.alpha - .7) / .3;
    ctx.globalAlpha = alpha * Math.min(1, t.alpha * 1.7);
    ctx.fillStyle = t.color || '#ffdf53';
    ctx.font = `900 ${Math.round((t.size || 14) * (1 + pop * .3))}px "Avenir Next", system-ui, sans-serif`;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();
}

export function updateFloatingTexts(texts, dt) {
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    t.y -= 40 * dt;
    t.alpha -= dt * 1.5;
    if (t.alpha <= 0) texts.splice(i, 1);
  }
}

export function addFloatingText(texts, x, y, text, color) {
  texts.push({ x, y, text, color: color || '#FFD700', alpha: 1, size: 14 });
}
