import { config } from '../config.js';

const ink = '#1a132b';
const gold = '#ffda64';
const white = '#fff9e5';
const tau = Math.PI * 2;
const paths = new Map();

// The silhouettes are static vector cutouts. Animate the individual pieces
// with local transforms, keeping the feet at +39 even during anticipation.
function cut(c, d, fill, edge = ink, width = 2.5) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  const path = paths.get(d);
  if (fill) { c.fillStyle = fill; c.fill(path); }
  if (edge) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(path); }
}

function oval(c, x, y, rx, ry, fill, edge = null, width = 2, rotation = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotation, 0, tau);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (edge) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(); }
}

function box(c, x, y, w, h, r, fill, edge = null, width = 2) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (edge) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(); }
}

function line(c, x, y, x2, y2, color, width = 2) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function label(c, text, x, y, size, color = white, align = 'center') {
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = `900 ${size}px "Trebuchet MS", sans-serif`;
  c.lineWidth = 3;
  c.strokeStyle = ink;
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function star(c, x, y, radius, color, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(radius, radius);
  cut(c, 'M0 -1 L.22 -.25 1 0 .22 .25 0 1 -.22 .25 -1 0 -.22 -.25 Z', color, null);
  c.restore();
}

function eyes(c, x, y, color, dizzy) {
  for (const side of [-1, 1]) {
    const ex = x + 9 * side;
    if (dizzy) {
      line(c, ex - 3, y - 3, ex + 3, y + 3, ink, 3);
      line(c, ex + 3, y - 3, ex - 3, y + 3, ink, 3);
    } else {
      oval(c, ex, y, 6.5, 5.5, color, ink, 1.6);
      oval(c, ex + 2, y, 2.4, 4, ink);
      oval(c, ex + 3, y - 2, 1, 1, white);
      line(c, ex - 6 * side, y - 1, ex + 7 * side, y - 7, ink, 3.5);
    }
  }
}

function pan(c) {
  box(c, -3, 8, 6, 23, 3, '#a06444', ink);
  oval(c, 0, 0, 15, 15, '#a9c3cf', ink, 2.5);
  oval(c, 0, 0, 12, 12, '#384258', '#596780');
  cut(c, 'M-9 1 Q-8 -8 1 -9', null, '#bddeeb', 2);
  oval(c, 0, 26, 1.4, 1.4, ink);
}

function chef(c, anim) {
  const { t, wind, dizzy } = anim;
  for (const s of [-1, 1]) {
    oval(c, s * 16, 33, 13, 7, '#492a3b', ink);
    oval(c, s * 29, 10, 12, 16, '#d7dae8', ink, 2, s * -0.38);
  }
  oval(c, 0, 12, 31, 24, '#c7d6e3', ink, 3);
  oval(c, 3, 9, 27, 22, white);
  cut(c, 'M-11 4 L-4 15 -4 30 M-24 25 Q0 30 26 24', null, '#8894a6', 1.5);
  for (const s of [-1, 1]) {
    oval(c, 4 + s * 8, 12, 2, 2, ink);
    oval(c, 4 + s * 8, 20, 2, 2, ink);
  }
  cut(c, 'M-23 -6 L-21 3 0 10 23 2 20 -7 Z M-14 4 L-28 16 -11 13 -5 5 Z', '#ee3f45');
  c.save();
  c.translate(2, -14 + Math.sin(t * 5) * 1.4);
  cut(c, 'M-24 0 L-29 -23 -13 -15 Q0 -24 14 -16 L28 -24 24 2 Q26 19 1 19 Q-27 19 -24 0 Z', '#ed8a47');
  oval(c, 0, 6, 22, 12, '#ffe4ad');
  eyes(c, 3, -2, white, dizzy);
  c.save();
  c.translate(0, 6);
  c.rotate(Math.sin(t * 7) * 0.06);
  cut(c, 'M3 2 C-10 -10 -20 13 -31 0 Q-27 19 3 7 Q29 18 35 -2 C23 13 16 -10 3 2 Z', '#453047', ink, 2);
  oval(c, 4, -1, 6, 4, '#ed7062', ink, 1.6);
  c.restore();
  c.rotate(-0.08 + wind * 0.11);
  cut(c, 'M-19 -15 L-22 -25 C-42 -29 -29 -51 -14 -44 C-8 -60 17 -56 18 -43 C37 -47 39 -24 22 -24 L20 -15 Z', white, ink, 3);
  cut(c, 'M-20 -24 Q1 -19 22 -24 L20 -15 -19 -15 Z', '#cedbe9', '#6c7794', 1.5);
  cut(c, 'M-13 -38 L-10 -27 M12 -38 L10 -27 M0 -33 L0 -26', null, '#c6cfde', 2.5);
  c.restore();
  c.save();
  c.translate(32, 10 - 12 * wind);
  c.rotate(0.68 - 0.9 * wind + Math.sin(t * 4) * 0.08);
  c.translate(0, -23);
  pan(c);
  oval(c, 0, 25, 8, 7, '#ffb971', ink);
  c.restore();
  oval(c, -32, 21, 9, 8, '#ffb971', ink);
}

function jar(c, color) {
  box(c, -12, -11, 24, 25, 6, color, ink);
  box(c, -12, -16, 24, 7, 2, gold, ink);
  box(c, -9, -5, 18, 12, 3, '#fff0c6');
  oval(c, 0, 1, 4, 4, '#e34558');
  line(c, -8, -8, -8, 5, '#fff9e5a8', 2);
}

// The pantry knight rides a rolling pin and wears a jam-jar suit.
function guardian(c, { t, wind, dizzy }) {
  box(c, -40, 25, 80, 8, 4, '#ad6740', ink);
  box(c, -28, 19, 56, 19, 9, '#edb370', ink);
  line(c, -22, 25, 22, 25, '#ffe1a1', 3);
  c.save();
  c.translate(0, 2);
  c.rotate(Math.sin(t * 4) * 0.06);
  box(c, -30, -21, 60, 49, 13, '#96cacb', ink, 3);
  box(c, -26, -13, 52, 37, 10, '#a62b53');
  cut(c, 'M-29 -4 Q0 2 29 -4 L29 14 Q0 20 -29 14 Z', '#fce4a0');
  cut(c, 'M-10 4 L-5 11 7 11 11 3 4 6 0 1 -4 6 Z', '#d46432', '#903a36', 1.5);
  line(c, -21, -14, -21, 17, '#ffffff99', 3);
  cut(c, 'M-22 -21 L-27 -42 -10 -33 Q0 -38 11 -33 L26 -43 22 -20 Z', '#a65d39');
  box(c, -26, -32, 52, 19, 8, '#37263e', ink);
  eyes(c, 2, -22, gold, dizzy);
  box(c, -33, -18, 66, 9, 3, '#e7a139', ink);
  for (let i = -28; i <= 28; i += 7) line(c, i, -16, i, -11, '#fff49b');
  cut(c, 'M-21 -32 Q-18 -47 0 -45 Q17 -46 21 -32 Z', '#f8bf49');
  cut(c, 'M-3 -43 Q-17 -65 -32 -47 Q-16 -54 -9 -39 Z', '#e85058');
  c.restore();
  c.save();
  c.translate(34, 3);
  c.rotate(0.43 - wind * 0.86);
  box(c, -3, -26, 6, 39, 3, '#abb9ca', ink);
  cut(c, 'M-8 -43 L-8 -30 Q-8 -23 0 -23 Q8 -23 8 -30 L8 -43 M0 -43 L0 -26', null, white, 3);
  oval(c, 0, 0, 8, 8, '#d9934e', ink);
  c.restore();
  oval(c, -27, 7, 19, 22, '#c47b35', ink, 3);
  oval(c, -27, 6, 16, 18, '#ffd474', '#ef9c46');
  for (let i = 0; i < 6; i++) oval(c, -27 + 10 * Math.cos(i * tau / 6), 6 + 12 * Math.sin(i * tau / 6), 2, 2, '#aa5729');
  oval(c, -27, 6, 4, 4, '#f7efbf', '#b76831');
}

function beast(c, { t, wind, dizzy }) {
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.rotate(0.09 * Math.sin(t * 4));
    cut(c, 'M5 19 Q46 27 49 -4 Q24 -7 5 19 Z', '#5bb14e');
    cut(c, 'M16 15 L41 2', null, '#bee972');
    cut(c, 'M8 19 Q34 22 31 39 L10 38 0 31 Z', '#4f9047');
    for (let j = 0; j < 3; j++) oval(c, 16 + j * 6, 36, 3, 4, '#f6e69f', ink, 1);
    c.restore();
  }
  oval(c, 0, 15, 21, 20, '#21765b', ink);
  oval(c, 2, 16, 12, 14, '#a6db67');
  c.save();
  c.translate(1, -9 + 3 * Math.sin(t * 5));
  c.save();
  c.rotate(t * 0.36 + wind * 0.4);
  for (let i = 0; i < 10; i++) {
    c.rotate(tau / 10);
    cut(c, 'M-11 -19 Q-15 -34 0 -44 Q15 -34 11 -19 Z', i % 2 ? '#f65963' : '#ff9449', ink, 2);
    line(c, 0, -24, 0, -36, '#ffcf72');
  }
  c.restore();
  cut(c, 'M-23 -4 L-25 -29 -11 -19 Q0 -24 12 -19 L25 -28 23 -3 Q30 22 1 25 Q-28 23 -23 -4 Z', '#87ce56', ink, 3);
  eyes(c, 2, -7, '#fff88d', dizzy);
  c.translate(1, 4);
  c.scale(1, 0.7 + wind * 0.5);
  cut(c, 'M-20 -2 Q0 4 20 -2 Q2 28 -20 -2 Z', '#621f45');
  cut(c, 'M-16 0 L-9 10 -6 1 M16 0 L9 10 6 1', white, ink, 1.3);
  oval(c, 0, -2, 5, 3, '#28583e');
  c.restore();
}

