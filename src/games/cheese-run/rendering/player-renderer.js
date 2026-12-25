import { getCurrentWeapon } from '../systems/player-system.js';
import { box, glint, glow, ink, line, oval, shape } from './sprites.js';

const fur = '#dbe3fc';
const cream = '#fff6df';
const coral = '#ff5260';
const suits = {
  racer: { scarf: '#fff6e7', body: '#db214c', trim: '#ffc231' },
  sailor: { scarf: '#ffc52a', body: '#2255ad', trim: '#fffcda' },
  comet: { scarf: '#ed62d6', body: '#6832c5', trim: '#a4ffff' },
  mint: { scarf: '#66353c', body: '#68edbb', trim: '#5f3041' },
  tiger: { scarf: '#ffe6b1', body: '#ff9632', trim: '#472331' },
  knight: { scarf: '#e23255', body: '#8299b4', trim: '#ebffff' },
  sunflower: { scarf: '#ffa126', body: '#318854', trim: '#ffeb51' },
  tux: { scarf: '#fa3554', body: '#29253f', trim: '#fff7e5' },
  candy: { scarf: '#71fff2', body: '#fd4883', trim: '#fff7e9' },
  diver: { scarf: '#ff9741', body: '#096e86', trim: '#ffc74d' },
  denim: { scarf: '#f55b3b', body: '#2b5fb2', trim: '#ffdc58' },
  ember: { scarf: '#ff4a33', body: '#7d1a3e', trim: '#ffca34' },
  aurora: { scarf: '#79ffe0', body: '#34347d', trim: '#eb87ff' },
};

