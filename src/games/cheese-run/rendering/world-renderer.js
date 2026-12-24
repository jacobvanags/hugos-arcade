import { config } from '../config.js';

const ink = '#19192e';
const mint = '#91ffe4';
const gold = '#ffcf53';
const coral = '#ff5366';
const tau = Math.PI * 2;
const { sin, cos } = Math;

function box(c, x, y, w, h, color, r = 0) {
  c.fillStyle = color;
  if (!r || !c.roundRect) return c.fillRect(x, y, w, h);
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function oval(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, tau);
  c.fill();
}

function line(c, color, width, ...points) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function shade(c, top, bottom, ...colors) {
  const gradient = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

function glow(c, x, y, size, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, size);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  box(c, x - size, y - size, size * 2, size * 2, g);
}

function arrows(c, width, y, t, color) {
  for (let j = 12 + ((t % 24) + 24) % 24; j < width - 6; j += 24) {
    const x = j - width / 2;
    line(c, color, 2.5, x - 5, y - 4, x, y, x - 5, y + 4);
  }
}

function toaster(c, item, t) {
  const pop = sin(item.cooldown / 0.75 * Math.PI);
  glow(c, 0, -12, 36, '#ff942b55');
  box(c, -21, -15, 42, 20, ink, 7);
  box(c, -19, -13, 38, 16, shade(c, -13, 3, '#ffc9ab', '#ff6154', '#aa3240'), 5);
  box(c, -14, -12, 28, 5, ink, 2);
  box(c, 19, -8, 6, 4, '#fff3d5', 2);
  c.save();
  c.translate(0, -9 - 30 * pop + sin(t * 4));
  c.rotate(pop * 0.3);
  box(c, -10, -12, 20, 13, '#a14a23', 3);
  box(c, -13, -17, 26, 10, '#c76a28', 5);
  box(c, -8, -13, 16, 12, '#ffdf94', 3);
  box(c, -11, -15, 22, 7, '#ffedb3', 4);
  box(c, -4, -12, 8, 6, '#fff6ad', 2);
  box(c, -4, -10, 8, 4, gold, 1);
  c.restore();
  oval(c, -12, -3, 2, 2, pop ? '#ffb994' : mint);
  line(c, '#fff', 2, -4, -1, 0, -5, 4, -1);
}

function jet(c, item, t) {
  const spray = item.kind === 'spray';
  const h = item.power * (spray ? 92 : 116);
  if (spray) {
    for (let i = -3; i <= 3; i++) {
      const dx = (i + sin(t * 5)) * 16 * item.power;
      c.beginPath();
      c.moveTo(0, -9);
      c.quadraticCurveTo(dx * 0.35, -h * 1.5 - 10, dx, -h * 0.6 - 9);
      c.strokeStyle = '#65dbff80';
      c.lineWidth = 2;
      c.stroke();
      const u = (t * 2 + i * 0.27 + 1) % 1;
      oval(c, dx * u, -9 - h * u * (3 - 2.4 * u), 2, 3, '#d2ffff');
    }
    box(c, -5, -14, 10, 14, '#4daf70', 2);
    box(c, -14, -15, 28, 7, gold, 4);
    oval(c, 0, -12, 4, 4, '#ff8256');
  } else {
    box(c, -15, -h - 6, 30, h, shade(c, -h - 7, -6, '#e6faff00', '#fff1cd75'));
    for (let i = 0; i < 10; i++) {
      const u = (t * 1.65 + i / 10) % 1;
      c.globalAlpha = (1 - u) * 0.52;
      oval(c, sin(i * 7 + t * 4) * 10, -7 - h * u, 4 + 10 * u, 6 + 10 * u, '#f1fcff');
    }
    c.globalAlpha = 1;
    box(c, -21, -6, 42, 10, ink, 4);
    for (let i = -15; i <= 15; i += 6) box(c, i - 1, -5, 3, 7, '#a4cbd4', 1);
    for (let i = 0; i < 2; i++) {
      const y = -15 - ((t * 54 + i * 26) % 52) * item.power;
      line(c, '#fff6cf', 2, -5, y, 0, y - 5, 5, y);
    }
  }
}