function lord(c, { t, wind, dizzy }) {
  c.save();
  c.rotate(0.11 * Math.sin(t * 5));
  cut(c, 'M-10 17 Q-55 25 -51 -18 L-42 -7 -35 -13 -30 1 -23 -6 -12 5 Z', '#298e84');
  c.restore();
  oval(c, -4, 10, 29, 27, '#238877', ink, 3);
  oval(c, 2, 14, 21, 22, '#beee9b', ink);
  for (let i = 0; i < 3; i++) line(c, -11, 13 + 7 * i, 16, 13 + 7 * i, '#7ab678');
  for (const side of [-1, 1]) oval(c, side * 19, 33, 14, 6, '#51b18e', ink);
  c.save();
  c.translate(-2, -13 + Math.sin(t * 4) * 2);
  cut(c, 'M-24 5 Q-30 -19 -17 -21 Q-9 -25 -2 -18 Q9 -24 16 -18 Q21 -12 21 0 L12 10 Z', '#42b699');
  eyes(c, -1, -10, '#fff56d', dizzy);
  cut(c, 'M-19 -21 L-24 -38 -12 -31 -6 -45 2 -31 14 -39 11 -21 Z', gold);
  oval(c, -5, -27, 4, 4, '#fd5454', ink, 1.5);
  c.save();
  c.rotate(wind * 0.33);
  cut(c, 'M-18 1 L34 1 Q34 21 -5 18 Q-15 17 -18 1 Z', '#a8dc89');
  cut(c, 'M-12 3 L30 3 Q25 12 -6 11 Z', '#623045', ink, 1.5);
  c.restore();
  cut(c, 'M-15 -1 Q0 -8 30 -6 Q43 -6 39 5 L-13 6 Z', '#58d0a0');
  for (let i = 0; i < 4; i++) {
    const x = -6 + i * 11;
    line(c, x, 6, x + 1, 10, white, 4);
  }
  oval(c, 28, -2, 3, 2, ink);
  c.restore();
  c.save();
  c.translate(-29, 10 - wind * 9);
  box(c, -10, -13, 19, 33, 5, '#6a8397', ink);
  oval(c, 0, -11, 13, 10, '#a4c6c5', ink);
  oval(c, 0, -11, 9, 6, '#134253');
  oval(c, 0, -10, 6 + 2 * wind, 3, '#4bffe0');
  box(c, -12, 3, 24, 6, 2, '#e6ae54', ink);
  c.restore();
}

