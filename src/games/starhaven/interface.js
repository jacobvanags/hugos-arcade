import { buildings, goods, forecast, meteor, objective, output, marketPrice, siteError, terrain, system } from './colony.js';
import { building, camera, landscape, oval, planet, position, rect, rocket, shape, sky, tileAt } from './landscape.js';
import { basics, capital as title, signed, open, panelFor } from './panels.js';
import { foundation, landingSites, lifeSupport, stages } from './phases.js';
import { guiding } from './guide.js';
import { drawGoal, drawGuide } from './guideView.js';
import { titleScreen, overview, waterMap, waterPanel } from './dashboard.js';
import { discovery, scienceStatus } from './discovery.js';
import { researchTree, scienceIcon } from './researchView.js';

const light = '#f1f7ff', soft = '#b5c6e4', mint = '#71f5d3', gold = '#ffda82', red = '#ff968c';
const navy = '#101d39', line = '#304565', orange = '#ff935a';
const tabs = ['Build', 'Orbit', 'Trade'];
export const speeds = [0, 1, 2, 5, 10];

function details(kind, w, state, tile) {
  const b = buildings[kind];
  if (kind === 'solar') return `+${w.sun + state.tech.energy} power`;
  if (kind === 'hub' && state.colonies[state.active].phase) return 'Drone lander · 2 power · No beds';
  if (!basics.includes(kind)) return b.text;
  if (kind === 'port') return '1 ship for colonies & cargo';
  if (kind === 'park') return '+15% morale · 2× arrivals';
  if (!b.makes) return b.text;
  if (b.site && !w.land.includes(b.site)) return `No ${terrain[b.site].toLowerCase()}s here`;
  const bonus = kind === 'farm' && tile === undefined && w.land.includes('g') ? ' · +2 on soil' : '';
  const extra = kind === 'farm' ? state.tech.biology : kind === 'mine' ? state.tech.engineering : 0;
  return `+${output(w, kind, tile) + extra} ${b.makes} / sol${bonus}`;
}

function icon(c, kind, x, y) {
  c.save();
  c.translate(x, y);
  if (kind === 'science') {
    scienceIcon(c, 0, 0);
  } else if (kind === 'ship') {
    rocket(c, 0, 0, .55, 0);
  } else if (kind === 'planet') {
    planet(c, 0, 0, 14, 0);
  } else if (kind === 'credits') {
    oval(c, 0, 0, 13, 13, '#dc8d32');
    oval(c, 0, -2, 12, 12, gold);
    oval(c, 0, -2, 8, 8, '#f0a342');
    shape(c, gold, 0, -9, 4, -2, 0, 5, -4, -2);
  } else if (kind === 'alloy') {
    shape(c, '#b85a3d', -14, 5, -10, -6, 6, -11, 14, -5, 14, 4, -4, 10);
    shape(c, '#ffcd99', -10, -6, 6, -11, 14, -5, -3, 1);
    shape(c, '#ff8e55', -3, 1, 14, -5, 14, 4, -4, 10);
  } else if (kind === 'water') {
    shape(c, '#64c9ff', 0, -16, 9, -1, -9, -1);
    oval(c, 0, 3, 10, 10, '#64c9ff');
    oval(c, -4, 3, 2, 4, light);
  } else if (kind === 'oxygen') {
    for (const [dx, dy, r] of [[-5, 5, 8], [7, -6, 6], [-6, -11, 3]]) {
      oval(c, dx, dy, r, r, '#9beaff');
      oval(c, dx - 2, dy - 2, r / 3, r / 3, light);
    }
  } else if (kind === 'food') {
    oval(c, 0, 1, 15, 9, '#9fe37c', -.74);
    shape(c, '#32715d', -12, 14, 9, -8, -9, 15);
  } else if (kind === 'power') {
    shape(c, gold, 1, -14, 12, -14, 3, -2, 11, -2, -6, 16, -2, 3, -11, 3);
  } else if (kind === 'settlers') {
    rect(c, -12, -2, 24, 15, 6, '#a69ffb');
    oval(c, 0, -7, 8, 8, '#dad4ff');
  } else {
    oval(c, 0, 0, 13, 13, mint);
    for (const dx of [-4, 4]) oval(c, dx, -3, 1.7, 2.4, navy);
    c.beginPath();
    c.arc(0, 1, 6, .35, Math.PI - .35);
    c.strokeStyle = navy;
    c.lineWidth = 2;
    c.stroke();
  }
  c.restore();
}

