import { config } from '../config.js';
import { box, glint, glow, line, oval, shape } from './sprites.js';

// Two seamless paintings, reused across levels. Keep only the active world's
// pair of buffers (~4.4 MiB at 1x), independent of device pixel ratio.
const W = 960;
const H = 600;
const layers = [];
let activeWorld = -1;

function wash(ctx, y, h, top, bottom) {
  const color = ctx.createLinearGradient(0, y, 0, y + h);
  color.addColorStop(0, top);
  color.addColorStop(1, bottom);
  box(ctx, 0, y, W, h, color);
}

function lamp(ctx, x, y, warm) {
  ctx.save();
  ctx.translate(x, y);
  const light = warm ? '#ffcc89' : '#87f9ff';
  const beam = ctx.createLinearGradient(0, 0, 0, 250);
  beam.addColorStop(0, light + '45');
  beam.addColorStop(1, light + '00');
  shape(ctx, 'M-22 0 H22 L109 250 H-109Z', beam);
  line(ctx, 0, -y, 0, 0, '#251935', 4);
  glow(ctx, 0, 4, 81, light + '80');
  oval(ctx, 0, 3, 10, 10, '#fff3c6');
  shape(ctx, 'M-27 3 Q-22 -9 -8 -13 L-7 -20 H7 L8 -13 Q22 -9 27 3Z', '#433855', '#251e38', 3);
  box(ctx, -27, 1, 54, 4, light, 2);
  ctx.restore();
}

function jar(ctx, x, y, height, color, lid) {
  ctx.save();
  ctx.translate(x, y);
  box(ctx, -22, -height, 44, height, '#d8ecff38', 10, '#fce8cb4d', 2);
  box(ctx, -19, 10 - height, 38, height - 13, color, 7);
  box(ctx, -20, -height - 5, 40, 10, lid, 3);
  box(ctx, -17, -height - 3, 27, 2, '#ffffff52');
  box(ctx, -15, -height / 2 - 7, 30, 20, '#f9c685af', 5);
  oval(ctx, 0, -height / 2 + 4, 5, 5, color);
  oval(ctx, 2, -height / 2 - 2, 4, 2, '#637e68', null, 0, -.5);
  box(ctx, -18, -height + 9, 4, height - 21, '#fff7d046', 2);
  ctx.restore();
}

