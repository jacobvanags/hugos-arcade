import { circle, line, rivet, roundedRect, withContext } from '../../../shared/canvas-utils.js';
import { getPositionOnPath } from '../systems/path-system.js';

const TAU = Math.PI * 2;
const ink = '#080e21';

export function plate(ctx, points, fill, edge = ink, width = 1.4) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function arc(ctx, r, start, sweep, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, r, start, start + sweep);
  ctx.stroke();
}

export function metal(ctx, r, top, middle, bottom) {
  const gradient = ctx.createLinearGradient(0, -r, 0, r);
  gradient.addColorStop(0, top);
  gradient.addColorStop(0.44, middle);
  gradient.addColorStop(1, bottom);
  return gradient;
}

export function halo(ctx, x, y, radius, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color + '00');
  circle(ctx, x, y, radius, g);
}

function reactor(ctx, x, y, r, color) {
  circle(ctx, x, y, r + 2, ink, '#8497ad');
  circle(ctx, x, y, r, '#101933', color, 1.4);
  halo(ctx, x, y, r * 1.7, color);
  circle(ctx, x, y, r * 0.47, '#ffffee');
}

function commander(ctx, t) {
  const shell = metal(ctx, 16, '#ffb37a', '#ff4f46', '#8e1f43');
  withContext(ctx, () => {
    ctx.rotate(t * .85);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      plate(ctx, [-6, -11, -1, -21, 5, -14, 6, -8], shell);
      line(ctx, -3, -13, -1, -18, '#ffebaf', 1.6);
    }
  });
  circle(ctx, 0, 0, 15, shell, ink, 2);
  plate(ctx, [-14, -6, -6, -5, 0, -9, 6, -5, 14, -6, 10, 5, 0, 10, -10, 5], '#222842');
  reactor(ctx, 0, 0, 6 + Math.sin(t * 5) * .65, '#ff6237');
  for (const x of [-5, 0, 5]) line(ctx, x, 10, x, 13, ink, 2.2);
}

function veia(ctx, t) {
  const shell = metal(ctx, 20, '#ffbddc', '#f32876', '#7a1947');
  for (const s of [-1, 1]) {
    const y = 3 * Math.sin(t * 3);
    plate(ctx, [s * 10, 0, s * 24, y - 15, s * 21, y + 6, s * 12, y + 18], shell);
    reactor(ctx, s * 18, y, 3.4, '#ffe164');
  }
  circle(ctx, 0, 1, 16, shell, ink, 2);
  plate(ctx, [-16, -20, -7, -15, 0, -26, 7, -15, 16, -20, 12, -8, 0, -5, -12, -8],
    metal(ctx, 22, '#fff5ab', '#ffac4d', '#932953'));
  plate(ctx, [-13, -5, 0, -2, 13, -5, 10, 6, 0, 10, -10, 6], '#2d153d');
  for (const s of [-1, 1]) line(ctx, s * 10, -1, s * 3, 2, '#fff8c0', 3.2);
  reactor(ctx, 0, -13, 3.5, '#ff3284');
  plate(ctx, [-6, 12, 0, 15, 6, 12, 0, 23], '#ffda84');
}

function titan(ctx, t) {
  const shell = metal(ctx, 18, '#ffd685', '#d06927', '#67283b');
  for (const s of [-1, 1]) {
    const y = s * 16;
    roundedRect(ctx, -21, y - 7, 40, 14, 4, '#394560', ink, 2);
    for (let j = 0; j < 6; j++) {
      const x = -18 + j * 5.5 + t * 15 % 5.5;
      line(ctx, x, y - 4, x, y + 4, '#92a3b8', 2.5);
    }
    roundedRect(ctx, 0, s * 7 - 4, 25, 8, 2, '#758199', ink, 2);
    roundedRect(ctx, 19, s * 7 - 5, 6, 10, 1, '#ffae44', ink, 1.5);
  }
  plate(ctx, [-21, -9, -13, -16, 8, -14, 16, -6, 16, 6, 8, 14, -13, 16, -21, 9], shell, ink, 2);
  roundedRect(ctx, -17, -10, 22, 20, 5, '#232b43', ink, 2);
  reactor(ctx, -6, 0, 6.3, '#ff7736');
  line(ctx, 10, -6, 10, 6, ink, 6);
  line(ctx, 10, -5, 10, 5, '#fff3a1', 2.6);
}

