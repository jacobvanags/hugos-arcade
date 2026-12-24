/**
 * Map-local scenery. All gradients, procedural geometry and textures are
 * painted once. A painter can return a small game-clock-driven overlay.
 */
import { config } from '../config.js';

const { w, h } = config.gameArea;
const tau = Math.PI * 2;

// Keep the scenery stable across retries without consuming gameplay randomness.
export function randomFor(id) {
  let seed = 17;
  for (const char of String(id)) seed = Math.imul(seed, 31) + char.charCodeAt(0);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function polygon(ctx, color, ...points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fill();
}

function glow(ctx, x, y, r, color, alpha) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}

function stars(ctx, rand, count) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w, y = rand() * h;
    const size = 0.4 + rand() ** 4 * 1.4;
    ctx.fillStyle = '#cedbff88';
    ctx.fillRect(x, y, size, size);
    if (size > 1.7) glow(ctx, x, y, 7, '#8eacff', 0.45);
  }
}

// Single bounded batch for snow, ash, rain or migrating spores.
function drift(rand, color, count, dx, dy, streak = 0) {
  const dust = Array.from({ length: count }, () => ({
    x: rand() * w, y: rand() * h, speed: 0.45 + rand(), phase: rand() * tau,
  }));
  return (ctx, time) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const p of dust) {
      const t = time * p.speed;
      const sway = streak ? 0 : Math.sin(t + p.phase) * 6;
      const x = ((p.x + t * dx + sway) % w + w) % w;
      const y = ((p.y + t * dy) % h + h) % h;
      if (streak) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx * streak * p.speed, y + dy * streak * p.speed);
      } else {
        const r = 0.8 * p.speed;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, tau);
      }
    }
    if (streak) ctx.stroke();
    else ctx.fill();
  };
}

function station(ctx, rand) {
  const lamps = [];
  for (let y = -40; y < h; y += 100) {
    for (let x = -40; x < w; x += 120) {
      const plate = ctx.createLinearGradient(x, y, x + 45, y + 100);
      plate.addColorStop(0, '#1a2b40');
      plate.addColorStop(1, '#0c1324');
      polygon(ctx, plate, x + 10, y + 2, x + 108, y + 2, x + 118, y + 12,
        x + 118, y + 88, x + 108, y + 98, x + 12, y + 98, x + 2, y + 88, x + 2, y + 10);
      ctx.fillStyle = '#668ba335';
      ctx.fillRect(x + 11, y + 2, 97, 1);
      for (const dx of [10, 107]) {
        for (const dy of [11, 86]) disc(ctx, x + dx, y + dy, 1.8, '#070e1d');
      }
      if (rand() < 0.52) {
        ctx.fillStyle = '#070d1b';
        for (let i = 0; i < 7; i++) ctx.fillRect(x + 18 + i * 5, y + 75, 3, 14);
        ctx.fillRect(x + 78, y + 12, 24, 5);
        ctx.fillStyle = '#337a91';
        ctx.fillRect(x + 80, y + 13, 20, 2);
        glow(ctx, x + 90, y + 14, 22, '#00d7ff', 0.18);
        lamps.push({ x: x + 80, y: y + 13 });
      }
    }
  }
  // Inset observation ports with a blue atmospheric limb.
  for (const [x, y, r] of [[600, 124, 87], [125, 524, 77], [362, 250, 49]]) {
    ctx.save();
    disc(ctx, x, y, r + 10, '#080f1a');
    disc(ctx, x, y, r + 7, '#293a50');
    disc(ctx, x, y, r + 5, '#141f30');
    for (let i = 0; i < 16; i++) {
      const a = tau * i / 16;
      disc(ctx, x + (r + 3) * Math.cos(a), y + (r + 3) * Math.sin(a), 1.6, '#53697b');
    }
    disc(ctx, x, y, r, '#050815');
    ctx.clip();
    stars(ctx, rand, 1700);
    const sky = ctx.createRadialGradient(x + r, y + 2 * r, r, x + r, y + 2 * r, r * 2.3);
    sky.addColorStop(0, '#101b32');
    sky.addColorStop(0.65, '#1a4165');
    sky.addColorStop(0.74, '#6199b7');
    sky.addColorStop(0.76, '#22648a');
    sky.addColorStop(1, 'transparent');
    ctx.fillStyle = sky;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.restore();
  }
  return (ctx, time) => {
    ctx.fillStyle = '#87eeff99';
    for (const p of lamps) ctx.fillRect(p.x + Math.floor((time * 3 + p.y) % 4) * 5, p.y, 4, 2);
  };
}