function kitchen(ctx, near) {
  if (!near) {
    wash(ctx, 0, H, '#245378', '#5caaa4');
    for (let y = 0; y < 480; y += 48) {
      for (let x = 0; x < W; x += 48) {
        box(ctx, x + 1, y + 1, 46, 46, (x + y) % 96 ? '#b9ffea14' : '#12396719', 5, '#16325839', 2);
        box(ctx, x + 6, y + 4, 31, 2, '#d8fff520', 1);
      }
    }
    // A sunset seen through a bakery window, with a scalloped striped awning.
    for (const x of [310, 810]) {
      ctx.save();
      ctx.translate(x, 62);
      box(ctx, -131, 0, 262, 219, '#234262', 13, '#1d3556', 5);
      const sky = ctx.createLinearGradient(0, 0, 0, 200);
      sky.addColorStop(0, '#759cde');
      sky.addColorStop(.67, '#ffc194');
      sky.addColorStop(1, '#ffdf9f');
      box(ctx, -121, 9, 242, 200, sky, 6);
      oval(ctx, 53, 93, 31, 31, '#fff1b5');
      for (let i = 0; i < 5; i++) {
        const h = 31 + i * 39 % 52;
        box(ctx, -121 + i * 48, 209 - h, 48, h, i % 2 ? '#987a98' : '#b48699');
        box(ctx, -114 + i * 48, 196 - h, 9, 17, '#917493');
      }
      box(ctx, -5, 8, 10, 202, '#425776');
      box(ctx, -121, 105, 242, 9, '#425776');
      shape(ctx, 'M-78 20 H-30 L-115 183 V90Z M-13 22 H1 L-96 208 H-110Z', '#ffffff26');
      for (let i = 0; i < 10; i++) {
        const color = i % 2 ? '#d26360' : '#ffdbab';
        box(ctx, -135 + i * 27, -9, 27, 34, color);
        oval(ctx, -121.5 + i * 27, 25, 13.5, 12, color);
      }
      box(ctx, -141, 215, 282, 14, '#345475', 5);
      box(ctx, -140, 215, 280, 5, '#91bea9', 2);
      ctx.restore();
    }
    box(ctx, 0, 0, W, H, '#23244847');
    return;
  }
  line(ctx, 0, 42, W, 42, '#243453', 9);
  line(ctx, 0, 39, W, 39, '#c58c68', 3);
  for (const x of [72, 151, 491, 575, 648, 897]) {
    const y = 99 + x % 53;
    const copper = x % 2;
    oval(ctx, x, 50, 6, 10, null, '#d5a777', 3);
    line(ctx, x, 61, x, y, '#273352', 11);
    line(ctx, x - 2, 61, x - 2, y, '#8495a2', 2);
    oval(ctx, x, y, 32, 34, copper ? '#bc6954' : '#55728b', '#263554', 4);
    oval(ctx, x, y + 1, 24, 26, copper ? '#7b4651' : '#2b4565', copper ? '#f49e65' : '#95b4ba', 2);
    oval(ctx, x - 12, y - 10, 4, 11, '#ffffff26', null, 0, .66);
  }
  for (const x of [258, 770]) lamp(ctx, x, x === 258 ? 83 : 98, true);
  // Counter silhouettes and enamel cookware.
  box(ctx, 0, 378, W, H - 378, '#213653');
  for (let x = 0; x < W; x += 160) {
    box(ctx, x + 6, 399, 148, 184, '#354869', 8, '#162744', 4);
    box(ctx, x + 50, 414, 60, 8, '#877375', 4);
  }
  for (const x of [122, 623]) {
    ctx.save();
    ctx.translate(x, 378);
    box(ctx, -67, -121, 107, 123, '#9c6657', 23, '#714b50', 4);
    box(ctx, -31, -165, 32, 68, '#9c6657', 12);
    oval(ctx, -15, -151, 6, 6, '#3c3e59');
    for (let i = 0; i < 4; i++) line(ctx, -61 + i * 17, -60, -26 + i * 17, -95, '#7d4b4b', 2);
    oval(ctx, 64, -38, 75, 13, null, '#24324c', 8);
    box(ctx, 7, -63, 114, 63, '#b14d54', 17, '#34324e', 4);
    oval(ctx, 64, -62, 58, 8, '#4e364a', '#dc9672', 4);
    box(ctx, 18, -49, 8, 33, '#ffac8555', 4);
    box(ctx, 8, -24, 111, 5, '#dc9672');
    ctx.restore();
    jar(ctx, x + 192, 378, 68, '#668553', '#954c4f');
    jar(ctx, x + 247, 378, 88, '#bf7952', '#6a415c');
  }
  box(ctx, 0, 378, W, 12, '#705668');
  wash(ctx, 0, H, '#24204b13', '#18133485');
}

function pantry(ctx, near) {
  if (!near) {
    wash(ctx, 0, H, '#24182f', '#83434b');
    for (let x = 0; x < W; x += 64) {
      box(ctx, x + 1, 0, 62, H, '#ff936310');
      oval(ctx, x + 23, 78 + x % 165, 6, 17, null, '#301a3259', 3);
    }
    for (let r = 0; r < 3; r++) {
      const y = 157 + r * 138;
      for (let i = 0; i < 16; i++) {
        const color = ['#c75e58', '#8b6286', '#8d993e', '#df9646', '#a04f57'][(i * 3 + r) % 5];
        const x = i * 60 + 30;
        const h = 62 + (i * 73 + r * 31) % 48;
        if ((i + r) % 4 === 1) {
          box(ctx, x - 25, y - h, 50, h, color, 3, '#41273f', 2);
          box(ctx, x - 23, y - h + 8, 46, 5, '#fcd199');
          box(ctx, x - 23, y - 15, 46, 5, '#fcd199');
          oval(ctx, x, y - h / 2, 15, 15, '#fcd199');
          for (let j = 0; j < 3; j++) oval(ctx, x + j * 5 - 5, y - h / 2, 2, 6, color, null, 0, .4);
        } else jar(ctx, x, y, h, color, i % 2 ? '#cd814c' : '#93526a');
      }
      box(ctx, 0, y, W, 18, '#462438');
      box(ctx, 0, y, W, 6, '#b16846');
    }
    box(ctx, 0, 0, W, H, '#321b3d91');
    return;
  }
  for (let x = 80; x < W; x += 320) {
    box(ctx, x, 0, 23, 600, '#48233a');
    box(ctx, x, 0, 5, 600, '#79404a');
    lamp(ctx, x + 118, 71 + x % 50, true);
    for (let j = 0; j < 3; j++) {
      const xx = x + 42 + j * 23;
      const yy = 93 + j * 19;
      line(ctx, x + 66, 0, xx, yy, '#bf9267', 2);
      for (let k = -1; k <= 1; k++) oval(ctx, xx + k * 6, yy, 8, 14, '#dfa57d', '#935461', 1.5, -k * .4);
    }
    ctx.save();
    ctx.translate(x + 190, 437);
    ctx.rotate(.34);
    box(ctx, -30, -175, 60, 178, '#b16742', 30, '#613047', 4);
    for (let j = 0; j < 4; j++) oval(ctx, -4, -146 + j * 32, 18, 5, '#f9ac63', null, 0, -.42);
    ctx.restore();
    for (let j = 0; j < 3; j++) {
      const xx = x + j * 53;
      box(ctx, xx, 353 - j * 14, 47, 112, j === 1 ? '#77546a' : '#a94c51', 8, '#4a2036', 3);
      box(ctx, xx, 353 - j * 14, 47, 7, '#d8895a', 3);
      oval(ctx, xx + 24, 395 - j * 14, 17, 19, '#ce8862');
    }
  }
  wash(ctx, 325, 275, '#230f3200', '#1d122b');
}

