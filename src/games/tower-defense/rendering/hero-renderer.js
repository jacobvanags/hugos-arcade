/**
 * Renders heroes — astronaut sprites with per-type weapons.
 */
import { config } from '../config.js';
import { circle, line, roundedRect, withContext } from '../../../shared/canvas-utils.js';
import { metal } from './boss-renderer.js';

const ink = '#080e21';

export function drawHeroModel(ctx, hero) {
  drawBody(ctx, hero.size, hero.color);
  drawHelmet(ctx, hero.size, hero.color);
  switch (hero.type) {
    case 'astro': drawAstro(ctx, hero); break;
    case 'nova': drawNova(ctx, hero); break;
    case 'volt': drawVolt(ctx, hero); break;
    case 'patch': drawPatch(ctx, hero); break;
  }
}

export function renderHeroes(ctx, gs) {
  for (const hero of gs.heroes) {
    withContext(ctx, () => {
      ctx.translate(hero.x, hero.y);

      // Ability active glow
      if (hero.abilityActive) {
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.008);
        ctx.globalAlpha = 0.15 + pulse * 0.15;
        ctx.fillStyle = hero.color;
        ctx.beginPath();
        ctx.arc(0, 0, config.cellSize * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Base platform (distinct from towers — star shape)
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? config.cellSize * 0.95 : config.cellSize * 0.65;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();

      // Local weapons point up; the game measures aim from +X.
      ctx.rotate((hero.angle ?? 0) + Math.PI / 2);
      drawHeroModel(ctx, hero);
    });

    // Hero label
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(hero.type.toUpperCase(), hero.x, hero.y + hero.size * 0.7 + 2);
  }
}

// --- Astronaut base body ---
function drawHelmet(ctx, s, color) {
  const r = s * .56;
  circle(ctx, 0, 0, r, metal(ctx, r, '#fff', color, '#394372'), ink, 1.5);
  roundedRect(ctx, -5.4, -3.9, 10.8, 6.2, 3, '#14233d', ink);
  for (const x of [-2.2, 2.2]) line(ctx, x, -2.4, x, .4, '#b6faff', 1.7);
  line(ctx, -2.8, 4, 2.8, 4, '#f3ffff', 1);
}

function drawBody(ctx, s, color) {
  roundedRect(ctx, -6, 2, 12, s * .64, 3, '#485471', ink, 1.5);
  for (const side of [-1, 1]) {
    roundedRect(ctx, 7 * side - 2.5, -1, 5, 9, 2, color, ink, 1.5);
    circle(ctx, 7 * side, 6, 2, '#e7f1ff', ink);
    line(ctx, side * 2, 8, side * 4, 8, color, 1.7);
  }
}

// --- Per-hero drawing ---

function drawAstro(ctx, hero) {
  const s = hero.size;
  // Pulse rifle (barrel pointing up = toward target after rotation)
  ctx.fillStyle = '#88ccff';
  ctx.fillRect(-1.5, -s * 0.9, 3, s * 0.5);
  // Muzzle tip
  ctx.fillStyle = '#00d4ff';
  ctx.beginPath();
  ctx.arc(0, -s * 0.9, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawNova(ctx, hero) {
  const s = hero.size;
  // Grenade launcher — wide barrel
  ctx.fillStyle = '#cc6633';
  ctx.fillRect(-3, -s * 0.85, 6, s * 0.4);
  // Barrel opening
  ctx.fillStyle = '#442211';
  ctx.beginPath();
  ctx.arc(0, -s * 0.85, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawVolt(ctx, hero) {
  const s = hero.size;
  // Arc emitter antenna
  ctx.strokeStyle = '#ffdd44';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55);
  ctx.lineTo(0, -s * 1.0);
  ctx.stroke();
  // Spark tip
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, -s * 1.0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Mini sparks
  const t = Date.now() * 0.01;
  ctx.strokeStyle = 'rgba(255,221,68,0.6)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const a = t + i * 2.1;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.0);
    ctx.lineTo(Math.cos(a) * 4, -s * 1.0 + Math.sin(a) * 4);
    ctx.stroke();
  }
}

function drawPatch(ctx, hero) {
  const s = hero.size;
  // Support dish
  ctx.fillStyle = '#44ff88';
  ctx.beginPath();
  ctx.arc(0, -s * 0.75, 4, Math.PI, Math.PI * 2);
  ctx.fill();
  // Dish stem
  ctx.strokeStyle = '#44ff88';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55);
  ctx.lineTo(0, -s * 0.75);
  ctx.stroke();
  // Cross emblem on body
  ctx.fillStyle = '#fff';
  ctx.fillRect(-1, s * 0.3, 2, s * 0.25);
  ctx.fillRect(-s * 0.15, s * 0.37, s * 0.3, 2);
}