function alien(ctx, rand) {
  // Wind-carved strata and phosphorescent fans on a red desert floor.
  for (let i = 0; i < 16; i++) {
    const x = rand() * w, y = rand() * h;
    glow(ctx, x, y, 170, '#c45835', 0.22);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5 + rand() * 0.4);
    for (let j = 0; j < 8; j++) {
      ctx.beginPath();
      ctx.moveTo(-112, 30);
      ctx.bezierCurveTo(-38, -90 + j * 11, 40, 10 + j * 9, 135, -44);
      ctx.strokeStyle = '#f59a6030';
      ctx.lineWidth = j === 0 ? 3 : 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }
  for (let i = 0; i < 24; i++) {
    const x = rand() * w, y = rand() * h;
    const tint = i % 3 ? '#60e8c2' : '#d97dff';
    glow(ctx, x, y, 38, tint, 0.16);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * tau);
    for (let j = 0; j < 9; j++) {
      const len = 9 + rand() * 16;
      ctx.rotate(tau / 9);
      polygon(ctx, '#1b1124', 0, 0, -5, -len * 0.7, 0, -len, 2, -len * 0.6);
      ctx.globalAlpha = 0.38;
      polygon(ctx, tint, 0, 0, -4, -len * 0.68, 0, -len);
      disc(ctx, 0, -len, 1.3, tint);
      ctx.globalAlpha = 1;
    }
    disc(ctx, 0, 0, 3, '#ff995b');
    ctx.restore();
  }
  return drift(rand, '#efcc9890', 26, 10, -6);
}

function asteroids(ctx, rand) {
  for (let i = 0; i < 52; i++) {
    const x = rand() * w;
    glow(ctx, x, h - 0.84 * x + rand() * 210 - 105, 120, i % 2 ? '#6745c4' : '#2c6db9', 0.12);
  }
  stars(ctx, rand, 570);
  ctx.save();
  ctx.translate(610, 105);
  ctx.rotate(-0.38);
  const planet = ctx.createRadialGradient(-37, -43, 4, -20, -27, 89);
  planet.addColorStop(0, '#9b817e');
  planet.addColorStop(0.6, '#654565');
  planet.addColorStop(1, '#170f29');
  ctx.strokeStyle = '#bea4c95c';
  for (const front of [false, true]) {
    for (const r of [89, 98, 106, 118]) {
      ctx.lineWidth = r === 98 ? 9 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.2, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
      ctx.stroke();
    }
    if (!front) disc(ctx, 0, 0, 69, planet);
  }
  ctx.restore();
  for (let i = 0; i < 70; i++) {
    const x = rand() * w, y = rand() * h, r = 2 + rand() ** 4 * 32;
    disc(ctx, x, y, r, '#37354c');
    disc(ctx, x + r * 0.1, y + r * 0.12, r * 0.94, '#1c1c32');
    for (let j = 0; j < 4; j++) {
      const u = x + (rand() - 0.5) * r, v = y + (rand() - 0.5) * r;
      disc(ctx, u, v + 1, r * 0.18, '#313148');
      disc(ctx, u, v, r * 0.18, '#111124');
    }
  }
  return drift(rand, '#c5cbff88', 7, -85, 36, 0.13);
}

