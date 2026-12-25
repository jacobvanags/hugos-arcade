import { coordinates, tileIndex, worlds } from './planets.js';
import { buildings } from './industry.js';

const ink = '#101931', white = '#f2f6ed', teal = '#68f5e0', orange = '#ffa65b';
const palettes = [
  ['#3c897e', '#418174', '#427988', '#204756', '#163044', '#8ed6ae', '#186b83'],
  ['#bb674a', '#ae5346', '#a25250', '#703947', '#48293c', '#eeb06f', '#a34233'],
  ['#80aec8', '#688fac', '#729dbc', '#404e88', '#293463', '#d8fcff', '#4b559d'],
];

export function rect(c, x, y, w, h, radius, fill, edge) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fillStyle = fill;
  c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = 1.5; c.stroke(); }
}

export function oval(c, x, y, rx, ry, fill, rotation = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

export function shape(c, color, ...coords) {
  c.beginPath();
  c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.fillStyle = color;
  c.fill();
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  oval(c, x, y, r, r, g);
}

export function planet(c, x, y, r, index, rings = false) {
  c.save();
  c.translate(x, y);
  c.rotate(-.29);
  const [bright, mid, dark] = [
    ['#aeffd6', '#278aab', '#1a2965'], ['#ffe7aa', '#ee7454', '#6a2953'], ['#c9ffff', '#8484ee', '#362c79'],
  ][index % 3];
  glow(c, 0, 0, r * 1.5, mid + '88');
  if (rings) oval(c, 0, 0, r * 1.7, r * .27, bright + '85');
  c.save();
  oval(c, 0, 0, r, r, mid);
  c.clip();
  for (let i = -6; i <= 6; i++) {
    oval(c, Math.sin(i * 8) * r * .65, r * i / 7, r * .78, r * .075, i % 2 ? dark + '55' : bright + '60');
  }
  const shade = c.createRadialGradient(-r * .56, -r * .65, 0, -r * .56, -r * .65, r * 1.8);
  shade.addColorStop(0, bright);
  shade.addColorStop(.45, mid + '22');
  shade.addColorStop(.85, dark + 'ef');
  shade.addColorStop(1, '#100f35');
  oval(c, 0, 0, r, r, shade);
  c.restore();
  if (rings) {
    for (const [s, w] of [[1.72, .035], [1.54, .12], [1.37, .025]]) {
      c.beginPath();
      c.ellipse(0, 0, r * s, r * s * .19, 0, 0, Math.PI);
      c.strokeStyle = bright;
      c.lineWidth = w * r;
      c.stroke();
    }
  }
  c.restore();
}

export function sky(c, index, t, showPlanets = true) {
  rect(c, 0, 0, 1152, 720, 0, '#080f23');
  glow(c, 211, 439, 513, ['#154363', '#622640', '#282e72'][index % 3]);
  glow(c, 665, 217, 413, '#442c7399');
  for (let i = 1; i < 254; i++) {
    const x = (i * 149.3) % 1152, y = (i * i * 3.61) % 720;
    const w = i % 13 ? 1.55 : 3;
    c.fillStyle = i % 4 ? '#8eacda88' : '#ffffffcc';
    c.fillRect(x, y, w, w);
    if (i % 23 === 0) {
      const s = 4 + 2 * Math.sin(t * 2 + i);
      c.fillRect(x - s, y, s * 2, 1);
      c.fillRect(x, y - s, 1, s * 2);
    }
  }
  if (!showPlanets) return;
  planet(c, 674, 177, 56, (index + 2) % 3, true);
  planet(c, 569, 133, 14, (index + 1) % 3);
}

function rock(c, x, y, w, h, colors) {
  const [light, mid, shadow] = colors;
  shape(c, mid, x - w, y, x - w * .42, y - h, x + w * .25, y - h * .9, x + w, y, x, y + w * .49);
  shape(c, shadow, x, y + w * .49, x + w * .25, y - h * .9, x + w, y);
  shape(c, light, x - w, y, x - w * .42, y - h, x + w * .25, y - h * .9, x - w * .35, y - h * .4);
}

const stones = {
  i: ['#cdffff', '#68ddfc', '#317cca'],
  o: ['#ffe0a2', '#f69a51', '#af4854'],
  r: ['#8c9eb8', '#596380', '#35415e'],
  s: [white, '#c4d9e4', '#8197b6'],
  u: ['#daf18c', '#91db68', '#196452'],
  c: ['#ffc5ff', '#ad69f1', '#8b75db'],
  h: ['#8c9eb8', '#596380', '#35415e'],
};

function terrain(c, tile, t, discovered) {
  if (stones[tile]) {
    const h = tile === 'r' ? 32 : tile === 'i' || tile === 'h' ? 27 : tile === 'c' ? 38 : 17;
    oval(c, 3, 5, 33, 11, '#07133355');
    rock(c, 6, -2, 19, h, stones[tile]);
    rock(c, -15, 5, 13, h * .7, stones[tile]);
    rock(c, 24, 7, 11, h * .54, stones[tile]);
    if (tile === 'r') rock(c, -9, -8, 14, 39, stones.r);
    if (tile === 'h') oval(c, 0, 1, 12, 11, ink);
  } else if (tile === 'v' || tile === 'w' || tile === 'b' || tile === 'd') {
    const color = tile === 'v' ? orange : tile === 'd' ? '#ffe0a2' : '#cdffff';
    oval(c, -8, -4, 20, 2, color);
    oval(c, 10, 6, 11, 2, color);
  } else if (tile === 'g') {
    for (const x of [-18, 0, 17]) {
      const y = x === 0 ? -6 : 4;
      rect(c, x - 2, y - 15, 4, 23, 2, '#374559');
      oval(c, x, y - 12, 11, 13, '#196452');
      oval(c, x - 3, y - 17, 9, 9, '#91db68');
      oval(c, x - 6, y - 20, 4, 4, '#daf18c');
    }
  } else if (tile === '?') {
    oval(c, 0, 3, 22, 9, '#283457');
    oval(c, 0, 1, 20, 7, '#8b75db');
    oval(c, 0, 0, 16, 5, ink);
    if (discovered) return;
    const y = -20 + Math.sin(t * 3) * 4;
    glow(c, 0, y, 32, '#ce8effcc');
    shape(c, '#ffc5ff', 0, y - 15, 10, y, 0, y + 15, -10, y);
    shape(c, '#ad69f1', 0, y - 15, 10, y, 0, y + 15);
  }
}

function pod(c, x, y, r, height, color) {
  rect(c, x - r, y - height, 2 * r, height, 1, '#8197b6');
  oval(c, x, y, r, r * .36, '#8197b6');
  rect(c, x - r, y - height, r * .72, height, 3, '#c4d9e4');
  rect(c, x + r * .53, y - height, r * .47, height, 2, '#465577');
  oval(c, x, y - height, r, r * .39, white);
  oval(c, x, y - height, r * .7, r * .24, color);
  rect(c, x - r * .66, y - height * .6, r * 1.22, 5, 2, ink);
  rect(c, x - r * .55, y - height * .6 + 1, r * .84, 2, 1, color);
}

export function rocket(c, x, y, scale, t, flying = false) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  if (flying) {
    glow(c, 0, 12, 36, '#ff714dce');
    shape(c, orange, -7, -3, 0, 30 + Math.sin(t * 20) * 6, 7, -3);
    shape(c, white, -4, -3, 0, 18, 4, -3);
  }
  shape(c, '#ed5b46', -17, 3, -16, -12, 0, -32, 16, -12, 17, 3, 0, -6);
  oval(c, 0, -23, 10, 25, white);
  shape(c, '#eb614e', -9, -35, 0, -52, 9, -35);
  oval(c, 1, -24, 7, 7, ink);
  oval(c, 0, -25, 5, 5, '#53e4ff');
  rect(c, -7, -5, 14, 6, 2, '#3b4e6e');
  c.restore();
}

