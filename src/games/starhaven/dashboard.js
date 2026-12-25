import { buildings, neighbors, pipeSites, upgradeCost, waterOutput, waterSites } from './industry.js';
import { forecast } from './colony.js';
import { building, oval, planet, position, rect, rocket, scale, shape, sky } from './landscape.js';
import { open, signed } from './panels.js';

const white = '#f4f8ff', muted = '#b8c9e6', mint = '#71f5d3', gold = '#ffda82', blue = '#70dcff', red = '#ff968c';

export function titleScreen(c, state, ui, t, page, { text, button }) {
  const index = page.resume ? state.active : 0;
  sky(c, index, t, false);
  planet(c, 339, 423, 152, index, true);
  planet(c, 552, 266, 36, index + 2);
  planet(c, 115, 485, 21, index + 1);
  c.save();
  c.translate(495, 544 + 7 * Math.sin(1.5 * t));
  c.rotate(.85);
  rocket(c, 0, 0, 1.55, t, true);
  c.restore();
  text('Starhaven', 335, 152, 75, white, 574, 'center', true);
  text('Three worlds, one home', 335, 217, 23, mint, 530, 'center');
  button(26, 26, 118, 45, { type: 'exit' }, '‹  Arcade');
  const items = [
    page.resume && ['Continue', { type: 'resume' }, `${ui.current}   ·   ${state.worlds[index].name}   ·   Sol ${state.sol}`],
    ['New campaign', { type: 'newCampaign' }, ui.saves.length || ui.legacy ? 'Keeps your other saves' : 'Start with a guided landing'],
    (ui.saves.length || ui.legacy) && ['Saved campaigns', open('saves')],
    ['Game modes', open('modes')],
    !page.entry && !state.event && ['Colony tools', open('command')],
  ].filter(Boolean);
  const height = items.reduce((h, [, , detail]) => h + (detail ? 105 : 79), 0);
  let y = 367 - height / 2;
  items.forEach(([label, action, detail], i) => {
    const h = detail ? 90 : 64;
    button(690, y, 395, h, action, '', true, false, !i);
    text(label, 718, y + (detail ? 33 : 32), 24, i ? white : '#0d2137');
    if (detail) text(detail, 718, y + 62, 17, i ? muted : '#164857', 326);
    text('›', 1052, y + h / 2, 30, i ? mint : '#0d2137');
    y += h + 15;
  });
  if (ui.error) text(ui.error, 887, 659, 17, red, 480, 'center');
}

export function overview(c, f, { button, text, icon }) {
  const waterFirst = f.water < 0 && f.power >= 0;
  const title = waterFirst ? 'Water is falling' : f.problem || 'Life support';
  text(title, 966, 205, 24, waterFirst || f.problem ? gold : white, 298, 'center', true);
  ['water', 'food', 'oxygen'].forEach((good, i) => {
    const x = 867 + i * 99;
    icon(c, good, x, 259);
    text(signed(f[good]), x, 303, 26, f[good] < 0 ? red : mint, 83, 'center');
  });
  text('Water, food & air per sol', 966, 338, 16, muted, 295, 'center');
  const water = [waterFirst ? 'Fix water supply' : 'Water supply', { type: 'water' }];
  const build = ['Build', { type: 'buildList' }];
  const choices = waterFirst ? [water, build] : [build, water];
  choices.push(['Colony tools', open('command')]);
  choices.forEach(([label, action], i) => button(816, 384 + i * 72, 300, 60, action, label + '   ›', true, false, !i));
}