function rollingPin(c, item) {
  c.translate(item.cx - item.x, 0);
  if (item.cooldown) c.scale(1, 0.48);
  oval(c, 0, 0, 26, 3, '#170d264d');
  box(c, -25, -14, 50, 8, '#84362e', 4);
  box(c, -24, -13, 48, 3, '#ee6950', 1);
  box(c, -17, -21, 34, 21, ink, 6);
  box(c, -15, -20, 30, 19, shade(c, -20, -1, '#f0a562', '#ffe7a2', '#b45b34'), 5);
  for (let i = 0; i < 3; i++) {
    const a = item.cx / 10 + i * tau / 3;
    if (cos(a) > 0) line(c, '#a94a2580', 1.6, -12, -10 + 8 * sin(a), 11, -10 + 8 * sin(a));
  }
  box(c, -13, -19, 3, 17, '#a94a2580');
  box(c, 10, -19, 3, 17, '#a94a2580');
}

function cereal(c, item, t) {
  c.save();
  c.translate(0, -163);
  c.rotate(0.55 + sin(t * 5) * 0.08);
  box(c, -16, -20, 32, 40, ink, 3);
  box(c, -14, -18, 28, 36, '#eb5764', 2);
  box(c, -14, -13, 28, 8, '#fff3b3');
  box(c, -14, 12, 28, 6, '#ad3848');
  oval(c, 0, 4, 9, 8, gold);
  oval(c, 0, 4, 4, 4, '#dc5660');
  line(c, '#ffd890', 3, -12, 18, -17, 23);
  c.restore();
  if (item.active) {
    const x = item.cx - item.x;
    const y = item.cy - item.y;
    const color = [gold, '#ff8ca2', mint][item.cycle % 3];
    glow(c, x, y, 24, color + '70');
    oval(c, x, y - 16, 2, 2, color);
    oval(c, x + 3, y - 24, 1.5, 1.5, '#fff');
    c.translate(x, y);
    c.rotate(t * 5);
    oval(c, 0, 0, 10, 10, '#a25226');
    oval(c, 0, -1, 9, 9, color);
    oval(c, 0, 0, 4, 4, '#663027');
    line(c, '#fffbd6', 2, -5, -5, -2, -7);
  } else if (item.cooldown) {
    for (let i = 0; i < 8; i++) {
      const r = 8 + (0.42 - item.cooldown) * 58;
      oval(c, cos(i * tau / 8) * r, item.catchY - item.y + sin(i * tau / 8) * r, 2, 2, gold);
    }
  }
}

function shelf(c, item, t) {
  const { width, broken, cooldown } = item;
  c.translate(-width / 2, 0);
  if (broken) {
    c.globalAlpha = cooldown < 0.5 ? 0.65 + sin(t * 24) * 0.25 : 0.25;
    c.setLineDash([5, 5]);
    line(c, '#ffe9b6', 2, 0, 0, width, 0);
    c.setLineDash([]);
  }
  if (broken && cooldown < 1.68) return;
  for (let x = 0; x < width; x += 16) {
    c.save();
    const age = broken ? 2.2 - cooldown : 0;
    c.translate(x + 8, age * age * 550 + (cooldown ? sin(t * 56 + x) * 2 : 0));
    c.rotate(age * sin(x + 1) * 6);
    box(c, -8, -2, 16, 13, '#843b30', 2);
    box(c, -8, -2, 16, 9, cooldown ? coral : '#f6ad57', 1);
    box(c, -8, -2, 16, 2, '#ffe7b8');
    line(c, '#7c3830', 2, 0, 0, -3, 4, 2, 5, 0, 9);
    c.restore();
  }
}