// Disambiguate buildings with the same initials before the first frame.
const badges = { clinic: 'MD', recycler: 'RE', oasis: 'OA' };
for (const [key, b] of Object.entries(buildings)) {
  if (!b.art || b.art === key || badges[key]) continue;
  const words = b.name.split(' ');
  badges[key] = (words.length > 1 ? words[0][0] + words[1][0] : key.slice(0, 2)).toUpperCase();
}

export function building(c, key, t) {
  const kind = buildings[key]?.art ?? key;
  oval(c, 4, 6, 38, 15, '#0d1b39a6');
  oval(c, 0, 1, 33, 14, '#223555');
  oval(c, 0, -3, 33, 14, '#879bb6');
  oval(c, 0, -4, 28, 11, '#394f6d');
  if (kind === 'hub' || kind === 'home') {
    const main = kind === 'hub';
    pod(c, 0, -7, 24, main ? 31 : 20, main ? orange : teal);
    pod(c, -19, 2, 12, 16, teal);
    pod(c, 18, 2, 12, 16, teal);
    if (main) {
      pod(c, 0, -38, 13, 10, '#328bda');
      rect(c, -2, -70, 3, 22, 1, white);
      shape(c, '#ff7456', 0, -71, 20, -68 + Math.sin(t * 4) * 2, 0, -59);
    }
  } else if (kind === 'solar') {
    for (const x of [-17, 15]) {
      rect(c, x - 3, -25, 6, 24, 2, '#b9cfe9');
      c.save();
      c.translate(x, -25);
      c.transform(1, .28, -.35, .9, 0, 0);
      rect(c, -15, -15, 30, 30, 2, '#283573', '#d0f3ff');
      for (let i = 0; i < 9; i++) rect(c, -13 + (i % 3) * 9, -13 + Math.floor(i / 3) * 9, 8, 8, 1, i % 2 ? '#4377dc' : '#679fff');
      c.restore();
    }
  } else if (kind === 'mine') {
    pod(c, -12, 0, 16, 23, orange);
    for (const x of [6, 19]) rect(c, x, -45, 6, 44, 2, '#f69043', ink);
    rect(c, 2, -47, 27, 7, 2, white);
    rect(c, 12, -35 + Math.sin(t * 5) * 6, 7, 22, 1, ink);
    rect(c, 10, -26 + Math.sin(t * 5) * 6, 11, 6, 2, gold);
  } else if (key === 'pipeline') {
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const [width, color] of [[20, ink], [16, '#61b3df'], [7, '#bcffff']]) {
      c.beginPath();
      c.moveTo(-21, -1);
      c.lineTo(-21, -19);
      c.lineTo(19, -19);
      c.lineTo(19, -1);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    for (const x of [-13, 7]) rect(c, x, -30, 7, 22, 2, '#276398', ink);
    c.restore();
  } else if (key === 'reclaimer') {
    pod(c, 0, 0, 24, 35, '#2a9ce2');
    shape(c, '#70edff', 0, -34, -9, -20, 9, -20);
    oval(c, 0, -20, 9, 9, '#70edff');
    oval(c, -3, -21, 2, 4, white);
  } else if (kind === 'pump') {
    for (const x of [-14, 12]) {
      pod(c, x, 0, 13, x < 0 ? 37 : 26, '#58dfff');
      rect(c, x - 4, -15, 6, 12, 3, '#76edff');
    }
  } else if (kind === 'port') {
    for (const x of [-20, 16]) rect(c, x, -33, 5, 34, 2, gold);
    rocket(c, 0, -5, 1.12, t);
  } else {
    const park = kind === 'park';
    oval(c, 0, -6, 26, 13, '#4ab775');
    terrain(c, 'g', t);
    if (park) {
      for (let i = -2; i <= 2; i++) oval(c, i * 7, 7, 3, 3, i % 2 ? '#ff91bb' : '#fff796');
    } else {
      oval(c, 0, -16, 28, 22, '#89ffe674');
      c.strokeStyle = '#c5fff4';
      c.lineWidth = 2;
      c.stroke();
      oval(c, -12, -28, 8, 3, '#efffff', -.5);
    }
  }
  if (badges[key] && key !== 'pipeline') {
    c.save();
    rect(c, -13, -6, 26, 16, 4, ink);
    c.font = 'bold 13px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = white;
    c.fillText(badges[key], 0, 2);
    c.restore();
  }
}

