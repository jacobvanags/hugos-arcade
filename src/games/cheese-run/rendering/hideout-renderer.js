import { renderPlayer } from './player-renderer.js';
import { touch } from './ui.js';
import { DECK } from '../../../shared/gamepad.js';
import { itemStatus, secretHint } from '../systems/hideout-system.js';
import { levels } from '../data/levels.js';
import {
  shelves, chestReward, stashReward, stations, contains, backButton,
  shopPage, prevPage, nextPage, modLimit, modNames, modSlotButton,
  stationButton, actionButton, tabButton, itemButton,
} from '../data/shop.js';

const ink = '#392032';
const cream = '#fff1c9';
const gold = '#ffce68';
const tau = Math.PI * 2;

function wash(c, y, h, top, bottom) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  return g;
}

function glow(c, x, y, radius, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,184,75,0)');
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function finish(c, fill, stroke, width) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

function box(c, x, y, w, h, r, fill, stroke, width = 2) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  finish(c, fill, stroke, width);
}

function oval(c, x, y, rx, ry, fill, stroke, width = 2, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, tau);
  finish(c, fill, stroke, width);
}

function path(c, points, fill, stroke, width = 2) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  if (fill) c.closePath();
  finish(c, fill, stroke, width);
}

function text(c, str, x, y, size, color = cream, max = 800, display = false) {
  c.font = display ? `bold ${size}px Georgia, serif` :
    `800 ${size}px "Avenir Next", "Trebuchet MS", sans-serif`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(str, x, y, max);
}

function star(c, x, y, size, color = cream) {
  const r = size * 0.26;
  path(c, [x, y - size, x + r, y - r, x + size * 0.8, y, x + r, y + r,
    x, y + size, x - r, y + r, x - size * 0.8, y, x - r, y - r], color);
}

function cheese(c, x, y) {
  path(c, [x - 17, y, x + 3, y - 12, x + 16, y - 6, x + 16, y + 9, x - 17, y + 11], '#ffb42d', ink, 2.5);
  path(c, [x - 16, y, x + 3, y - 11, x + 15, y - 6], '#fff17a');
  path(c, [x - 16, y, x + 15, y - 6], null, '#ffdf54');
  for (const [dx, dy, r] of [[-8, 5, 2], [4, 2, 3], [11, 6, 1.5], [2, -6, 2]]) {
    oval(c, x + dx, y + dy, r, r * 0.85, '#df7824');
  }
}

function button(c, rect, label, active, hover, disabled = false) {
  const { x, y, w, h } = rect;
  const top = disabled ? '#785356' : active ? '#ffe79a' : hover ? '#408c85' : '#346d70';
  const bottom = disabled ? '#513645' : active ? '#f6ae42' : '#19434d';
  box(c, x, y + 3, w, h, 15, ink);
  box(c, x, y, w, h - 1, 14, wash(c, y, h, top, bottom), hover ? cream : ink, 3);
  box(c, x + 4, y + 4, w - 8, h - 9, 11, null, active ? '#fff1ad' : '#ffffff42', 1.5);
  text(c, label, x + w / 2, y + h / 2 + 1, h > 60 ? 23 : 19, active ? ink : cream, w - 18);
}

function header(c, room, home) {
  box(c, -5, -8, 810, 82, 0, wash(c, 0, 72, '#734137', '#402334'), ink, 4);
  for (const y of [4, 66, 70]) box(c, 0, y, 800, 2, 0, '#d18447');
  const title = room.shop ? 'The Nibble Shop' : 'Mouse Hideout';
  text(c, title, 400, 40, 36, ink, 322, true);
  text(c, title, 400, 37, 36, '#ffdc8e', 322, true);
  for (const dir of [-1, 1]) {
    star(c, 400 + 175 * dir, 35, 9, gold);
    star(c, 400 + 193 * dir, 28, 4);
  }
  button(c, backButton, room.shop ? '←  Room' : '←  Map', false, contains(backButton, room.mouse));
  box(c, 646, 12, 137, 47, 23, '#301c2b', '#c67f44', 2.5);
  cheese(c, 674, 36);
  text(c, String(home.cheese), 731, 37, 24, gold, 74);
}

function roomShell(c) {
  box(c, 0, 65, 800, 304, 0, wash(c, 70, 275, '#18373e', '#558576'));
  // Printed sprigs on the wallpaper.
  for (let y = 91; y < 280; y += 48) {
    for (let x = (y % 96 < 48 ? 0 : 26); x < 800; x += 52) {
      path(c, [x, y - 6, x, y + 12], null, '#ecdc9f28', 1.5);
      oval(c, x, y - 7, 2.5, 6, '#ecdc9f36');
      for (const dir of [-1, 1]) oval(c, x + dir * 5, y + 2, 3, 7, '#ecdc9f32', null, 0, dir * 0.8);
    }
  }
  for (let x = 0; x < 800; x += 32) {
    box(c, x, 274, 32, 83, 3, wash(c, 274, 83, '#92553c', '#57313b'), '#512e35');
    box(c, x + 3, 288, 2, 65, 1, '#ba734d');
  }
  for (const y of [267, 344]) box(c, -4, y, 808, 16, 4, wash(c, y, 16, '#c7804a', '#673735'), ink, 3);
  for (const x of [-8, 768]) {
    box(c, x, 64, 40, 298, 6, '#603338', ink, 4);
    box(c, x + 8, 64, 6, 291, 3, '#9e5940');
    box(c, x - 4, 313, 48, 49, 5, '#7e473c', ink, 3);
  }
  box(c, 0, 360, 800, 175, 0, wash(c, 360, 170, '#97513b', '#c7834f'));
  let y = 360;
  for (const [i, depth] of [25, 33, 40, 48, 55].entries()) {
    path(c, [0, y, 800, y], null, '#6e3a36', 3);
    path(c, [0, y + 3, 800, y + 3], null, '#ffcd7455');
    for (let x = -130 + (i * 113) % 240; x < 800; x += 240) {
      const shift = (x - 400) * 0.07;
      path(c, [x, y, x + shift, y + depth], null, '#723b35', 3);
      oval(c, x + 73, y + depth * 0.6, 23, 3, null, '#79373660', 1.5);
      oval(c, x + 72, y + depth * 0.6, 9, 1.5, '#70353273');
      path(c, [x + 25, y + 9, x + 121, y + 12, x + 194, y + 9], null, '#6a383343', 1.5);
    }
    y += depth;
  }
}