function garden(ctx, near) {
  if (!near) {
    wash(ctx, 0, 370, '#3298bd', '#fff5a8');
    glow(ctx, 638, 132, 130, '#fff6baeb');
    oval(ctx, 638, 132, 53, 53, '#fff8c6');
    for (const x of [98, 351, 568, 846]) {
      const y = 53 + x * 7 % 113;
      for (let j = -1; j < 2; j++) oval(ctx, x + 36 * j, y, 42, j ? 18 : 33, '#d9f5df');
      box(ctx, x - 75, y, 151, 20, '#d9f5df', 10);
    }
    for (let row = 0; row < 2; row++) {
      for (let x = -240; x <= W + 240; x += 240) {
        const yy = 371 + row * 57 + ((x + W) / 240 % 2) * 56;
        oval(ctx, x + row * 80, yy, 230, 162, row ? '#509882' : '#80be93');
      }
    }
    box(ctx, 0, 308, W, 17, '#d59b77');
    for (let x = 0; x < W; x += 60) {
      const y = 250 + x % 26;
      box(ctx, x + 5, y, 48, 220, '#edc18b', 21, '#c99371', 2);
      box(ctx, x + 10, y + 21, 5, 140, '#ffde9c', 3);
      oval(ctx, x + 28, 317, 4, 4, '#9c7866');
    }
    box(ctx, 0, 0, W, H, '#16617f2c');
    return;
  }
  for (let i = 0; i < 8; i++) {
    const x = 60 + i * 120;
    const y = 135 + i * 83 % 184;
    line(ctx, x, y, x, 466, '#307655', 11);
    for (let j = -1; j <= 1; j += 2) {
      oval(ctx, x + 24 * j, y + 90 + j * 25, 36, 15, '#53a853', '#398461', 3, -j * .55);
      line(ctx, x, y + 105 + j * 25, x + j * 44, y + 77 + j * 25, '#99ce63', 2);
    }
    const petal = ['#f68f87', '#ffe5ad', '#d4b1e3'][i % 3];
    for (let j = 0; j < 9; j++) {
      const a = j * Math.PI * 2 / 9;
      oval(ctx, x + Math.cos(a) * 28, y + Math.sin(a) * 28, 23, 12, petal, '#c67c7855', 2, a);
    }
    oval(ctx, x, y, 19, 19, '#f5ad4b', '#b67346', 3);
    oval(ctx, x - 5, y - 6, 9, 5, '#ffda79', null, 0, -.4);
  }
  for (let x = -60; x <= W + 60; x += 60) {
    oval(ctx, x, 434, 68, 96 + (x + W) % 80, '#307f61');
    oval(ctx, x, 484, 69, 106 + (x + W) % 96, '#1b605c');
  }
  wash(ctx, 0, 600, '#1337570b', '#16305087');
}