function stalker(c, { t, wind, dizzy }) {
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.rotate(Math.sin(t * 8) * 0.23 - wind * 0.42);
    cut(c, 'M9 5 Q26 -34 61 -28 Q49 -14 56 3 Q39 -2 40 15 Q28 7 21 23 Z', '#523373', ink, 3);
    cut(c, 'M16 2 Q36 -24 56 -27 M24 -5 Q40 -9 52 -1 M27 -6 L39 11', null, '#b58bff', 2);
    c.restore();
  }
  cut(c, 'M-21 0 L-27 38 -10 31 0 39 9 31 27 38 20 1 Z', '#37244f', ink, 3);
  c.save();
  c.rotate(Math.sin(t * 6) * 0.13);
  cut(c, 'M-7 5 Q-23 3 -41 15 L-62 8 -48 26 Q-27 14 -6 15 Z', '#e63376');
  c.restore();
  cut(c, 'M-26 -6 L-29 -39 -11 -29 Q0 -33 12 -29 L29 -39 26 -4 Q22 13 0 14 Q-25 12 -26 -6 Z', '#6754a4', ink, 3);
  cut(c, 'M-23 -16 Q0 -23 23 -16 L18 -3 Q0 3 -18 -3 Z', '#201936');
  eyes(c, 2, -10, '#81fff6', dizzy);
  cut(c, 'M-22 -2 L0 4 22 -2 19 11 0 17 -18 11 Z', '#ee4887');
  cut(c, 'M-16 5 L2 11 15 5', null, '#ff9ba6');
  oval(c, 1, -25, 6, 6, gold);
  oval(c, 4, -27, 5.5, 5.5, '#6754a4');
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.translate(23, 15 - wind * 10);
    oval(c, 0, 0, 9, 8, '#745aac', ink);
    cut(c, 'M-1 4 Q18 13 22 -6 Q25 18 0 14 Z', '#bafcff', ink, 1.5);
    c.restore();
  }
}