function windowScene(c, t) {
  c.save();
  c.translate(147, 186);
  oval(c, 0, 6, 91, 91, '#26183469');
  oval(c, 0, 0, 88, 88, '#975136', ink, 4);
  oval(c, 0, 0, 81, 81, '#522e35', '#d99750', 4);
  oval(c, 0, 0, 74, 74, wash(c, -74, 148, '#191c53', '#76b3cc'), ink, 3);
  c.clip();
  for (let i = 0; i < 25; i++) star(c, (i * 53) % 140 - 70, (i * 31) % 84 - 65, 1.8 + Math.sin(t * 2 + i));
  glow(c, 30, -31, 43, '#fff5ae82');
  oval(c, 30, -31, 18, 18, '#fff8ca');
  oval(c, 38, -36, 16, 16, '#3b487e');
  path(c, [-76, 32, -45, 5, -10, 29, 32, 9, 76, 32, 76, 80, -76, 80], '#434f84');
  for (const [x, y] of [[-61, 3], [-42, 17], [-26, 24], [25, 32], [47, 9], [68, -1]]) {
    for (let j = 0; j < 3; j++) {
      const h = y + j * 13;
      path(c, [x, h, x + 13 + j * 3, h + 26, x - 13 - j * 3, h + 26], '#223e59');
    }
  }
  oval(c, 0, 69, 95, 29, '#20354f');
  for (const x of [-4, 0]) box(c, x, -74, 5, 148, 1, x ? '#bd7743' : '#663538');
  box(c, -75, -4, 150, 8, 2, '#8d4e38', ink);
  c.restore();
  box(c, 46, 259, 202, 14, 6, '#c9804b', ink, 3);
  // A spool of thread and a steaming thimble on the sill.
  box(c, 61, 231, 26, 26, 4, '#d25c5f', ink);
  for (let y = 235; y < 256; y += 5) path(c, [63, y, 85, y + 2], null, '#ffad80');
  for (const y of [228, 254]) box(c, 57, y, 34, 6, 3, '#e2a35d', ink);
  oval(c, 228, 246, 9, 8, null, cream, 4);
  box(c, 196, 236, 31, 23, 8, cream, ink);
  oval(c, 211, 237, 15, 4, '#8d4e31', '#fff7d9', 3);
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.6 + i / 3) % 1;
    c.save();
    c.globalAlpha = 0.6 * (1 - p);
    oval(c, 212 + 5 * Math.sin(p * 7), 229 - p * 34, 3 + 4 * p, 5, '#fffbe6');
    c.restore();
  }
}

function garland(c, t) {
  for (const [a, b] of [[9, 304], [464, 788]]) {
    const cord = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30;
      cord.push(a + u * (b - a), 68 + 34 * Math.sin(u * Math.PI));
    }
    path(c, cord, null, ink, 3);
    for (let i = 6; i < cord.length; i += 10) {
      const x = cord[i], y = cord[i + 1];
      box(c, x - 4, y, 8, 9, 3, '#53313a');
      glow(c, x, y + 12, 31 + 5 * Math.sin(t * 2 + i), '#ffca4488');
      oval(c, x, y + 12, 5, 7, '#fff4b3', '#ffb64d', 1.5);
    }
  }
}

function bed(c) {
  oval(c, 128, 384, 119, 20, '#371c3480');
  for (const x of [38, 192]) box(c, x, 356, 21, 37, 5, '#844436', ink, 3);
  box(c, 29, 281, 30, 97, 12, '#b65e41', ink, 3);
  oval(c, 44, 282, 13, 12, '#e39851', ink, 3);
  box(c, 46, 316, 164, 40, 16, '#ffe1ab', ink, 3);
  oval(c, 79, 313, 35, 17, cream, ink, 3, 0.17);
  box(c, 96, 307, 117, 55, 16, '#bd3d4d', ink, 3);
  for (let i = 0; i < 4; i++) {
    const x = 102 + i * 26;
    box(c, x, 311, 24, 44, 5, i % 2 ? '#d4494a' : '#ec7053');
    star(c, x + 12, 330, 8, gold);
  }
  box(c, 91, 305, 20, 52, 9, '#ffdca0', ink, 2.5);
  box(c, 25, 348, 193, 31, 8, wash(c, 348, 31, '#d9874b', '#874236'), ink, 3);
  box(c, 37, 355, 168, 15, 6, '#89463a', '#efaa59', 1.5);
  for (const x of [50, 192]) oval(c, x, 363, 4, 4, gold, '#5b3134');
  box(c, 196, 309, 23, 72, 9, '#a25438', ink, 3);
  oval(c, 207, 308, 12, 11, '#e39851', ink, 3);
}

