// Shared ink and shape vocabulary. Only pass constant contours to shape:
// articulated parts move with canvas transforms, not new paths each frame.
export const ink = '#281e39';
const paths = new Map();

export function shape(ctx, contour, fill, stroke, width = 1.5) {
  let path = paths.get(contour);
  if (!path) {
    path = new Path2D(contour);
    paths.set(contour, path);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(path);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}

export function oval(ctx, x, y, rx, ry, fill, stroke, width = 1.5, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function box(ctx, x, y, w, h, fill, radius = 0, stroke, width = 1.5) {
  ctx.fillStyle = fill;
  if (!radius && !stroke) {
    ctx.fillRect(x, y, w, h);
    return;
  }
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function glint(ctx, x, y, r, color = '#fffbea') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  shape(ctx, 'M0 -1 Q.12 -.1 .8 0 Q.12 .1 0 1 Q-.12 .1 -.8 0 Q-.12 -.1 0 -1Z', color);
  ctx.restore();
}

export function glow(ctx, x, y, radius, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  box(ctx, x - radius, y - radius, radius * 2, radius * 2, light);
}