function warden(c, { t, wind, dizzy }) {
  box(c, -44, 17, 88, 29, 14, '#39435b', ink, 3);
  for (let i = -1; i <= 1; i++) {
    c.save();
    c.translate(i * 26, 32);
    c.rotate(t * 2);
    oval(c, 0, 0, 10, 10, '#768698', ink);
    box(c, -5, -5, 10, 10, 2, '#35374a');
    c.restore();
  }
  box(c, -36, -43, 70, 58, 17, '#495364', ink, 3);
  box(c, -30, -38, 58, 42, 14, '#204a67', ink);
  cut(c, 'M-21 -8 L-23 -33 -8 -25 8 -25 22 -33 20 -8 10 -2 -13 -2 Z', '#eca64f');
  eyes(c, 0, -16, '#ffee99', dizzy);
  box(c, -6, -10, 12, 6, 3, '#543546');
  cut(c, 'M-27 -31 L-21 -36 -9 -36 -27 -13 Z M-7 -36 L-2 -36 -27 -6 -27 -11 Z', '#beffff44', null);
  box(c, -12, -53, 23, 10, 5, Math.sin(t * 11) > 0 ? '#ff4940' : '#9c3134', ink);
  box(c, -39, -5, 78, 26, 5, '#ffad38', ink, 3);
  box(c, -32, 0, 30, 15, 3, '#454359', ink);
  for (let i = 0; i < 4; i++) line(c, -27 + 7 * i, 3, -27 + 7 * i, 12, '#9eacb5', 3);
  for (let i = 0; i < 3; i++) line(c, 5 + i * 9, 14, 12 + i * 9, 2, '#41394a', 5);
  c.save();
  c.translate(39, 17 - 12 * wind);
  box(c, -4, -37, 9, 61, 2, '#a5b3bf', ink);
  cut(c, 'M-5 12 H5 V19 H34 L27 26 H-5 Z', '#f6a744');
  box(c, -13, -15, 28, 22, 4, '#676477', ink);
  oval(c, 13, -4, 7, 10, '#ff6134', ink);
  oval(c, 14, -4, 3 + 2 * wind, 6, '#fff39e');
  c.restore();
}

const illustrations = [chef, guardian, beast, lord, stalker, warden];

