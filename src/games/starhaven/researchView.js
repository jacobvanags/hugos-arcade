import { buildings, techs } from './industry.js';
import { branches } from './discovery.js';
import { building, oval, planet, rect, rocket, sky } from './landscape.js';

const light = '#f4f8ff', soft = '#baccea', mint = '#71f5d3', gold = '#ffda82';
const paths = {
  engineering: { color: '#ffa16d', art: 'mine', names: ['Metalwork', 'Machinery', 'Robotics'], bonus: '+1 yield per mining level' },
  biology: { color: '#a3ed84', art: 'farm', names: ['Hydroponics', 'Aquaculture', 'Genetics'], bonus: '+1 food per farm level' },
  energy: { color: '#ffda82', art: 'solar', names: ['Fuel', 'Nuclear', 'Fusion'], bonus: '+1 power per solar level' },
  space: { color: '#b9abff', art: 'ship', names: ['Launch', 'Orbital trade', 'Star gates'] },
  terraform: { color: '#73daff', art: 'planet', names: ['Clear skies', 'Rain clouds', 'Biosphere'] },
};

export function technology(s, branch, level) {
  const definition = techs[branch], tier = definition.tiers[level];
  const owned = s.tech[branch] > level, locked = s.tech[branch] < level;
  const unlocks = Object.values(buildings).filter(b => b.requires?.[branch] === level + 1).map(b => {
    const also = Object.entries(b.requires).find(([key, rank]) => key !== branch && s.tech[key] < rank);
    return also ? `${b.name} + ${techs[also[0]].name} ${also[1]}` : b.name;
  });
  return { ...tier, owned, locked, unlocks, ready: !owned && !locked && s.science >= tier.cost };
}

export function scienceIcon(c, x, y) {
  c.save();
  c.lineWidth = 1.8;
  for (const rotation of [0, Math.PI / 3, -Math.PI / 3]) {
    c.beginPath();
    c.ellipse(x, y, 15, 6, rotation, 0, Math.PI * 2);
    c.strokeStyle = '#bdaaff';
    c.stroke();
  }
  oval(c, x, y, 3, 3, light);
  c.restore();
}

// Each column is an independent branch. Moving the cursor only previews;
// the purchase button always names the selected level and its exact cost.
export function researchTree(c, s, ui, t, science, { button, text }) {
  sky(c, 0, t, false);
  const page = ui.stack.at(-1);
  const branch = branches[ui.row % branches.length], level = Math.floor(ui.row / branches.length);
  const selected = technology(s, branch, level), path = paths[branch];
  const caption = (str, x, y, size, color, max) => text(str, x, y, size, color, max, 'center');
  text('Research', 45, 63, 37, light, 290, 'left', true);
  scienceIcon(c, 380, 59);
  text(`${s.science} science`, 408, 59, 23, light, 185);
  text(`+${science.rate} / sol`, 598, 59, 19, mint, 130);
  button(950, 36, 160, 48, { type: 'back' }, '‹  Back');
  const earned = science.rate ? 'Science from every colony goes into one pool.' : 'Build and power a lab to earn science each sol.';
  text(earned, 46, 112, 18, soft, 662);
  const xAt = i => 103 + i * 148;
  branches.forEach((key, i) => {
    const x = xAt(i), { art, color } = paths[key];
    c.save();
    c.translate(x, 209);
    if (art === 'planet') planet(c, 0, -19, 25, 0, true);
    else if (art === 'ship') rocket(c, 0, -14, .95, t);
    else building(c, art, t);
    c.restore();
    caption(techs[key].name, x, 250, 19, color, 135);
    rect(c, x - 2, 284, 4, 294, 2, '#35466a');
    if (s.tech[key]) rect(c, x - 2, 284, 4, Math.min(294, s.tech[key] * 115), 2, color);
  });
  // Register the same row-major grid used by the D-pad.
  for (let n = 0; n < 3; n++) {
    branches.forEach((key, i) => {
      const x = xAt(i), y = 285 + n * 115, index = n * branches.length + i;
      const tech = technology(s, key, n), current = ui.row === index;
      const color = tech.owned ? mint : tech.locked ? '#96a8c8' : tech.ready ? gold : soft;
      button(x - 67, y, 134, 88, { type: 'previewTech', index }, '', true, tech.owned);
      if (current) rect(c, x - 67, y, 134, 88, 11, '#3a4c70', paths[key].color);
      caption(paths[key].names[n], x, y + 29, 17, tech.locked ? soft : light, 120);
      caption(tech.owned ? '✓ Learned' : tech.locked ? `Locked · ${tech.cost}` : `${tech.cost} science`, x, y + 59, 15, color, 120);
    });
  }
  rect(c, 781, 135, 342, 494, 20, '#101f3d', '#32486c');
  text(`${techs[branch].name}  /  ${level + 1}`, 805, 178, 18, path.color);
  text(path.names[level], 805, 220, 26, light, 291, 'left', true);
  const benefit = path.bonus ?? (branch === 'space' ? `Explore ${s.worlds[3 * (level + 1)].system} · Faster travel`
    : ['Clear skies for +1 solar power', 'Create ice and boost water output', 'Improve soil and boost farm output'][level]);
  text(benefit, 805, 262, 17, soft, 293);
  text('Blueprints', 805, 313, 17, mint);
  selected.unlocks.forEach((name, i) => text(name, 805, 344 + i * 26, 17, light, 294));
  const missing = selected.cost - s.science;
  const status = selected.owned ? '✓ Researched' : selected.locked ? `First learn ${path.names[level - 1]}`
    : !selected.ready ? `Need ${missing} more science` : `Unlock for ${selected.cost} science`;
  if (selected.ready) {
    button(803, 532, 298, 66, { type: 'research', branch, level }, page.confirm ? `Confirm · ${selected.cost} science` : status, false, false, true);
    if (page.confirm) rect(c, 799, 528, 306, 74, 13, '#00000000', gold);
  } else {
    caption(status, 952, 557, 19, selected.owned ? mint : gold, 285);
    if (!selected.owned && !selected.locked && science.rate) {
      caption(`Ready in ${Math.ceil(missing / science.rate)} sols at this rate`, 952, 589, 16, soft, 285);
    }
  }
  const key = ui.pad ? 'A' : 'Enter';
  const hint = ui.touch || ui.pointer ? 'Select a technology to see what it unlocks.'
    : `${ui.pad ? 'D-pad' : 'Arrows'} to explore    ${key} ${page.confirm ? 'to confirm' : 'to select'}    ${ui.pad ? 'B' : 'Esc'} to go back`;
  text(ui.error || ui.note || hint, 46, 665, 18, ui.error ? gold : ui.note ? mint : soft, 1050);
}
