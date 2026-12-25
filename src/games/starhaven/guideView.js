import { buildings, siteError, terrain } from './colony.js';
import { building, oval, planet, position, rect, rocket, scale, shape } from './landscape.js';
import { foundation, stages } from './phases.js';
import { lesson } from './guide.js';

const white = '#f4f8ff', soft = '#bfd0eb', mint = '#71f5d3', gold = '#ffda82', red = '#ff968c';

function drone(c, t) {
  c.save();
  c.translate(847, 91 + 4 * Math.sin(t * 2));
  oval(c, 0, 36, 24, 4, '#07122b88');
  shape(c, mint, -9, 19, 0, 31 + 2 * Math.sin(t * 8), 9, 19);
  rect(c, -2, -29, 4, 16, 2, '#96b8da');
  oval(c, 0, -29, 5, 5, gold);
  rect(c, -35, -9, 70, 23, 10, '#5f95c9');
  rect(c, -28, -20, 56, 44, 18, '#accff1');
  rect(c, -28, -22, 56, 40, 18, white);
  rect(c, -22, -14, 44, 27, 12, '#172b50');
  for (const x of [-10, 7]) oval(c, x, -1, 4, Math.cos(t * 1.55) < -.99 ? 1 : 7, mint);
  c.restore();
}

// The same three-world view introduces the campaign and tracks it later.
export function drawGoal(c, s, stats, t, text, icon) {
  const center = (value, y, size, color = white, display = false) =>
    text(value, 395, y, size, color, 730, 'center', display);
  center(s.won ? 'A home among the stars' : 'Three worlds, one home', 155, 39, white, true);
  center(s.won ? 'Your colonies made it. Explore the galaxy at your own pace.' :
    'Build a home on each planet. Share what each one does best.', 205, 21, soft);
  c.save();
  c.setLineDash([5, 10]);
  c.beginPath();
  c.moveTo(151, 341);
  c.lineTo(639, 341);
  c.strokeStyle = '#8fcde6';
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  const roles = ['Grow food', 'Mine alloy', 'Pump water'];
  for (let i = 0; i < 3; i++) {
    const x = 151 + 244 * i, people = s.colonies[i]?.people || 0, morale = stats[i]?.morale || 0;
    planet(c, x, 341 + 4 * Math.sin(t + i), [71, 62, 55][i], i, i === 0);
    text(s.worlds[i].name, x, 447, 24, white, 200, 'center', true);
    icon(c, ['food', 'alloy', 'water'][i], x - 62, 485);
    text(roles[i], x - 38, 485, 18, soft);
    if (s.colonies[0].people) {
      text(people ? `${people} settlers · ${morale}%` : 'Not settled', x, 524, 18,
        people >= 12 && morale >= 80 ? mint : gold, 213, 'center');
    }
  }
  if (!s.won) {
    center('12+ settlers and 80% morale on each world', 586, 24, gold);
    center('Keep all three happy for 3 sols (days) in a row.', 623, 19, soft);
    for (let i = 0; i < 3; i++) rect(c, 289 + i * 74, 659, 65, 7, 4, i < s.streak ? mint : '#394c72');
  }
}