export function renderPlayer(ctx, player) {
  if (!player.alive) return;
  const { x, y, facing = 1, vx = 0, vy = 0, grounded, animTime = 0, clock = animTime } = player;
  const dash = player.dashTimer > 0;
  const suit = suits[player.outfit];
  const wall = !grounded && !dash && player.onWall;
  const running = grounded && Math.abs(vx) > 5;
  const stride = running ? animTime * 19 : 0;
  const squash = grounded && player.landTimer > 0 ? Math.min(1, player.landTimer * 10) : 0;
  const recoil = player.recoil > 0 ? Math.min(1, player.recoil * 12) : 0;
  const bob = running ? -Math.abs(Math.sin(stride)) * 1.55 : Math.sin(clock * 4) * .45;
  const lift = Math.max(-1, Math.min(1, vy / 320));

  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (player.pet) drawPet(ctx, player, clock);
  ctx.translate(x, y);
  ctx.scale(facing * player.width / 20, player.height / 24);
  if (grounded) oval(ctx, 0, 12, 11, 2.2, '#27183766');
  // Keep the silhouette visible throughout spawn protection.
  if (player.invincibleTimer > 0 && Math.floor(player.invincibleTimer * 12) % 2) ctx.globalAlpha *= .58;
  if (dash) {
    shape(ctx, 'M8 -9 L-39 -5 L-22 -2 L-49 2 L-19 4 L-32 8 L6 9Z', '#49ffe655');
    for (let i = 0; i < 4; i++) {
      const start = -22 - (clock * 300 + i * 11) % 20;
      line(ctx, start, -8 + i * 5, start + 18, -8 + i * 5, i % 2 ? '#e7ffff' : '#62ffe9', 1.6);
    }
  } else if (!grounded && player.canDoubleJump) {
    glint(ctx, -3, 15, 3 + Math.sin(clock * 9), '#9dfdff');
    glint(ctx, 2, 17, 1.8);
  }
  ctx.translate(0, 12);
  ctx.scale(dash ? 1.23 : 1 + squash * .19, dash ? .73 : 1 - squash * .23);
  ctx.translate(0, -12);
  ctx.rotate(wall ? -.23 * wall * facing : dash ? .24 : grounded ? 0 : lift * .13);
  if (wall) {
    for (let i = 0; i < 3; i++) {
      const d = (clock * 50 + i * 5) % 15;
      oval(ctx, wall * facing * (10 - d * .35), 8 - d, 1.7 - d / 10, 1.7 - d / 10, '#fff1c9ac');
    }
  }
  const swing = running ? Math.sin(stride) * 5 : grounded ? 0 : 2.2;
  const reach = running ? Math.cos(stride) * 3.4 : 0;
  drawTail(ctx, clock, dash, running, bob, lift);
  drawBoot(ctx, dash ? -7 : 3 + swing, 10 - Math.max(0, reach) - (!grounded ? 2 : 0), -.055 * swing, '#b63555');
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(running ? .115 : 0);
  ctx.save();
  ctx.translate(-5, 0);
  ctx.rotate(Math.sin(clock * (running ? 17 : 6)) * .16 + (running || dash ? .25 : -.24));
  shape(ctx, 'M2 2 Q-6 -3 -14 0 L-11 2 L-14 5 Q-10 3 -7 5 T2 5Z', suit?.scarf || '#049aaf', ink, 1.3);
  if (player.outfit === 'racer') {
    for (let i = 0; i < 5; i++) box(ctx, -11 + i * 2, i % 2 * 2, 2, 2, ink);
  } else if (player.outfit === 'ember') {
    shape(ctx, 'M-8 1 L-20 -3 L-17 1 L-25 2 L-17 6 L-19 3 L-8 4Z', '#ff682b');
    glint(ctx, -15 + 2 * Math.sin(clock * 10), 2, 3, suit.trim);
  } else if (player.outfit === 'aurora') {
    for (let i = 0; i < 6; i++) oval(ctx, -12 - i * 2, 2 + Math.sin(clock * 6 - i) * 2, 1.7, 2, i % 2 ? suit.trim : suit.scarf);
  } else if (player.outfit === 'comet') {
    for (let i = 0; i < 3; i++) {
      const age = (clock * 2 + i / 3) % 1;
      glint(ctx, -12 - age * 17, 2 + Math.sin(age * 7) * 4, 2.6 * (1 - age), suit.trim);
    }
  } else shape(ctx, 'M-12 1 Q-7 -.8 -2 2', null, suit?.trim || '#5ffcf1', 1);
  ctx.restore();
  oval(ctx, -.9, 4.5, 7.5, 6.4, suit?.body || '#8e97c2', ink, 1.7);
  if (!suit) oval(ctx, 1, 4.4, 5.6, 5.1, cream);
  else if (player.outfit === 'mint') {
    for (const [x, y] of [[-5, 4], [-2, 7], [2, 5]]) oval(ctx, x, y, 1.2, 1.2, suit.trim);
  } else if (player.outfit === 'tiger') {
    shape(ctx, 'M-8 3 L-1 5 L-7 6Z M-7 7 L0 8 L-5 9Z M5 4 L1 6 L5 7Z', suit.trim);
  } else if (player.outfit === 'knight') {
    shape(ctx, 'M-6 3 H3 L2 7 L-2 10 L-6 7Z', suit.trim, ink, 1);
    line(ctx, -2, 4, -2, 8, suit.body, 1.5);
  } else if (player.outfit === 'sunflower') {
    for (let i = 0; i < 6; i++) oval(ctx, -2 + 2.5 * Math.cos(i * 1.047), 6 + 2.5 * Math.sin(i * 1.047), 1.5, 1.5, suit.trim);
    oval(ctx, -2, 6, 1.8, 1.8, ink);
  } else if (player.outfit === 'tux') {
    shape(ctx, 'M-5 2 H4 L0 10Z', cream);
    shape(ctx, 'M-5 2 L3 6 V2 L-5 6Z', suit.scarf);
  } else if (player.outfit === 'candy') {
    for (const x of [-6, -2, 2]) line(ctx, x, 8, x + 3, 3, cream, 2);
  } else if (player.outfit === 'diver') {
    oval(ctx, -2, 6, 3, 3, '#68efff', suit.trim, 1.7);
  } else if (player.outfit === 'denim') {
    box(ctx, -5, 5, 7, 4, '#77a7ff', 1, ink, .8);
    for (const x of [-5, 2]) oval(ctx, x, 4, 1, 1, suit.trim);
  } else if (player.outfit === 'comet' || player.outfit === 'aurora') glint(ctx, -2, 6, 3.2, suit.trim);
  else if (player.outfit === 'sailor') {
    for (const y of [5, 8]) line(ctx, -6, y, 4, y, suit.trim, 1.5);
  } else shape(ctx, 'M-6 9 L1 1 H4 L-3 10Z', suit.trim);
  shape(ctx, 'M-7 -.6 Q-2 2 5 -.3 L5 3 Q-2 5 -7 2Z', suit?.scarf || '#17dbc9', ink, 1.15);
  drawHead(ctx, player.hat, clock, dash, recoil, lift);
  ctx.restore();
  drawBoot(ctx, wall ? 5 : dash ? -9 : -3 - swing, 10 - Math.max(0, -reach) - (!grounded ? 1 - lift : 0), wall ? -1 : swing * .06 - (grounded ? 0 : .45), suit?.trim || coral);
  if (player.lantern) drawLantern(ctx, clock, bob);
  else drawBlaster(ctx, player.weapons ? getCurrentWeapon(player).id : 'pistol', recoil, bob, wall && wall * facing > 0);
  ctx.restore();
}