function phantom(ctx, t) {
  const shell = metal(ctx, 21, '#eadbff', '#a46bef', '#392455');
  for (const s of [-1, 1]) {
    const tail = 16 + Math.sin(t * 5 + s) * 4;
    plate(ctx, [s * 9, -8, s * 21, -14, s * 17, 4, s * 21, tail, s * 6, 9], shell);
    line(ctx, s * 17, -8, s * 14, 3, '#54fbff', 1.7);
  }
  plate(ctx, [-14, -4, -8, -16, 0, -22, 8, -16, 14, -4, 11, 12, 5, 9, 0, 21, -5, 9, -11, 12], shell);
  plate(ctx, [-11, -3, 0, -12, 11, -3, 8, 6, 0, 11, -8, 6], '#201435');
  for (const s of [-1, 1]) {
    halo(ctx, s * 5, 0, 7, '#fa57ff');
    line(ctx, s * 8, -2, s * 2, 1, '#fff4ff', 2.6);
    arc(ctx, 21, t * 2 + s * Math.PI / 2, 1.2, '#b68bff', 1.8);
  }
}

function broodmother(ctx, t) {
  const shell = metal(ctx, 18, '#c3ff84', '#54bd66', '#17555c');
  for (const s of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      const x = j * 10, reach = 19 + 2 * Math.sin(t * 8 + j * 2 + s);
      plate(ctx, [x - 4, s * 8, x, s * reach, x + 7, s * (reach + 2), x + 3, s * 10], shell);
    }
  }
  plate(ctx, [-19, -8, -7, -15, 11, -12, 21, 0, 11, 12, -7, 15, -19, 8], shell, ink, 2);
  for (const y of [-6, 6]) {
    for (const x of [-11, 0]) reactor(ctx, x, y, 3.3 + Math.sin(t * 6 + x) * .5, '#bcff65');
  }
  plate(ctx, [5, -7, 14, -5, 18, 0, 14, 5, 5, 7, 8, 0], '#1c3044');
  for (const s of [-1, 1]) line(ctx, 10, s * 4, 14, s * 2, '#ff6251', 2.5);
}

function fighter(ctx, t) {
  plate(ctx, [-4, -2, -12 - Math.sin(t * 24) * 2, 0, -4, 2], '#f96', '#ffca67');
  plate(ctx, [9, 0, -7, -7, -4, 0, -7, 7], '#ffbd57');
  plate(ctx, [5, 0, -3, -2, -3, 2], '#dfffff', '#485778', 1);
}

function carrier(ctx, e, t) {
  const launch = Math.max(0, 1 - Math.abs(e.actionTimer - 5.5) * 1.8);
  const hull = metal(ctx, 12, '#ffedac', '#e39039', '#762d26');
  plate(ctx, [-28, -8, -15, -22, 8, -18, 30, 0, 8, 18, -15, 22, -28, 8], '#2b3853');
  for (const side of [-1, 1]) {
    withContext(ctx, () => {
      ctx.scale(1, side);
      ctx.translate(0, 16 + 2 * launch);
      const burn = 39 + 3 * Math.sin(t * 21 + side);
      halo(ctx, -27, 0, 13, '#27e8ff');
      plate(ctx, [-24, -4, -burn, 0, -24, 4], '#80faff', '#249dff', 1);
      line(ctx, -24, 0, -burn + 6, 0, '#fff', 2.5);
      plate(ctx, [-26, -6, 11, -6, 25, 1, 12, 8, -18, 9, -26, 5], hull);
      plate(ctx, [-20, -3, 17, -1, 11, 5, -20, 5], '#24283a');
      line(ctx, -17, 1, 10, 1, launch > 0 ? '#fff' : '#ffae46', 1.2 + launch * 2);
      for (let i = 0; i < 5; i++) {
        line(ctx, -15 + i * 5, 3, -12 + i * 5, 3, '#ffe7a6');
        rivet(ctx, -13 + i * 6, 7, 0.8);
      }
      line(ctx, 12, 1, 16, 1, '#baffff', 2);
    });
  }
  plate(ctx, [-23, -8, 14, -10, 35, 0, 14, 10, -23, 8, -16, 0], hull);
  plate(ctx, [-11, -5, 16, -5, 26, 0, 16, 5, -11, 5], '#252b41');
  plate(ctx, [11, -4, 16, -4, 22, 0, 16, 4, 11, 4, 14, 0], '#82f4ff', '#468da5', 1);
  for (let i = 0; i < 3; i++) line(ctx, i * 3, -3, i * 3, 3, '#fb9e41', 1.6);
  reactor(ctx, -10, 0, 5, '#42e5ff');
}

