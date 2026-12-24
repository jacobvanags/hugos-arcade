import { roundedRect as box, line } from '../../../shared/canvas-utils.js';
import { ENEMY_TYPES } from '../data/enemy-defs.js';
import { ENEMIES, EXAMPLE, MAX_GROUPS, MAX_NAME, MAX_WAVES, copy } from './model.js';
import { drawBoard, icon, thumbnail, text, CYAN, GREEN, RED, GOLD, WHITE, INK, MUTED } from './art.js';

const PANEL = '#101f34';
const EDGE = '#304965';
const tones = {
  default: ['#1c344f', EDGE, WHITE],
  selected: ['#123e55', CYAN, CYAN],
  danger: ['#402438', '#754056', RED],
  primary: [CYAN, CYAN, INK],
  play: [GREEN, GREEN, INK],
  disabled: ['#142539', '#223851', '#6e879f'],
};

export function contains(rect, { x, y }) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

// Generate hit targets from the very same rectangles used to render the buttons.
function controls(ctx, s) {
  s.buttons = [];
  return (x, y, w, h, label, action, options = {}) => {
    const { tone = 'default', glyph, size = 17, repeat, color, align = 'center' } = options;
    const target = { x, y, w, h, action, repeat };
    const [fill, border, fg] = tones[action ? tone : 'disabled'];
    const pressed = action && s.press && s.press.x === x && s.press.y === y;
    const hover = action && s.mouse && contains(target, s.mouse) && !s.press;
    box(ctx, x, y, w, h, 11, fill, pressed || hover ? WHITE : border, pressed ? 3 : 1.5);
    if (pressed || hover) box(ctx, x, y, w, h, 11, pressed ? '#00000032' : '#ffffff0f');
    if (glyph) icon(ctx, glyph, x + 24, y + h / 2, 23, color || fg);
    const tx = align === 'left' ? x + (glyph ? 45 : 15) : x + w / 2 + (glyph ? 14 : 0);
    text(ctx, label, tx, y + h / 2 + 1, size, fg, align, w - (glyph ? 51 : 14));
    if (action) s.buttons.push(target);
  };
}

const hints = {
  path: ['Drag to replace the path.', 'Start at the flag to extend.'],
  water: ['Paint across the path for', 'a Tesla tower boost!'],
  forest: ['Trees block tower sites.', 'Paths cut through trees.'],
  rock: ['Rocks block tower sites.', 'Paths cut through rocks.'],
  erase: ['Scrub away terrain.', 'The path stays in place.'],
};