function fireplace(c, t, lit) {
  oval(c, 385, 374, 119, 20, '#351f3280');
  box(c, 323, 63, 124, 203, 4, '#66373c', ink, 4);
  for (let row = 0; row < 7; row++) {
    let x = 324;
    while (x < 446) {
      const w = Math.min(row % 2 && x === 324 ? 20 : 41, 446 - x);
      box(c, x, 70 + row * 20, w - 1, 18, 4, row % 3 ? '#995346' : '#aa5e45');
      x += w;
    }
  }
  box(c, 301, 219, 168, 146, 9, '#ae5f40', ink, 4);
  for (let i = 0; i < 5; i++) {
    box(c, 303, 237 + i * 24, 164, 22, 4, i % 2 ? '#c17149' : '#a55340', '#723d37');
  }
  box(c, 292, 358, 186, 19, 7, '#854538', ink, 3);
  box(c, 288, 352, 194, 14, 5, '#e59456', ink, 3);
  box(c, 319, 237, 132, 118, [65, 65, 4, 4], '#e39253', '#713838', 3);
  box(c, 330, 249, 110, 104, [54, 54, 2, 2], wash(c, 249, 104, '#2d1b30', lit ? '#ba4224' : '#58303b'), ink, 4);
  box(c, 284, 209, 202, 22, 8, wash(c, 209, 22, '#f1a75a', '#92412c'), ink, 4);
  path(c, [292, 215, 477, 215], null, '#ffc379', 3);
  // Brass mantel clock, books and a beeswax candle.
  box(c, 349, 190, 72, 19, 6, '#69363a', ink, 3);
  oval(c, 385, 171, 35, 35, '#cd783d', ink, 4);
  oval(c, 385, 171, 28, 28, '#fff0bb', '#6f3b38', 3);
  for (let i = 0; i < 12; i++) oval(c, 385 + 23 * Math.sin(i * tau / 12), 171 + 23 * Math.cos(i * tau / 12), 1.7, 1.7, '#844336');
  path(c, [375, 164, 385, 171, 395, 157], null, ink, 3);
  oval(c, 385, 171, 3, 3, '#cb4934');
  for (let i = 0; i < 3; i++) {
    box(c, 297 + 15 * i, 161 + 6 * i, 15, 48 - 6 * i, 3, ['#48a49a', '#c5494e', '#e89c43'][i], ink, 2.5);
    box(c, 300 + 15 * i, 198, 9, 3, 1, gold);
  }
  box(c, 436, 171, 19, 37, 4, '#ffdf95', ink);
  box(c, 430, 201, 31, 7, 3, '#ec9d45', ink);
  glow(c, 446, 160, 51, '#ffc53c89');
  oval(c, 446, 161, 5, 9 + Math.sin(t * 8), '#fff6b1', '#ffb440', 2, Math.sin(t * 4) * 0.24);
  if (lit) {
    glow(c, 385, 326, 158 + Math.sin(t * 6) * 6, '#ff942779');
    for (let i = -2; i <= 2; i++) {
      const x = 385 + i * 14;
      const y = 271 + Math.abs(i) * 18 + Math.sin(t * 6 + i * 5) * 8;
      c.beginPath();
      c.moveTo(x - 14, 341);
      c.bezierCurveTo(x - 22, 319, x + 10, y + 18, x - 3, y);
      c.bezierCurveTo(x + 27, y + 23, x + 23, 337, x + 10, 341);
      finish(c, wash(c, y, 70, '#ff8429', '#fff18a'));
    }
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.7 + i * 0.29) % 1;
      oval(c, 382 + Math.sin(i * 4 + p * 2) * 27, 328 - p * 62, 1.5, 3, '#fff5b5');
    }
  }
  for (const dir of [-1, 1]) {
    path(c, [385 - dir * 35, 335, 385 + dir * 35, 345], null, ink, 13);
    path(c, [385 - dir * 35, 335, 385 + dir * 35, 345], null, '#874135', 8);
    oval(c, 385 + dir * 35, 345, 5, 5, '#d68a4d', ink);
  }
}

// The shopkeeper lives in the wall, behind a counter made from a wooden crate.
function merchant(c, t) {
  c.save();
  c.translate(0, Math.sin(t * 3) * 1.5);
  oval(c, 0, 41, 34, 32, '#294d5a', ink, 3);
  box(c, -17, 23, 34, 29, 7, '#efae53', ink, 3);
  for (const d of [-1, 1]) {
    oval(c, d * 31, -24, 20, 21, '#bf784e', ink, 3);
    oval(c, d * 31, -24, 14, 15, '#f7a187');
  }
  oval(c, 0, 0, 37, 31, '#d68b55', ink, 3);
  for (const d of [-1, 1]) {
    oval(c, d * 11, 10, 18, 14, '#ffe4ad');
    oval(c, d * 26, 6, 7, 4, '#ee7969');
    oval(c, d * 14, -3, 12, 11, '#ffedce38', ink, 2.5);
    oval(c, d * 13, -3, 3.5, t % 4 < 0.15 ? 1 : 5.5, ink);
    oval(c, d * 16 - 3, -9, 4, 1.5, '#fff8cc', null, 1, -0.5);
    for (let j = 0; j < 2; j++) path(c, [d * 22, 10 + j * 4, d * 45, 7 + j * 11], null, ink, 1.7);
  }
  path(c, [-3, -4, 3, -4], null, ink, 3);
  oval(c, 0, 4, 6, 4.5, '#a44448', ink);
  path(c, [-5, 12, 0, 15, 5, 12], null, ink, 2.5);
  oval(c, -3, -30, 29, 13, '#328178', ink, 3, -0.1);
  oval(c, -5, -43, 5, 4, gold, ink);
  box(c, -24, -28, 51, 10, 5, '#1b5961', ink, 2.5);
  star(c, -4, -29, 8, gold);
  c.restore();
}