function drawLantern(ctx, t, bob) {
  ctx.save();
  ctx.translate(6, 4 + bob);
  ctx.rotate(Math.sin(t * 19) * .11);
  line(ctx, 0, 0, 9, -5, ink, 3.6);
  line(ctx, 0, 0, 9, -5, '#df9650', 1.6);
  oval(ctx, 0, 0, 3.2, 2.65, cream, ink, 1.3);
  ctx.translate(11, -5);
  glow(ctx, 0, 0, 20 + Math.sin(t * 13), '#ffbd5099');
  oval(ctx, 0, -6, 2, 2.6, null, ink, 1.5);
  box(ctx, -4, -5, 8, 11, '#ffaf2f', 2, ink, 1.4);
  shape(ctx, 'M-5 -4 L-2 -7 H2 L5 -4Z', '#ffd57b', ink, 1.2);
  box(ctx, -4.5, 4, 9, 2, '#ffbb45', 1, ink, 1.2);
  oval(ctx, 0, 0, 2.5, 3.6, '#fff7ae');
  glint(ctx, 0, 0, 3 + Math.sin(t * 12) * .5);
  ctx.restore();
}

function drawTail(ctx, t, dash, running, bob, lift) {
  const wave = Math.sin(t * (running ? 13 : 5)) * 3;
  ctx.beginPath();
  ctx.moveTo(-6, 5 + bob);
  ctx.bezierCurveTo(-16, 13 + wave, -18, 1 + lift * 5, dash ? -28 : -21, 3 + wave);
  if (!dash) ctx.quadraticCurveTo(-25, 5 + wave, -21, 8 + wave);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.strokeStyle = '#ff99a4';
  ctx.lineWidth = 1.7;
  ctx.stroke();
}

function drawBoot(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  shape(ctx, 'M-3 1 L-3 -3 H1 L1 -2 Q5 -2 5 1 L4 2 H-2Z', color, ink, 1.4);
  line(ctx, -2, .9, 4, .9, cream, 1.2);
  ctx.restore();
}