function blade(c, x, y, size, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  c.beginPath();
  c.moveTo(-30, 0);
  c.bezierCurveTo(-15, -14, 14, -10, 30, 0);
  c.bezierCurveTo(12, 18, -23, 14, -30, 0);
  c.fillStyle = shade(c, -9, 11, '#dcff73', '#5ad564', '#207752');
  c.fill();
  line(c, '#e7ffb0', 1.6, -27, 0, 0, 2, 26, 0);
  for (let i = -14; i < 15; i += 9) line(c, '#288d52', 1.5, i, 4, i + 5, 8);
  oval(c, -12, -4, 3, 2.5, '#ddffff');
  c.restore();
}

function garden(c, item, t) {
  const x = item.cx - item.x;
  const y = item.cy - item.y;
  if (item.kind === 'leaf') {
    blade(c, x, y + 3, 1, sin(t * 3) * 0.09);
    return;
  }
  line(c, '#205341', 7, 0, -item.y, 0, -104, x, y);
  line(c, '#94ce48', 3, -1, -item.y, -1, -104, x - 1, y);
  for (let i = 0; i < 5; i++) {
    const u = i / 5;
    const dir = i % 2 ? 1 : -1;
    blade(c, x * u + dir * 8, -104 + u * (104 + y), 0.35, dir * -0.55);
  }
  oval(c, x, y, 10, 10, '#7d572b');
  oval(c, x, y - 1, 9, 9, gold);
  oval(c, x, y - 1, 5, 5, '#1e4931');
}

function water(c, item, t) {
  const w = item.width;
  const y = item.kind === 'tide' ? item.cy - item.y : -22;
  const color = shade(c, y, 2, '#51fadd88', '#1496ac70', '#153f7155');
  c.beginPath();
  for (let i = 0; i <= w; i += 8) {
    const h = y + 2 * sin(i / 12 - t * 5) + sin(i / 5 - t * 3);
    c.lineTo(i - w / 2, h);
  }
  c.strokeStyle = '#83ffe4cd';
  c.lineWidth = 2;
  c.stroke();
  c.lineTo(w / 2, 0);
  c.lineTo(-w / 2, 0);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  for (let i = 0; i < w / 20; i++) {
    const x = (i * 73 + t * item.speed) % w - w / 2;
    const h = y * ((i * 0.33 + t * 0.55) % 1);
    oval(c, x, h, 2, 2, '#cefffaaa');
  }
  if (item.kind === 'current') arrows(c, w, -11, t * item.speed, '#defff9');
}

function pipe(c, item, t) {
  const dx = item.exitX - item.x;
  const dy = item.exitY - item.y;
  c.setLineDash([3, 10]);
  c.lineDashOffset = -t * 35;
  line(c, '#8cfede88', 3, 0, 6, 0, 19, dx, 19, dx, dy);
  c.setLineDash([]);
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) c.translate(dx, dy);
    const steel = shade(c, -12, 3, '#c0ffec', '#43c4b2', '#206375', '#294065');
    box(c, -16, -6, 32, 23, '#194e63', 4);
    box(c, -11, 0, 5, 16, '#3bacca');
    box(c, -21, -12, 42, 15, steel, 4);
    oval(c, 0, -11, 18, 5, mint);
    oval(c, 0, -11, 15, 3.5, '#123452');
    const y = -22 + sin(t * 6) * 3;
    line(c, i ? mint : gold, 3, -6, y, 0, y + (i ? -6 : 6), 6, y);
    if (item.cooldown) {
      glow(c, 0, -14, 32, '#87ffe688');
      for (let j = 0; j < 9; j++) {
        const age = 0.9 - item.cooldown;
        oval(c, sin(j * 4) * age * 48, -12 - age * (90 + j * 9) + age * age * 220, 3, 3, mint);
      }
    }
    c.restore();
  }
}

function wind(c, item, t) {
  const w = item.width;
  if (item.speed < 0) c.scale(-1, 1);
  c.globalAlpha = 0.3 + 0.55 * item.power;
  for (let i = 0; i < 12; i++) {
    const x = (t * Math.abs(item.speed) * 1.5 + i * 67) % (w - 54) - w / 2;
    const y = -12 - i * 17 + sin(t * 3 + i) * 5;
    line(c, '#b8e4ffab', 1.6, x, y, x + 23, y, x + 37, y - 3);
    if (i % 3) line(c, '#f6ffff', 2, x + 33, y - 6, x + 40, y - 3, x + 35, y + 2);
    else blade(c, x + 42, y, 0.22, t * 5 + i);
  }
}

