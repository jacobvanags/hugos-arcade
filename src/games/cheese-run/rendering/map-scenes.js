import { box, disc } from './ui.js';

// Local origin is the island's floor, centered under the middle level.
// Keep landmarks downstage and to either side of the optional secret marker.
const ink = '#261f3b', gold = '#f3b85f', light = '#fff1b6';
const arch = [30, 30, 0, 0];

function line(ctx, color, width, x, y, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function grandHall(ctx) {
  for (const x of [-42, 42]) {
    box(ctx, x - 18, -85, 36, 64, arch, '#66314a', gold);
    box(ctx, x - 13, -79, 26, 53, arch, '#ffb571');
    line(ctx, '#a65950', 4, x, -80, x, -24);
    line(ctx, '#a65950', 4, x - 14, -58, x + 14, -58);
  }
  for (const x of [-98, -15, 15, 98]) {
    box(ctx, x - 7, -100, 14, 106, 3, '#ce845d');
    box(ctx, x - 4, -100, 5, 92, 2, '#ffda91');
    box(ctx, x - 12, -11, 24, 13, 3, gold, '#823d48');
  }
  for (let i = 0; i < 6; i++) {
    const w = 46 + i * 9, y = -36 + i * 8;
    box(ctx, -w, y, w * 2, 8, 2, '#d88a65');
    box(ctx, -w, y, w * 2, 3, 1, '#ffd591');
    box(ctx, -w / 2, y, w, 8, 0, '#aa2249');
    box(ctx, -w / 2, y, w, 3, 0, '#ea4562');
  }
  for (const s of [-1, 1]) {
    line(ctx, gold, 4, s * 46, -48, s * 91, -8);
    for (const x of [46, 91]) {
      const y = x === 46 ? -48 : -8;
      box(ctx, s * x - 3, y, 6, 18, 2, gold);
      disc(ctx, s * x, y, 5, light);
    }
  }
}

function library(ctx) {
  const spines = ['#da6159', '#55999a', '#b378ab', '#df9d48', '#7286c0'];
  for (let row = 0; row < 3; row++) {
    const y = 4 - row * 28;
    box(ctx, -128, y - 27, 256, 27, 0, '#45253a');
    for (let i = 0; i < 27; i++) {
      const x = -122 + i * 9, h = 14 + (i * 7 + row * 3) % 11;
      box(ctx, x, y - h, 8, h, 1, spines[(i * 3 + row) % 5]);
      box(ctx, x + 1, y - h + 3, 6, 2, 1, '#ffda94');
    }
    box(ctx, -128, y, 256, 5, 1, '#b16343');
    box(ctx, -128, y, 256, 2, 1, '#f0ad67');
  }
  for (const x of [-75, 8, 87]) box(ctx, x, -90, 6, 104, 1, '#834134');
  ctx.translate(21, 8);
  ctx.rotate(.28);
  for (let y = -6; y > -74; y -= 11) box(ctx, -10, y, 20, 4, 1, '#f4ac5e', ink);
  for (const x of [-13, 9]) box(ctx, x, -74, 5, 77, 2, '#ffcf7b', '#62353b');
}

function glasshouse(ctx) {
  for (const w of [98, 65, 28]) {
    box(ctx, -w, -92, 2 * w, 108, [w, w, 0, 0], '#8bfff623', '#a9eac2');
  }
  for (const y of [-61, -34]) line(ctx, '#a9eac2', 2, -96, y, 96, y);
  for (let i = 0; i < 22; i++) {
    const x = i * 12 - 128, y = 1 - (i * 13) % 24;
    disc(ctx, x, y + 8, 18, '#153f40');
    disc(ctx, x, y + 4, 13, '#459755');
  }
  for (let i = 0; i < 7; i++) {
    const x = -102 + i * 33, y = i % 2 ? -9 : -21;
    line(ctx, '#99d95d', 3, x, y + 4, x, y - 12);
    for (let j = 0; j < 5; j++) {
      disc(ctx, x + Math.cos(j * 1.257) * 6, y - 12 + Math.sin(j * 1.257) * 6, 5, i % 2 ? '#ff7b9d' : '#fff3cb');
    }
    disc(ctx, x, y - 12, 4, '#ffb53c');
  }
}

function catacombs(ctx, t) {
  for (const x of [-74, -8, 58]) {
    box(ctx, x - 31, -59, 62, 74, arch, '#51878a', '#173848');
    box(ctx, x - 23, -50, 46, 64, arch, '#14273b', '#7aafaa');
    box(ctx, x - 6, -61, 12, 15, 2, '#89bdb0', '#315967');
    for (const y of [-30, -14, 2]) box(ctx, x - 31, y, 8, 2, 0, '#294c5c');
    disc(ctx, x, -24, 11, '#d6d7b3');
    box(ctx, x - 7, -21, 14, 10, 3, '#d6d7b3');
    for (const s of [-1, 1]) disc(ctx, x + s * 4.5, -24, 3.5, '#23304a');
    box(ctx, x - 1, -15, 2, 5, 0, '#23304a');
  }
  for (const x of [-104, -43, 25, 91]) {
    const y = -14 + 2 * Math.sin(t * 5 + x);
    disc(ctx, x, y, 16, '#ffc56324');
    box(ctx, x - 3, -9, 6, 17, 2, '#fde4a2');
    disc(ctx, x, y, 5, '#ff8b44');
    disc(ctx, x, y + 1, 3, light);
  }
}

function ballroom(ctx, t) {
  for (let i = 0; i < 14; i++) {
    box(ctx, -126 + i * 18, -113, 18, i % 2 ? 75 : 85, 9, i % 2 ? '#742c67' : '#a33c79');
  }
  for (const x of [-43, 43]) {
    line(ctx, gold, 2, x, -105, x, -38);
    for (let i = -2; i <= 2; i++) {
      const y = -30 - 4 * Math.abs(i);
      line(ctx, gold, 3, x, -29, x + i * 12, y);
      line(ctx, gold, 3, x + i * 12, y, x + i * 12, y - 10);
      disc(ctx, x + i * 12, y - 11, 8 + Math.sin(t * 3 + i), '#ffce793f');
      disc(ctx, x + i * 12, y - 11, 3.5, light);
      disc(ctx, x + i * 12, y + 5, 2.5, '#9ffbff');
    }
    disc(ctx, x, -20, 4, light);
  }
  for (let i = 0; i < 12; i++) {
    box(ctx, i * 22 - 132, -10, 22, 20, 0, '#36285c');
    box(ctx, i * 22 - 132, -10 + i % 2 * 10, 22, 10, 0, '#ac82c0');
  }
}

function gear(ctx, x, y, angle, radius) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let i = 0; i < 10; i++) {
    ctx.rotate(Math.PI / 5);
    box(ctx, -4, -radius - 4, 8, 10, 1, gold);
  }
  disc(ctx, 0, 0, radius, gold);
  disc(ctx, 0, 0, radius - 5, '#633b47');
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    line(ctx, gold, 4, 0, -radius, 0, radius);
  }
  disc(ctx, 0, 0, 4, light);
  ctx.restore();
}

