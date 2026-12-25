import { config } from '../config.js';
import { renderPlayer } from './player-renderer.js';
import { renderScenery } from './scenery.js';
import { drawDoor, passageStyle } from './secret-door.js';
import { box, glint, glow, ink, line, oval, shape } from './sprites.js';
import { label } from './ui.js';

const { width: W, height: H } = config;
const floor = 426;

function arch(ctx, visual, t) {
  const { wall, trim, light } = passageStyle(visual);
  const square = visual === 'hotel' || visual === 'securityDoor';
  const opening = square
    ? 'M32 402 V175 L88 119 H232 L288 175 V402'
    : 'M32 402 V242 A128 128 0 0 1 288 242 V402';
  const roof = square
    ? 'M0 0 H320 V402 H288 V175 L232 119 H88 L32 175 V402 H0Z'
    : 'M0 0 H320 V402 H288 V242 A128 128 0 0 0 32 242 V402 H0Z';
  shape(ctx, roof, wall);
  shape(ctx, opening, null, ink, 22);
  shape(ctx, opening, null, trim, 12);
  shape(ctx, opening, null, wall, 6);
  shape(ctx, 'M141 98 H179 L171 139 H149Z', trim, ink, 4);
  shape(ctx, 'M160 104 L166 116 L160 130 L154 116Z', light);

  // The pillar centred on each seam also hides the join with the previous arch.
  box(ctx, -24, 79, 48, 328, wall, 4, ink, 5);
  for (const x of [-15, 15]) line(ctx, x, 108, x, 363, trim, 3);
  for (const y of [86, 106, 354, 373]) box(ctx, -34, y, 68, 16, trim, 5, ink, 4);
  if (visual === 'gardenDoor') {
    for (let i = 0; i < 8; i++) {
      const d = i % 2 ? -1 : 1;
      oval(ctx, 22 * d, 136 + 25 * i, 12, 26, '#468563', ink, 3, d * .85);
    }
  } else if (visual === 'mansion') {
    shape(ctx, 'M-30 116 H30 V338 L0 312 L-30 338Z', '#9e305b', ink, 4);
    shape(ctx, 'M-21 122 V317 L0 299 L21 317 V122', null, trim, 3);
  } else if (visual === 'hotel') {
    shape(ctx, 'M-19 156 L0 129 L19 156 V291 L0 331 L-19 291Z', ink, trim, 3);
  } else if (visual === 'securityDoor') {
    for (const y of [142, 158, 286, 302, 318]) box(ctx, -12, y, 24, 7, ink, 3);
  }
  glow(ctx, 0, 216, 107 + Math.sin(t * 5) * 5, light + '75');
  box(ctx, -21, 177, 42, 74, ink, 20, trim, 4);
  box(ctx, -12, 186, 24, 56, light, 12);
  glint(ctx, 0, 214, 14);
}

function corridor(ctx, visual, scroll, t) {
  const { wall, trim, light } = passageStyle(visual);
  for (let x = -scroll % 320; x < W + 50; x += 320) {
    ctx.save();
    ctx.translate(x, 0);
    arch(ctx, visual, t);
    ctx.restore();
  }
  box(ctx, 0, 0, W, 80, '#17162d');
  box(ctx, 0, 71, W, 12, trim, 0, ink, 4);
  box(ctx, 0, 388, W, H - 388, '#19172e');
  box(ctx, 0, 390, W, 35, wall);
  box(ctx, 0, 390, W, 3, trim);
  for (let x = -scroll % 96; x < W; x += 96) {
    box(ctx, x + 2, 399, 92, 22, ink, 6);
    box(ctx, x + 8, 403, 80, 13, wall, 4);
    box(ctx, x, floor + 4, 96, 36, wall, 4, ink, 4);
    box(ctx, x + 4, floor + 6, 88, 8, trim, 3);
    oval(ctx, x + 13, floor + 24, 4, 4, trim, ink, 2);
    oval(ctx, x + 83, floor + 24, 4, 4, trim, ink, 2);
    for (let row = 0; row < 3; row++) {
      box(ctx, x - row % 2 * 48, floor + 44 + row * 40, 94, 38, wall + '80', 6, '#110e24', 3);
    }
  }
  box(ctx, 0, floor, W, 6, light);
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, '#0e0b21');
  shade.addColorStop(.35, '#19112d25');
  shade.addColorStop(.7, '#100b2400');
  shade.addColorStop(1, '#0e0b21');
  box(ctx, 0, 0, W, H, shade);
}