function sewer(ctx, near) {
  if (!near) {
    wash(ctx, 0, H, '#122237', '#307578');
    for (let y = 0; y < 460; y += 28) {
      for (let x = y % 56 ? -40 : 0; x < W; x += 80) {
        box(ctx, x + 2, y + 2, 76, 24, '#8bb6aa14', 5, '#061b2c48', 2);
      }
    }
    for (let x = 160; x < W; x += 320) {
      box(ctx, x - 100, 114, 200, 400, '#0e192c', 100, '#122639', 14);
      box(ctx, x - 111, 103, 222, 417, '#00000000', 111, '#407177', 8);
      glow(ctx, x, 288, 128, '#1cfeca97');
      for (let j = -3; j <= 3; j++) line(ctx, x + j * 24, 114 + j * j * 4, x + j * 24, 395, '#12243a', 10);
      line(ctx, x - 99, 230, x + 99, 230, '#12243a', 12);
    }
    wash(ctx, 373, 227, '#19868a', '#07182c');
    for (let i = 0; i < 60; i++) box(ctx, (i * 89) % 901, 376 + (i * 23) % 170, 12 + (i * 17) % 45, 3, '#77ffd935', 1);
    return;
  }
  for (const y of [38, 75]) {
    box(ctx, 0, y, W, 27, '#0b192e');
    box(ctx, 0, y + 3, W, 18, '#3b7179');
    box(ctx, 0, y + 5, W, 4, '#64ada4');
    for (let x = 55; x < W; x += 160) box(ctx, x, y - 4, 16, 35, '#254b62', 3, '#0d2036', 3);
  }
  for (let x = 38; x < W; x += 320) {
    box(ctx, x - 21, 0, 42, 600, '#1a344b', 0, '#0d1c31', 5);
    box(ctx, x - 14, 0, 7, 600, '#347177');
    for (let y = 92; y < 500; y += 115) {
      box(ctx, x - 30, y, 60, 16, '#315a69', 4, '#0d1c31', 3);
      for (let j = -1; j <= 1; j++) oval(ctx, x + j * 20, y + 7, 3, 3, '#709495', '#19243a');
    }
    lamp(ctx, x + 122, 145, false);
    for (let j = 0; j < 6; j++) box(ctx, x + 190 + j * 10, 87, 12, 24 + j * 13 % 39, '#368c76', 6);
  }
  wash(ctx, 290, 310, '#0a253200', '#06132a91');
}

function rooftops(ctx, near) {
  if (!near) {
    wash(ctx, 0, 370, '#151950', '#d678a8');
    for (let i = 0; i < 94; i++) oval(ctx, i * 391 % W, i * 73 % 272, 1, 1, '#fcf4ffb0');
    glow(ctx, 649, 132, 130, '#b6cfff99');
    oval(ctx, 649, 132, 51, 51, '#ffedc8');
    oval(ctx, 626, 147, 12, 12, '#eecbc3');
    oval(ctx, 639, 165, 6, 6, '#eecbc3');
    oval(ctx, 675, 120, 9, 9, '#eecbc3');
    for (let i = 0; i < 24; i++) {
      const h = 99 + i * 133 % 161;
      box(ctx, i * 40, 393 - h, 40, h, '#594678');
      box(ctx, i * 40 + 10, 378 - h, 21, 19, '#594678');
    }
  }
  const width = near ? 120 : 80;
  const shade = near ? '#211e49' : '#37316a';
  for (let i = 0; i < W / width; i++) {
    const x = i * width;
    const y = (near ? 297 : 193) + i * 73 % 132;
    box(ctx, x, y, width, H - y, shade);
    box(ctx, x, y, width, 5, near ? '#594275' : '#73508b');
    box(ctx, x, y + 5, 13, H - y, '#0a1a3b44');
    for (let j = 0; j < 5; j++) {
      for (let k = 0; k < 4; k++) {
        const on = (k * 7 + j * 3 + i) % 5 < 2;
        box(ctx, x + 17 + k * width / 5, y + 18 + j * 26, width / 9, 14, on ? '#ffbb7888' : '#1e2357');
      }
    }
    if (!near) continue;
    if (i % 3 === 0) {
      for (let j = -1; j <= 1; j += 2) line(ctx, x + 60 + j * 17, y - 44, x + 60 + j * 25, y, shade, 7);
      box(ctx, x + 28, y - 97, 64, 65, '#292454', 9, '#171c3e', 4);
      for (let j = 0; j < 3; j++) box(ctx, x + 27, y - 90 + j * 23, 66, 5, '#634674');
      ctx.save();
      ctx.translate(x + 60, y - 94);
      shape(ctx, 'M-38 0 L0 -26 L38 0Z', '#533565', '#171c3e', 4);
      ctx.restore();
    } else {
      box(ctx, x + 12, y - 42, 24, 42, shade);
      box(ctx, x + 8, y - 49, 32, 10, '#493263');
      line(ctx, x + 76, y, x + 76, y - 87, shade, 3);
      line(ctx, x + 56, y - 77, x + 93, y - 77, shade, 3);
      line(ctx, x + 64, y - 65, x + 88, y - 65, shade, 3);
    }
  }
  if (near) wash(ctx, 250, 350, '#16123700', '#12122c');
}