function drawHead(ctx, hat, t, dash, recoil, lift) {
  ctx.save();
  ctx.translate(-recoil * 1.1, -.6);
  ctx.rotate(.04 * Math.sin(t * 3) - recoil * .09);
  oval(ctx, 4, -10, 4.7, 5.1, '#9199c7', ink);
  oval(ctx, 4.6, -10.5, 2.9, 3, '#fa8397');
  shape(ctx, 'M-8 -6 Q-8 -13 1 -12 Q6 -12 8 -8 L11 -5 Q13 -1 6 1 Q-2 3 -8 -2 L-10 -5 L-7 -4Z', fur, ink, 1.8);
  shape(ctx, 'M-8 -5 Q-5 -1 2 -1 L2 1 Q-5 2 -8 -5Z', '#9faad3');
  shape(ctx, 'M-1 -3 Q3 -2 7 -5 Q12 -7 11 -3 Q10 1 4 1 Q0 1 -1 -3Z', cream);
  const earY = -9.6 + Math.sin(t * 6) * .5 - lift * 1.1;
  oval(ctx, -6.6, earY, 6.6, 6.8, fur, ink, 1.65);
  oval(ctx, -6.7, earY + .2, 4.5, 4.7, '#ec738f');
  oval(ctx, -7.3, earY + 1.3, 3.6, 3.3, '#ffa9aa');
  oval(ctx, -9, earY - 3.6, 1.6, .7, '#fffafa', null, 0, -.6);
  if (t % 3.45 > 3.32 || dash) {
    shape(ctx, 'M1 -8 L5 -6 L1 -5', null, ink, 1.6);
  } else {
    oval(ctx, 3.3, -6.6, 2.55, 3.45, '#ffffff');
    oval(ctx, 4, -6.3, 1.85, 2.9, ink);
    oval(ctx, 4.3, -7.6, .78, .94, '#ffffff');
    shape(ctx, 'M1 -10 Q3 -11 5 -10', null, ink, 1);
  }
  oval(ctx, .2, -3.3, 1.65, .94, '#ff8492');
  shape(ctx, 'M5 -2 Q7 0 9 -3 M-1 -3 L-5 -4 M-1 -2 L-5 -1', null, ink, .83);
  oval(ctx, 10.7, -4.9, 2.35, 1.85, coral, ink, 1.2, -.26);
  oval(ctx, 10.5, -5.6, .78, .5, '#ffedde');
  if (hat === 'cap') {
    shape(ctx, 'M-5 -12 Q-6 -19 0 -19 Q6 -19 7 -13 Q11 -14 12 -12 Q9 -10 5 -11Z', coral, ink);
    shape(ctx, 'M-4 -13 Q1 -16 7 -13 L5 -11Z', '#bd294e');
    glint(ctx, 2, -15.8, 2.4);
  } else if (hat === 'crown') {
    shape(ctx, 'M-4 -12 L-6 -20 L-1 -17 L2 -22 L4 -17 L9 -20 L6 -12Z', '#ffc431', ink);
    line(ctx, -3, -13.5, 5, -13.5, '#fff3a2', 1.5);
    oval(ctx, 1.5, -16, 1.35, 1.66, '#fa3768');
    glint(ctx, 8, -19, 2 + Math.sin(t * 6));
  } else if (hat === 'wizard') {
    shape(ctx, 'M-6 -13 L-3 -20 L-8 -22 Q-1 -28 7 -13 Q14 -12 10 -10 Q2 -8 -8 -11 Q-11 -13 -6 -13Z', '#805af6', ink);
    shape(ctx, 'M-5 -15 L6 -15 L7 -12 H-6Z', '#ffb838');
    glint(ctx, 0, -19, 2.7, '#fff49d');
    glint(ctx, -8, -22, 2 + Math.sin(t * 5));
  } else if (hat === 'chef') {
    shape(ctx, 'M-5 -12 L-6 -16 C-12 -18 -8 -24 -4 -22 Q0 -28 5 -22 C12 -23 12 -16 7 -16 L6 -12Z', cream, ink);
    line(ctx, -5, -15, 6, -15, '#c59280', 1);
  } else if (hat === 'sprout') {
    line(ctx, 0, -12, 0, -18, '#246c47', 2);
    oval(ctx, -3, -18, 5, 2.6, '#7ed752', ink, 1.1, .5 + Math.sin(t * 5) * .18);
    oval(ctx, 4, -20, 5, 3, '#a6fa51', ink, 1.1, -.55);
  } else if (hat === 'pirate') {
    shape(ctx, 'M-6 -12 L-10 -18 Q-5 -16 0 -22 Q5 -16 11 -18 L7 -12Z', '#342a52', '#ffcc58', 1.3);
    glint(ctx, 0, -17, 3);
  } else if (hat === 'mushroom') {
    shape(ctx, 'M-9 -13 Q0 -30 10 -13 Q4 -10 -9 -13Z', '#f3344c', ink);
    for (const [x, y] of [[-5,-15], [0,-19], [5,-15]]) oval(ctx, x, y, 1.8, 1.6, cream);
  } else if (hat === 'topper') {
    shape(ctx, 'M-5 -12 L-7 -23 H7 L6 -12Z', '#373051', ink);
    line(ctx, -5, -15, 6, -15, '#fe4e73', 2.4);
    line(ctx, -8, -12, 9, -12, ink, 2.4);
  } else if (hat === 'beanie' || hat === 'propeller') {
    oval(ctx, 0, -15, 7, 5, hat === 'beanie' ? '#288ce6' : coral, ink);
    box(ctx, -8, -15, 16, 4, hat === 'beanie' ? '#8aeaff' : '#ffce47', 2, ink, 1);
    if (hat === 'beanie') oval(ctx, 0, -21, 3, 3, cream, ink, 1);
    else {
      line(ctx, 0, -19, 0, -23, ink, 1.3);
      oval(ctx, 0, -23, 1 + 8 * Math.abs(Math.sin(t * 12)), 1.3, '#4be1a4', ink, 1);
    }
  } else if (hat === 'ranger') {
    shape(ctx, 'M-11 -13 L-5 -15 L-4 -21 L1 -19 L5 -21 L7 -15 L12 -13 Q1 -10 -11 -13Z', '#d78b43', ink);
    line(ctx, -5, -15, 6, -15, '#724237', 2);
  } else if (hat === 'viking') {
    shape(ctx, 'M-4 -13 Q-13 -13 -11 -22 Q-8 -17 -3 -17 M4 -13 Q13 -13 11 -22 Q8 -17 3 -17', cream, ink, 1);
    shape(ctx, 'M-7 -12 Q0 -28 8 -12Z', '#96bfd7', ink);
    line(ctx, 0, -19, 0, -13, '#ffe388', 2);
  } else if (hat === 'halo') {
    oval(ctx, 0, -20 + Math.sin(t * 4), 9, 2.5, null, '#ffbe24', 2.5);
    glint(ctx, 6, -22, 2.7);
  }
  ctx.restore();
}