function drawCharacter(c, b, t, portrait = false) {
  const progress = b.duration ? Math.min(1, b.elapsed / b.duration) : 0;
  const wind = !portrait && b.mode === 'windup' ? progress : 0;
  const dizzy = b.mode === 'stun' || b.mode === 'defeat';
  c.save();
  c.scale(b.facing, 1);
  if (!portrait) {
    const squash = wind * 0.09 + 0.024 * Math.sin(t * 5) + (b.mode === 'stun' ? 0.15 : 0);
    c.translate(0, squash * b.height / 2);
    c.scale(1 + squash, 1 - squash);
    if (b.mode === 'flight' && b.move === 'roll') c.rotate(progress * tau * 2);
    if (b.mode === 'flight' && b.move === 'dive') c.rotate(0.32);
    if (b.mode === 'stun') c.rotate(Math.sin(t * 10) * 0.15);
    if (b.mode === 'defeat') {
      c.translate(0, -Math.sin(progress * Math.PI) * 70);
      c.rotate(-progress * tau * 1.4);
      c.scale(1 - progress ** 3, 1 - progress ** 3);
    }
    if (b.flashTimer > 0 && !b.guarded) c.filter = 'brightness(2.1)';
  }
  illustrations[b.world](c, { t, wind, dizzy });
  c.restore();
}

function toaster(c, pad, t) {
  const ready = pad.cooldown <= 0;
  c.save();
  c.translate(pad.x, pad.y);
  if (ready) {
    c.save();
    c.translate(0, Math.sin(t * 6) * 3);
    cut(c, 'M-7 -47 L0 -40 7 -47', null, gold, 4);
    box(c, -12, -32, 24, 16, 6, '#e2984f', ink);
    box(c, -9, -29, 18, 10, 4, '#ffdc8e');
    c.restore();
  }
  box(c, -22, -23, 44, 23, 7, ready ? '#ed4850' : '#777381', ink);
  box(c, -17, -23, 34, 5, 3, '#424156', ink);
  box(c, 21, -16, 7, 6, 2, '#c6cbd9', ink);
  oval(c, 13, -9, 4, 4, ready ? '#86ffb8' : '#382d45', ink);
  line(c, -16, -13, -6, -13, white, 2);
  if (!ready) label(c, Math.ceil(pad.cooldown), -8, -8, 12);
  c.restore();
}

function telegraph(c, b, t) {
  const { target, move, landing } = b;
  const progress = Math.min(1, b.elapsed / b.duration);
  const color = Math.sin(t * 17) > 0 ? '#ff7968' : '#ffdf7d';
  const marker = (x, floor, r) => {
    oval(c, x, floor - 2, r, 7, '#ff404447', color);
    oval(c, x, floor - 2, r * progress, 4 * progress, '#ff525c');
    label(c, '!', x, floor - 25 - 4 * Math.sin(t * 11), 21, color);
  };
  c.save();
  if (b.marks.length) {
    for (const mark of b.marks) {
      const height = move === 'roots' ? 54 : move === 'jets' ? 124 : 330;
      const r = move === 'cargo' ? 25 : 15;
      c.fillStyle = '#ff3f5629';
      c.fillRect(mark.x - r, mark.floor - height, r * 2, height);
      marker(mark.x, mark.floor, r);
    }
  } else if (['dive', 'roll', 'ram', 'slam', 'bloom'].includes(move)) {
    if (move !== 'slam' && move !== 'bloom') {
      line(c, b.x, b.y, landing.x, landing.floor - b.height / 2, '#ff586431', b.height - 8);
      c.setLineDash([8, 10]);
      line(c, b.x, b.y, landing.x, landing.floor - b.height / 2, color);
      c.setLineDash([]);
    }
    marker(landing.x, landing.floor, b.width / 2);
  } else if (move === 'oil') {
    marker(target.x, target.floor, 54);
  } else {
    const horizontal = move === 'laser' || move === 'tide';
    const x = b.x + b.facing * 31;
    const y = horizontal ? target.y : b.y;
    const angle = Math.atan2(target.y - y, target.x - x);
    const fan = move === 'quills' || move === 'seeds' ? (b.phase === 3 ? 2 : 1) : 0;
    c.setLineDash([5, 9]);
    c.lineDashOffset = -t * 50;
    for (let i = -fan; i <= fan; i++) {
      const a = angle + i * 0.31;
      const range = horizontal ? 550 : Math.max(125, Math.hypot(target.x - x, target.y - y) + 35);
      if (move === 'peas' || move === 'slime') {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 65 * b.facing, y - 67, x + 115 * b.facing, Math.max(b.floor, target.floor));
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.stroke();
      } else {
        line(c, x, y, x + Math.cos(a) * range, y + Math.sin(a) * range, color, horizontal ? 4 : 2);
      }
    }
  }
  c.restore();
}