export function drawGuide(c, s, ui, t, elements) {
  const { w, f, button, text, icon, details, sites, tile, science, canResearch, tip, showTip } = elements;
  const base = s.colonies[s.active], { phase } = base;
  const step = lesson(s, base, w, f);
  const kind = ui.kind || step.kind, b = buildings[kind];
  const chosen = tile >= 0 ? tile : ui.tile;
  const issue = ui.kind && siteError(base, w, ui.kind, chosen, s);
  const prefix = ui.pad ? 'A   ' : ui.touch || ui.pointer ? '' : 'Enter   ';
  const picking = phase === 2 && base.scanned;
  const hint = (value, y) => text(value, 395, y, 18, soft, 710, 'center');
  const middle = (value, y, size, color = white) => text(value, 971, y, size, color, 302, 'center');
  const art = (key, x, y, size) => {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    building(c, key, t);
    c.restore();
  };
  if (ui.kind && !issue) {
    const [x, y] = position(chosen, ui.cam), size = scale(ui.cam);
    if (x > 0 && x < 790 && y > 190 && y < 595) {
      c.save();
      c.globalAlpha = .74;
      art(kind, x, y, size);
      c.restore();
      const top = y - 60 * size + 4 * Math.sin(t * 4);
      shape(c, gold, x - 14, top - 14, x, top - 8, x + 14, top - 14, x, top + 6);
      c.closePath();
      c.strokeStyle = '#142546';
      c.lineWidth = 2;
      c.stroke();
    }
  }

  button(20, 20, 109, 46, { type: 'main' }, ui.pad ? 'Start  Menu' : 'Menu');
  text(phase === 1 ? 'Starhaven' : w.name, 151, 44, 29, white, 228, 'left', true);
  const intro = s.mode === 'campaign' && phase === 1 && !base.eta;
  if (!intro && s.mode === 'campaign') button(385, 20, 132, 46, { type: 'open', page: { id: 'goal' } }, 'Goal');
  text(ui.speed && !ui.map && !ui.stack.length ? `Sol ${s.sol}  ${ui.speed}×` : `Sol ${s.sol}`, 610, 44, 19, mint, 88, 'right');
  button(630, 20, 142, 46, { type: 'open', page: { id: 'command' } }, 'Colony tools');
  if (phase >= 3) {
    const resources = [
      ['alloy', 'Alloy', base.alloy], ['power', 'Power', f.power],
      ['water', 'Water', base.water], ['food', 'Food', base.food], ['oxygen', 'Air', base.oxygen],
      ...(phase >= 4 ? [['settlers', 'Settlers', `${base.people}/${f.beds}`], ['morale', 'Morale', `${f.morale}%`]] : []),
      ...(canResearch ? [['science', 'Science', `${s.science} +${science.rate}`]] : []),
    ];
    rect(c, 0, 88, 790, 76, 0, '#0b172de8');
    resources.forEach(([key, label, value], i) => {
      const width = 774 / resources.length, x = 24 + i * width;
      const ready = key === 'science' && science.ready.length;
      if (key === 'water' && phase >= 4) button(x - 17, 93, width - 2, 65, { type: 'water' }, '', false, f.water < 0);
      if (key === 'science') button(x - 17, 93, width - 2, 65, { type: 'open', page: { id: 'research' } }, '', false, ready);
      icon(c, key, x, 126);
      text(label, x + 19, 113, 15, ready ? gold : soft, width - 40);
      text(value, x + 19, 140, 21, f.risk?.good === key || value < 0 ? red : white, width - 40);
    });
    if (phase === 3) {
      const list = foundation(w);
      list.forEach((key, i) => {
        const x = 171 + i * 112, done = base.sites.includes(key);
        c.save();
        c.globalAlpha = done || key === kind ? 1 : .38;
        art(key, x, 659, .82);
        c.restore();
        if (done) text('✓', x + 30, 640, 24, mint);
        text(['Power', 'Water', 'Air', 'Food', 'Beds'][i], x, 693, 16, done ? mint : key === kind ? gold : soft, 90, 'center');
      });
    } else {
      if (!tip) hint(s.news, 631);
      const shortcut = canResearch ? `      ${ui.pad ? 'R3' : 'R'}  Research` : '';
      hint(`Each sol:  ${f.water >= 0 ? '+' : ''}${f.water} water     ${f.food >= 0 ? '+' : ''}${f.food} food     ${f.oxygen >= 0 ? '+' : ''}${f.oxygen} air${shortcut}`, 685);
    }
  }
  if (!intro && phase < 3) hint(picking ? 'The numbers mark safe landing sites.' : s.news, 646);
  rect(c, 790, 0, 362, 720, 0, '#0d1b36');
  drone(c, t);
  text(stages[phase], 903, 81, 21, mint, 220);
  for (let i = 0; i < 6; i++) rect(c, 904 + 35 * i, 106, 28, 5, 3, i < phase ? mint : '#364c70');

  const heading = ui.kind ? b.name : ui.map ? 'Inspect a site' : step.title;
  text(heading, 819, 182, 27, white, 306, 'left', true);
  const help = ui.kind ? 'Build on the gold tile, or pick another outlined spot.' : 'Select a building to upgrade or recycle it.';
  const copy = ui.map ? help : step.why;
  c.font = '650 20px "Inter Variable", sans-serif';
  const lines = [''];
  for (const word of copy.split(' ')) {
    const line = `${lines.at(-1)} ${word}`.trim();
    if (c.measureText(line).width > 302) lines.push(word);
    else lines[lines.length - 1] = line;
  }
  lines.forEach((line, i) => text(line, 819, 231 + i * 28, 20, soft, 306));
  if (picking) {
    sites.forEach((site, i) => {
      const y = 346 + i * 86;
      button(818, y, 306, 74, { type: 'land', tile: site.tile }, '', true, i === ui.row);
      text(`${i + 1}   ${site.name}`, 836, y + 23, 19);
      text(site.detail, 865, y + 50, 16, mint);
    });
  } else {
    if (kind) {
      art(kind, 971, 406, 1.42);
      middle(ui.kind && issue ? issue : details(kind, w, s, ui.kind ? chosen : undefined), 456, 18, issue ? red : mint);
      middle(`${b.cost} alloy${b.power < 0 ? `   ·   ${-b.power} power` : ''}`, 486, 17, gold);
    } else if (ui.map) {
      middle(buildings[base.sites[chosen]]?.name ?? terrain[w.land[chosen]], 407, 23, mint);
    } else if (phase < 3 || base.eta || step.action.type === 'invite') {
      rocket(c, 971, 408 + Math.sin(t * 2) * 4, 1.65, t, !!base.eta);
      middle(base.eta ? `Arrival: sol ${base.eta}` : phase === 1 ? '2 sols to reach orbit' : w.type, 483, 18, mint);
    } else {
      middle(step.action.type === 'next' ? `Sol ${s.sol}   →   ${s.sol + 1}` : `${s.credits} credits`, 416, 25, mint);
    }
    const label = ui.map ? (ui.kind ? 'Build here' : 'Inspect site') : step.label;
    button(818, 516, 306, 63, ui.map ? { type: 'site', tile: ui.tile } : step.action, prefix + label, true, false, true);
    if (ui.map) button(818, 590, 306, 48, { type: 'cancel' }, ui.pad ? 'B   Cancel' : 'Cancel');
    else if (phase >= 3) button(818, 590, 306, 48, { type: 'open', page: { id: 'catalog' } }, 'All buildings', true);
  }
  if (tip) showTip();
  if (!ui.map) button(818, 651, 306, 47, { type: 'guide', enabled: false }, 'Use full controls', true);
  if (ui.error) {
    rect(c, 20, 596, 750, 51, 12, '#261c39');
    hint(ui.error, 622);
  }
}