function city(ctx, rand) {
  // Staggered rooftops, service alleys, edge neon and rows of lit windows.
  for (let y = -20; y < h; y += 80) {
    for (let x = -20; x < w; x += 80) {
      const tint = rand() > 0.5 ? '#ff38a6' : '#26d5ff';
      const rise = 7 + Math.floor(rand() * 15);
      ctx.fillStyle = '#09091a';
      ctx.fillRect(x + 4, y + 4, 71, 72);
      ctx.fillStyle = '#33214a';
      ctx.fillRect(x + 5, y + 4, 68, 68 - rise);
      ctx.fillStyle = '#16152c';
      ctx.fillRect(x + 6, y + 5, 66, 66 - rise);
      ctx.fillStyle = '#252640';
      ctx.fillRect(x + 11, y + 10, 21, 15);
      ctx.fillStyle = '#0a0c20';
      for (let j = 0; j < 4; j++) ctx.fillRect(x + 14 + j * 4, y + 12, 2, 11);
      ctx.fillStyle = tint;
      ctx.globalAlpha = 0.42;
      for (let j = 0; j < 12; j++) {
        for (let k = 0; k < rise - 4; k += 5) {
          if (rand() > 0.73) ctx.fillRect(x + 10 + j * 5, y + 74 - rise + k, 3, 2);
        }
      }
      if (rand() < 0.38) {
        ctx.fillRect(x + 71, y + 8, 2, 29);
        ctx.fillRect(x + 48, y + 5, 25, 2);
        glow(ctx, x + 71, y + 16, 30, tint, 0.65);
      }
      ctx.globalAlpha = 1;
    }
  }
  return drift(rand, '#91c3ff44', 44, -22, 110, 0.08);
}

function caves(ctx, rand) {
  const tips = [];
  for (let i = 0; i < 42; i++) {
    const x = rand() * w, y = rand() * h;
    const tint = ['#965cff', '#527dff', '#e467e7'][i % 3];
    glow(ctx, x, y, 85, tint, 0.24);
    for (let j = -1; j <= 1; j++) {
      const len = 16 + rand() * (j ? 28 : 55);
      const a = j * 0.55 + rand() * 0.3;
      const b = len * 0.18;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.globalAlpha = 0.54;
      polygon(ctx, tint, 0, 0, -b, -len * 0.68, 0, -len, b, -len * 0.68);
      polygon(ctx, '#130839', 0, 0, 0, -len * 0.62, b, -len * 0.68);
      polygon(ctx, '#e3e1ff', -b, -len * 0.68, 0, -len, 0, -len * 0.62);
      ctx.restore();
      if (!j) tips.push({ x: x + Math.sin(a) * len, y: y - Math.cos(a) * len });
    }
  }
  return (ctx, time) => {
    ctx.fillStyle = '#eddbffba';
    for (const p of tips) {
      const s = Math.max(0, Math.sin(time * 2 + p.x) - 0.78) * 18;
      if (!s) continue;
      ctx.fillRect(p.x - s, p.y, 2 * s, 1);
      ctx.fillRect(p.x, p.y - s, 1, 2 * s);
    }
  };
}

