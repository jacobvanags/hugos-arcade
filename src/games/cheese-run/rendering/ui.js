import { DECK } from '../../../shared/gamepad.js';

export const touch = !DECK && typeof window !== 'undefined' &&
  ('ontouchstart' in window || window.navigator?.maxTouchPoints > 0);

export function box(ctx, x, y, w, h, r, color, border) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
  if (border) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = border;
    ctx.stroke();
  }
}

export function label(ctx, text, x, y, size = 15, color = '#fff6da', align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function wedge(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(7, -10);
  ctx.quadraticCurveTo(13, -8, 13, 0);
  ctx.lineTo(13, 9);
  ctx.lineTo(-13, 9);
  ctx.closePath();
  ctx.fillStyle = '#ffb122';
  ctx.strokeStyle = '#783c2d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(7, -10);
  ctx.quadraticCurveTo(13, -8, 13, 0);
  ctx.fillStyle = '#fff28c';
  ctx.fill();
  disc(ctx, -6, 5, 2, '#d87517');
  disc(ctx, 7, 4, 3, '#d87517');
  disc(ctx, 5, -4, 2, '#ffb32b');
  ctx.restore();
}

export function contains([x, y, w, h], px, py) {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}

export function button(ctx, rect, text, pointer, accent, size = 15) {
  const [x, y, w, h] = rect;
  const hover = pointer && contains(rect, pointer.x, pointer.y);
  const top = y + (hover ? -2 : 0);
  box(ctx, x, y + 4, w, h, 13, '#101223');
  box(ctx, x, top, w, h, 13, accent || '#323450', hover ? '#fff9d4' : accent ? '#fff1a3' : '#545a77');
  label(ctx, text, x + w / 2, top + h / 2, size, accent ? '#322033' : '#fff7df');
}