function stall(c, t, hover) {
  oval(c, 654, 379, 126, 21, '#351a3180');
  box(c, 547, 150, 213, 213, 13, '#472a35', ink, 4);
  box(c, 555, 174, 197, 123, 9, wash(c, 174, 123, '#492738', '#a65a37'));
  glow(c, 653, 241, 108, '#fabe44a8');
  for (const x of [543, 744]) box(c, x, 156, 19, 211, 5, '#b1683c', ink, 3);
  c.save();
  c.translate(653, 242);
  merchant(c, t);
  c.restore();
  box(c, 543, 289, 220, 96, 9, '#66353b', ink, 4);
  for (let i = 0; i < 7; i++) box(c, 546 + i * 30.5, 295, 29, 87, 5, '#ad633c', '#924736');
  box(c, 531, 283, 245, 22, 7, wash(c, 283, 22, '#ffb965', '#a35039'), ink, 4);
  for (const x of [629, 678]) oval(c, x, 283, 11, 7, '#ffe4b0', ink, 2.5);
  cheese(c, 582, 273);
  oval(c, 726, 262, 4, 4, gold, ink);
  box(c, 712, 265, 28, 15, [13, 13, 0, 0], '#efa33c', ink);
  box(c, 708, 278, 36, 5, 2, '#fff1a6', ink);
  box(c, 531, 368, 244, 16, 5, '#814237', ink, 3);
  box(c, 572, 311, 162, 53, 12, '#174e53', hover ? cream : gold, 3);
  text(c, 'SHOP', 653, 340, 29, '#ffdf88', 100, true);
  for (const x of [588, 718]) star(c, x, 338, 6 + 2 * Math.sin(t * 3), cream);
  // Scalloped canvas canopy.
  for (let i = 0; i < 9; i++) {
    const x = 527 + i * 28;
    const a = 545 + i * 24;
    const red = !(i % 2);
    path(c, [a, 134, a + 24, 134, x + 28, 170, x, 170], red ? '#ec554b' : '#fff2c6', ink);
    box(c, x, 167, 28, 23, [0, 0, 14, 14], red ? '#bd3545' : '#ffc773', ink, 2.5);
  }
  box(c, 539, 128, 228, 11, 5, '#e9a34f', ink, 3);
}

function rug(c) {
  oval(c, 0, 3, 202, 65, '#3a1c3299');
  for (const [r, color] of [[200, '#893446'], [190, '#f1af61'], [185, '#ad384b'], [158, '#f1af61'], [152, '#973146']]) {
    oval(c, 0, 0, r, r * 0.31, color);
  }
  for (let i = 0; i < 28; i++) {
    const a = i * tau / 28;
    star(c, Math.cos(a) * 172, Math.sin(a) * 53, 4.5, '#ffd885');
    if (i % 2) continue;
    path(c, [Math.cos(a - 0.14) * 57, Math.sin(a - 0.14) * 18,
      Math.cos(a) * 134, Math.sin(a) * 41,
      Math.cos(a + 0.14) * 57, Math.sin(a + 0.14) * 18], '#e9884f');
  }
  oval(c, 0, 0, 51, 16, '#ffc76c', '#e78e53', 5);
}

function fern(c, t) {
  oval(c, 2, 1, 42, 7, '#371d3280');
  for (let i = -2; i <= 2; i++) {
    const x = i * 12 + Math.sin(t * 2 + i) * 2;
    const y = -85 + 12 * Math.abs(i);
    path(c, [0, -33, x, y], null, '#275141', 4);
    oval(c, x, y, 10, 24, i % 2 ? '#4ba469' : '#90c654', '#23483c', 2.5, i * 0.46);
    path(c, [x, y, x - i * 4, y + 11], null, '#b8df6c', 2);
  }
  oval(c, 27, -25, 13, 12, null, ink, 9);
  oval(c, 27, -25, 13, 12, null, '#f6d098', 5);
  box(c, -29, -40, 58, 39, [4, 4, 20, 20], cream, ink, 3);
  oval(c, 0, -39, 29, 5, '#583233', '#f7c778', 3);
  star(c, 0, -20, 10, '#267978');
}

function lamp(c, t) {
  oval(c, 0, 1, 32, 8, '#391e3380');
  oval(c, 0, -5, 28, 8, '#b25d33', ink, 3);
  box(c, -5, -91, 10, 83, 5, '#e6a451', ink, 3);
  oval(c, 0, -88, 25, 7, '#9a513c', ink, 3);
  box(c, -23, -146, 46, 58, 13, '#75c6a7', ink, 3);
  box(c, -19, -150, 38, 10, 4, '#aa5b3b', ink, 3);
  glow(c, 0, -114, 83, '#ffda4cc9');
  for (let i = 0; i < 6; i++) {
    const x = Math.sin(i * 4 + t) * 14, y = -116 + Math.cos(i * 9 + t * 2) * 16;
    glow(c, x, y, 14, '#fffa83');
    star(c, x, y, 4 + Math.sin(t * 4 + i), '#fffad3');
  }
  box(c, -20, -133, 4, 26, 2, '#ffffe2ad');
}