function workshop(ctx, s, act, button) {
  const { map, tool } = s;
  box(ctx, 0, 0, 1000, 700, 0, '#071222');
  box(ctx, 0, 0, 1000, 70, 0, PANEL);
  line(ctx, 0, 70, 1000, 70, EDGE);
  button(20, 10, 93, 50, '‹  Hub', act.back);
  button(125, 10, 292, 50, map.name || 'Untitled map', act.rename,
    { glyph: 'pencil', color: CYAN, align: 'left', size: 20 });
  if (s.dirty) box(ctx, 403, 7, 12, 12, 6, GOLD, PANEL, 2);
  button(437, 10, 55, 50, '↶', s.undo.length && act.undo, { size: 30 });
  button(500, 10, 55, 50, '↷', s.redo.length && act.redo, { size: 30 });
  button(575, 10, 125, 50, 'My maps', act.library);
  button(718, 10, 122, 50, 'Test', act.test, { tone: 'play', glyph: 'play' });
  button(852, 10, 128, 50, 'Save', act.save, { tone: 'primary', glyph: 'save' });
  drawBoard(ctx, s);

  box(ctx, 722, 87, 258, 594, 15, PANEL, EDGE);
  text(ctx, 'Brushes', 738, 122, 22);
  button(881, 100, 83, 44, 'Clear', (map.points.length || map.tiles.some(Boolean)) && act.clear);
  const brush = (x, y, w, type, label) => {
    button(x, y, w, 60, label, () => { s.tool = type; }, {
      glyph: type, align: 'left', tone: tool === type ? 'selected' : 'default',
    });
  };
  brush(738, 156, 226, 'path', 'Robot path');
  brush(738, 226, 108, 'water', 'Water');
  brush(856, 226, 108, 'rock', 'Rock');
  brush(738, 296, 108, 'forest', 'Forest');
  brush(856, 296, 108, 'erase', 'Erase');
  const hasPath = map.points.length > 1;
  if (tool !== 'path') {
    [1, 3, 5].forEach((n, i) => {
      button(738 + 78 * i, 370, 70, 48, `${n}×${n}`, () => { s.size = n; },
        { tone: n === s.size ? 'selected' : 'default' });
    });
  } else if (hasPath) {
    button(738, 370, 108, 48, 'Reverse', () => act.path([...map.points].reverse()));
    button(856, 370, 108, 48, 'Clear path', () => act.path([]), { size: 16 });
  } else {
    button(738, 370, 226, 48, 'Use sample path', () => act.path(copy(EXAMPLE)));
  }
  const tip = tool === 'path' && !hasPath
    ? ['Draw with one finger,', 'or try the sample above.'] : hints[tool];
  tip.forEach((row, i) => text(ctx, row, 851, 444 + 22 * i, 16, MUTED, 'center', 228, 500));
  line(ctx, 738, 490, 964, 490, EDGE);
  text(ctx, 'Battle setup', 738, 518, 21);
  text(ctx, 'Cash', 738, 552, 15, MUTED);
  text(ctx, 'Lives', 856, 552, 15, MUTED);
  text(ctx, `$${map.cash}`, 738, 578, 22, GOLD);
  text(ctx, map.lives, 856, 578, 22, RED);
  const n = map.waves.length;
  button(738, 605, 226, 58, `Edit battle  ·  ${n} wave${n === 1 ? '' : 's'}  ›`, act.battle,
    { tone: 'selected' });
}

function panel(ctx, title) {
  box(ctx, 50, 30, 900, 640, 23, PANEL, '#446381', 2);
  text(ctx, title, 78, 77, 28, WHITE, 'left', 535);
  line(ctx, 78, 122, 922, 122, EDGE);
}

function library(ctx, s, act, button) {
  panel(ctx, 'My maps');
  button(615, 52, 170, 50, '+  New map', act.newMap, { tone: 'primary' });
  button(798, 52, 124, 50, 'Close', act.close);
  const page = s.page;
  if (!s.maps.length) {
    icon(ctx, 'path', 500, 271, 76);
    text(ctx, 'Your maps will appear here', 500, 360, 25, WHITE, 'center');
    text(ctx, 'Draw a path and tap Save to keep it on this profile.', 500, 403, 18, MUTED, 'center');
    button(389, 456, 222, 56, 'Back to drawing', act.close, { tone: 'selected' });
  }
  s.maps.slice(page * 4, page * 4 + 4).forEach((map, i) => {
    const y = 142 + i * 111;
    box(ctx, 78, y, 844, 101, 13, '#152b44', EDGE);
    thumbnail(ctx, map, 90, y + 11);
    text(ctx, map.name, 202, y + 35, 21, WHITE, 'left', 307);
    const count = map.waves.length;
    text(ctx, `${count} wave${count === 1 ? '' : 's'}   ·   $${map.cash}   ·   ${map.lives} lives`,
      202, y + 68, 16, MUTED, 'left', 304);
    button(529, y + 23, 113, 55, 'Edit', () => act.edit(map));
    button(655, y + 23, 119, 55, 'Play', () => act.play(map), { tone: 'play', glyph: 'play' });
    button(787, y + 23, 120, 55, 'Delete', () => act.remove(map), { tone: 'danger' });
  });
  if (s.maps.length > 4) pager(ctx, s, button, Math.ceil(s.maps.length / 4));
}