function drawBlaster(ctx, id, recoil, bob, braced) {
  ctx.save();
  ctx.translate(6 - recoil * 2, 3 + bob * .5);
  ctx.rotate(braced ? -1.27 : -.13 * recoil);
  const heavy = id === 'launcher';
  const length = id === 'machinegun' ? 16 : heavy ? 14 : id === 'shotgun' ? 12 : 10;
  const h = heavy ? 7 : id === 'shotgun' ? 6 : 4.5;
  const trim = heavy ? '#ff5d42' : id === 'machinegun' ? '#40edff' : '#ffbc37';
  box(ctx, -.5, -h / 2, length, h, '#4d5275', 1.5, ink);
  box(ctx, 1, -h / 2 + .4, length - 3, 1.3, '#b6c7ed', .6);
  box(ctx, length - 3, -h / 2 - .8, 3.6, h + 1.6, trim, .9, ink, 1.25);
  if (id === 'machinegun') oval(ctx, 5, 3, 3, 3, '#4191ab', ink);
  if (id === 'shotgun') line(ctx, 2, 0, 9, 0, ink, 1.2);
  if (heavy) box(ctx, 2, -5.7, 5, 2, trim, 1, ink, 1);
  if (recoil) {
    ctx.save();
    ctx.translate(length + .5, 0);
    ctx.scale(recoil, recoil);
    shape(ctx, 'M0 0 L6 -6 L5 -2 L13 0 L5 2 L6 6Z', trim);
    glint(ctx, 4, 0, 4);
    ctx.restore();
  }
  oval(ctx, -.6, 1.9, 3.2, 2.65, cream, ink, 1.3);
  ctx.restore();
}