function warehouse(ctx, near) {
  if (!near) {
    wash(ctx, 0, H, '#32283e', '#ac5448');
    for (let x = 0; x < W; x += 240) {
      box(ctx, x + 17, 51, 206, 168, '#eb9463', 4);
      for (let j = 0; j < 6; j++) {
        box(ctx, x + 18 + j * 34, 51, 4, 168, '#69414d');
        box(ctx, x + 17, 51 + j * 28, 206, 5, '#69414d');
      }
      box(ctx, x, 0, 14, 600, '#483149');
      line(ctx, x, 63, x + 240, 267, '#47314a', 14);
      line(ctx, x, 267, x + 240, 63, '#47314a', 14);
      for (let i = 0; i < 3; i++) {
        const y = 241 + i * 84;
        for (let j = 0; j < 4; j++) {
          const h = 32 + (x + i * 67 + j * 31) % 40;
          box(ctx, x + 18 + j * 55, y - h + 69, 52, h, '#71414a', 3);
          box(ctx, x + 21 + j * 55, y - h + 73, 20, 10, '#aa6754');
        }
        box(ctx, x, y + 69, 240, 14, '#38283e');
      }
    }
    wash(ctx, 0, 600, '#381e4144', '#1d1a39a1');
    return;
  }
  box(ctx, 0, 40, W, 22, '#2c2138');
  for (let x = 0; x < W; x += 48) line(ctx, x, 55, x + 10, 46, '#d2864e', 6);
  for (let x = 0; x < W; x += 320) {
    lamp(ctx, x + 127, 101 + x % 45, true);
    const y = 130 + x % 87;
    ctx.save();
    ctx.translate(x + 255, y);
    line(ctx, -11, -y + 55, -11, 0, '#241d36', 4);
    line(ctx, 11, -y + 55, 11, 0, '#241d36', 4);
    shape(ctx, 'M0 8 V22 C23 31 0 52 -10 35', null, '#35243b', 8);
    box(ctx, -23, -13, 46, 29, '#33243d', 7, '#211c32', 3);
    for (let j = -1; j <= 1; j++) line(ctx, j * 12 - 4, 8, j * 12 + 4, -6, '#d78345', 6);
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const xx = x + 4 + (i % 3) * 102;
      const yy = 407 + Math.floor(i / 3) * 96 - (i === 1 ? 96 : 0);
      box(ctx, xx, yy, 95, 90, '#522d40', 3, '#281f38', 5);
      line(ctx, xx + 7, yy + 7, xx + 89, yy + 83, '#8b5148', 10);
      line(ctx, xx + 89, yy + 7, xx + 7, yy + 83, '#8b5148', 10);
      box(ctx, xx + 7, yy + 8, 29, 17, '#b3785c');
      box(ctx, xx + 9, yy + 18, 22, 3, '#684148');
    }
  }
  wash(ctx, 332, 268, '#20173400', '#1a152cda');
}

function chandelier(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  line(ctx, 0, -y, 0, 28, '#b57c51', 4);
  shape(ctx, 'M-51 0 Q-47 42 0 17 Q47 42 51 0 M-27 -9 Q-25 20 0 11 Q25 20 27 -9', null, '#da995d', 5);
  for (const dx of [-51, -27, 0, 27, 51]) {
    const dy = Math.abs(dx) === 51 ? 0 : -10;
    box(ctx, dx - 4, dy - 12, 8, 16, '#f2c089', 2);
    glow(ctx, dx, dy - 18, 34, '#ffaf5588');
    oval(ctx, dx, dy - 18, 4, 7, '#fff3b5');
    oval(ctx, dx * .75, 34 - Math.abs(dx) * .16, 3, 8, '#ffcc92');
  }
  ctx.restore();
}