function pager(ctx, s, button, total) {
  button(308, 596, 96, 52, '‹', s.page > 0 && (() => s.page--), { size: 32 });
  text(ctx, `${s.page + 1} / ${total}`, 500, 622, 19, WHITE, 'center');
  button(596, 596, 96, 52, '›', s.page + 1 < total && (() => s.page++), { size: 32 });
}

function stepper(ctx, button, x, y, obj, key, min, max, step, color, width = 174) {
  const change = delta => {
    const n = obj[key] + delta;
    obj[key] = Math.max(min, Math.min(max, delta > 0 ? Math.floor(n / step) * step : n));
  };
  button(x, y, 50, 50, '−', obj[key] > min && (() => change(-step)), { repeat: true, size: 24 });
  text(ctx, obj[key], x + width / 2, y + 26, 21, color, 'center', width - 108);
  button(x + width - 50, y, 50, 50, '+', obj[key] < max && (() => change(step)), { repeat: true, size: 24 });
}

function battle(ctx, s, act, button) {
  const { waves } = s.draft;
  const index = s.wave;
  const wave = waves[index];
  const first = Math.floor(index / 5) * 5;
  panel(ctx, 'Battle setup');
  button(656, 52, 123, 50, 'Cancel', act.close);
  button(792, 52, 130, 50, 'Done', act.apply, { tone: 'primary' });
  text(ctx, 'Starting cash', 78, 171, 19, GOLD);
  stepper(ctx, button, 245, 145, s.draft, 'cash', 100, 10000, 50, GOLD, 230);
  text(ctx, 'Starting lives', 520, 171, 19, RED);
  stepper(ctx, button, 692, 145, s.draft, 'lives', 1, 500, 5, RED, 230);
  line(ctx, 78, 217, 922, 217, EDGE);
  text(ctx, 'Waves', 78, 259, 20);
  button(194, 235, 54, 47, '‹', first > 0 && (() => { s.wave = first - 5; }), { size: 30 });
  button(258, 235, 54, 47, '›', first + 5 < waves.length && (() => { s.wave = first + 5; }), { size: 30 });
  waves.slice(first, first + 5).forEach(({ groups }, i) => {
    const num = first + i;
    const total = groups.reduce((sum, g) => sum + g.count, 0);
    button(78, 295 + i * 58, 234, 50, `Wave ${num + 1}   ·   ${total} units`, () => { s.wave = num; },
      { tone: index === num ? 'selected' : 'default' });
  });
  button(78, 593, 234, 52, '+  Add wave', waves.length < MAX_WAVES && (() => {
    s.wave = waves.push(copy(wave)) - 1;
  }));
  line(ctx, 333, 239, 333, 645, EDGE);
  text(ctx, `Wave ${index + 1}`, 354, 260, 22, CYAN);
  text(ctx, 'Tap a robot to swap it', 922, 260, 16, MUTED, 'right');
  wave.groups.forEach((group, i) => {
    const y = 295 + i * 72;
    const robot = ENEMY_TYPES[group.type];
    button(354, y, 260, 55, robot.name, () => act.enemies(i), {
      align: 'left', glyph: 'robot', color: robot.color,
    });
    stepper(ctx, button, 634, y + 2, group, 'count', 1, 50, 1, WHITE, 203);
    button(863, y + 2, 59, 50, '×', wave.groups.length > 1 && (() => wave.groups.splice(i, 1)),
      { tone: 'danger', size: 26 });
  });
  if (wave.groups.length < MAX_GROUPS) {
    button(354, 295 + wave.groups.length * 72, 260, 55, '+  Add group', () => act.enemies(wave.groups.length));
  }
  text(ctx, 'Spawn rate', 354, 543, 18, MUTED);
  [1.2, 0.8, 0.4].forEach((interval, i) => {
    button(482 + 150 * i, 518, 140, 50, ['Slow', 'Normal', 'Fast'][i],
      () => { wave.interval = interval; }, { tone: wave.interval === interval ? 'selected' : 'default' });
  });
  text(ctx, `Add wave copies wave ${index + 1}`, 354, 619, 16, MUTED);
  button(698, 593, 224, 52, 'Remove wave', waves.length > 1 && (() => {
    waves.splice(index, 1);
    s.wave = Math.min(index, waves.length - 1);
  }), { tone: 'danger' });
}