function worm(ctx, e, t) {
  // Sample the actual lane backwards so the spine bends around corners.
  for (let i = 8; i >= 0; i--) {
    const distance = e.pathDistance - i * 12;
    if (distance < 0) continue;
    const p = getPositionOnPath(e.waypoints, distance);
    const r = 17 - i * 1.35;
    withContext(ctx, () => {
      ctx.translate(p.x - e.x, p.y - e.y);
      ctx.rotate(p.angle);
      ctx.translate(0, Math.sin(t * 5 - i * 0.84) * Math.min(5, i * 1.5));
      if (e.burrowed) {
        circle(ctx, 0, 0, r * 0.85, '#2d161bc0');
        arc(ctx, r, -1.4, 2.8, '#ff8758', 1.8);
        for (const side of [-1, 1]) {
          const drift = (t * 3 + i * 0.38 + side) % 1;
          circle(ctx, -drift * 9, side * (r + 8 * drift), 2.7 - drift * 2, '#dc8153');
        }
        return;
      }
      const shell = metal(ctx, r, '#ffc979', '#cb4c2c', '#5b1730');
      if (i) {
        ctx.scale(r / 16, r / 16);
        plate(ctx, [-9, 0, -14, -19, 4, -14, 9, 0, 4, 14, -14, 19], shell);
        arc(ctx, 10, -1.7, 3.4, '#4b1830', 3);
        line(ctx, -6, 0, 3, 0, '#ffdf79', 2);
        return;
      }
      circle(ctx, 0, 0, 20, shell, ink, 2);
      for (const side of [-1, 1]) {
        withContext(ctx, () => {
          ctx.scale(1, side);
          ctx.rotate(0.1 * Math.sin(t * 6));
          plate(ctx, [-9, 15, 8, 23, 27, 15, 30, 5, 20, 12, 7, 10], '#ffe7a3', '#631c28');
          line(ctx, -14, 8, -9, 13, '#ffcd76', 2);
        });
      }
      ctx.translate(4, 0);
      circle(ctx, 0, 0, 15, '#240f22', '#ff864e', 2);
      for (let j = 0; j < 12; j++) {
        ctx.rotate(TAU / 12);
        plate(ctx, [15, -3, 7 + Math.sin(t * 8), 1, 14, 3], '#ffe6a6', '#af4d32', 0.7);
      }
      halo(ctx, 0, 0, 8, '#ff5926');
      circle(ctx, 0, 0, 2.5, '#fff4a9');
    });
  }
  if (!e.burrowed && e.actionTimer < 0.85) {
    arc(ctx, 23 + e.actionTimer * 9, 0, TAU, '#ff9d72', 1.5);
  }
}