const placements = {
  books: [107, 417, .72], aquarium: [704, 411, .9], pillow: [132, 322, .53],
  portrait: [385, 102, .62], kite: [272, 155, .95], ball: [93, 478, .77],
  train: [634, 492, 1], bonsai: [147, 232, .62], banner: [649, 103, 1.6],
  radio: [477, 190, .51],
};

// Same artwork for the shop shelf and the placed object.
function decoration(c, id, t) {
  const teal = '#39b3a3', red = '#e45054';
  switch (id) {
    case 'books':
      for (const [i, color] of [red, teal, gold].entries()) {
        const x = i * 5 - 43, y = 12 - i * 19;
        box(c, x, y, 76, 19, 5, color, ink, 3);
        box(c, x + 9, y + 5, 65, 9, 2, cream);
      }
      break;
    case 'aquarium': {
      box(c, -49, -31, 98, 65, 12, '#53cce5', ink, 4);
      box(c, -51, -36, 102, 9, 4, teal, ink, 3);
      for (let i = 0; i < 9; i++) oval(c, i * 10 - 40, 26, 6, 5, i % 2 ? gold : '#eb9562');
      for (let i = 0; i < 3; i++) oval(c, 31, 13 - (t * 19 + i * 14) % 36, 3, 3, null, cream, 1.5);
      c.translate(Math.sin(t * 2) * 17, 0);
      path(c, [-9,0,-24,-10,-24,10], red, ink);
      oval(c, 0, 0, 16, 11, '#ff9c33', ink);
      oval(c, 8, -2, 3, 3, ink);
      break;
    }
    case 'pillow':
      c.beginPath();
      c.moveTo(0, 35);
      c.bezierCurveTo(-85, -16, -20, -58, 0, -19);
      c.bezierCurveTo(20, -58, 85, -16, 0, 35);
      finish(c, '#ff7d98', ink, 4);
      star(c, -17, -13, 10);
      break;
    case 'portrait':
      box(c, -44, -40, 88, 80, 6, gold, ink, 4);
      box(c, -36, -32, 72, 64, 3, '#367877', ink);
      c.scale(1.7, 1.7);
      cheese(c, 0, 0);
      break;
    case 'kite':
      path(c, [0,21,11,32,3,45], null, cream, 3);
      path(c, [0,-43,29,-15,0,24,-29,-15], gold, ink, 3);
      path(c, [0,-43,0,-15,-29,-15], red);
      path(c, [0,24,0,-15,29,-15], teal);
      path(c, [2,28,18,36,18,28,2,36], red, ink);
      break;
    case 'ball':
      oval(c, 0, 0, 38, 38, cream, ink, 4);
      for (const color of [red, teal, gold]) {
        c.rotate(tau / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, 36, 0, 1.1);
        finish(c, color);
      }
      oval(c, 0, 0, 9, 9, cream, ink);
      break;
    case 'train':
      box(c, -48, -29, 39, 49, 5, teal, ink, 3);
      box(c, -40, -21, 22, 19, 3, cream, ink);
      box(c, 18, -27, 15, 26, 3, gold, ink, 3);
      box(c, -12, -9, 59, 29, 7, red, ink, 3);
      for (const x of [-29, 4, 32]) oval(c, x, 21, 12, 12, ink, gold, 4);
      break;
    case 'bonsai':
      path(c, [-4,20,6,0,-9,-21], null, '#854a32', 10);
      for (const [x, y] of [[-20,-10],[13,-16],[-5,-30]]) oval(c, x, y, 22, 13, y === -30 ? '#a8dd68' : '#57ae67', ink, 3);
      path(c, [-38,15,38,15,27,41,-27,41], red, ink, 3);
      star(c, 0, 27, 9, gold);
      break;
    case 'banner':
      path(c, [-55,-15,0,-6,55,-15], null, ink, 4);
      for (let i = -2; i <= 2; i++) {
        const x = i * 21, y = -6 - Math.abs(i) * 3;
        path(c, [x-10,y,x+10,y,x,y+24], i % 2 ? teal : red, ink);
        star(c, x, y + 8, 5, gold);
      }
      break;
    case 'radio':
      path(c, [26,-20,42,-44], null, ink, 4);
      box(c, -44, -29, 88, 63, 10, red, ink, 4);
      oval(c, -16, 2, 20, 20, '#664355', ink, 3);
      for (let y = -8; y <= 12; y += 5) path(c, [-31,y,-1,y], null, cream);
      box(c, 10, -16, 25, 12, 3, gold, ink);
      oval(c, 22, 12, 10, 10, cream, ink);
      break;
  }
}