export function renderTunnel(ctx, game) {
  const { activeTunnel, totalTime: t, player, building } = game;
  const { door, world } = activeTunnel.secret.def;
  const progress = activeTunnel.timer / activeTunnel.duration;
  const { light } = passageStyle(door.visual);
  const scroll = progress * 960;
  const x = 136 + progress * (W - 272);

  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  // Look back into the room through the arches, using its cached artwork.
  ctx.save();
  ctx.translate(-scroll, 0);
  renderScenery(ctx, building * 6 + world, { x: scroll, y: 0 }, t);
  ctx.restore();
  box(ctx, 0, 0, W, H, '#100d27a3');
  corridor(ctx, door.visual, scroll, t);
  for (const centre of [136 - scroll, W - 136 + 960 - scroll]) {
    if (centre < -125 || centre > W + 125) continue;
    ctx.save();
    ctx.translate(centre, floor - 75);
    ctx.scale(5, 5);
    drawDoor(ctx, door.visual, true, t);
    ctx.restore();
  }

  // A close-up of the equipped runner. Do not carry combat state, damage
  // flicker or the pet's old world coordinates into the cutscene.
  const lanternX = x + 56;
  const lanternY = floor - 47;
  glow(ctx, lanternX, lanternY, 210 + Math.sin(t * 9) * 6, '#ffb34473');
  for (let i = 0; i < 34; i++) {
    const px = (i * 137 + W - scroll * .68) % W;
    const py = 120 + i * 41 % 291 + Math.sin(t * 2 + i) * 7;
    glint(ctx, px, py, 2.6 + Math.sin(t * 3 + i) * 1.9, light);
  }
  for (let i = 0; i < 6; i++) {
    const age = (t * 2 + i / 6) % 1;
    oval(ctx, x - 15 - 88 * age, floor - 4 - 18 * age, 7 * (1 - age), 4 * (1 - age), '#ffe5b987');
  }
  ctx.save();
  ctx.translate(x, floor);
  ctx.scale(3.5, 3.5);
  renderPlayer(ctx, {
    x: 0, y: -12, facing: 1, vx: 1, width: 20, height: 24, grounded: true, alive: true,
    clock: t, animTime: t, lantern: true, hat: player.hat, outfit: player.outfit, pet: player.pet,
  });
  ctx.restore();
  const vignette = ctx.createRadialGradient(x, floor - 90, 120, x, floor - 90, 560);
  vignette.addColorStop(0, '#0d092000');
  vignette.addColorStop(1, '#0d0920d9');
  box(ctx, 0, 0, W, H, vignette);
  const fade = Math.max(0, 1 - Math.min(progress, 1 - progress) * 10);
  if (fade) {
    ctx.globalAlpha = fade;
    box(ctx, 0, 0, W, H, '#100e23');
  }
  ctx.restore();
}

function medallion(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  glow(ctx, 0, 0, 28, '#ffbd48a8');
  shape(ctx, 'M0 -12 L4 -4 L12 -4 L6 2 L8 11 L0 7 L-8 11 L-6 2 L-12 -4 L-4 -4Z', '#ffbe34', ink, 1.6);
  glint(ctx, 0, 0, 7);
  ctx.restore();
}

export function renderBonusHint(ctx, time) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, time * 5, (2 - time) * 3);
  box(ctx, W / 2 - 113, 69, 226, 40, '#191831f5', 16, '#ffc86a', 2);
  medallion(ctx, W / 2 - 87, 88, .9);
  label(ctx, 'Find the golden star!', W / 2 + 14, 89, 16, '#fff2c2');
  ctx.restore();
}

export function renderSecretFoundOverlay(ctx, reward, course, time) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, time * 2);
  box(ctx, 0, 0, W, H, '#0e0b2399');
  ctx.translate(W / 2, H / 2);
  box(ctx, -197, -73, 394, 164, '#100f24', 26);
  box(ctx, -197, -80, 394, 164, '#22223c', 26, '#ffcb74', 3);
  medallion(ctx, 0, -82, 2.7);
  for (const d of [-1, 1]) {
    glint(ctx, d * 52, -91, 7 + 2 * Math.sin(time * 6), '#ffe696');
    glint(ctx, d * 74, -64, 4);
  }
  label(ctx, reward, 0, -23, 26, '#ffdd78');
  label(ctx, 'Secret level unlocked', 0, 13, 16, '#96f1dc');
  label(ctx, course, 0, 46, 22);
  ctx.restore();
}
