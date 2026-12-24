/**
 * Top HUD bar — lives, cash, wave counter, speed controls, reset.
 */
import { config } from '../config.js';
import { ENEMY_TYPES } from '../data/enemy-defs.js';
import { drawText, roundedRect } from '../../../shared/canvas-utils.js';

// Button sizing bumped from the original mouse-era dimensions so thumbs
// (especially a 6-year-old's) can hit them reliably on iPad.
const BTN_Y = 4;
const BTN_H = 32;
const SPEED_BTN_W = 46;
const SPEED_BTN_GAP = 51;
const SEND_EARLY_X = 303;
const SEND_EARLY_W = 90;

export function renderLaneIndicators(ctx, gs) {
  if (gs.paths.length < 2 || gs.gameResult) return;
  const sandbox = gs.mode === 'sandbox';
  if (!sandbox && gs.wavePhase !== 'prep') return;
  gs.paths.forEach(({ waypoints }, index) => {
    const groups = gs.waveDef?.groups.filter(g => g.path === index);
    const active = sandbox ? gs.spawn.path === index : groups?.length;
    const boss = groups?.some(g => ENEMY_TYPES[g.type].isBoss);
    const color = !active ? '#889aba' : boss ? '#ffb36f' : '#70f7c8';
    const x = Math.min(730, Math.max(30, waypoints[0].x));
    const y = Math.min(677, Math.max(66, waypoints[0].y));
    roundedRect(ctx, x - 22, y - 14, 44, 28, 10, '#08182b', color, active ? 2 : 1);
    drawText(ctx, active && !sandbox ? `▶ ${index + 1}` : `${index + 1}`, x, y, {
      color, font: 'bold 15px sans-serif', align: 'center', baseline: 'middle',
    });
  });
}

export function renderHUD(ctx, gs) {
  const hud = config.hudBar;

  // Background
  ctx.fillStyle = config.colors.hudBg;
  ctx.fillRect(hud.x, hud.y, hud.w, hud.h);

  // Bottom border
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hud.x, hud.h);
  ctx.lineTo(hud.w, hud.h);
  ctx.stroke();

  const y = hud.h / 2;

  // Lives
  const sandbox = gs.mode === 'sandbox';
  drawText(ctx, `♥ ${sandbox ? '∞' : gs.lives}`, 10, y, {
    color: gs.lives > 50 ? '#44ff44' : gs.lives > 20 ? '#ffaa00' : '#ff4444',
    font: 'bold 16px sans-serif',
    baseline: 'middle',
  });

  // Cash
  drawText(ctx, `$ ${sandbox ? '∞' : gs.cash}`, 74, y, {
    color: '#ffd700',
    font: 'bold 16px sans-serif', maxWidth: 92,
    baseline: 'middle',
  });

  // Send Early button (during prep) — left of wave counter
  if (sandbox || gs.wavePhase === 'prep') {
    roundedRect(ctx, SEND_EARLY_X, BTN_Y, SEND_EARLY_W, BTN_H, 4,
      '#173f39', '#3bb598', 1);
    drawText(ctx, sandbox ? 'Spawn +' : 'Send ▶', SEND_EARLY_X + SEND_EARLY_W / 2, y, {
      color: '#6ff8cd',
      font: 'bold 15px sans-serif',
      align: 'center',
      baseline: 'middle',
    });
  } else if (gs.wavePhase === 'active') {
    const boss = gs.enemies.find(enemy => enemy.isBoss);
    drawText(ctx, boss ? ENEMY_TYPES[boss.type].name : `${gs.enemies.length} left`, 348, y, {
      color: boss ? '#ffb36f' : '#aec1da',
      font: 'bold 14px sans-serif', align: 'center', baseline: 'middle', maxWidth: 88,
    });
  }

  // Wave counter — centered (with subtle pulse during prep)
  const total = gs.totalWaves ?? config.totalWaves;
  const wave = Math.min(gs.wave + 1, total);
  const timer = gs.wavePhase === 'prep' ? ` · ${Math.ceil(gs.prepTimeLeft)}s` : '';
  const waveText = sandbox ? `${gs.enemies.length} enemies` : `Wave ${wave}/${total === Infinity ? '∞' : total}${timer}`;
  drawText(ctx, waveText, 235, y, {
    color: gs.wavePhase === 'prep' ? '#00d4ff' : '#e8e8e8',
    font: 'bold 15px sans-serif', maxWidth: 123,
    align: 'center',
    baseline: 'middle',
  });
  for (const [x, label] of [[401, 'Guide'], [497, 'Ⅱ  Menu']]) {
    roundedRect(ctx, x, BTN_Y, 89, BTN_H, 6, '#17293f', '#395371', 1);
    drawText(ctx, label, x + 44.5, y, {
      color: '#cef0ff', font: 'bold 15px sans-serif', align: 'center', baseline: 'middle',
    });
  }

  // Speed controls — far right
  const speeds = [1, 2, 3];
  // Lay out from the right so the rightmost button hugs the HUD edge with
  // a 12px margin regardless of button width changes.
  const speedEndX = hud.w - 12;
  const speedStartX = speedEndX - (speeds.length * SPEED_BTN_W + (speeds.length - 1) * (SPEED_BTN_GAP - SPEED_BTN_W));
  for (let i = 0; i < speeds.length; i++) {
    const bx = speedStartX + i * SPEED_BTN_GAP;
    const active = gs.speedMultiplier === speeds[i];
    roundedRect(ctx, bx, BTN_Y, SPEED_BTN_W, BTN_H, 4,
      active ? 'rgba(0,212,255,0.15)' : 'rgba(255,255,255,0.04)',
      active ? 'rgba(0,212,255,0.3)' : 'rgba(255,255,255,0.08)',
      1
    );
    drawText(ctx, `${speeds[i]}x`, bx + SPEED_BTN_W / 2, y, {
      color: active ? '#00d4ff' : '#b0c6de',
      font: 'bold 14px sans-serif',
      align: 'center',
      baseline: 'middle',
    });
  }
}

/**
 * Handle clicks on HUD elements. Returns true if click was consumed.
 */
export function handleHUDClick(x, y, gs) {
  if (y > config.hudBar.h || x >= config.hudBar.w) return false;

  // Speed buttons — hit-test must match the render layout exactly
  const speeds = [1, 2, 3];
  const speedEndX = config.hudBar.w - 12;
  const speedStartX = speedEndX - (speeds.length * SPEED_BTN_W + (speeds.length - 1) * (SPEED_BTN_GAP - SPEED_BTN_W));
  for (let i = 0; i < speeds.length; i++) {
    const bx = speedStartX + i * SPEED_BTN_GAP;
    if (x >= bx && x <= bx + SPEED_BTN_W) {
      gs.speedMultiplier = speeds[i];
      return true;
    }
  }

  if (x >= 401 && x <= 490) return 'guide';
  if (x >= 497 && x <= 586) return 'pause';

  // Send Early button
  if (x >= SEND_EARLY_X && x <= SEND_EARLY_X + SEND_EARLY_W) {
    if (gs.mode === 'sandbox') return 'spawn';
    if (gs.wavePhase === 'prep') return 'sendEarly';
  }

  return false;
}