// Highlight only edge-sharing sites. Draw the connection above the isometric
// buildings so even a pipe behind the source remains visible on the Deck.
export function waterMap(c, ui, base, w, t, text) {
  const source = ui.water;
  if (source < 0) return;
  const [x, y] = position(source, ui.cam), size = scale(ui.cam);
  c.save();
  c.beginPath();
  c.rect(0, 190, 790, 405);
  c.clip();
  const spots = pipeSites(base, w, source);
  const existing = neighbors(source).filter(i => base.sites[i] === 'pipeline');
  for (const tile of [...spots, ...existing]) {
    const [u, v] = position(tile, ui.cam);
    const selected = ui.kind === 'pipeline' && ui.tile === tile;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.setLineDash(base.sites[tile] ? [] : [5, 4]);
    c.lineWidth = 4;
    c.strokeStyle = selected ? gold : blue;
    c.stroke();
    c.setLineDash([]);
    if (base.sites[tile]) continue;
    c.save();
    c.translate(u, v);
    c.scale(size, size);
    shape(c, selected ? '#ffd96d99' : '#39bfff99', 0, -25, 50, 0, 0, 25, -50, 0);
    c.closePath();
    c.strokeStyle = selected ? gold : blue;
    c.lineWidth = 3;
    c.stroke();
    oval(c, 0, 0, 16, 16, selected ? gold : blue);
    text('+', 0, 0, 25, '#0d2137', 24, 'center');
    c.restore();
  }
  const top = y - 59 * size + 3 * Math.sin(t * 3);
  shape(c, blue, x - 11, top - 9, x, top + 4, x + 11, top - 9);
  rect(c, x - 82, top - 43, 164, 34, 10, '#0a2146', blue);
  text(buildings[base.sites[source]].name, x, top - 26, 16, white, 150, 'center');
  c.restore();
}

export function waterPanel(c, state, ui, base, w, f, t, { button, text }) {
  const tile = ui.water, pipe = ui.kind === 'pipeline', free = state.mode === 'creative';
  const kind = tile < 0 ? (w.ice && [...w.land].some((g, i) => g === 'i' && !base.sites[i]) ? 'pump' : 'reclaimer') : base.sites[tile];
  const b = buildings[kind], level = base.levels[tile] ?? 1;
  const middle = (label, y, color = white, size = 18) => text(label, 966, y, size, color, 300, 'center');
  middle(pipe ? 'Connect pipe' : b.name, 184, white, 24);
  c.save();
  c.translate(966, 268);
  c.scale(1.25, 1.25);
  building(c, pipe ? 'pipeline' : kind, t);
  c.restore();
  const choices = [];
  const cost = n => free ? 'Free' : `${n} alloy`;
  if (ui.kind) {
    const sites = base.sites.slice();
    sites[ui.tile] = ui.kind;
    const after = forecast({ ...base, sites }, w, state);
    middle(pipe ? 'Gold marks the selected pipe' : 'Choose a highlighted site', 320, muted);
    if (after.power < 0) middle('Not enough power', 354, red, 22);
    else middle(`${signed(f.water)}  →  ${signed(after.water)} water / sol`, 354, mint, 22);
    choices.push([`Build here  ·  ${cost(buildings[ui.kind].cost)}`, { type: 'site', tile: ui.tile }], ['Cancel', { type: 'cancel' }]);
  } else if (tile < 0) {
    middle(kind === 'pump' ? 'Pumps water from blue ice' : 'Makes 2 water / sol without ice', 316, blue);
    middle(`Needs ${cost(b.cost)} and 1 power`, 350, muted);
    choices.push([`Place ${b.name.toLowerCase()}`, { type: 'plan', kind }]);
  } else {
    const output = waterOutput(base, w, tile);
    const spots = pipeSites(base, w, tile);
    middle(`Level ${level}   ·   ${f.power < 0 ? 'Offline' : `${output} water / sol`}`, 314, blue);
    middle(f.water === 0 ? 'Supply matches demand' : `Net: ${signed(f.water)} water / sol`, 345, f.water < 0 ? red : mint);
    if (spots.length) choices.push([`Add pipe  ·  ${cost(buildings.pipeline.cost)}`, { type: 'plan', kind: 'pipeline' }]);
    if (level < 3) choices.push([`Upgrade +${output / level} water  ·  ${cost(upgradeCost(b, level).alloy)}`, { type: 'upgrade', tile }]);
    if (level < 3 && f.power + b.power < 0) middle('Add power before upgrading', 376, gold, 15);
    else if (!spots.length) middle('No open tiles beside this source', 376, gold, 15);
    const list = waterSites(base);
    if (list.length > 1) choices.push(['Next source  ›', { type: 'water', tile: list[(list.indexOf(tile) + 1) % list.length] }]);
    choices.push(['Site options', open('site', { tile })]);
  }
  if (!ui.kind) choices.push(['‹  Done', { type: 'tab', tab: 0 }]);
  choices.forEach(([label, action], i) => button(815, 399 + i * 57, 302, 49, action, label, true, false, i === 0));
}
