import { config } from '../config.js';

// All anchors use tile boundaries (not tile centers). Y is the walkable
// surface, or the resting height of an airborne object. Spans are half-open.
const tile = config.tileSize;
const at = (kind, x, y) => ({ kind, x: x * tile, y: y * tile });
const span = (kind, left, right, y, speed) => ({
  ...at(kind, (left + right) / 2, y), width: (right - left) * tile, speed,
});
const toast = (x, y) => at('toast', x, y);
const steam = (x, y) => at('steam', x, y);
const pin = (left, right, y) => span('pin', left, right, y);
const cereal = (x, y) => at('cereal', x, y);
const shelf = (left, right, y) => span('shelf', left, right, y);
const leaf = (x, y) => at('leaf', x, y);
const vine = (x, y) => at('vine', x, y);
const spray = (x, y) => at('spray', x, y);
const current = (left, right, y) => span('current', left, right, y, 102);
const tide = (left, right, y) => span('tide', left, right, y, 54);
const pipe = (x, y, exit, top) => ({
  ...at('pipe', x, y), exitX: exit * tile, exitY: top * tile,
});
const wind = (left, right, y, speed = 112) => span('wind', left, right, y, speed);
const zip = (left, right, y) => span('zip', left, right, y, 370);
const bolt = (x, y) => at('bolt', x, y);
const belt = (left, right, y, speed = 142) => span('belt', left, right, y, speed);
const laser = (left, right, y) => span('laser', left, right, y);
const press = (x, y) => at('press', x, y);

// Hand-placed on the actual jumping routes. A separate lower path lets
// players recover from missed jumps. Never remove a whole landing.
export const gimmicks = {
  1: [toast(10, 13), steam(18, 13), pin(23, 31, 13), toast(34, 13),
    pin(36, 40, 10), steam(43, 13), pin(46, 52, 13), toast(61, 13)],
  2: [steam(8, 12), toast(17, 10), pin(24, 30, 12), steam(32, 12),
    toast(38.5, 12), pin(44, 49, 6), steam(56, 12)],
  3: [toast(8, 9), pin(12, 16, 14), steam(17, 14), pin(22, 27, 8),
    toast(29, 14), steam(37, 10)],

  4: [cereal(12, 10), shelf(18, 21, 6), shelf(19, 21, 9), cereal(26, 9),
    shelf(30, 32, 6), shelf(35, 38, 3), cereal(38, 10), shelf(41, 44, 9),
    cereal(46, 7), shelf(48, 52, 3), shelf(52, 54, 6), cereal(57, 8)],
  5: [shelf(11, 13, 7), cereal(17, 10), shelf(23, 26, 10), cereal(29, 9),
    shelf(34, 37, 7), shelf(40, 44, 5), cereal(46, 10), shelf(50, 53, 7),
    cereal(56, 9), shelf(60, 62, 7)],
  // 6: The vertical pantry boss arena starts at spawn.

  7: [spray(8, 12), leaf(16, 8), vine(27, 7), spray(31, 9), leaf(45, 7),
    vine(56, 7), spray(63, 9), leaf(69, 7.5), vine(78, 7)],
  8: [leaf(9, 10), spray(13, 10), vine(18, 7), leaf(26.5, 7.5),
    spray(31, 13), vine(35, 7), leaf(47.5, 6)],
  9: [spray(8, 8), leaf(12.5, 5), vine(17, 7), leaf(21.5, 10)],

  10: [current(7, 11, 9), tide(7, 30, 12), pipe(16, 6, 26, 6),
    current(33, 37, 9), tide(37, 61, 12), pipe(43, 6, 55, 6),
    current(59, 63, 9), tide(71, 81, 12), pipe(69, 12, 74, 6)],
  11: [current(7, 10, 7), pipe(12, 12, 23, 10), tide(18, 27, 12),
    current(23, 27, 7), pipe(29, 12, 43, 7), tide(41, 46, 12),
    pipe(48, 10, 57, 10), current(59, 63, 7), tide(61, 70, 12)],
  12: [current(6, 9, 8), tide(6, 12, 12), pipe(8, 8, 11.5, 7)],

  13: [wind(7, 14, 10), zip(11, 22, 4.75), bolt(24, 10), wind(26, 32, 10, -64),
    zip(33, 44, 4.75), bolt(46, 10), wind(48, 54, 9)],
  14: [wind(6, 12, 10), bolt(14, 10), zip(16, 32, 5.5), wind(34, 40, 10),
    bolt(42, 14), wind(45, 51, 10, -76), zip(54, 68, 5), bolt(71, 12)],
  15: [wind(6, 13, 10), zip(11, 21, 5), bolt(25, 13), wind(27, 33, 9)],

  16: [belt(6, 9, 12), laser(7, 10, 15), belt(6, 11, 9, 172), press(15, 17),
    belt(7, 11, 3, 172), laser(17, 20, 6)],
  17: [belt(6, 9, 8), laser(12, 15, 10), press(17, 14), belt(21, 24, 7),
    laser(26, 29, 14), press(33.5, 7), belt(33, 37, 10, -84), belt(43, 46, 7),
    press(50, 14), laser(54, 57, 7), belt(55, 59, 10), press(60, 14),
    belt(70, 76, 5), laser(78, 81, 7), press(85, 14)],
  18: [belt(6, 9, 8), laser(11, 14, 10), press(16, 14), belt(21, 24, 7),
    press(24, 10), laser(32, 35, 7), belt(33, 37, 10), press(41, 14),
    belt(43, 46, 7)],

  19: [steam(8, 8), pin(9, 16, 5), toast(19, 8), pin(22, 28, 12),
    steam(31, 10), toast(36, 12), pin(41, 46, 5), steam(49, 10), toast(56, 12)],
  20: [tide(15, 24, 12), current(6, 10, 8), pipe(13, 10, 23, 10),
    current(28, 32, 8), tide(25, 46, 12), pipe(40, 8, 51, 5),
    current(55, 59, 10), tide(53, 69, 12)],
  21: [belt(6, 10, 8), press(13, 10), laser(17, 20, 8), belt(22, 26, 10),
    press(30, 8), laser(34, 37, 10), belt(39, 43, 8, -78), press(46, 10),
    belt(50, 54, 8), laser(55, 58, 5), press(61, 8), belt(65, 70, 6)],
};
