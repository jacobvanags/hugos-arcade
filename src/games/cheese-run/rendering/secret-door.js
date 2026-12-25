import { box, glint, glow, ink, line, oval, shape } from './sprites.js';

const styles = {
  mousehole:   { wall: '#743541', trim: '#e09451', light: '#ffe686' },
  gardenDoor:  { wall: '#22535a', trim: '#5aac83', light: '#beff8c' },
  securityDoor: { wall: '#373850', trim: '#8492ba', light: '#70f7ff' },
  mansion:     { wall: '#692849', trim: '#da9056', light: '#ffe29a' },
  hotel:       { wall: '#154456', trim: '#d99b57', light: '#94ffea' },
};

export function passageStyle(visual) {
  return styles[visual];
}

// The same doorway is drawn at level scale and in close-up during the run.
// Its origin is the centre of the door trigger, 15 px above the threshold.
export function drawDoor(ctx, visual, open, t) {
  const { wall, trim, light } = passageStyle(visual);
  const round = visual === 'mousehole' || visual === 'gardenDoor' || visual === 'mansion';
  const frame = round ? 'M-15 14 V-3 A15 15 0 0 1 15 -3 V14Z' : 'M-15 14 V-14 L-11 -18 H11 L15 -14 V14Z';
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (open) glow(ctx, 0, -2, 38 + 3 * Math.sin(t * 4), light + '73');
  oval(ctx, 0, 15, 23, 3, '#140f2999');
  shape(ctx, frame, wall, ink, 9);
  shape(ctx, frame, null, trim, 5);
  shape(ctx, frame, null, wall, 2);
  if (visual === 'mansion') {
    shape(ctx, 'M-12 -16 L-14 -24 L-6 -21 L0 -28 L6 -21 L14 -24 L12 -16 Q0 -21 -12 -16Z', trim, ink, 1.7);
    shape(ctx, 'M0 -25 L3 -22 L0 -19 L-3 -22Z', '#ff6382', ink, 1);
  } else if (visual === 'gardenDoor') {
    for (const d of [-1, 1]) {
      oval(ctx, d * 15, -15, 4, 9, '#70c865', ink, 1.6, d * .82);
      oval(ctx, d * 19, -8, 3, 6, '#98e37b', ink, 1.4, d * 1.2);
    }
  } else if (visual === 'hotel') {
    box(ctx, -12, -23, 24, 4, trim, 1, ink);
    shape(ctx, 'M-6 -21 L0 -27 L6 -21Z', light, ink);
  } else if (visual === 'securityDoor') {
    box(ctx, -10, -23, 20, 6, ink, 2);
    for (const x of [-6, 0, 6]) box(ctx, x - 2, -21, 4, 2, open ? light : '#ff667e', 1);
  } else {
    for (const x of [-11, 0, 11]) oval(ctx, x, x ? -15 : -18, 1.6, 1.6, light, ink, 1);
  }
  for (const x of [-17, 17]) {
    box(ctx, x - 3, 8, 6, 6, trim, 1, ink, 1.2);
    line(ctx, x, -3, x, 6, light, 1.2);
  }
  if (open) {
    const inside = ctx.createLinearGradient(0, -18, 0, 14);
    inside.addColorStop(0, '#110e29');
    inside.addColorStop(.6, '#312443');
    inside.addColorStop(1, light);
    shape(ctx, frame, inside, ink, 1.5);
    shape(ctx, 'M-13 13 L-5 2 H5 L13 13Z', light + '70');
    for (const y of [5, 9]) line(ctx, -y - 1, y, y + 1, y, ink + '66', 1);
    glow(ctx, 0, -3, 14, light + '7a');
    glint(ctx, 0, -4 + Math.sin(t * 4), 7, light);
    glint(ctx, 7, -9, 2 + Math.sin(t * 5));
    glint(ctx, -8, 1, 2.2);
  } else {
    for (const d of [-1, 1]) {
      box(ctx, d * 6.5 - 6, -12, 12, 25, ink, 1);
      box(ctx, d * 6.5 - 5, -11, 10, 23, wall, 1);
      line(ctx, d * 11, -9, d * 11, 10, trim, 1.2);
    }
    oval(ctx, 0, -4, 4, 5, null, ink, 5);
    oval(ctx, 0, -4, 4, 5, null, '#fff2bb', 2);
    box(ctx, -7, -3, 14, 11, '#ffbb4e', 3, ink, 2);
    line(ctx, -4, -1, 4, -1, '#fff9ae', 1.5);
    oval(ctx, 0, 2, 2, 2, ink);
    line(ctx, 0, 2, 0, 5, ink, 2);
  }
  box(ctx, -20, 13, 40, 4, trim, 1.5, ink);
  line(ctx, -16, 14, 16, 14, open ? light : '#ffdbab', 1);
  ctx.restore();
}
