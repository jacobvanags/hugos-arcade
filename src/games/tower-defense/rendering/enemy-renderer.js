import { config } from '../config.js';
import { ENEMY_TYPES } from '../data/enemy-defs.js';
import { circle, drawText, line, roundedRect, withContext } from '../../../shared/canvas-utils.js';
import { arc, drawBossUnit, halo, metal, plate } from './boss-renderer.js';
import { drawHullDamage, renderBossEffects } from './boss-effects.js';

const ink = '#080e21';
const steel = '#495977';
const ice = '#e3faff';
const tau = 2 * Math.PI;
const sides = [-1, 1];

// Local coordinates: 10 units from centre to armour, nose facing +X.
// Keep the engine and visor readable even on the five-pixel swarm units.
function jet(ctx, x, y, length, color) {
  plate(ctx, [x, y - 2.4, x - length, y, x, y + 2.4], color, ink, .8);
  line(ctx, x - length * .55, y, x, y, ice, 1.4);
}

function sensor(ctx, x, y, r, light) {
  circle(ctx, x, y, r + 1, ink);
  circle(ctx, x, y, r, light);
  circle(ctx, x - .22 * r, y - .25 * r, .5 * r, '#ffffff');
}

function scout(ctx, color, t) {
  jet(ctx, -6, 0, 9 + 2 * Math.sin(t * 23), '#36cfff');
  for (const s of sides) {
    plate(ctx, [-10, s * 10, -7, s * 2, 6, s * 2, -1, s * 7], color);
    line(ctx, -8, s * 7.8, -4, s * 6.3, ice, 1.2);
  }
  plate(ctx, [-6, -4, 3, -5.5, 11, 0, 3, 5.5, -6, 4], metal(ctx, 6, '#efffcb', color, '#107a70'));
  plate(ctx, [-5, -1, 1, -4, 6, 0, 1, 4, -5, 1], ink);
  sensor(ctx, 2, 0, 2.4, '#73faff');
}

function grunt(ctx, color, t) {
  for (const s of sides) {
    const y = 3 + s * Math.sin(t * 13) * 2;
    roundedRect(ctx, s * 8 - 2.5, y - 4, 5, 8, 2, steel, ink, 1.5);
    line(ctx, s * 8, y - 2, s * 8, y + 1, color, 2.6);
  }
  roundedRect(ctx, -5, 3, 10, 6, 2, steel, ink, 1.6);
  plate(ctx, [-8, -4, -4, -9, 4, -9, 8, -4, 7, 4, 0, 7, -7, 4],
    metal(ctx, 9, '#ffd38f', color, '#8a3046'));
  line(ctx, -4, -7, 3, -7, '#fff4ce', 1.4);
  roundedRect(ctx, -6, -3, 12, 6.5, 2.5, ink);
  for (const s of sides) line(ctx, s * 4.5, -.8, s * 1.4, .7, '#fff493', 2.1);
}

function tank(ctx, color, t) {
  for (const s of sides) {
    roundedRect(ctx, -9, 7 * s - 3.3, 18, 6.6, 2, steel, ink, 1.4);
    for (let i = 0; i < 4; i++) {
      const x = -8 + i * 4 + t * 19 % 4;
      line(ctx, x, s * 6, x, s * 9, '#afbed2', 1.5);
    }
  }
  plate(ctx, [-9, -4, 4, -6, 9, -3, 9, 3, 4, 6, -9, 4], metal(ctx, 6, '#ffb895', color, '#552843'));
  line(ctx, 1, 0, 12, 0, ink, 5);
  line(ctx, 1, 0, 11, 0, '#dbdceb', 2.4);
  line(ctx, 10, -2, 10, 2, '#ff7c48', 2);
  roundedRect(ctx, -6, -4.5, 9, 9, 2, ink, '#f3976c', 1);
  sensor(ctx, -1.5, 0, 2.3, '#ff5636');
}

function swarm(ctx, color, t) {
  const span = 8 + Math.sin(t * 27) * 2;
  for (const s of sides) plate(ctx, [-8, span * s, -4, 0, 5, s * 2, 1, s * 8], ice, ink, 1.8);
  plate(ctx, [-10, 0, 1, -6, 10, 0, 1, 6], color, ink, 2);
  sensor(ctx, 3, 0, 2.3, '#ff7068');
}

function healer(ctx, color, t) {
  for (const s of sides) {
    const x = s * (8 + Math.sin(t * 5));
    roundedRect(ctx, x - 2.5, -5, 5, 12, 2, color, ink, 1.5);
    line(ctx, x, 4, x, 9, '#a0fff4', 1.7);
  }
  circle(ctx, 0, 0, 7.5, metal(ctx, 8, '#e1ffef', color, '#168b8e'), ink, 1.6);
  circle(ctx, 0, 0, 5.8, '#104c56');
  line(ctx, -4, 0, 4, 0, ice, 3.1);
  line(ctx, 0, -4, 0, 4, ice, 3.1);
  arc(ctx, 9, t * 2, 1.4, color, 1.6);
}