function renderRoom(c, game) {
  const { hideout: room, home } = game;
  const { time: t, mouse, nap, fire } = room;
  roomShell(c);
  windowScene(c, t);
  garland(c, t);
  bed(c);
  fireplace(c, t, fire);
  stall(c, t, contains(stations[2], mouse));
  for (const id of home.furniture) {
    c.save();
    if (id === 'rug') { c.translate(383, 456); rug(c); }
    if (id === 'plant') { c.translate(256, 389); fern(c, t); }
    if (id === 'lamp') { c.translate(508, 382); lamp(c, t); }
    if (placements[id]) {
      const [x, y, scale] = placements[id];
      c.translate(x, y);
      c.scale(scale, scale);
      decoration(c, id, t);
    }
    c.restore();
  }
  const player = { ...room.mousePlayer, hat: home.hat, outfit: home.outfit, pet: home.pet, clock: t, animTime: t };
  c.save();
  if (nap) {
    box(c, 0, 74, 800, 454, 0, '#1e194746');
    c.translate(100, 305 + Math.sin(t * 3) * 2);
    c.rotate(-0.8);
    c.scale(1.85, 1.85);
    player.facing = 1;
    player.vx = 0;
  } else {
    const x = room.x;
    if (Math.abs(x - room.target) > 5) oval(c, room.target, 466, 16, 6, null, '#fff7c99c', 3);
    oval(c, x, 466, 46, 10, '#35172c4a');
    c.translate(x, 431);
    c.scale(2.75, 2.75);
  }
  renderPlayer(c, player);
  c.restore();
  if (nap) {
    for (let i = 0; i < 3; i++) text(c, 'z', 124 + 12 * i, 267 - i * 21 + 4 * Math.sin(i + t * 4), 18 + 5 * i, cream);
  }
  box(c, 0, 528, 800, 75, 0, wash(c, 528, 70, '#623532', '#39202e'), ink, 4);
  const actions = [nap ? 'Wake up' : 'Take a nap', fire ? 'Put fire out' : 'Light fire', 'Shop'];
  actions.forEach((label, i) => {
    const rect = stationButton(i);
    button(c, rect, label, room.station === i, contains(rect, mouse) || contains(stations[i], mouse));
  });
  text(c, DECK ? 'A  Use   ·   B  Map' : 'Tap a spot to visit', 656, touch ? 565 : 552, 17, cream);
  if (!touch) text(c, DECK ? '← →  Move' : '← →  Move   ·   Enter  Use', 656, 576, 16, gold, 248);
}

function modArt(c, { id, symbol }) {
  const color = { rapid: '#4fe3de', power: '#ff735b', spread: gold }[id];
  for (const a of [0, Math.PI / 4, Math.PI / 2, Math.PI * 0.75]) {
    c.save();
    c.rotate(a);
    box(c, -9, -47, 18, 94, 3, '#7792ae', ink, 3);
    c.restore();
  }
  oval(c, 0, 0, 38, 38, '#b6d6d9', ink, 4);
  oval(c, 0, 0, 31, 31, '#34425d', ink, 3);
  if (symbol) {
    const tint = ['heart', 'guard'].includes(id) ? '#ff97ac' :
      ['cheese', 'prize', 'points'].includes(id) ? gold : '#81ffed';
    if (id === 'cheese') {
      c.translate(0, -11);
      c.scale(.75, .75);
      cheese(c, 0, 0);
      text(c, symbol, 0, 30, 29, tint);
    } else if (id === 'prize') {
      path(c, [-17,-16,-9,-10,0,-20,9,-10,17,-16,12,-2,-12,-2], gold);
      text(c, symbol, 0, 12, 21, tint);
    } else text(c, symbol, 0, 0, symbol.length === 1 ? 39 : 29, tint, 48);
  }
  if (id === 'rapid') path(c, [3, -25, -17, 4, -3, 4, -7, 25, 17, -5, 3, -5, 12, -25], color, ink);
  if (id === 'power') {
    path(c, [0, -24, 20, 0, 0, 24, -20, 0], color, ink, 3);
    path(c, [0, -24, 0, 0, -20, 0], '#ffcf75');
    path(c, [0, 24, 0, 0, 20, 0], '#c63553');
  }
  if (id === 'spread') {
    for (let d = -1; d <= 1; d++) {
      path(c, [-16, d * 4, 14, d * 15], null, color, 4);
      oval(c, 14, d * 15, 5, 5, color);
    }
  }
}

function paperArt(c, item) {
  c.rotate(-0.12);
  if (item.start !== undefined || item.spot) {
    path(c, [-51, -29, -18, -41, 16, -30, 50, -40, 50, 30, 16, 39, -18, 29, -51, 39], '#ffe8a7', ink, 4);
    path(c, [-18, -39, 16, -29, 16, 38, -18, 28], '#e4bf79');
    c.setLineDash([4, 6]);
    path(c, [-40, 21, -29, -10, -8, 12, 14, 9, 33, -14], null, '#915331', 3);
    c.setLineDash([]);
    for (const d of [-1, 1]) path(c, [32 - 9 * d, -23, 32 + 9 * d, -6], null, '#d74238', 6);
    oval(c, -33, -21, 13, 13, item.spot ? '#286967' : ['#e2784d', '#3f9b74', '#6788dc'][item.start / 6], ink);
    if (item.spot) text(c, String(item.level + 1), -33, -20, 15);
    else star(c, -33, -21, 9);
  } else {
    path(c, [-44, -14, 0, -43, 44, -14, 44, 34, -44, 34], '#ce8147', ink, 3);
    box(c, -35, -27, 70, 51, 4, cream, ink, 3);
    text(c, item.heart ? '♥' : '?', 0, -9, 35, '#b04145', 50, true);
    path(c, [-44, -13, 0, 10, 44, -13, 44, 35, -44, 35], '#f4c173', ink, 3);
    oval(c, 0, 12, 15, 15, '#b53445', ink, 2.5);
    text(c, String(item.level + 1), 0, 13, 16);
  }
}

