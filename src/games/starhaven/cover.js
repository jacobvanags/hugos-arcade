import { sky, planet, building, rocket, shape, oval, landscape } from './landscape.js';
import { newGame } from './colony.js';

const outpost = newGame('creative').colonies[0];
for (const [i, name] of [[9, 'mine'], [17, 'farm'], [18, 'solar'], [23, 'home'], [29, 'pump'], [32, 'port']]) {
  outpost.sites[i] = name;
}

export function drawCover(c, t) {
  c.save();
  const demo = t % 24 > 17 && t % 24 < 23;
  c.scale(.62, .62);
  sky(c, 0, t);
  if (demo) {
    c.translate(-9, -94);
    landscape(c, 0, outpost, t);
    c.restore();
    return;
  }
  c.scale(1 / .62, 1 / .62);
  planet(c, 154, 128, 103, 0, true);
  planet(c, 342, 81, 32, 1);
  c.save();
  c.translate(288, 163 + Math.sin(t * 1.3) * 6);
  c.rotate(.62);
  rocket(c, 0, 0, 3, t, true);
  c.restore();
  oval(c, 236, 422, 368, 208, '#c890ff');
  oval(c, 236, 430, 368, 208, '#573479');
  for (let i = 0; i < 14; i++) {
    const x = i * 39;
    shape(c, i % 2 ? '#382866' : '#785795', x - 66, 314, x, 232 + (i * 47) % 55, x + 55, 308);
  }
  for (const [x, y, kind, s] of [[80, 298, 'solar', 1.6], [371, 267, 'port', 1.7], [190, 285, 'hub', 1.9], [286, 292, 'farm', 1.6]]) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    building(c, kind, t);
    c.restore();
  }
  c.font = '54px Bungee, sans-serif';
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 13;
  c.strokeStyle = '#210e46';
  c.strokeText('STARHAVEN', 240, 336, 419);
  c.fillStyle = '#ffec99';
  c.fillText('STARHAVEN', 240, 336, 419);
  c.restore();
}
