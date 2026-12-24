import { box, glint, ink, line, oval, shape } from './sprites.js';

const coats = {
  patrol: ['#ffac4f', '#a94732', '#fff0c9'],
  jumper: ['#f78d53', '#873650', '#ffdbb9'],
  fast: ['#ff5864', '#842347', '#ffebce'],
  heavy: ['#8587bc', '#403563', '#e9e1fb'],
};

export function renderEnemy(ctx, enemy) {
  if (!enemy.alive) return;
  const { x, y, type, animTime: t = 0, vy = 0, width, height, facing = 1 } = enemy;
  const fast = type === 'fast';
  const heavy = type === 'heavy';
  const jumper = type === 'jumper';
  const airborne = Math.abs(vy) > 10;
  const windup = jumper && !airborne && enemy.jumpTimer < .24;
  const aiming = enemy.shootTimer > 0 && enemy.shootTimer < .24;
  const hit = enemy.flashTimer > 0;
  const [top, stripe, bib] = coats[type] || coats.heavy;
  const fur = hit ? '#ffffff' : enemy.bodyColor;
  const phase = t * (fast ? 17 : heavy ? 6 : 10);
  const step = airborne ? 2 : Math.sin(phase) * (fast ? 4 : 2.5);
  const bob = airborne ? 0 : Math.abs(Math.sin(phase)) * (heavy ? .75 : 1.45);

  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.translate(x, y);
  ctx.scale(facing * width / 24, height / 24);
  if (!airborne) oval(ctx, 0, 12, 12, 2, '#1b13396b');
  ctx.save();
  ctx.translate(0, 12);
  ctx.scale(windup ? 1.14 : fast ? 1.08 : 1, windup ? .66 : fast ? .86 : airborne ? 1.09 : 1);
  ctx.translate(0, -12);
  if (hit) ctx.rotate(-.15);
  else if (airborne) ctx.rotate(Math.max(-.25, Math.min(.25, vy / 1300)));
  if (fast) {
    line(ctx, -20 - step, 9, -11, 9, '#ffb782aa', 1.4);
    line(ctx, -23 + step, 6, -13, 6, '#ff6666bf', 1.4);
  }
  ctx.save();
  ctx.translate(-8, 5 - bob);
  ctx.rotate(Math.sin(phase * .45) * .26 - (fast ? .62 : 0));
  const tail = 'M0 0 C-10 2 -5 -14 -11 -11 Q-14 -10 -13 -8';
  shape(ctx, tail, null, ink, heavy ? 7 : 5.8);
  shape(ctx, tail, null, fur, heavy ? 4.6 : 3.3);
  shape(ctx, 'M-11 -11 Q-14 -10 -13 -8', null, bib, 3.4);
  line(ctx, -8, -5, -5.6, -5.7, stripe, 1.8);
  ctx.restore();

  // Back legs sit behind the belly; the near pair reach forward on alternate beats.
  for (let i = -1; i <= 1; i += 2) {
    oval(ctx, i * (6 - step), 9 - (airborne ? 3 : Math.max(0, i * Math.cos(phase) * 3)), 3.4, 2.5, stripe, ink);
  }
  ctx.save();
  ctx.translate(0, -bob);
  if (heavy) box(ctx, -11, -6, 22, 16, fur, 6, ink);
  else oval(ctx, -2, 3.4, 10, 6.5, fur, ink, 1.65);
  shape(ctx, 'M-10 0 L-8 4 L-7 -1 M-7 -2 L-4 3 L-4 -3', stripe);
  oval(ctx, 3, 5, 5.2, 4.5, bib);
  if (heavy) {
    box(ctx, -8, 1, 19, 5, '#a12447', 2, ink, 1.2);
    shape(ctx, 'M-6 3 L-4 7 L-3 3 M-1 3 L1 8 L3 3 M6 3 L8 7 L9 3', '#faf4ff', ink, .9);
  } else if (fast) {
    shape(ctx, 'M8 3 L5 5 L-8 2 L-16 3 L-13 0 L-18 -3 L-7 -2Z', '#ffdc4e', ink, 1.2);
  } else {
    line(ctx, -3, 2, 8, 3, jumper ? '#13cfae' : '#ca2443', 3);
    oval(ctx, 5.5, 4.4, 2, 2, '#ffd64e', ink, 1);
  }
  ctx.translate(heavy ? 1 : 3, aiming ? -3.7 : -3);
  ctx.rotate(aiming ? -.11 : Math.sin(phase) * .045);
  const head = heavy
    ? 'M-10 2 L-9 -10 L-4 -6 Q0 -7 5 -6 L10 -10 L10 2 Q10 7 1 7 Q-9 7 -10 2Z'
    : 'M-9 0 L-9 -10 L-3 -6 Q0 -7 4 -6 L9 -10 L9 -1 L11 1 L9 2 L10 4 Q0 9 -9 4 L-8 3 L-11 2Z';
  shape(ctx, head, fur, ink, 1.75);
  shape(ctx, 'M-8 -7 L-5 -5 L-8 -3Z M8 -7 L8 -3 L6 -5Z', '#ff9fa4');
  shape(ctx, 'M-6 -4 Q-2 -7 6 -5 Q0 -5 -6 -2Z', hit ? '#fff' : top);
  shape(ctx, 'M-4 -5 L-2 -2 L-2 -6 L1 -2 L2 -6 L4 -3 L5 -5 M-8 0 L-4 1 L-8 2Z', hit ? '#ddd7ea' : stripe);
  if (fast) {
    shape(ctx, 'M-9 -5 Q0 -3 9 -6 L10 -3 Q1 -1 -9 -2 L-14 -4 L-12 -6Z', '#ffe14d', ink, 1.1);
  } else if (jumper) {
    for (const x of [-3, 4]) {
      oval(ctx, x, -5.5, 3.5, 2.8, '#32ded1', ink, 1.4);
      line(ctx, x - 1.4, -5, x, -6.5, '#eaffff', 1.3);
    }
  }
  oval(ctx, 3, 3.1, 5.8, 2.75, bib);
  if (hit) {
    shape(ctx, 'M-3 -2 L1 0 L-3 1 M8 -2 L5 0 L8 1', null, ink, 1.5);
  } else {
    shape(ctx, 'M-4 -2 L2 -.1 Q2 3 -2 2Z M4 0 L8 -2 Q9 2 6 2 Q4 2 4 0Z', aiming ? '#fff' : enemy.eyeColor, ink, 1.25);
    line(ctx, .2, -.4, .2, 1, ink, 1.2);
    line(ctx, 7, -.8, 7, 1, ink, 1.2);
  }
  shape(ctx, 'M1.5 1 H5 L3.3 3Z', '#8b2946');
  if (aiming) {
    oval(ctx, 4, 4.3, 2, 1.6, ink);
    glint(ctx, 10, 3, 3 + Math.sin(t * 26), '#ffea66');
  } else {
    shape(ctx, 'M0 3 L1.5 6 L2.5 3 M5 3 L6 5.5 L7 3', '#fffcf4', ink, .7);
  }
  shape(ctx, 'M-3 2 L-8 1 M-3 3 L-8 4 M8 2 L12 1 M8 3 L12 4', null, ink, .87);
  ctx.restore();

  for (let i = -1; i <= 1; i += 2) {
    const px = i * (6 + step);
    const py = 9.55 - (airborne ? i + 1.6 : Math.max(0, -i * Math.cos(phase) * 3));
    oval(ctx, px, py, 3.6, 2.4, hit ? '#fff' : bib, ink, 1.3);
    line(ctx, px + 1, py + .55, px + 1, py + 1.7, stripe);
  }
  ctx.restore();
  if (enemy.hp > 1 && enemy.currentHP < enemy.hp) {
    box(ctx, -12, -20, 24, 4, ink, 2);
    box(ctx, -11, -19, 22 * Math.max(0, enemy.currentHP) / enemy.hp, 2, '#ff6474', 1);
  }
  ctx.restore();
}