function mansion(ctx, near, room) {
  const wall = ['#69335b', '#63343e', '#235653', '#303355', '#833357', '#54374c'][room];
  if (!near) {
    wash(ctx, 0, H, '#231835', wall);
    for (let x = 0; x < W; x += 24) box(ctx, x, 0, 7, H, '#ffbe9709');
    for (let x = 160; x < W; x += 320) {
      ctx.save();
      ctx.translate(x, 94);
      const arch = 'M-100 282 V98 A100 100 0 0 1 100 98 V282Z';
      shape(ctx, arch, '#241935', '#995a55', 16);
      shape(ctx, arch, null, '#d49b68', 3);
      if (room === 1) {
        for (let row = 0; row < 4; row++) {
          const y = 105 + row * 54;
          for (let j = -7; j < 7; j++) {
            const h = 27 + ((j + 9) * 17 + row * 5) % 22;
            box(ctx, j * 13, y - h, 12, h, ['#804553', '#835043', '#395165', '#43685c'][(j + 9 + row) % 4], 2);
            box(ctx, j * 13, y - 9, 12, 3, '#d7a87099');
          }
          box(ctx, -99, y, 198, 6, '#965950');
        }
      } else if (room === 5) {
        oval(ctx, 0, 115, 90, 90, '#b47b56', '#5e3544', 7);
        oval(ctx, 0, 115, 75, 75, '#e7b976', '#5e3544', 4);
        ctx.translate(0, 115);
        for (let i = 0; i < 12; i++) {
          line(ctx, 0, -64, 0, -55, '#583343', 5);
          ctx.rotate(Math.PI / 6);
        }
        shape(ctx, 'M-27 -23 L0 0 L28 -40', null, '#583343', 7);
        oval(ctx, 0, 0, 9, 9, '#853c44');
      } else {
        const sky = ctx.createLinearGradient(0, 0, 0, 275);
        sky.addColorStop(0, room === 3 ? '#151e37' : '#384488');
        sky.addColorStop(1, room === 2 ? '#75ccaf' : room === 3 ? '#31596c' : '#c382a3');
        shape(ctx, arch, sky);
        if (room !== 3) {
          if (x === 160) {
            glow(ctx, 41, 73, 68, '#ffefcb55');
            oval(ctx, 41, 73, 25, 25, '#ffe4be');
          }
          for (let j = 0; j < 11; j++) glint(ctx, j * 59 % 134 - 66, 45 + (j * 29) % 115, 2, '#ffefd2');
        }
        shape(ctx, 'M-100 265 V172 L-68 197 L-40 168 L-33 182 L-12 157 L9 196 L34 169 L48 191 L76 166 L100 186 V282 H-100Z', '#34285988');
        for (const dx of [-48, 0, 48]) line(ctx, dx, dx ? 15 : 2, dx, 280, '#402444', 6);
        for (const y of [97, 184]) line(ctx, -100, y, 100, y, '#402444', 6);
      }
      ctx.restore();
    }
    return;
  }
  for (let x = 80; x < W; x += 320) {
    box(ctx, x - 21, 48, 42, H, '#301b36', 4, '#a5655a', 3);
    for (let j = -1; j <= 1; j++) box(ctx, x + j * 10 - 2, 116, 5, 266, '#a665634a', 2);
    for (const y of [92, 107, 362, 378]) box(ctx, x - 29, y, 58, 11, '#a66658', 3, '#351f35', 3);
    if (room === 2) {
      for (let i = 0; i < 13; i++) {
        const dir = i % 2 ? -1 : 1;
        oval(ctx, x + dir * 23, 123 + i * 19, 14, 36, '#397660', '#193c40', 3, dir * .9);
        if (i % 3 === 1) oval(ctx, x, 123 + i * 19, 10, 9, '#b86579');
      }
    } else if (room === 0 || room === 4) {
      ctx.save();
      ctx.translate(x, 0);
      shape(ctx, 'M-80 0 H80 Q69 159 23 214 L52 360 Q0 384 -50 360 L-24 214 Q-68 160 -80 0Z', room === 4 ? '#73215b' : '#84234d', '#401931', 5);
      shape(ctx, 'M-40 0 Q-34 130 -7 215 L-19 352 M34 0 Q32 122 8 215 L18 350', null, '#b44158', 7);
      box(ctx, -26, 208, 52, 11, '#d49256', 4);
      ctx.restore();
    }
    if (room === 3) lamp(ctx, x, 149, false);
    else chandelier(ctx, x + 160, 104 + (room === 4 ? 34 : 0));
  }
  wash(ctx, 274, 326, '#1e122c00', '#17152aff');
}