function drawHazard(c, h, t) {
  c.save();
  c.translate(h.x, h.y);
  const dir = Math.sign(h.vx) || 1;
  switch (h.kind) {
    case 'pan':
      c.rotate(h.age * 12 * dir);
      pan(c);
      break;
    case 'oil':
      oval(c, 0, 0, 10, 11, '#573146', gold);
      oval(c, -4, -4, 3, 2, white);
      break;
    case 'slick':
      c.globalAlpha *= Math.min(1, (h.life - h.age) * 2);
      oval(c, 0, 0, 54, 6, '#392336', '#ffbe48');
      oval(c, -16, -1, 19, 2, '#996196');
      star(c, 25, -4, 4 + Math.sin(t * 9), gold);
      break;
    case 'jars':
      c.rotate(h.age * 4);
      jar(c, '#f24c63');
      break;
    case 'roots':
      cut(c, 'M-14 27 Q-18 10 -11 -3 L-5 5 Q-4 -17 8 -28 L10 -2 18 -8 13 27 Z', '#78d25b');
      cut(c, 'M-3 22 Q-4 9 6 -10', null, '#d7ff76', 3);
      break;
    case 'jets':
      box(c, -15, -62, 30, 124, 12, '#28d1cfc9', '#bdfffa');
      for (let i = 0; i < 4; i++) {
        const y = 50 - (t * 200 + i * 25) % 100;
        line(c, -7 + i * 5, y, -7 + i * 5, y - 17, white, 3);
      }
      break;
    case 'wave': case 'tide': case 'spark':
      c.scale(dir * h.rx / 12, h.ry / 12);
      cut(c, 'M-13 11 Q-9 -15 11 -11 Q1 -3 12 11 Z', h.kind === 'tide' ? '#32e0d5' : '#ffad37', white, 2);
      break;
    case 'knives': case 'quills':
      c.rotate(Math.atan2(h.vy, h.vx));
      cut(c, 'M-15 0 L-6 -6 11 0 -6 6 Z', '#a779f0', '#f5ddff', 2);
      line(c, -11, 0, 6, 0, white);
      break;
    case 'laser':
      line(c, -h.rx, 0, h.rx, 0, '#ff3a5077', 28);
      line(c, -h.rx, 0, h.rx, 0, '#ff343d', 15);
      line(c, -h.rx, 0, h.rx, 0, white, 6 + 2 * Math.sin(t * 60));
      break;
    case 'cargo':
      box(c, -24, -24, 48, 48, 3, '#a8673c', ink, 3);
      for (const side of [-1, 1]) line(c, -18, side * 18, 18, -side * 18, '#edb564', 6);
      box(c, -22, -5, 44, 10, 1, gold, ink);
      for (let i = -17; i < 19; i += 10) line(c, i - 2, 3, i + 2, -3, ink, 4);
      break;
    default:
      oval(c, 0, 0, h.rx, h.ry, h.kind === 'slime' ? '#38e6be' : h.kind === 'peas' ? '#b1df56' : '#ed4e63', ink);
      oval(c, -2, -3, 3, 2, '#fffda4');
  }
  c.restore();
}

function drawBurst(c, fx) {
  const t = fx.age / 0.72;
  c.save();
  c.translate(fx.x, fx.y);
  c.globalAlpha *= 1 - t;
  oval(c, 0, 0, 63 * t * fx.size, 63 * t * fx.size, null, fx.color, 4 * (1 - t));
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10;
    const r = (44 + i % 3 * 12) * fx.size * Math.sqrt(t);
    star(c, r * Math.sin(a), r * Math.cos(a) + 42 * t * t, (7 - t * 5) * fx.size, i % 2 ? white : fx.color, a + t * 4);
  }
  c.restore();
}