function hacker(ctx, e, t) {
  for (const tower of e.hackTargets) {
    const x = tower.x - e.x, y = tower.y - e.y;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -t * 45;
    line(ctx, 0, 0, x, y, '#f799ff', 1.6);
    ctx.setLineDash([]);
    circle(ctx, x, y, 12 + 14 * e.actionTimer, null, '#fb9aff', 1.5);
    const p = 1 - e.actionTimer / 0.85;
    circle(ctx, x * p, y * p, 2.6, '#fff');
  }
  ctx.rotate(e.angle);
  for (let i = -2; i <= 2; i++) {
    const y = i * 8, end = -45 + Math.abs(i) * 6;
    const wave = Math.sin(t * 6 + i * 1.8) * 5;
    for (const [color, width] of [[ink, 5], ['#b859ff', 2]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(-9, y / 2);
      ctx.bezierCurveTo(-22, y - wave, -30, y + wave * 2, end, y + wave);
      ctx.stroke();
    }
    circle(ctx, end, y + wave, 2, '#9cfff6');
  }
  const shell = metal(ctx, 23, '#efaeff', '#8738de', '#321761');
  plate(ctx, [-20, -12, -5, -24, 14, -19, 25, 0, 14, 19, -5, 24, -20, 12], shell);
  plate(ctx, [-15, -9, -4, -17, 15, -12, 20, 0, 15, 12, -4, 17, -15, 9], '#120d30', '#df80ff');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) circle(ctx, -11 + i * 5, side * (10 + i * 1.3), 1, '#7beaff');
  }
  ctx.rotate(-e.angle);
  const active = e.hackTargets.length > 0;
  const neon = active ? '#ff499e' : '#57ffe1';
  halo(ctx, 0, 0, 16, active ? '#de006d' : '#0085af');
  plate(ctx, [-13, 0, -5, -6, 5, -6, 13, 0, 5, 6, -5, 6], neon, '#fbe8ff', 1);
  circle(ctx, Math.sin(t * 3) * 4, 0, 5, ink);
  circle(ctx, Math.sin(t * 3) * 4, 0, 2, neon);
  ctx.fillStyle = neon;
  for (let i = 0; i < 5; i++) {
    const phase = Math.floor(t * 8) + i * 7;
    ctx.fillRect(Math.sin(phase) * 24 - 4, ((phase * 17) % 48) - 24, 3 + i, 1);
  }
}

function aegis(ctx, e, t) {
  const g = e.parts.generator;
  if (g.hp > 0) {
    line(ctx, 0, 0, g.x - e.x, g.y - e.y, '#1d84e5', 5);
    line(ctx, 0, 0, g.x - e.x, g.y - e.y, '#c1ffff', 1.5);
    circle(ctx, 0, 0, 33, '#53eeff17', '#62efff99', 1.5);
    for (let i = 0; i < 6; i++) arc(ctx, 30, i * TAU / 6 - t, 0.91, '#50efff', 2);
  }
  ctx.rotate(t * 0.7);
  const edge = g.hp > 0 ? '#89fcff' : '#59819d';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 6);
    plate(ctx, [6, -7, 18, -12, 26, 0, 18, 8, 14, 1], '#204a87', edge, 1.2);
    plate(ctx, [18, -9, 24, 0, 18, 3], '#369ede', '#2a68b4', 0.7);
    rivet(ctx, 18, -2, 1);
  }
  circle(ctx, 0, 0, 15, '#0a1c3d', edge, 2);
  ctx.rotate(-t * 2);
  plate(ctx, [0, -12, 10, 0, 0, 12, -10, 0], '#307dbd', edge);
  plate(ctx, [0, -12, 10, 0, 0, 4], '#bafaff', edge, 0.5);
  halo(ctx, 0, 0, 10, g.hp > 0 ? '#83ffff' : '#ff8952');
}