function shielded(ctx, color) {
  plate(ctx, [-8, -6, 0, -9, 8, -6, 7, 4, 0, 10, -7, 4], metal(ctx, 9, ice, color, '#4348a4'));
  plate(ctx, [-6, -4, 0, -6, 6, -4, 5, 3, 0, 7, -5, 3], '#213965', '#b3eeff', 1.3);
  sensor(ctx, 0, 0, 3, '#5cfaff');
}

function cloaked(ctx, color, t) {
  const ripple = 1.5 * Math.sin(t * 7);
  plate(ctx, [-9, 8, -7, -4, 0, -10, 7, -4, 9, 8, 4, 5, ripple, 10, -4, 5], color);
  plate(ctx, [-6, -1, 0, -5, 6, -1, 5, 4, 0, 6, -5, 4], ink);
  for (const s of sides) line(ctx, s * 4, -.5, s * 1, 1, '#ffb9fa', 2);
  line(ctx, -5, -4, 0, -8, '#e3ceff', 1.3);
}

function sprinter(ctx, color, t) {
  for (const s of sides) {
    jet(ctx, -5, s * 4, 9 + Math.sin(t * 27 + s) * 3, '#ff722e');
    plate(ctx, [-9, s * 8, -4, 0, 9, 0, -2, s * 6], color);
  }
  plate(ctx, [-6, -2, 3, -4, 12, 0, 3, 4, -6, 2], ice);
  line(ctx, -4, 0, 5, 0, ink, 2.7);
  line(ctx, 0, 0, 4, 0, '#ff5434', 1.5);
}

function brute(ctx, color, t) {
  const shell = metal(ctx, 9, '#ffc67c', color, '#562742');
  plate(ctx, [-7, -5, -3, -9, 3, -9, 7, -5, 6, 7, 0, 10, -6, 7], shell);
  for (const s of sides) {
    const x = s * 8, y = 2 * s * Math.sin(t * 8);
    roundedRect(ctx, x - 3.2, y - 5, 6.4, 12, 2.2, steel, ink, 1.5);
    roundedRect(ctx, x - 3.8, y - 7, 7.6, 7, 2, shell, ink, 1.2);
    line(ctx, x - 2.6, y - 5.5, x + 2.6, y - 5.5, '#ffb765', 1.5);
    line(ctx, x - 2, y + 3, x + 2, y + 3, ink, 1.4);
  }
  roundedRect(ctx, -5, -5, 10, 8, 2, ink);
  for (const s of sides) line(ctx, s * 4, -2, s * .8, -.7, '#ff7431', 2);
  for (let i = -1; i <= 1; i++) line(ctx, i * 2, 4, i * 2, 6, '#ffd59a', 1);
}

function splitter(ctx, color, t) {
  const spread = 4.1 + .75 * Math.sin(t * 6);
  const shell = metal(ctx, 8, '#ffe1f4', color, '#a93678');
  circle(ctx, 0, 0, 8, '#622857', ink, 2);
  for (const s of sides) {
    const x = s * spread;
    roundedRect(ctx, x - 4.5, -8, 9, 16, 4.5, shell, ink, 1.6);
    line(ctx, x - 2.5, -4.5, x + 1, -6, '#ffdae9', 1.4);
    sensor(ctx, x, 0, 2.5, '#fff79f');
  }
  line(ctx, 0, -5, 0, 5, ink, 1.6);
}

function warper(ctx, color, t) {
  circle(ctx, 0, 0, 6.5, '#3f2e77', ink, 2);
  sensor(ctx, 0, 0, 3.5, color);
  ctx.rotate(t * 3);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(tau / 3);
    arc(ctx, 9, 0, 1.5, ink, 5);
    arc(ctx, 9, 0, 1.5, color, 2.8);
    circle(ctx, 9, 0, 1.6, ice);
  }
}

function horde(ctx, color, t) {
  const reach = 10 + Math.sin(t * 18) * 2;
  for (const s of sides) {
    plate(ctx, [-6, s * 3, -10, s * reach, 5, s * 8, 9, s * 4], color, ink, 2);
  }
  circle(ctx, 0, 0, 6.5, color, ink, 2);
  circle(ctx, 2, 0, 4, ink);
  circle(ctx, 3, 0, 2.3, ice);
}

const drones = { scout, grunt, tank, swarm, healer, shielded, cloaked, sprinter, brute, splitter, warper, horde };
const directional = new Set(['scout', 'tank', 'swarm', 'sprinter', 'horde']);

function drawDrone(ctx, e, t, paint) {
  const phase = t + (e.id ?? 0) * .37;
  const color = e.flashTimer > 0 ? '#fff' : e.color;
  withContext(ctx, () => {
    const scale = e.size / 10;
    ctx.scale(scale, scale);
    ctx.translate(0, .8 * Math.sin(phase * 5));
    if (directional.has(e.type)) ctx.rotate(e.angle ?? 0);
    paint(ctx, color, phase);
  });
}