export function renderBoss(c, game) {
  const b = game.boss;
  if (!b) return;
  const t = game.levelTime;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (b.mode !== 'gone') {
    oval(c, b.x, b.floor, 36, 6, '#130e2480');
    if (b.toaster && b.alive) toaster(c, b.toaster, t);
    if (b.mode === 'windup') telegraph(c, b, t);
    for (const h of b.hazards) drawHazard(c, h, t);
    c.save();
    c.translate(b.x, b.y);
    if (b.phase > 1 && b.alive) {
      for (let i = 0; i < b.phase * 3; i++) {
        const angle = t * 2 + i * tau / (b.phase * 3);
        star(c, Math.sin(angle) * 46, Math.cos(angle) * 42, 3 + b.phase, b.bodyColor, t);
      }
    }
    drawCharacter(c, b, t);
    if (b.guarded && b.mode !== 'waiting') {
      oval(c, 0, -6, 50, 56, '#a8e9ff14', b.flashTimer > 0 ? white : '#a8e9ff99', 2);
      cut(c, 'M-42 -22 Q-36 -44 -17 -51', null, '#d4f7ff', 3);
    }
    if (b.mode === 'stun') {
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + i * tau / 3;
        star(c, Math.cos(a) * 30, -66 + Math.sin(a) * 9, 9, gold, t);
      }
    }
    c.restore();
  }
  for (const fx of b.bursts) drawBurst(c, fx);
  c.restore();
}

export function renderBossHUD(c, game) {
  const b = game.boss;
  if (!b || b.mode === 'waiting') return;
  const x = config.width / 2;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (b.mode === 'gone' || b.mode === 'defeat') {
    const open = b.mode === 'gone';
    if (!open || b.elapsed < 3) {
      c.globalAlpha *= open ? Math.min(1, 3 - b.elapsed) : 1;
      const dir = game.currentLevel.goal.x + 16 > game.player.x ? '→' : '←';
      box(c, x - 167, 74, 334, 40, 13, '#20162ded', gold);
      label(c, open ? `EXIT OPEN  ${dir}` : `${b.bossName.toUpperCase()} DEFEATED!`, x, 95, 17, gold);
    }
    c.restore();
    return;
  }
  if (b.mode === 'intro' && b.duration > 1) {
    const progress = b.elapsed / b.duration;
    c.globalAlpha *= Math.min(1, progress * 8, (1 - progress) * 8);
    c.translate(x - 55 * (1 - c.globalAlpha), 117);
    box(c, -208, -44, 416, 88, 22, '#1a142ef5', b.bodyColor, 3);
    c.save();
    c.translate(-155, 6);
    c.scale(0.78, 0.78);
    drawCharacter(c, b, game.levelTime, true);
    c.restore();
    label(c, b.bossName.toUpperCase(), 42, -12, 23, b.bodyColor);
    label(c, b.intro, 42, 16, 14);
  } else {
    c.translate(x, 70);
    box(c, -178, 0, 356, 45, 12, '#19132bef', '#534461', 1.5);
    label(c, b.bossName.toUpperCase(), -164, 14, 14, white, 'left');
    const status = b.mode === 'windup' ? b.tell : b.mode === 'stun' ? 'STUNNED  ×2'
      : b.mode === 'shift' ? `PHASE ${b.phase} / ${b.phases}` : b.guarded ? 'SHIELDED'
      : `PHASE ${b.phase} / ${b.phases}`;
    label(c, status, 164, 14, 14, b.mode === 'windup' ? '#ff9182' : b.bodyColor, 'right');
    box(c, -164, 26, 328, 11, 5, '#4d344b');
    box(c, -164, 26, 328 * b.lagHP / b.hp, 11, 5, white);
    box(c, -164, 26, 328 * b.currentHP / b.hp, 11, 5, b.guarded ? '#93d4ff' : b.bodyColor);
    for (let i = 1; i < b.phases; i++) {
      const seam = -164 + 328 * Math.floor(b.hp * i / b.phases) / b.hp;
      line(c, seam, 26, seam, 37, ink, 3);
    }
    if (b.mode === 'windup') {
      const w = 155 * b.elapsed / b.duration;
      line(c, -w, 43, w, 43, '#ff775c', 3);
    }
  }
  c.restore();
}