function preview(c, room, item, slot) {
  const { time: t } = room;
  if (slot === 'hat' || slot === 'pet' || slot === 'outfit') {
    const pet = slot === 'pet';
    c.translate(pet ? 25 : 0, 14);
    c.scale(pet ? 2.8 : 2.7, pet ? 2.8 : 2.7);
    renderPlayer(c, { ...room.mousePlayer, facing: 1, vx: 0, clock: t,
      [slot]: item.id, petX: -25, petY: -7 });
  } else if (slot === 'mod') modArt(c, item);
  else if (slot === 'maps' || slot === 'hints') paperArt(c, item);
  else if (placements[item.id]) decoration(c, item.id, t);
  else if (item.id === 'rug') { c.scale(0.42, 0.58); rug(c); }
  else if (item.id === 'lamp') { c.translate(0, 49); c.scale(0.66, 0.66); lamp(c, t); }
  else { c.translate(0, 46); c.scale(0.9, 0.9); fern(c, t); }
}

function renderModSlots(c, mods, mouse, detail, status) {
  const hint = status.full
    ? status.owned ? 'Unequip a mod to make room.' : 'Buying won’t replace your mods.'
    : status.active ? 'Unequip to free a slot.' : 'Combine up to three mods.';
  text(c, detail, 284, 420, 19, cream, 468);
  text(c, `${mods.length}/${modLimit} equipped   ·   ${hint}`, 284, 444, 15, gold, 468);
  for (let i = 0; i < modLimit; i++) {
    const rect = modSlotButton(i);
    const { x, y, w, h } = rect;
    const id = mods[i];
    const hover = id && contains(rect, mouse);
    box(c, x, y, w, h, 12, id ? hover ? '#37837a' : '#215758' : '#432731', hover ? cream : id ? '#80d5af' : '#a97150', 2);
    if (id) {
      text(c, modNames[id], x + 66, y + h / 2, 15, cream, 116);
      text(c, '×', x + w - 17, y + h / 2, 21, '#aef5cc');
    } else text(c, 'Empty', x + w / 2, y + h / 2, 15, '#dcb692');
  }
}

function renderShop(c, game) {
  const { hideout: room, home } = game;
  const { time: t, mouse, tab } = room;
  box(c, 0, 60, 800, 540, 0, wash(c, 70, 530, '#245156', '#1a2a3a'));
  for (let x = 12; x < 800; x += 49) {
    for (let y = 90; y < 550; y += 44) star(c, x, y + (x % 2) * 22, 5, '#ffffff13');
  }
  shelves.forEach(({ title }, i) => {
    const rect = tabButton(i);
    button(c, rect, title, tab === i, contains(rect, mouse));
  });
  const { items, slot } = shelves[tab];
  const view = shopPage(tab, room.item);
  view.items.forEach((item, i) => {
    const rect = itemButton(i, view.items.length);
    const { x, y, w, h } = rect;
    const center = x + w / 2;
    const selected = view.start + i === room.item;
    const { active, owned, solved } = itemStatus(game, slot, item);
    const border = selected ? gold : contains(rect, mouse) ? cream : '#98613d';
    box(c, x, y + 6, w, h, 20, ink);
    box(c, x, y, w, h, 20, wash(c, y, h, '#fff3ce', '#e2af70'), border, selected ? 6 : 3);
    box(c, x + 7, y + 7, w - 14, h - 14, 15, null, '#bf8044', 1.5);
    text(c, item.name, center, y + 27, 21, ink, w - 24);
    oval(c, center, y + 99, 80, 54, '#98533722');
    c.save();
    c.translate(center, y + 96 + (selected ? Math.sin(t * 3) * 2 : 0));
    preview(c, room, item, slot);
    c.restore();
    box(c, center - 72, y + 154, 144, 38, 19, active || solved ? '#246454' : '#472934');
    if (owned || solved) {
      const status = slot === 'furniture' ? 'Placed' : slot === 'maps' || slot === 'hints' ? 'On' : 'Equipped';
      text(c, solved ? 'Solved' : active ? status : 'Owned', center, y + 174, 17);
    } else {
      cheese(c, center - 21, y + 174);
      text(c, String(item.cost), center + 19, y + 174, 21, gold);
    }
    if (selected) {
      oval(c, x + 22, y + 54, 13, 13, '#197667', ink, 2.5);
      path(c, [x + 16, y + 54, x + 21, y + 59, x + 28, y + 49], null, cream, 3);
    }
  });
  const item = items[room.item];
  const status = itemStatus(game, slot, item);
  const blocked = status.solved || (status.owned ? status.full : status.short > 0);
  let detail = item.detail;
  let subtitle = 'Buy once. Switch any time.';
  if (slot === 'pet') subtitle = item.tip;
  if (item.spot) {
    detail = `Level ${item.level + 1}  ·  ${levels[item.level].name}`;
    subtitle = home.found.includes(item.id) ? 'Bonus chest collected!' :
      `Follow the gold arrow for ${stashReward} cheese. Once only.`;
  } else if (slot === 'maps') {
    const count = home.found.filter(index => index >= item.start && index < item.start + 6).length;
    detail = `Levels ${item.start + 1}–${item.start + 6}  ·  ${count} of 6 chests found`;
    subtitle = `Follow the gold arrow. Each chest pays ${chestReward} cheese once.`;
  }
  if (item.heart) {
    detail = `Level ${item.level + 1}  ·  Track the hidden heart`;
    subtitle = status.owned ? item.detail : 'A blue arrow points to a heart on every run.';
  } else if (slot === 'hints') {
    detail = `Level ${item.level + 1}  ·  ${item.name}`;
    subtitle = status.solved ? 'You already found this secret.' : 'Follow the blue clue to the secret door.';
  }
  box(c, 32, 394, 736, 122, 20, wash(c, 394, 122, '#754637', '#502e34'), ink, 4);
  box(c, 38, 400, 724, 110, 16, null, '#dc985a', 1.5);
  if (slot === 'mod') {
    renderModSlots(c, home.mods, mouse, detail, status);
  } else {
    c.save();
    c.translate(98, 452);
    c.scale(0.76, 0.76);
    merchant(c, t);
    c.restore();
    text(c, detail, 334, 438, 19, cream, 383);
    text(c, subtitle, 334, 473, 16, gold, 383);
  }
  button(c, actionButton, status.label, !blocked, contains(actionButton, mouse), blocked);
  button(c, prevPage, DECK ? 'LB  ‹' : '‹  Prev', false, contains(prevPage, mouse));
  button(c, nextPage, DECK ? '›  RB' : 'Next  ›', false, contains(nextPage, mouse));
  text(c, `${shelves[tab].title}   ·   ${view.page + 1} / ${view.pages}`, 400, 546, 19, gold);
  const help = touch ? 'Tap a card to preview it.' :
    `↑ ↓ Category    ← → Item    ${DECK ? 'A' : 'Enter'} Select    ${DECK ? 'B' : 'Esc'} Room`;
  text(c, room.messageTime > 0 ? room.message : help, 400, 574, 16, cream, 460);
}