function enemies(ctx, s, act, button) {
  panel(ctx, `Wave ${s.wave + 1}  ·  Choose a robot`);
  button(798, 52, 124, 50, 'Cancel', act.close);
  const current = s.draft.waves[s.wave].groups[s.group]?.type;
  ENEMIES.slice(s.page * 20, s.page * 20 + 20).forEach((type, i) => {
    const def = ENEMY_TYPES[type];
    const x = 78 + (i % 4) * 214, y = 144 + Math.floor(i / 4) * 89;
    button(x, y, 202, 76, def.name, () => act.pick(type), {
      tone: type === current ? 'selected' : 'default', glyph: 'robot', color: def.color, align: 'left',
    });
  });
  if (ENEMIES.length > 20) pager(ctx, s, button, Math.ceil(ENEMIES.length / 20));
}

function keyboard(ctx, s, act, button) {
  panel(ctx, s.saving ? 'Save map' : 'Name your map');
  button(798, 52, 124, 50, 'Cancel', act.close);
  box(ctx, 78, 144, 844, 74, 13, INK, CYAN);
  text(ctx, s.name || 'Map name', 100, 182, 26, s.name ? WHITE : MUTED, 'left', 650);
  text(ctx, `${s.name.length} / ${MAX_NAME}`, 901, 182, 17, MUTED, 'right');
  const key = (x, y, w, label, code = label) => button(x, y, w, 57, label, () => act.key(code),
    { size: 20, repeat: code === 'Backspace' });
  ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM-!'].forEach((row, j) => {
    const letters = s.upper ? row : row.toLowerCase();
    [...letters].forEach((char, i) => key(500 - row.length * 42 + 4 + i * 84, 238 + j * 68, 76, char));
  });
  key(84, 510, 132, s.upper ? 'abc' : 'ABC', 'Shift');
  key(227, 510, 350, 'Space', ' ');
  key(588, 510, 141, 'Clear', 'Clear');
  key(740, 510, 176, '⌫  Delete', 'Backspace');
  const ok = s.name.trim().length > 0;
  const existing = s.maps.some(map => map.id === s.map.id);
  if (s.saving && existing) button(84, 591, 250, 56, 'Save as copy', ok && act.duplicate);
  button(646, 591, 270, 56, s.saving ? (existing ? 'Update map' : 'Save map') : 'Done',
    ok && act.submit, { tone: 'primary' });
}

function confirm(ctx, s, act, button) {
  const { title, detail, label, accept } = s.confirm;
  box(ctx, 204, 220, 592, 260, 22, PANEL, EDGE, 2);
  text(ctx, title, 500, 276, 26, WHITE, 'center', 540);
  text(ctx, detail, 500, 328, 18, MUTED, 'center', 540);
  button(245, 385, 243, 60, 'Cancel', act.close);
  button(512, 385, 243, 60, label, accept, { tone: 'danger' });
}

const dialogs = { library, battle, enemies, keyboard, confirm };

export function renderEditor(ctx, s, act) {
  ctx.save();
  const button = controls(ctx, s);
  workshop(ctx, s, act, button);
  if (s.modal) {
    s.buttons = [];
    ctx.fillStyle = '#020916d6';
    ctx.fillRect(0, 0, 1000, 700);
    dialogs[s.modal](ctx, s, act, button);
  }
  if (s.notice) {
    const x = s.modal ? 500 : 362;
    const y = s.modal ? 650 : 641;
    box(ctx, x - 229, y - 25, 458, 50, 15, INK, s.notice.color, 1.5);
    text(ctx, s.notice.label, x, y, 18, s.notice.color, 'center', 425);
  }
  ctx.restore();
}