// Shared fracture geometry, with very different ice and magma treatments.
function fractures(ctx, rand, hot) {
  ctx.lineJoin = 'round';
  for (let i = 0; i < 26; i++) {
    const x = rand() * w, y = rand() * h;
    glow(ctx, x, y, hot ? 120 : 170, hot ? '#f43600' : '#70ceff', 0.27);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * tau);
    ctx.beginPath();
    ctx.moveTo(-120, 0);
    for (let j = -5; j <= 6; j++) {
      const v = rand() * 34 - 17;
      ctx.lineTo(j * 20, v);
      if (rand() < 0.25) {
        ctx.lineTo(j * 20 + 4, v - 19);
        ctx.lineTo(j * 20 + 25, v - 32);
        ctx.moveTo(j * 20, v);
      }
    }
    ctx.strokeStyle = hot ? '#8e230970' : '#a1eaff35';
    ctx.lineWidth = hot ? 8 : 4;
    ctx.stroke();
    ctx.strokeStyle = hot ? '#ef5315ab' : '#091d36';
    ctx.lineWidth = hot ? 3 : 1.5;
    ctx.stroke();
    if (hot) {
      ctx.strokeStyle = '#ffc54ca6';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([16, 12]);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (!hot) {
    for (let i = 0; i < 50; i++) {
      const x = rand() * w, y = rand() * h;
      const snow = ctx.createLinearGradient(x, y, x + 8, y + 38);
      snow.addColorStop(0, '#a9ddff4a');
      snow.addColorStop(1, '#5487ae00');
      ctx.beginPath();
      ctx.moveTo(x - 105, y + 40);
      ctx.quadraticCurveTo(x, y - 17, x + 90, y + 6);
      ctx.lineTo(x + 90, y + 46);
      ctx.fillStyle = snow;
      ctx.fill();
    }
  }
  return hot ? drift(rand, '#ffaa50ad', 33, -4, -23) : drift(rand, '#e1faffb3', 57, 16, 24);
}

function rift(ctx, rand) {
  stars(ctx, rand, 430);
  const x = 600, y = 480;
  glow(ctx, x, y, 293, '#8d23fc', 0.65);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.64);
  for (let i = 0; i < 74; i++) {
    const r = 68 + i * 4.1;
    const a = rand() * tau;
    ctx.strokeStyle = i % 3 ? '#bf79ff47' : '#5eebff50';
    ctx.lineWidth = 0.6 + rand() * 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.44, i * 0.009, a, a + rand() * Math.PI);
    ctx.stroke();
  }
  disc(ctx, 0, 0, 55, '#bf68ff');
  disc(ctx, -1, 2, 54, '#08051c');
  ctx.restore();
  return (ctx, time) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.64);
    ctx.strokeStyle = '#ffbeff88';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const r = 84 + i * 8;
      const a = time * 90 / r + i * 4;
      ctx.moveTo(r * Math.cos(a), r * 0.46 * Math.sin(a));
      ctx.ellipse(0, 0, r, r * 0.46, 0, a, a + 0.14);
    }
    ctx.stroke();
    ctx.restore();
  };
}

function custom(ctx, rand, theme) {
  for (const d of theme.decorations || []) {
    if (d.type === 'light') {
      glow(ctx, d.x, d.y, (d.radius || 3) * 6, d.color, 0.5);
      disc(ctx, d.x, d.y, d.radius || 3, d.color);
    } else if (d.type === 'panel') {
      ctx.fillStyle = d.color;
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = '#ffffff18';
      ctx.strokeRect(d.x, d.y, d.w, d.h);
    }
  }
  return drift(rand, '#ffffff70', 24, 3, -5);
}

const painters = new Map([
  ['space-station', station], ['alien-planet', alien], ['asteroid-field', asteroids],
  ['cyberpunk-city', city], ['crystal-caves', caves], ['quantum-rift', rift],
  ['frozen-tundra', (ctx, rand) => fractures(ctx, rand, false)],
  ['volcanic-core', (ctx, rand) => fractures(ctx, rand, true)],
]);

export function paintEnvironment(ctx, id, theme) {
  const rand = randomFor(id);
  ctx.save();
  glow(ctx, w * 0.35, h * 0.42, w * 0.75, theme.accentColor, 0.09);
  const animate = (painters.get(id) || custom)(ctx, rand, theme);
  // Fine grain and edge falloff tie the layers together below the play grid.
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff14' : '#00000028';
    ctx.fillRect(rand() * w, rand() * h, 1.3, 1);
  }
  const shade = ctx.createRadialGradient(w / 2, h / 2, 180, w / 2, h / 2, 520);
  shade.addColorStop(0, '#0303110a');
  shade.addColorStop(1, '#03031188');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  return animate;
}