function drawUnit(ctx, e, t) {
  ctx.translate(e.x, e.y);
  ctx.lineJoin = 'round';
  if (e.cloaked && !e.revealed) ctx.globalAlpha *= e.isBoss ? .55 : .32;
  if (e.healRadius) {
    const pulse = .5 + .5 * Math.sin(t * 4);
    circle(ctx, 0, 0, e.healRadius, null, e.color + '50', 1);
    arc(ctx, e.healRadius, t, .55, e.color + '93', 1.5);
    arc(ctx, e.healRadius, t + Math.PI, .55, e.color + '93', 1 + pulse);
  }
  if (e.isBoss && !e.burrowed) {
    withContext(ctx, () => {
      ctx.globalAlpha *= .45;
      halo(ctx, 0, 0, e.size * (1.7 + .1 * Math.sin(t * 4)), e.color);
    });
  }
  const paint = drones[e.type];
  if (paint) drawDrone(ctx, e, t, paint);
  else drawBossUnit(ctx, e, t);
  drawHullDamage(ctx, e, t);
  if (e.shieldHp > 0 && e.maxShieldHp > 0) {
    const r = e.size + (e.isBoss ? 4 : 2);
    const color = e.isBoss ? '#ff86d5' : '#62eaff';
    circle(ctx, 0, 0, r, color + '18', '#132448', 3.8);
    arc(ctx, r, -Math.PI / 2, tau * e.shieldHp / e.maxShieldHp, color, 2.2);
  }
  if (e.slowDuration > 0 && !e.burrowed) circle(ctx, 0, 0, e.size + 3, null, '#69f4ffbb', 1.2);
}

export function renderEnemies(ctx, gs) {
  const time = gs.gameTime ?? 0;
  renderBossEffects(ctx, gs);
  for (const e of gs.enemies) {
    if (e.hp <= 0) continue;
    withContext(ctx, () => drawUnit(ctx, e, time));
    if (e.isBoss) drawBossBar(ctx, e);
    else if (e.hp < e.maxHp || e.parentId || e.shieldHp < e.maxShieldHp) {
      const w = e.size * 2, x = e.x - e.size, y = e.y - e.size - 8;
      const hp = e.hp / e.maxHp;
      ctx.fillStyle = '#070b1ad9';
      ctx.fillRect(x - 1, y - 1, w + 2, 5);
      ctx.fillStyle = e.parentId ? e.color : hp > .5 ? '#60f991' : hp > .25 ? '#ffb13d' : '#ff5353';
      ctx.fillRect(x, y, w * hp, 3);
      if (e.shieldHp > 0 && e.maxShieldHp > 0) {
        ctx.fillStyle = '#070b1ad9';
        ctx.fillRect(x - 1, y - 6, w + 2, 5);
        ctx.fillStyle = '#62c3ff';
        ctx.fillRect(x, y - 5, w * e.shieldHp / e.maxShieldHp, 3);
      }
    }
  }
}

function drawBossBar(ctx, e) {
  const width = 76;
  const clearance = e.type === 'aegis' && e.parts.generator.hp > 0 ? 70 :
    e.type === 'fortress' ? 57 : e.size + 13;
  const x = Math.max(5, Math.min(config.gameArea.w - width - 5, e.x - width / 2));
  const y = e.y - clearance < config.gridOffsetY + 22 ? e.y + clearance + 12 : e.y - clearance;
  let label = ENEMY_TYPES[e.type].name.toUpperCase();
  if (e.burrowed) label = 'TUNNELING';
  else if (e.hackTargets?.length) label = 'HACKING';
  else if (e.parts?.generator?.hp > 0) label = 'SHIELDED';
  else if (e.type === 'carrier' && e.actionTimer > 0 && e.actionTimer < 0.8) label = 'LAUNCHING';
  withContext(ctx, () => {
    drawText(ctx, label, x + width / 2, y - 6, {
      align: 'center', baseline: 'bottom', font: 'bold 10px monospace',
      color: '#fff', stroke: '#090d20', strokeWidth: 3,
    });
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(x - 2, y - 4, width + 4, 10);
    ctx.fillStyle = '#493046';
    ctx.fillRect(x, y, width, 4);
    ctx.fillStyle = e.hp / e.maxHp < 0.25 ? '#ff493f' : e.color;
    ctx.fillRect(x, y, width * e.hp / e.maxHp, 4);
    for (let i = 1; i < 4; i++) {
      const dx = x + width * i / 4;
      line(ctx, dx, y, dx, y + 4, '#171631');
    }
    const shield = e.parts?.generator;
    if (shield?.hp > 0 || e.shieldHp > 0) {
      ctx.fillStyle = '#8bfaff';
      ctx.fillRect(x, y - 3, width * (shield ? shield.hp / shield.maxHp : e.shieldHp / e.maxShieldHp), 2);
    }
  });
}