function zipline(c, item, game, t) {
  const half = item.width / 2;
  for (const x of [-half, half]) {
    const y = x < 0 ? 0 : 56;
    box(c, x - 4, y, 8, 76, '#474b77', 4);
    box(c, x - 3, y, 2, 76, '#9397b3');
    oval(c, x, y, 7, 7, ink);
    oval(c, x, y, 5, 5, gold);
  }
  line(c, ink, 6, -half, 0, half, 56);
  line(c, '#cad2ee', 2, -half, 0, half, 56);
  const riding = game.worldState.ride === item;
  const x = riding ? game.player.x - item.x : -half + 18;
  const y = 56 * (x + half) / item.width;
  box(c, x - 9, y - 5, 18, 11, '#ff9b41', 4);
  oval(c, x, y, 4, 4, ink);
  line(c, gold, 3, x, y + 4, x, y + 14);
  line(c, mint, 4, x - 9, y + 14, x + 9, y + 14);
  if (riding) glow(c, x - 7, y, 20 + sin(t * 35) * 5, '#ffdb5080');
}

function lightning(c, item, t) {
  const { warning, active } = item;
  const color = active ? '#fffbd5' : warning ? '#bd9dee' : '#6d6999';
  if (warning) {
    box(c, -14, -225, 28, 225, '#ff834820');
    c.setLineDash([4, 6]);
    line(c, gold, 2, 0, -225, 0, 0);
    c.setLineDash([]);
    oval(c, 0, 0, 20, 4, coral);
  }
  if (active) {
    const path = [0, -225];
    for (let i = 1; i < 13; i++) path.push(sin(i * 7 + Math.floor(t * 29)) * 11, -225 + i * 17);
    path.push(0, 0);
    line(c, '#9376ff77', 21, ...path);
    line(c, '#82f4ff', 8, ...path);
    line(c, '#ffffff', 4, ...path);
    glow(c, 0, -5, 50, '#cdfbffda');
  }
  c.translate(0, -228 + 3 * sin(t * 3));
  for (let i = -1; i <= 1; i++) {
    oval(c, i * 17, i ? 1 : -7, i ? 15 : 19, i ? 12 : 18, color);
  }
  oval(c, 0, 5, 26, 9, active ? mint : '#595078');
  if (warning || active) line(c, gold, 4, 3, -8, -6, 3, 5, 3, -2, 13);
}

function belt(c, item, t) {
  if (item.speed < 0) c.scale(-1, 1);
  const { width } = item;
  box(c, -width / 2, -4, width, 18, ink, 8);
  box(c, -width / 2 + 2, -2, width - 4, 14, '#48546d', 7);
  const distance = t * Math.abs(item.speed);
  arrows(c, width - 24, 5, distance, gold);
  for (const x of [8 - width / 2, width / 2 - 8]) {
    oval(c, x, 5, 6, 6, '#a9b7d9');
    oval(c, x, 5, 4, 4, ink);
    oval(c, x + cos(distance / 6) * 3, 5 + sin(distance / 6) * 3, 1.5, 1.5, '#fff');
  }
}