function clockTower(ctx, t) {
  for (const x of [-100, -6, 90]) box(ctx, x, -115, 8, 135, 0, '#3c293e');
  gear(ctx, 36, -28, t * .45, 22);
  gear(ctx, 75, -13, -t * .45, 15);
  gear(ctx, 70, -57, -t * .45, 17);
  ctx.translate(-50, -24);
  disc(ctx, 0, 0, 32, ink);
  disc(ctx, 0, 0, 29, gold);
  disc(ctx, 0, 0, 24, light);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    disc(ctx, 20 * Math.cos(a), 20 * Math.sin(a), i % 3 ? 1.4 : 2.3, '#88453b');
  }
  line(ctx, ink, 4, 0, 0, -10, -7);
  line(ctx, ink, 3, 0, 0, 16 * Math.sin(t * .4), -16 * Math.cos(t * .4));
  disc(ctx, 0, 0, 3, '#d65a46');
}

function lobby(ctx) {
  for (let x = -96; x < 100; x += 32) {
    box(ctx, x, -92, 28, 58, 3, '#71334a');
    for (let y = -85; y < -38; y += 19) {
      box(ctx, x + 4, y, 20, 12, 2, '#452039');
      disc(ctx, x + 14, y + 6, 2, gold);
    }
  }
  box(ctx, -130, -16, 260, 32, 2, '#753044');
  box(ctx, -130, -22, 260, 9, 3, '#ffbf77', ink);
  box(ctx, -62, -46, 40, 21, arch, gold, ink);
  box(ctx, -58, -41, 8, 6, 3, light);
  box(ctx, -67, -28, 50, 6, 3, ink);
  box(ctx, -48, -51, 12, 6, 2, light, ink);
  for (const [x, y, fill] of [[18, -22, '#419da3'], [48, -15, '#d96b4b']]) {
    box(ctx, x + 12, y - 7, 18, 11, 4, gold, ink);
    box(ctx, x, y, 43, 28, 5, fill, ink);
    for (const dx of [7, 31]) box(ctx, x + dx, y, 5, 28, 1, '#ffcf87');
  }
}

function buffet(ctx) {
  box(ctx, -130, -5, 260, 24, 0, '#ac3555');
  for (let x = -112; x <= 112; x += 56) {
    box(ctx, x - 26, -8, 52, 6, 3, light, ink);
    if (x === 0) {
      box(ctx, -19, -35, 38, 27, 4, '#fbb15b', ink);
      box(ctx, -19, -22, 38, 6, 0, '#de4164');
      box(ctx, -20, -36, 40, 9, 4, '#fff2d0');
      for (const dx of [-12, 0, 12]) disc(ctx, dx, -38, 5, '#ff4964');
    } else {
      disc(ctx, x, -29, 4, gold);
      box(ctx, x - 22, -28, 44, 20, arch, '#a7cddd', ink);
      box(ctx, x - 14, -22, 9, 6, 3, '#f2fff4');
    }
  }
}