function hotel(ctx, near, room) {
  if (!near) {
    const sky = ['#505494', '#98507b', '#379ac0', '#465e89', '#42276e', '#183568'][room];
    wash(ctx, 0, H, sky, room === 2 ? '#b8f8ec' : '#fc9b85');
    glow(ctx, 628, 162, 125, '#ffe2b455');
    oval(ctx, 628, 162, 53, 53, '#ffd995');
    for (let i = 0; i < 24; i++) {
      const x = i * 40, y = 187 + i * 79 % 118;
      box(ctx, x, y, 40, 300, '#33386485');
      box(ctx, x + 6, y - 13, 28, 14, '#33386485');
      for (let j = 0; j < 15; j++) {
        if ((i + j * 3) % 5 < 3) box(ctx, x + 6 + j % 3 * 11, y + 12 + Math.floor(j / 3) * 19, 5, 9, '#ffd3a0a1');
      }
    }
    for (let x = 0; x < W; x += 160) {
      box(ctx, x, 0, 8, 400, '#183450');
      line(ctx, x + 18, 262, x + 108, 85, '#ffffff0e', 17);
      line(ctx, x + 40, 266, x + 121, 105, '#ffffff0e', 6);
    }
    box(ctx, 0, 345, W, 255, '#1f3453');
    box(ctx, 0, 345, W, 5, '#dc9965');
    return;
  }
  const brass = '#dfab69', dark = '#132540';
  for (let x = 120; x < W; x += 480) {
    if (room === 0 || room === 5) {
      // Brass lift with a fan-shaped floor indicator.
      box(ctx, x - 107, 0, 214, 410, '#1b4354', 0, dark, 8);
      for (const dx of [-96, -87, 87, 96]) box(ctx, x + dx, 0, 3, 400, brass);
      oval(ctx, x, 157, 52, 52, dark, brass, 5);
      for (let i = -3; i <= 3; i++) {
        const angle = i * .44;
        line(ctx, x + Math.sin(angle) * 36, 157 - Math.cos(angle) * 36,
          x + Math.sin(angle) * 42, 157 - Math.cos(angle) * 42, brass, 3);
      }
      line(ctx, x, 157, x + 23, 133, '#ff9563', 4);
      box(ctx, x - 78, 156, 156, 251, '#264661', 3, brass, 6);
      for (const dir of [-1, 1]) {
        box(ctx, x + dir * 36 - 34, 162, 68, 238, '#417384', 1);
        box(ctx, x + dir * 36 - 24, 178, 48, 171, '#325972', 1, '#83c1b3', 2);
        line(ctx, x + dir * 59, 251, x + dir * 13, 209, '#52908f', 4);
      }
      if (room === 0) {
        // Bellhop trolley and stacked cases.
        box(ctx, x + 178, 254, 126, 134, 'transparent', 42, brass, 6);
        oval(ctx, x + 241, 246, 8, 8, brass);
        for (let i = 0; i < 3; i++) {
          const y = 351 - i * 28, left = x + 191 + i * 9;
          box(ctx, left + 23, y - 6, 24, 12, 'transparent', 3, dark, 3);
          box(ctx, left, y, 100 - i * 17, 28, ['#984262', '#356978', '#a85a45'][i], 6, dark, 3);
          for (const dx of [10, 80 - i * 17]) box(ctx, left + dx, y, 5, 28, brass);
        }
        box(ctx, x + 166, 380, 151, 10, brass, 5);
        for (const dx of [190, 282]) oval(ctx, x + dx, 397, 8, 8, dark, brass, 3);
      }
    } else if (room === 3) {
      for (let j = 0; j < 3; j++) {
        const xx = x + 144 * j;
        box(ctx, xx - 68, 211, 136, 164, '#839fbc', 14, dark, 5);
        box(ctx, xx - 52, 225, 43, 13, '#334664', 4);
        oval(ctx, xx + 42, 232, 9, 9, '#abfff3');
        oval(ctx, xx, 305, 46, 46, '#2c5478', '#c3ddea', 8);
        oval(ctx, xx, 320, 37, 20, '#579fb1');
      }
    } else if (room === 2) {
      oval(ctx, x, 246, 84, 84, null, '#f28066', 24);
      for (const dir of [-1, 1]) {
        box(ctx, x + dir * 72 - 12, 229, 24, 34, '#f9dbb3', 4);
        box(ctx, x - 17, 246 + dir * 72 - 12, 34, 24, '#f9dbb3', 4);
        box(ctx, x + 240 + dir * 34, 259, 9, 140, '#e6edef', 5);
      }
      for (let i = 0; i < 4; i++) box(ctx, x + 208, 280 + i * 30, 70, 7, '#c4e0ec', 3);
    } else if (room === 1) {
      for (let i = 0; i < 4; i++) {
        const xx = x + i * 120;
        oval(ctx, xx, 332, 49, 45, '#7893ae', dark, 4);
        oval(ctx, xx, 283, 8, 6, brass);
        box(ctx, xx - 57, 327, 114, 8, brass, 4);
      }
      box(ctx, 0, 337, W, 60, '#793e56');
    } else {
      for (let i = 0; i < 3; i++) {
        const r = 77 - i * 15;
        oval(ctx, x, 182, r, r, null, ['#6fd0ef', '#f892c8', '#ffcd99'][i], 5);
      }
      glow(ctx, x, 182, 117, '#ff8acc44');
    }
    lamp(ctx, x + 240, 120, room !== 4);
  }
  if (room === 2) wash(ctx, 328, 272, '#4fe3ecab', '#1b679d');
  else if (room === 0 || room === 5) {
    wash(ctx, 408, 192, '#557795', '#14243b');
    for (let i = 0; i < 5; i++) box(ctx, 0, 408 + 8 * i * i, W, 2, '#15264488');
  }
  wash(ctx, 252, 348, '#101a3400', '#12112eea');
}