export function renderHideout(ctx, game) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  if (game.hideout.shop) renderShop(ctx, game);
  else renderRoom(ctx, game);
  header(ctx, game.hideout, game.home);
  ctx.restore();
}

function marker(c, camera, target, t, clue) {
  const tint = clue ? '#7aedff' : gold;
  const { x, y } = target;
  const screenX = x - camera.x;
  if (screenX < 25 || screenX > 775) {
    // Separate rows keep both pointers readable when a clue and chest lie ahead.
    const dir = screenX < 25 ? -1 : 1;
    const cx = camera.x + 400 + dir * 336;
    const cy = camera.y + (clue ? 148 : 106);
    box(c, cx - 52, cy - 15, 104, 30, 15, '#271931ed', tint);
    text(c, target.heart ? 'Heart' : clue ? 'Clue' : 'Chest', cx - dir * 10, cy + 1, 15, tint);
    path(c, [cx + dir * 27, cy - 8, cx + dir * 40, cy, cx + dir * 27, cy + 8], tint);
    return;
  }
  const tip = y - 26 + Math.sin(t * 5) * 3;
  path(c, [x - 10, tip - 11, x + 10, tip - 11, x, tip], tint, ink, 2.5);
  if (clue) {
    const cx = camera.x + Math.max(118, Math.min(682, screenX));
    const cy = y - camera.y < 145 ? y + 41 : tip - 23;
    box(c, cx - 111, cy - 15, 222, 30, 15, '#1a263ded', tint);
    text(c, target.text, cx, cy + 1, 16, tint, 205);
  }
}

function chest(c, cache, t) {
  c.save();
  c.translate(cache.x, cache.y);
  const { open, elapsed } = cache;
  if (!open) {
    glow(c, 0, 0, 43, '#ffbf36bb');
    star(c, 17, -14, 4 + 2 * Math.sin(t * 6));
    star(c, -17, -9, 4 - 2 * Math.sin(t * 6));
  }
  box(c, -15, open ? -19 : -12, 30, 12, [8, 8, 1, 1], open ? '#6e2a27' : '#c95c2e', ink, 2.5);
  box(c, -15, -1, 30, 13, 2, '#a04424', ink, 2.5);
  for (const x of [-12, 8]) box(c, x, open ? 0 : -10, 4, open ? 10 : 20, 1, gold);
  box(c, -16, -3, 32, 5, 1, gold, ink, 1.5);
  if (!open) {
    box(c, -4, -5, 8, 10, 2, '#ffed86', ink, 1.5);
    oval(c, 0, -1, 1.5, 2, ink);
  } else if (elapsed < 1.75) {
    c.globalAlpha = Math.min(1, (1.75 - elapsed) * 3);
    const y = -41 - elapsed * 22;
    box(c, -57, y - 15, 114, 30, 15, ink, gold);
    text(c, `+${cache.reward} cheese`, 0, y + 1, 17, gold);
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      star(c, 39 * Math.cos(a) * elapsed, y + 22 * Math.sin(a) * elapsed, 4, gold);
    }
  }
  c.restore();
}

// Called with the same world transform as the level and player.
export function renderTreasure(ctx, game) {
  const { camera, treasure, levelTime } = game;
  const hint = secretHint(game);
  if (!hint && !game.caches?.length) return;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const cache of game.caches) chest(ctx, cache, levelTime);
  if (treasure) marker(ctx, camera, treasure, levelTime, false);
  if (hint) marker(ctx, camera, hint, levelTime, true);
  ctx.restore();
}