const gold = '#ffdf7d';
const widths = [21, 15, 11, 9, 7, 5, 3];
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const radius = cam => (widths[cam.zoom] - 1) / 2;
export const scale = cam => 7 / widths[cam.zoom];
const inMap = (x, y) => x >= 0 && y >= 190 && x < 790 && y < 595;

export function camera() {
  return { x: 10, y: 10, zoom: 4 };
}

export function pan(cam, dx, dy) {
  const r = radius(cam);
  cam.x = clamp(cam.x + Math.round(dx), r, 20 - r);
  cam.y = clamp(cam.y + Math.round(dy), r, 20 - r);
}

export function zoom(cam, delta) {
  cam.zoom = clamp(cam.zoom + Math.sign(delta), 0, widths.length - 1);
  pan(cam, 0, 0);
}

export function center(cam, tile) {
  const [x, y] = coordinates(tile);
  pan(cam, x - cam.x, y - cam.y);
}

export function follow(cam, tile) {
  const [x, y] = coordinates(tile), r = radius(cam);
  pan(cam, x - clamp(x, cam.x - r, cam.x + r), y - clamp(y, cam.y - r, cam.y + r));
}

export function neighbor(tile, direction) {
  const [x, y] = coordinates(tile);
  const dx = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;
  const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
  const next = tileIndex(x + dx, y + dy);
  return next < 0 ? tile : next;
}

function project(x, y, cam) {
  const col = x - cam.x, row = y - cam.y, s = scale(cam);
  return [399 + (col - row) * 53 * s, 382 + (col + row) * 27 * s];
}

export function position(tile, cam = camera()) {
  return project(...coordinates(tile), cam);
}

export function tileAt(x, y, cam = camera()) {
  if (!inMap(x, y)) return -1;
  const s = scale(cam), a = (x - 399) / (53 * s), b = (y - 382) / (27 * s);
  const col = Math.round((b + a) / 2), row = Math.round((b - a) / 2);
  if (Math.max(Math.abs(col), Math.abs(row)) > radius(cam)) return -1;
  return tileIndex(cam.x + col, cam.y + row);
}