function machinery(c, item, t) {
  const { active, warning, width, drop } = item;
  const light = active ? coral : warning ? (sin(t * 23) > 0 ? gold : '#ff6f33') : mint;
  if (item.kind === 'laser') {
    const w = width / 2;
    if (active) {
      box(c, -w, -23, width, 18, shade(c, -23, -5, '#ff183000', '#ff355faa', '#ff183000'));
      line(c, coral, 5, -w, -14, w, -14);
      line(c, '#fff9e8', 2, -w, -14, w, -14);
    } else if (warning) {
      c.setLineDash([4, 5]);
      line(c, gold, 2, -w, -14, w, -14);
      c.setLineDash([]);
    }
    for (const x of [-w, w]) {
      box(c, x - 5, -21, 10, 23, ink, 3);
      box(c, x - 3, -19, 6, 19, '#7987a6', 2);
      oval(c, x, -14, 4, 4, light);
      glow(c, x, -14, 13, light + '88');
    }
    return;
  }
  if (warning) {
    box(c, -21, -85, 42, 85, '#ff63452b');
    line(c, light, 3, -8, -22, 0, -15, 8, -22);
  }
  box(c, -10, -112, 20, drop * 86 + 15, '#506079');
  box(c, -7, -112, 5, drop * 86 + 15, '#cad8f2');
  box(c, -25, -128, 50, 19, ink, 5);
  for (let i = -1; i <= 1; i++) oval(c, i * 12, -119, 4, 4, light);
  c.translate(0, -86 + drop * 86);
  box(c, -24, -23, 48, 23, ink, 4);
  box(c, -22, -21, 44, 9, shade(c, -21, -12, '#b2c1db', '#53627a'), 2);
  for (let i = -20; i < 20; i += 10) line(c, gold, 4, i, -4, i + 6, -10);
  box(c, -21, -2, 42, 2, light);
}

const hints = {
  toast: 'Toast boost!', steam: 'Ride the steam', pin: 'Stomp to bounce',
  cereal: 'Catch to refill jump', shelf: 'Cracks underfoot!',
  leaf: 'Ride the leaf', vine: 'Leap to grab', spray: 'Ride the spray',
  tide: 'Jump to swim', pipe: 'Land to travel', current: 'Fast current',
  zip: 'Leap to zip', bolt: 'Dodge the strike', belt: 'Jump for speed',
  laser: 'Jump the beam', press: 'Wait for green',
};

function hint(c, item, game) {
  const riding = game.worldState.ride === item;
  const text = riding ? 'Jump to release' : hints[item.kind];
  const x = riding ? game.player.x : item.x - (item.width || 0) / 2;
  const y = Math.max(game.camera.y + 72, riding ? game.player.y - 55 : item.y - 64);
  c.font = 'bold 13px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(text).width + 18;
  box(c, x - w / 2, y - 11, w, 22, '#111528eb', 7);
  c.fillStyle = item.warning ? gold : '#fff9db';
  c.fillText(text, x, y);
}

export function renderWorld(ctx, game) {
  const state = game.worldState;
  if (!state) return;
  const left = game.camera.x - 120;
  const right = left + config.width + 240;
  const t = game.levelTime;
  let clue = state.ride;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const item of state.items) {
    const { x, y, kind } = item;
    const half = (item.width || 0) / 2;
    if ((item.exitX || x) + half < left || x - half > right) continue;
    const ahead = x - half - game.player.x;
    if (!clue && hints[kind] && ahead > 42 && ahead < 192 && Math.abs(game.player.y - y) < 104) {
      clue = item;
    }
    ctx.save();
    ctx.translate(x, y);
    switch (kind) {
      case 'toast': toaster(ctx, item, t); break;
      case 'spray':
      case 'steam': jet(ctx, item, t); break;
      case 'pin': rollingPin(ctx, item); break;
      case 'cereal': cereal(ctx, item, t); break;
      case 'shelf': shelf(ctx, item, t); break;
      case 'vine':
      case 'leaf': garden(ctx, item, t); break;
      case 'current':
      case 'tide': water(ctx, item, t); break;
      case 'pipe': pipe(ctx, item, t); break;
      case 'wind': wind(ctx, item, t); break;
      case 'zip': zipline(ctx, item, game, t); break;
      case 'bolt': lightning(ctx, item, t); break;
      case 'belt': belt(ctx, item, t); break;
      case 'laser':
      case 'press': machinery(ctx, item, t); break;
    }
    ctx.restore();
  }
  if (clue) hint(ctx, clue, game);
  ctx.restore();
}