// The same action list drives touch targets, keyboard focus and the Deck D-pad.
export function controls(state) {
  return { tab: 0, row: 0, map: false, tile: state.colonies[state.active].base ?? 24, kind: null, cargo: 'water', error: '',
    pointer: null, touch: false, pad: false, targets: [], menu: [], stack: [], cam: { ...camera(), zoom: 3 },
    speed: 0, progress: 0, sector: Math.floor(state.active / 3), market: 0, note: '', buildList: false, water: null, tip: null };
}

export function draw(c, state, ui, t) {
  const worlds = system(state);
  const index = state.active, w = worlds[index], colony = state.colonies[index];
  const stats = state.colonies.map((s, i) => s && forecast(s, worlds[i], state));
  const f = stats[index];
  const { phase, eta, scanned } = colony;
  const early = phase < 4;
  const waiting = !index && phase < 3 && !eta;
  const sites = phase === 2 && scanned ? landingSites(w) : [];
  const targets = [], menu = [];
  const page = ui.stack.at(-1);
  const modal = page ?? (state.event ? { id: 'event', offset: 0 } : null);
  const water = ui.water !== null;
  const overviewOpen = !early && !water && !ui.buildList && ui.tab === 0;
  const science = scienceStatus(state, stats);
  const canResearch = !(phase < 5) && state.mode !== 'creative';
  const guided = guiding(state, ui);
  const remoteWarning = stats.some((other, i) => i !== index && (other?.problem || [1, 4].includes(other?.risk?.sols)) &&
    state.news.includes(worlds[i].name));
  const tip = overviewOpen && !modal && !ui.map && !ui.error && !remoteWarning ? discovery(state, w, f, science, guided) : null;
  if (tip && (ui.tip?.key !== tip.key || ui.tip.title !== tip.title)) ui.tip = { key: tip.key, title: tip.title, sol: state.sol };
  function text(value, x, y, size = 16, color = light, max = 720, align = 'left', display = false) {
    c.font = display ? `${size}px Bungee, sans-serif` : `650 ${size}px "Inter Variable", sans-serif`;
    c.textBaseline = 'middle';
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(value, x, y, max);
  }
  function button(x, y, width, height, action, label, inMenu = false, selected = false, accent = false) {
    const hit = { x, y, width, height, action };
    targets.push(hit);
    const focused = inMenu && (!ui.map || modal) && !ui.pointer && (!ui.touch || ui.pad) && ui.row === menu.length;
    if (inMenu) menu.push(action);
    const hover = contains(hit, ui.pointer);
    const fill = accent ? (hover ? '#aeffe7' : mint) : selected ? '#194954' : hover || focused ? '#283e62' : '#192945';
    rect(c, x, y, width, height, 10, fill, focused || hover ? gold : selected ? mint : accent ? null : line);
    if (label) text(label, x + width / 2, y + height / 2, 17, accent ? navy : selected ? mint : light, width - 15, 'center');
  }

  function overlay() {
    targets.length = menu.length = 0;
    if (modal.id === 'research') {
      ui.columns = 5;
      ui.pages = 1;
      researchTree(c, state, ui, t, science, { text, button });
      return;
    }
    if (modal.id === 'goal') {
      ui.columns = ui.pages = 1;
      sky(c, 0, t, false);
      drawGoal(c, state, stats, t, text, icon);
      text('Campaign', 818, 238, 31, mint, 300, 'left', true);
      text(state.won ? 'Home system complete' : `${state.streak} of 3 sols in a row`, 818, 288, 21, light);
      button(818, 346, 305, 60, { type: 'close' }, 'Back to colony', true, false, true);
      button(818, 420, 305, 54, open('missions'), 'Missions & rewards', true);
      return;
    }
    const data = panelFor(state, modal, ui);
    const grid = modal.id === 'command' || (modal.id === 'catalog' && !modal.group);
    const cols = grid && data.rows.length > 5 ? 2 : 1;
    const size = cols * 5;
    const pages = Math.max(1, Math.ceil(data.rows.length / size));
    const current = Math.min(modal.offset ?? 0, pages - 1);
    const entries = data.rows.slice(current * size, (current + 1) * size);
    ui.columns = cols;
    ui.pages = pages;
    if (ui.row >= entries.filter(r => r.action).length) ui.row = 0;
    rect(c, 0, 0, 1152, 720, 0, '#03091bce');
    rect(c, 139, 52, 874, 616, 22, navy, line);
    text(data.title, 170, 98, 29, light, 625, 'left', true);
    text(data.subtitle, 170, 133, 17, mint, 801);
    if (modal.id !== 'event') {
      button(804, 73, 105, 43, { type: 'back' }, '‹  Back');
      if (ui.stack[0]?.id !== 'start') button(920, 73, 61, 43, { type: 'close' }, '×');
    } else button(855, 73, 126, 43, { type: 'exit' }, '‹  Arcade');
    entries.forEach((entry, i) => {
      const x = 169 + (i % cols) * 414, y = 161 + Math.floor(i / cols) * 80;
      const width = cols === 2 ? 400 : 814;
      if (entry.action) button(x, y, width, 70, entry.action, '', true);
      else rect(c, x, y, width, 70, 10, '#0b162c');
      text(entry.title, x + 19, y + 22, 20, entry.action ? light : soft, width - 62);
      text(entry.detail, x + 19, y + 48, 16, soft, width - 54);
      if (entry.action) text('›', x + width - 23, y + 33, 27, mint, 22, 'center');
    });
    if (!entries.length) text('No entries yet.', 172, 215, 21, soft);
    text(ui.error || ui.note || (state.event ? 'Select a response to continue.' : 'Select an option or go back.'), 171, 582, 17,
      ui.error ? red : ui.note ? gold : soft, 805);
    text(ui.pad ? 'A  Select    B  Back    LB / RB  Pages' : 'Enter  Select    Esc  Back    Q / E  Pages', 171, 626, 15, soft, 425);
    if (pages > 1) {
      button(658, 604, 100, 43, { type: 'page', step: -1 }, '‹  Prev');
      text(`${current + 1} / ${pages}`, 813, 626, 16, mint, 93, 'center');
      button(868, 604, 112, 43, { type: 'page', step: 1 }, 'Next  ›');
    }
  }

  function routes() {
    function point(i) {
      if (i === -1) return [395, 535];
      return [105 + (i % 3) * 94 + (i >= 6 ? 383 : 0), 294 + (Math.floor(i / 3) % 2) * 188 + (i % 3 === 1 ? -24 : 0)];
    }
    rect(c, 18, 200, 761, 387, 20, '#0c1937e8', line);
    for (let j = 0; j < 4; j++) {
      const x = 30 + (j > 1 ? 383 : 0), y = 212 + (j % 2) * 188;
      button(x, y, 354, 166, { type: 'sector', number: j }, '', false, ui.sector === j);
      text(worlds[j * 3].system, x + 14, y + 21, 16, mint, 235);
      text(`SPACE ${j}`, x + 337, y + 21, 14, soft, 95, 'right');
    }
    worlds.forEach((world, i) => {
      const [x, y] = point(i);
      if (state.surveyed[i]) planet(c, x, y, 23, i, i === index);
      else {
        oval(c, x, y, 21, 21, '#0a142e');
        text('?', x, y, 21, soft, 36, 'center');
      }
      text(state.surveyed[i] ? world.name : `Signal ${i + 1}`, x, y + 43, 15, stats[i] ? gold : soft, 92, 'center');
      if (stats[i]) text(state.colonies[i].people ? `${state.colonies[i].people} people` : 'Uncrewed', x, y + 62, 13, stats[i].problem ? red : mint, 90, 'center');
    });
    const trips = state.flights.concat(state.ships.filter(s => s.trip).map(s => ({ ...s.trip, from: s.home })));
    for (const trip of trips) {
      const [x, y] = point(trip.from), [u, v] = point(trip.to);
      const start = trip.departure ?? trip.arrival - 2;
      const p = Math.min(1, (state.sol - start + ui.progress) / (trip.arrival - start));
      c.save();
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.strokeStyle = gold;
      c.setLineDash([5, 6]);
      c.lineWidth = 2;
      c.stroke();
      c.translate(x + (u - x) * p, y + (v - y) * p);
      c.rotate(Math.atan2(v - y, u - x));
      shape(c, light, 12, 0, -10, -8, -5, 0, -10, 8);
      c.restore();
    }
  }

  function approach() {
    const progress = eta ? Math.min(1, 1 - (eta - state.sol - ui.progress) / 2) : 0;
    planet(c, 573, 346, 119, index, true);
    c.save();
    c.translate(155 + 247 * progress, 438 - 71 * progress + 6 * Math.sin(t * 1.7));
    c.rotate(1.30);
    rocket(c, 0, 0, 2, t, !!eta);
    c.restore();
    rect(c, 74, 530, 636, 6, 3, line);
    rect(c, 74, 530, 6 + 630 * progress, 6, 3, mint);
    text('HOME STATION', 74, 561, 15, soft);
    text('UNKNOWN SIGNAL', 710, 561, 15, mint, 224, 'right');
  }

  function expedition() {
    text(`Phase ${phase} / 6`, 825, 175, 15, mint);
    text(stages[phase], 825, 207, 25, light, 277, 'left', true);
    if (phase === 1) {
      text('The first expedition', 825, 262, 20, gold);
      ['No one has landed here yet.', 'Send a robot probe ahead.', 'When it reaches orbit, look', 'for a safe place to build.'].forEach((v, i) =>
        text(v, 825, 302 + i * 27, 17, soft, 285));
      text(eta ? `Arrival in ${eta - state.sol} sol${eta - state.sol === 1 ? '' : 's'}` : 'Flight time · 2 sols', 825, 468, 18, soft);
      button(813, 507, 306, 62, { type: eta ? 'next' : 'depart' }, eta ? 'Advance flight   ›' : 'Launch probe   ›', true, true);
    } else if (!scanned) {
      text(w.type, 825, 265, 21, gold);
      text(`${w.gravity} g  ·  ${w.dayLength} hour day`, 825, 300, 17, soft);
      text(w.atmosphere, 825, 332, 17, soft);
      text('Scan for landing zones and', 825, 412, 17);
      text('supplies for your drones.', 825, 440, 17);
      button(813, 507, 306, 62, { type: 'survey' }, 'Scan surface   ›', true, true);
    } else {
      text('Choose a landing zone', 825, 254, 19, gold);
      sites.forEach((site, i) => {
        const y = 287 + 90 * i;
        button(812, y, 308, 78, { type: 'land', tile: site.tile }, '', true);
        text(`${i + 1}.  ${site.name}`, 829, y + 24, 19);
        text(site.detail, 829, y + 53, 16, mint, 277);
      });
      text('Select a site to deploy drones.', 825, 582, 16, soft, 289);
    }
  }

  if (ui.stack[0]?.id === 'start') {
    ui.columns = ui.pages = 1;
    if (modal.id === 'start') titleScreen(c, state, ui, t, modal, { text, button });
    else {
      sky(c, index, t);
      overlay();
    }
    ui.targets = targets;
    ui.menu = menu;
    return;
  }
  function showTip() {
    icon(c, tip.icon, 39, 634);
    text(tip.title, 70, 619, 20, light, 424);
    text(tip.detail, 70, 648, 16, soft, 438);
    button(525, 607, 162, 54, { type: 'tip', key: tip.key, action: tip.action }, tip.label, true, true);
    button(696, 607, 81, 54, { type: 'tip', key: tip.key }, 'Skip', true);
  }
  const intro = guided && state.mode === 'campaign' && phase === 1 && !eta;
  sky(c, index, t, !intro);
  const hovered = ui.pointer && !modal ? tileAt(ui.pointer.x, ui.pointer.y, ui.cam) : -1;
  const tile = hovered >= 0 ? hovered : ui.map ? ui.tile : -1;
  if (intro) drawGoal(c, state, stats, t, text, icon);
  else if (phase === 1) approach();
  else if (ui.tab !== 1 && phase === 2 && !scanned) planet(c, 391, 384, 148, index, true);
  else if (ui.tab !== 1) {
    const current = sites.find(site => site.tile === tile)?.tile ?? sites[ui.row]?.tile ?? tile;
    const valid = ui.kind && ui.kind !== 'pipeline' ? i => !siteError(colony, w, ui.kind, i, state) : null;
    landscape(c, index, colony, t, current, valid, ui.cam, w, guided);
    if (water) waterMap(c, ui, colony, w, t, text);
    sites.forEach((site, i) => {
      const [x, y] = position(site.tile, ui.cam);
      oval(c, x, y, 17, 17, site.tile === current ? gold : mint);
      text(`${i + 1}`, x, y, 18, navy, 26, 'center');
    });
  }
  if (guided) {
    drawGuide(c, state, ui, t, { w, f, button, text, icon, details, sites, tile, science, canResearch, tip, showTip });
    if (modal) overlay();
    if (ui.row >= menu.length) ui.row = 0;
    ui.targets = targets;
    ui.menu = menu;
    return;
  }
  rect(c, 0, 0, 1152, 76, 0, '#0e1931');
  rect(c, 0, 75, 1152, 1, 0, line);
  button(16, 15, 104, 45, { type: 'main' }, ui.pad ? 'Start  Menu' : 'Menu');
  const income = stats.reduce((total, s) => total + (s?.income ?? 0), 0);
  const resources = [
    ['credits', state.credits, income], ...goods.slice(0, 3).map(g => [g, colony[g], f[g]]),
    ...(canResearch ? [['science', state.science, science.rate]] : []),
    ['power', signed(f.power)], ['settlers', `${colony.people}/${f.beds}`], ['morale', colony.people ? `${f.morale}%` : '—'],
  ];
  resources.forEach(([key, value, change], i) => {
    const width = 1010 / resources.length, x = 148 + width * i;
    const ready = key === 'science' && science.ready.length > 0;
    if ((key === 'water' && !early) || key === 'science') {
      targets.push({ x: x - 18, y: 4, width: width - 2, height: 66, action: key === 'science' ? open('research') : { type: 'water' } });
      if (ready || (water && key === 'water') || contains(targets.at(-1), ui.pointer)) {
        rect(c, x - 18, 6, width - 2, 63, 10, ready ? '#392f55' : '#174064', ready ? '#bfa1ff' : null);
      }
    }
    icon(c, key, x, 38);
    text(key === 'power' ? 'Free power' : ready ? 'Science ›' : title(key), x + 23, 23, 15, ready ? gold : soft);
    const unlimited = state.mode === 'creative' && change !== undefined;
    text(unlimited ? '∞' : value, x + 23, 50, 23, (key === 'power' && f.power < 0) || (key === 'morale' && f.problem) ? red : light, change === undefined ? 73 : width - 78);
    if (change !== undefined && !unlimited) text(signed(change), x + width - 24, 50, 16, change < 0 ? red : change ? mint : soft, 30, 'right');
  });

  text(phase === 1 ? 'Starhaven' : w.name, 25, 116, 36, light, 224, 'left', true);
  text(water ? 'Water supply' : objective(state), 25, 163, 19, water ? mint : gold, 550);
  if (!water) {
    if (phase) button(280, 93, 105, 42, { type: 'guide', enabled: true }, 'Guide');
    button(394, 93, 110, 42, open(state.mode === 'campaign' ? 'goal' : 'missions'), 'Goal');
  }
  const m = !early && meteor(state);
  if (m && ui.tab !== 1 && !water) {
    button(22, 204, 224, 48, { type: 'catch' }, '', false, true);
    shape(c, orange, 38, 234, 75, 210, 53, 237);
    oval(c, 45, 232, 9, 9, gold);
    text(`+8 ${m.good} · 2 credits`, 68, 228, 16, light, 168);
  }
  if (ui.tab !== 1 && !(phase < 3) && !water) {
    button(22, 540, 50, 44, { type: 'zoom', step: -1 }, '−');
    button(78, 540, 50, 44, { type: 'zoom', step: 1 }, '+');
    button(133, 540, 78, 44, { type: 'center' }, 'Home');
  } else if (ui.tab === 1) routes();

  rect(c, 795, 89, 342, 616, 18, navy, line);
  tabs.forEach((label, tab) => {
    if ((tab === 1 && phase < 5 && !index) || (tab === 2 && early)) return;
    button(807 + tab * 108, 102, 101, 42, { type: 'tab', tab }, tab ? label : phase < 3 ? 'Probe' : early ? 'Build' : 'Colony', false, ui.tab === tab);
  });
  if (water) waterPanel(c, state, ui, colony, w, f, t, { button, text });
  else if (overviewOpen) overview(c, f, { button, text, icon });
  else if (ui.tab === 0 && phase < 3) expedition();
  else if (ui.tab === 0) {
    const water = w.ice ? 'pump' : colony.sites.includes('reclaimer') ? 'pipeline' : 'reclaimer';
    const power = w.sun < 3 && w.land.includes('r') ? 'wind' : 'solar';
    const list = phase === 3 ? foundation(w) : [
      w.ore ? 'mine' : 'wind', power, phase === 5 && f.risk?.good !== 'water' ? 'lab' : water,
      'farm', 'home', 'park', phase === 4 ? 'school' : 'port',
    ];
    list.forEach((kind, i) => {
      const b = buildings[kind], y = 153 + i * 57;
      button(807, y, 318, 52, { type: 'plan', kind }, '', true, ui.kind === kind);
      c.save();
      c.translate(839, y + 37);
      c.scale(.61, .61);
      building(c, kind, t);
      c.restore();
      const done = phase === 3 && colony.sites.includes(kind);
      text(done ? `✓ ${b.name}` : b.name, 871, y + 18, 18, done ? mint : light, 156);
      text(details(kind, w, state), 871, y + 38, 14, soft, 183);
      icon(c, 'alloy', 1080, y + 17);
      text(state.mode === 'creative' ? '0' : b.cost, 1110, y + 18, 18, colony.alloy < b.cost ? red : light, 30, 'right');
      if (b.power) text(`${b.power} pwr`, 1112, y + 38, 14, gold, 51, 'right');
    });
    if (phase === 3) {
      const problem = lifeSupport(colony, w, f);
      text(`Oxygen ${colony.oxygen}/2    Water ${colony.water}/4    Food ${colony.food}/4`, 814, 463, 16, soft, 305);
      text(problem || (eta ? `First crew · Sol ${eta}` : 'Life support online'), 814, 501, 17, problem ? gold : mint, 303);
      if (!problem && !eta) button(807, 538, 318, 55, { type: 'invite' }, 'Call first settlers  ›', true, true);
      else if (list.every(kind => colony.sites.includes(kind)) && f.power >= 0) {
        button(807, 538, 318, 55, { type: 'next' }, eta ? 'Advance shuttle  ›' : 'Stock supplies  ›', true, true);
      } else button(807, 538, 318, 55, open('journey'), 'Colony phases  ›', true);
    } else button(807, 554, 318, 45, open('catalog'), 'All buildings   ›', true, true);
  } else if (ui.tab === 1) {
    button(807, 153, 318, 39, { type: 'sector', number: (ui.sector + 1) % 4 }, `${worlds[ui.sector * 3].system}   ›`, true);
    worlds.forEach((world, i) => {
      if (Math.floor(i / 3) !== ui.sector) return;
      const y = 198 + i % 3 * 111, s = stats[i], here = i === index;
      rect(c, 807, y, 318, 106, 11, '#0b162e', here ? mint : line);
      if (!state.surveyed[i]) {
        text(`Unknown signal ${i + 1}`, 824, y + 22, 18);
        text(`Research Space ${world.tier} · Send an explorer`, 824, y + 46, 15, soft);
        if (!(phase < 5)) button(814, y + 60, 304, 39, open('fleet'), 'Survey in Fleet  ›', true);
        return;
      }
      planet(c, 839, y + 31, 19, i);
      text(world.name, 870, y + 20, 19);
      text(world.trait, 870, y + 43, 15, soft, 243);
      const flight = state.flights.find(f => f.to === i);
      if (s) text(state.colonies[i].people ? `${state.colonies[i].people} people · ${s.morale}%` : 'Uncrewed', 1111, y + 20, 15, s.problem ? red : mint, 126, 'right');
      if (here) {
        const outbound = state.flights.find(f => f.from === i);
        text(outbound ? `To ${worlds[outbound.to].name} • arrives sol ${outbound.arrival}` : 'Current colony', 823, y + 79, 16, mint);
      } else if (s) {
        button(814, y + 60, 100, 39, { type: 'visit', to: i }, 'Visit', true);
        if (!(phase < 5) && !(state.colonies[i].phase < 3)) button(921, y + 60, 197, 39, { type: 'launch', to: i, good: ui.cargo }, `Send 6 ${ui.cargo} · 2 cr`, true);
      } else if (flight) {
        text(`Landing on sol ${flight.arrival}`, 823, y + 79, 17, gold);
      } else if (!(phase < 5)) {
        button(814, y + 60, 304, 39, { type: 'launch', to: i }, state.mode === 'creative' ? 'Settle · Free' : 'Send probe · 20 cr + 8 alloy', true);
      }
    });
    if (!(phase < 5)) {
      button(807, 534, 185, 37, open('cargo'), `Cargo: ${title(ui.cargo)}  ›`, true);
      button(999, 534, 126, 37, open('fleet'), 'Fleet  ›', true, true);
    }
    if (m) button(807, 575, 318, 35, { type: 'catch' }, `Meteor · +8 ${m.good} for 2 cr`, true, true);
    else text(`Next meteor: sol ${5 * (Math.floor(state.sol / 5) + 1)}`, 966, 591, 15, soft, 300, 'center');
  } else {
    text('Orbital market', 820, 180, 21, light, 300, 'left', true);
    text('Price per lot · Stock change per sol', 820, 209, 16, soft);
    goods.slice(ui.market * 3, ui.market * 3 + 3).forEach((good, i) => {
      const y = 253 + i * 115;
      icon(c, good, 835, y);
      text(`5 ${good}`, 861, y, 19);
      text(`${colony[good]} (${signed(f[good])})`, 1114, y, 15, soft, 130, 'right');
      const price = marketPrice(state, good);
      for (const [j, verb] of ['buy', 'sell'].entries()) {
        button(809 + j * 161, y + 27, 154, 49, { type: 'trade', buy: !j, good }, `${title(verb)} · ${price[verb]} cr`, true);
      }
    });
    button(807, 567, 96, 40, { type: 'market', step: -1 }, '‹  Prev', true);
    text(`${ui.market + 1} / ${Math.ceil(goods.length / 3)}`, 966, 587, 17, mint, 102, 'center');
    button(1029, 567, 96, 40, { type: 'market', step: 1 }, 'Next  ›', true);
  }
  if (tip) showTip();
  if (!modal && ui.row >= menu.length) ui.row = 0;
  if (!water) {
    text(`SOL ${state.sol}`, 810, 626, 19, light, 120, 'left', true);
    text(!ui.speed || modal || ui.map || waiting ? 'Paused' : `Running · ${ui.speed}×`, 1122, 626, 15, mint, 175, 'right');
    if (waiting) text('Awaiting your orders', 966, 670, 18, soft, 310, 'center');
    else button(807, 647, 318, 46, { type: 'next' }, ui.pad ? 'Y   End sol   ›' : 'End sol   ›', false, false, !overviewOpen);
    if (ui.progress) rect(c, 812, 696, 308 * ui.progress, 3, 1, mint);
  }

  if (water || (overviewOpen && !ui.map)) {
    let message = state.news;
    if (water) {
      message = ui.water < 0 ? 'Select a water source to place it.' : 'Blue lines show where pipes connect.';
      if (ui.kind) message = 'Select a highlighted site on the map.';
      if (ui.kind === 'pipeline') message = ui.pad ? 'D-pad: choose a pipe location    A: build    B: cancel' : 'Tap a + to build, or use the selected gold tile.';
    }
    if (!tip) text(ui.error || message, 25, 629, 18, ui.error ? red : light, 742);
    if (!water) speeds.forEach((speed, i) => button(25 + i * 62, 667, 56, 40, { type: 'speed', speed },
      speed ? `${speed}×` : 'Ⅱ', false, ui.speed === speed));
    const shortcut = canResearch ? (ui.pad ? 'R3   Research' : 'R   Research') : '';
    text(water ? `In storage: ${colony.water} water   ·   Crew uses ${f.demand.water} per sol` : ui.pad ? `X   Inspect map      Y   End sol      ${shortcut}` : shortcut || 'Select a building to manage it',
      water ? 25 : 350, 687, 16, soft);
    if (modal) overlay();
    ui.targets = targets;
    ui.menu = menu;
    return;
  }

  rect(c, 16, 600, 764, 105, 16, navy, line);
  let message = state.news, info = f.status;
  if (early) info = phase === 3 ? 'Drones are preparing the base. No one lands until life support is safe.' : 'Only the robotic probe is traveling. No settlers are aboard.';
  else {
    info += `   ·   Crew uses ${f.demand.water} water, ${f.demand.food} food/sol`;
    if (phase) info += `   ·   Oxygen ${colony.oxygen} (${signed(f.oxygen)}/sol)`;
  }
  if (ui.tab === 1) info = state.mode === 'creative' ? 'Select a system, then settle any world for free.' :
    'Choose a system. Settle with a shipyard and 8 people. Fleet handles surveys.';
  if (ui.tab === 2) info = `Income: ${signed(income)} credits/sol across all colonies. Trade in bundles of 5.`;
  let side = null;
  if (ui.kind) {
    const b = buildings[ui.kind];
    message = `${b.name} • Choose a highlighted site`;
    info = b.site ? `Requires ${terrain[b.site].toLowerCase()}.` : 'Use open ground, desert or fertile soil.';
    if (tile >= 0) info = siteError(colony, w, ui.kind, tile, state) || `${terrain[w.land[tile]]} · ${details(ui.kind, w, state, tile)}`;
    if (f.power + b.power < 0) info += '  Warning: not enough power!';
    side = ['Cancel', { type: 'cancel' }];
  } else if (ui.map) {
    const kind = colony.sites[ui.tile];
    message = kind ? buildings[kind].name : terrain[w.land[ui.tile]];
    info = kind ? details(kind, w, state, ui.tile) : 'Select for site projects or construction.';
    side = ['Inspect site', { type: 'site', tile: ui.tile }];
  }
  if (side) button(588, 614, 178, 45, side[1], side[0]);
  text(ui.error || message, 34, 620, 17, ui.error ? red : light, side ? 540 : 725);
  text(info, 34, 645, 15, f.problem ? red : soft, side ? 540 : 725);
  if (!waiting) speeds.forEach((speed, i) => button(29 + i * 62, 662, 56, 35, { type: 'speed', speed },
    speed ? `${speed}×` : 'Ⅱ', false, ui.speed === speed));
  else text(`Phase ${phase} of 6 · ${stages[phase]}`, 34, 680, 17, mint);
  let hint = 'M Menu   X Map   T Speed   Y End sol   Esc Back';
  if (ui.pad) hint = 'A Select   B Back   X Map   View Speed   LT/RT Zoom';
  else if (ui.touch || ui.pointer) hint = ui.tab === 1 ? 'Fleet: design ships, survey worlds and set routes' : 'Drag to pan  ·  Tap a site to inspect or upgrade';
  if (phase < 3) hint = ui.pad ? 'A  Confirm    B  Back    Start  Command' : 'Choose an action on the right or press Enter';
  text(hint, 351, 680, 15, mint, 415);
  if (modal) overlay();
  ui.targets = targets;
  ui.menu = menu;
}

function contains(hit, point) {
  return point && point.x >= hit.x && point.x < hit.x + hit.width && point.y >= hit.y && point.y < hit.y + hit.height;
}

export function target(ui, point) {
  return ui.targets.find(hit => contains(hit, point))?.action;
}