// The same walk cycle supplies both sprite positions and touch targets.
function walkers(colony, cam, t) {
  const crew = [], r = radius(cam) + .45, s = scale(cam);
  const count = colony.residents?.length ?? Math.min(5, Math.ceil(colony.people / 3));
  for (let i = 0; i < count; i++) {
    const resident = colony.residents?.[i];
    const home = resident?.home >= 0 ? resident.home : 24;
    const work = resident?.work >= 0 ? resident.work : home;
    const [hx, hy] = coordinates(home), [wx, wy] = coordinates(work);
    const a = t * .45 + i * 2.1, progress = (1 - Math.cos(a)) / 2;
    const col = hx + (wx - hx) * progress, row = hy + (wy - hy) * progress;
    if (Math.abs(col - cam.x) > r || Math.abs(row - cam.y) > r) continue;
    const [x, y] = project(col, row, cam);
    const dx = home === work ? 46 * Math.cos(a) : 8 * Math.sin(i * 2.1);
    const dy = home === work ? 12 * Math.sin(a) : 0;
    crew.push({ id: resident?.id, x: x + dx * s, y: y + (11 + dy) * s, facing: Math.sign(-Math.sin(a)) });
  }
  return crew;
}

export function crewAt(colony, cam, t, x, y) {
  if (!colony.residents || !inMap(x, y)) return null;
  const s = scale(cam), crew = walkers(colony, cam, t);
  let best = Math.max(10, 12 * s), id = null;
  for (const walker of crew) {
    const distance = Math.hypot(x - walker.x, y - walker.y + 10 * s);
    if (distance <= best) { best = distance; id = walker.id; }
  }
  return id;
}

const groundColors = {
  g: '#659956', i: '#477fa0', o: '#95604a', b: '#317cca', w: '#186b83', v: '#a34233', d: '#eeb06f',
};

export function landscape(c, index, colony, t, cursor = -1, valid = null, cam = camera(), world = worlds[index], guided = false) {
  const colors = palettes[index % 3], r = radius(cam), s = scale(cam);
  c.save();
  c.beginPath();
  c.rect(0, 190, 790, 405);
  c.clip();
  c.lineJoin = 'round';
  c.save();
  c.translate(399, 382);
  c.scale(s, s);
  for (let row = -r; row <= r; row++) for (let col = -r; col <= r; col++) {
    const i = tileIndex(cam.x + col, cam.y + row);
    const x = (col - row) * 53, y = (col + row) * 27;
    const h = 17 + (i * 29) % 13;
    if (col === r || row === r) {
      shape(c, colors[4], x - 53, y, x, y + 27, x, y + 27 + h, x - 53, y + h);
      shape(c, colors[3], x + 53, y, x, y + 27, x, y + 27 + h, x + 53, y + h);
      shape(c, '#0c142c44', x - 30, y + 20, x - 16, y + 27, x - 16, y + h + 16, x - 30, y + h + 9);
    }
    const ground = world.land[i];
    const base = groundColors[ground] ?? colors[(i * 17 + Math.floor(i / 7)) % 3];
    shape(c, base, x, y - 27, x + 53, y, x, y + 27, x - 53, y);
    c.closePath();
    c.strokeStyle = '#13284266';
    c.lineWidth = 1.6;
    c.stroke();
    shape(c, '#e6ffee26', x - 51, y, x, y - 26, x + 51, y, x, y - 22);
    for (let j = 0; j < 5; j++) {
      const dx = ((11 * i + 19 * j) % 58) - 29, dy = (13 * i + 7 * j) % 20 - 10;
      oval(c, x + dx, y + dy, 2 + j % 3, 1.6, j % 2 ? colors[5] + '88' : '#0d143533');
    }
    if (valid?.(i) || cursor === i) {
      const active = cursor === i;
      const color = active ? gold : teal;
      shape(c, color + (active ? '55' : guided ? '0e' : '28'), x, y - 25, x + 50, y, x, y + 25, x - 50, y);
      c.closePath();
      c.strokeStyle = guided && !active ? color + '95' : color;
      c.lineWidth = active ? 4 : 2;
      c.stroke();
    }
    c.save();
    c.translate(x, y);
    if (colony.sites[i]) building(c, colony.sites[i], t);
    else terrain(c, ground, t, colony.discovered);
    c.restore();
  }
  c.restore();
  for (const { x, y, facing } of walkers(colony, cam, t)) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    oval(c, 0, 0, 6, 3, '#0e193955');
    rect(c, -4, -10 + Math.sin(t * 9), 8, 10, 3, white, ink);
    oval(c, 0, -13, 6.5, 6.5, white);
    oval(c, facing, -13, 5, 4, '#223d62');
    oval(c, 0, -15, 2, 1, teal);
    c.restore();
  }
  c.restore();
}