function poolDeck(ctx, t) {
  box(ctx, -130, -114, 260, 90, 0, '#2b7992');
  disc(ctx, 39, -72, 13, '#ffda89');
  for (const x of [-80, -42, 63]) box(ctx, x, -68 + x % 13, 34, 5, 3, '#9cf5ee80');
  box(ctx, -130, -29, 260, 5, 0, '#ffdb99');
  box(ctx, -130, -25, 260, 40, 0, '#229ec5');
  for (let i = 0; i < 12; i++) {
    const x = -124 + i * 22 + 4 * Math.sin(t * 2 + i);
    box(ctx, x, i % 2 ? -14 : -5, 15, 3, 2, '#91ecf2');
  }
  for (const x of [-46, 44]) {
    line(ctx, light, 4, x, -52, x, -18);
    for (const w of [33, 20, 9]) {
      box(ctx, x - w, -57, w * 2, 22, arch, w === 20 ? light : '#ff625d');
    }
  }
  ctx.translate(-2, -10 + Math.sin(t * 2) * 2);
  disc(ctx, 0, 0, 16, '#ff634c');
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    box(ctx, -4, -16, 8, 10, 2, light);
  }
  disc(ctx, 0, 0, 8, '#229ec5');
}

function laundry(ctx, t) {
  for (const x of [-84, -34, 16, 66]) {
    box(ctx, x - 23, -41, 47, 49, 6, '#aedbda', ink);
    box(ctx, x - 17, -36, 16, 5, 2, '#407895');
    disc(ctx, x + 14, -34, 3, '#ee6f6b');
    disc(ctx, x, -12, 16, '#487090');
    disc(ctx, x, -12, 12, '#243658');
    const a = t * 2 + x;
    disc(ctx, x + 5 * Math.cos(a), -12 + 5 * Math.sin(a), 6, '#57c9e8');
    disc(ctx, x - 5, -17, 3, '#ffffffbf');
  }
  for (let i = 0; i < 11; i++) {
    const x = -96 + i * 18 + 4 * Math.sin(t + i), y = -39 - (t * 8 + i * 17) % 53;
    disc(ctx, x, y, 4 + i % 4, '#adfff65c');
    disc(ctx, x - 1, y - 2, 1.5, '#dbffff');
  }
}

function skyLounge(ctx) {
  disc(ctx, 32, -69, 16, '#ffcb9c');
  for (let i = 0; i < 15; i++) {
    const x = -127 + i * 18, y = -22 - (i * 23) % 40;
    box(ctx, x, y, 17, 74, 1, '#212454');
    box(ctx, x, y, 17, 2, 1, i % 2 ? '#f478b7' : '#70c6ed');
    for (let j = 0; j < 4; j++) box(ctx, x + 3 + j % 2 * 7, y + 6 + j * 7, 4, 4, 1, '#ab8ded');
  }
  for (const x of [-44, 40]) {
    line(ctx, '#ff94d0', 3, x, -34, x, -9);
    box(ctx, x - 23, -42, 46, 9, 4, '#ff94d0', ink);
    for (const dx of [-13, 13]) {
      line(ctx, '#99e8ff', 4, x + dx, -26, x + dx, -10);
      box(ctx, x + dx - 9, -29, 18, 6, 3, '#57d9f8');
    }
  }
  box(ctx, -130, -10, 260, 25, 0, ink);
  box(ctx, -130, -10, 260, 3, 0, '#fd88d6');
}

function penthouse(ctx) {
  for (const x of [-72, -12, 48]) {
    box(ctx, x - 26, -100, 52, 73, 3, '#b67287', ink);
    box(ctx, x - 24, -58, 48, 28, 0, '#fba478');
    line(ctx, '#5c3046', 4, x, -100, x, -28);
  }
  box(ctx, -71, -43, 132, 51, 13, '#823771', ink);
  for (const x of [-58, 16]) {
    box(ctx, x, -37, 31, 28, 6, '#ffbe69', '#a55659');
    disc(ctx, x + 16, -23, 3, '#dc754e');
  }
  box(ctx, -74, -14, 138, 19, 7, '#df6097', ink);
  for (const x of [-92, 82]) {
    line(ctx, gold, 4, x, -49, x, 4);
    box(ctx, x - 16, -58, 32, 21, [15, 15, 3, 3], light, gold);
    box(ctx, x - 9, 0, 18, 5, 2, gold);
  }
}

// Same order as destinations.rooms.
export const mansionScenes = [grandHall, library, glasshouse, catacombs, ballroom, clockTower];
export const hotelScenes = [lobby, buffet, poolDeck, laundry, skyLounge, penthouse];