function drawPet(ctx, player, t) {
  const x = player.petX ?? (player.x - 29 * player.facing);
  const y = player.petY ?? (player.y - 14);
  const flap = Math.sin(t * (player.pet === 'bee' ? 32 : 17));
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 5) * 1.8);
  ctx.scale(x > player.x ? -1 : 1, 1);
  if (player.pet === 'bee') {
    shape(ctx, 'M-5 -2 L-9 0 L-5 2Z M1 -3 L4 -7', ink, ink, 1.1);
    oval(ctx, 4, -7, 1, 1, ink);
    oval(ctx, 0, 0, 6.2, 4.8, '#ffce36', ink, 1.4);
    shape(ctx, 'M-4 -3 Q-5 0 -4 3 M0 -4 Q-2 0 0 4', null, ink, 2.1);
    oval(ctx, -2.7, -4 - flap, 2.6, 4 + flap, '#d1fbff', ink, 1, -.65);
  } else if (player.pet === 'bird') {
    shape(ctx, 'M-4 2 L-10 0 L-8 4 L-4 5 M0 -5 L-3 -8 L3 -5', '#348bdf', ink, 1.2);
    oval(ctx, 0, 0, 6, 5.8, '#46d5ff', ink);
    oval(ctx, 1.9, 2, 3.6, 3, cream);
    shape(ctx, 'M5 -1 L10 0 L5 2Z', '#ffaa29', ink, 1);
    oval(ctx, -4, -flap * 2, 4, 2.6, '#408df1', ink, 1.15, flap * .88);
  } else if (player.pet === 'bot') {
    line(ctx, 0, -4, 0, -9, ink, 1.6);
    oval(ctx, 0, -9, 2, 2, flap > 0 ? '#fff879' : coral, ink, 1);
    box(ctx, -7, -5, 14, 11, '#81eaff', 3, ink);
    box(ctx, -5, -3, 4, 4, '#2281bb', 1);
  } else if (player.pet === 'ghost') {
    shape(ctx, 'M-7 6 Q-8 -8 0 -8 Q8 -8 7 6 L3 4 L0 7 L-4 4Z', '#eae3ff', ink);
  } else {
    const id = player.pet;
    const color = petColors[id];
    if (id === 'bat' || id === 'dragon') {
      ctx.save();
      ctx.rotate(flap * .45);
      shape(ctx, 'M-2 2 Q-9 -7 -15 -4 L-12 0 L-12 4 L-8 3 L-6 6Z', id === 'bat' ? '#824fd6' : '#ff944f', ink, 1);
      ctx.restore();
    }
    if (id === 'bat' || id === 'fox') shape(ctx, 'M-6 0 L-6 -10 L0 -5 L5 -10 L6 0Z', color, ink, 1.2);
    if (id === 'bunny') for (const x of [-4, 2]) oval(ctx, x, -7, 2.4, 6, '#ffa9cb', ink, 1.1, x * .07);
    if (id === 'fish') shape(ctx, 'M-4 0 L-11 -5 V5Z M-3 -3 L0 -8 L4 -3Z', '#fa6749', ink, 1.1);
    if (id === 'dragon') shape(ctx, 'M-6 0 L-9 -8 L-3 -5 L-2 -10 L3 -4Z', coral, ink, 1);
    if (id === 'octopus') for (const x of [-5, 0, 5]) oval(ctx, x, 5 + Math.sin(t * 7 + x), 2, 3, color, ink, 1);
    if (id === 'frog') for (const x of [-4, 4]) oval(ctx, x, -4, 3, 3, color, ink, 1.2);
    oval(ctx, 0, 0, 6.5, 5.6, color, ink, 1.3);
    if (id === 'frog') shape(ctx, 'M-3 1 Q0 5 3 2', null, ink, 1);
    if (id === 'fox' || id === 'dragon') oval(ctx, 2, 3, 4, 2, cream);
    if (id === 'butterfly') {
      oval(ctx, -6, 3, 4, 4, '#ff8dda', ink, 1);
      oval(ctx, -6, -4, 5, 6 + 2 * flap, '#b485ff', ink, 1, -.4);
      glint(ctx, -6, -5, 3);
    }
  }
  oval(ctx, 3, -1, 1.25, 1.65, ink);
  oval(ctx, 3.3, -1.6, .5, .55, '#ffffff');
  oval(ctx, 2, 1.5, 1.2, .7, '#ff8186');
  ctx.restore();
}

const petColors = {
  bat: '#b08af7', dragon: '#64d981', fox: '#ff884b', bunny: cream, fish: '#ffbe41',
  frog: '#8ae275', octopus: '#ff88bf', butterfly: '#fff287',
};