const paintings = [kitchen, pantry, garden, sewer, rooftops, warehouse];

function paintLayer(ctx, world, index) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  if (world >= 12) hotel(ctx, index === 1, world - 12);
  else if (world >= 6) mansion(ctx, index === 1, world - 6);
  else paintings[world](ctx, index === 1);
  ctx.restore();
}

function getLayer(world, index) {
  if (!layers[index]) {
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H)
      : typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (!canvas) return null;
    canvas.width = W;
    canvas.height = H;
    if (!canvas.getContext('2d')) return null;
    layers[index] = canvas;
  }
  if (activeWorld !== world) {
    const buffer = layers[index].getContext('2d');
    buffer.clearRect(0, 0, W, H);
    paintLayer(buffer, world, index);
  }
  return layers[index];
}

function atmosphere(ctx, world, scroll, t) {
  if (world === 3) {
    for (let i = 0; i < 3; i++) {
      const x = (W + 252 + i * 320 - scroll) % W;
      const drop = (t * .68 + i * .27) % 1;
      if (drop < .8) oval(ctx, x, 114 + drop * drop * 405, 1.5, 4, '#82ffeead');
      else oval(ctx, x, 375, 4 + (drop - .8) * 100, 2, null, '#91ffec70');
    }
    return;
  }
  for (let i = 0; i < 24; i++) {
    const x = (i * 173 + 2 * W - scroll + Math.sin(t + i) * 9) % W;
    const y = 44 + i * 79 % (world === 4 ? 211 : 362) + Math.sin(t * .68 + i) * 12;
    const phase = Math.sin(t * 2 + i * 4);
    if (world === 4) glint(ctx, x, y, 1.9 + phase * 1.5, '#fff3e0cb');
    else if (world === 2 && i % 6 === 0) {
      const wing = 2.8 + Math.sin(t * 12 + i) * 2;
      oval(ctx, x - wing, y, wing, 5, '#ffd5bc', null, 0, -.45);
      oval(ctx, x + wing, y, wing, 5, '#fc9c81', null, 0, .45);
    } else {
      const r = 1.1 + phase * .65;
      oval(ctx, x, y, r, r, '#fff5c782');
    }
  }
}

export function renderScenery(ctx, world, cam, t) {
  ctx.save();
  // Caller has already applied the rounded, shaken camera transform.
  ctx.translate(Math.round(cam.x + (cam.shakeX || 0)), Math.round(cam.y + (cam.shakeY || 0)));
  ctx.scale(config.width / 800, config.height / H);
  const scroll = Math.round(cam.x * .34) % W;
  for (let i = 0; i < 2; i++) {
    const layer = getLayer(world, i);
    const offset = i ? scroll : Math.round(cam.x * .115) % W;
    for (let x = -offset; x < 800; x += W) {
      if (layer) ctx.drawImage(layer, x, 0);
      else {
        ctx.save();
        ctx.translate(x, 0);
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.clip();
        paintLayer(ctx, world, i);
        ctx.restore();
      }
    }
  }
  activeWorld = world;
  atmosphere(ctx, world, scroll, t);
  ctx.restore();
}