function fortress(ctx, e) {
  const stride = e.pathDistance / 5;
  const steel = metal(ctx, 20, '#b2c2ce', '#536175', '#26314a');
  for (const side of [-1, 1]) {
    withContext(ctx, () => {
      ctx.scale(1, side);
      for (let i = -1; i <= 1; i++) {
        const phase = stride + i * Math.PI * 0.66 + side * Math.PI / 2;
        const x = i * 18, foot = x * 1.45 + 5 * Math.sin(phase);
        const lift = 34 + 3 * Math.cos(phase);
        line(ctx, x, 14, foot, lift, ink, 9);
        line(ctx, x, 14, foot, lift, '#8f9baa', 4);
        roundedRect(ctx, foot - 6, lift - 4, 12, 8, 2, '#404964', ink, 2);
        line(ctx, foot - 3, lift + 2, foot + 3, lift + 2, '#ffb750', 1.5);
        circle(ctx, x, 18, 5, '#303f52', ink, 1.5);
      }
      if (e.parts[side === 1 ? 'plating' : 'drive'].hp <= 0) {
        circle(ctx, side * 12, 24, 7, ink, '#74313c', 2);
        line(ctx, side * 12 - 3, 25, side * 12 + 3, 23, '#ff9e43', 2);
      }
    });
  }
  plate(ctx, [-28, -15, -19, -21, 18, -21, 29, -10, 29, 10, 18, 21, -19, 21, -28, 15], steel, ink, 2);
  for (const side of [-1, 1]) {
    roundedRect(ctx, -24, side * 12 - 4, 23, 8, 2, ink, '#788898');
    for (let i = 0; i < 5; i++) line(ctx, -21 + i * 4, side * 12 - 2, -20 + i * 4, side * 12 + 2, '#ff7246', 2);
    line(ctx, 15, side * 9, 32, side * 9, ink, 7);
    line(ctx, 15, side * 9, 31, side * 9, '#a3b1bf', 3);
  }
  plate(ctx, [-9, -11, 6, -16, 20, -11, 23, 0, 20, 11, 6, 16, -9, 11], '#512d3f');
  line(ctx, 17, -7, 17, 7, ink, 6);
  line(ctx, 17, -6, 17, 6, '#ff633e', 2.6);
  reactor(ctx, 2, 0, 8, '#ff5536');
}

function moduleSprite(ctx, e, t) {
  const c = e.color;
  if (e.type === 'generator') {
    ctx.rotate(t * 2);
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      plate(ctx, [4, -6, 14, -4, 12, 5, 4, 6], '#225595', c);
    }
    reactor(ctx, 0, 0, 6, c);
  } else {
    roundedRect(ctx, -12, -10, 24, 20, 4, '#172237', ink, 2);
    roundedRect(ctx, -10, -9, 20, 18, 3, '#343e55', c, 2);
    if (e.type === 'drive') {
      reactor(ctx, 0, 0, 5, c);
      for (let i = 0; i < 4; i++) arc(ctx, 7, t * 4 + i * TAU / 4, 0.9, '#dbfbff', 2);
    } else {
      for (let i = -1; i <= 1; i++) {
        line(ctx, -6, i * 5 - 1, 0, i * 5 + 1, c, 2.4);
        line(ctx, 0, i * 5 + 1, 6, i * 5 - 1, c, 2.4);
      }
    }
  }
}

// Local origin at the enemy center; ships face along the positive X axis.
export function drawBossUnit(ctx, e, t) {
  withContext(ctx, () => {
    ctx.lineJoin = 'round';
    if (e.type === 'boss') return commander(ctx, t);
    if (e.type === 'veia') return veia(ctx, t);
    if (e.type === 'phantom') return phantom(ctx, t);
    if (e.type === 'worm') return worm(ctx, e, t);
    if (e.type === 'hacker') return hacker(ctx, e, t);
    if (e.type === 'aegis') return aegis(ctx, e, t);
    ctx.rotate(e.angle ?? 0);
    if (e.parentId) moduleSprite(ctx, e, t);
    else if (e.type === 'titan') titan(ctx, t);
    else if (e.type === 'broodmother') broodmother(ctx, t);
    else if (e.type === 'fighter') fighter(ctx, t);
    else if (e.type === 'carrier') carrier(ctx, e, t);
    else if (e.type === 'fortress') fortress(ctx, e);
  });
  if (e.flashTimer > 0 && !e.burrowed) {
    circle(ctx, 0, 0, e.size * 0.8, '#fff3', '#fff9', 1.5);
  }
}
