export const terrain = {
  '.': 'Open ground', g: 'Fertile soil', i: 'Ice seam', o: 'Ore vein', r: 'Cliffs', '?': 'Strange signal',
  s: 'Silicon', u: 'Uranium', c: 'Crystals', v: 'Lava', b: 'River', w: 'Sea', d: 'Desert', h: 'Cave',
};

// Sector zero keeps every original building and signal at its old save index.
// The other eight sectors run west to east, north to south around it.
const sectors = [1, 2, 3, 4, 0, 5, 6, 7, 8];
export function tileIndex(x, y) {
  if (x < 0 || y < 0 || x >= 21 || y >= 21) return -1;
  return sectors[Math.floor(y / 7) * 3 + Math.floor(x / 7)] * 49 + y % 7 * 7 + x % 7;
}

export function coordinates(tile) {
  const sector = sectors.indexOf(Math.floor(tile / 49));
  return [sector % 3 * 7 + tile % 7, Math.floor(sector / 3) * 7 + Math.floor(tile % 49 / 7)];
}

const systems = ['Starhaven', 'Kite Reef', 'The Twins', 'Midnight Reach'];
const planets = [
  {
    name: 'Verdant', type: 'Garden planet', sun: 5, ore: 3, ice: 4, food: 3,
    trait: 'Rich soil boosts farms',
    climate: 'Mild', gravity: 1, atmosphere: 'Breathable', dayLength: 24,
    core: ['rr..i.r', 'r.o..g.', '.g...gr', '.i....o', 'r...o..', '..g..i.', 'r?.r..r'],
    mix: '..........gggggooiirrsuch', channel: 'b',
    discovery: 'A tiny mouse planted a cheese flag!',
  },
  {
    name: 'Cinder', type: 'Volcanic planet', sun: 7, ore: 6, ice: 0, food: 2,
    trait: 'Rich ore · Reclaim water',
    climate: 'Scorching', gravity: 1.4, atmosphere: 'Sulfur haze', dayLength: 36,
    core: ['r.oo.rr', 'o...ro.', '..r...?', 'ro..o.r', '.r....o', 'o..o.r.', 'rr..o.r'],
    mix: '........ooooooddrrrssuuch', channel: 'v',
    discovery: 'A robot left a spare tower here!',
  },
  {
    name: 'Rime', type: 'Ice moon', sun: 3, ore: 0, ice: 7, food: 2,
    trait: 'Deep ice · Import alloy',
    climate: 'Polar', gravity: .4, atmosphere: 'Thin nitrogen', dayLength: 72,
    core: ['ri..r.r', 'i..i..?', '..r..ir', '.i....r', 'r...i..', 'i..r..i', 'rr.i..r'],
    mix: '..........iiiiiiirrrssucch',
    discovery: 'A frozen message: “Hello, Hugo!”',
  },
  {
    name: 'Waverly', type: 'Ocean planet', sun: 5, ore: 2, ice: 8, food: 4,
    trait: 'Small islands · Abundant water',
    climate: 'Tropical', gravity: .9, atmosphere: 'Salt mist', dayLength: 18,
    mix: '.......gggiiiiorsuch', shore: 6, channel: 'b',
    discovery: 'A fleet of rubber ducks has elected you admiral!',
  },
  {
    name: 'Sirocco', type: 'Dune planet', sun: 9, ore: 4, ice: 0, food: 2,
    trait: 'Strong sun · Reclaim water',
    climate: 'Arid', gravity: .8, atmosphere: 'Dust storms', dayLength: 31,
    mix: '......dddddddddoorrsssssuchh',
    discovery: 'The dunes sing when you slide down them.',
  },
  {
    name: 'Loft', type: 'Gas giant', sun: 6, ore: 1, ice: 5, food: 2,
    trait: 'Floating towns on a cloud sea',
    climate: 'Stormy', gravity: 1.7, atmosphere: 'Hydrogen', dayLength: 11,
    mix: '........iioorrrssucch', shore: 5,
    discovery: 'A lost balloon carries a postcard from Verdant.',
  },
  {
    name: 'Prism', type: 'Crystal moon', sun: 6, ore: 3, ice: 3, food: 2,
    trait: 'Crystal forests · Long evenings',
    climate: 'Cool', gravity: .6, atmosphere: 'Argon', dayLength: 64,
    mix: '.........ooiirrssuccccccchhh',
    discovery: 'A crystal repeats your first words backwards.',
  },
  {
    name: 'Solstice', type: 'Binary star world', sun: 10, ore: 5, ice: 2, food: 3,
    trait: 'Two suns feed solar arrays',
    climate: 'Hot', gravity: 1.2, atmosphere: 'Golden haze', dayLength: 42,
    mix: '........gggdddoooiirrssuuch', channel: 'v',
    discovery: 'Two shadows are playing tag without you.',
  },
  {
    name: 'Mallow', type: 'Marsh planet', sun: 7, ore: 2, ice: 6, food: 5,
    trait: 'Twin sunsets · Lush farmland',
    climate: 'Humid', gravity: .7, atmosphere: 'Oxygen rich', dayLength: 27,
    mix: '........gggggggioiirrssuchw', channel: 'b',
    discovery: 'The local ducks have built a tiny spaceport.',
  },
  {
    name: 'Drifter', type: 'Rogue planet', sun: 1, ore: 5, ice: 8, food: 2,
    trait: 'Dim starlight · Use turbines',
    climate: 'Frozen', gravity: 1.1, atmosphere: 'Trace helium', dayLength: 93,
    mix: '........oooiiiiirrssuuuuuchh',
    discovery: 'An old night-light is still on, all alone.',
  },
  {
    name: 'Crumb', type: 'Hollow moon', sun: 4, ore: 4, ice: 3, food: 3,
    trait: 'Low gravity · Many caves',
    climate: 'Dry', gravity: .2, atmosphere: 'Trace oxygen', dayLength: 14,
    mix: '........ggoooiirrrssuchhhhhh',
    discovery: 'The moon is cheese! The caves are bite marks.',
  },
  {
    name: 'Eventide', type: 'Black hole frontier', sun: 2, ore: 8, ice: 2, food: 2,
    trait: 'Heavy metals at the event horizon',
    climate: 'Volcanic', gravity: 2.2, atmosphere: 'Metal vapor', dayLength: 120,
    mix: '.......ooooooirrrssuuuccchh', channel: 'v',
    discovery: 'A duck from tomorrow says you did brilliantly.',
  },
];

function generate(seed, index, { core, mix, shore, channel, ...world }) {
  // Independent streams keep a world's map stable when another biome changes.
  let n = index + 1;
  for (const char of String(seed)) n = Math.imul(n, 31) + char.charCodeAt(0);
  function random(limit) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return Math.floor(n * limit / 4294967296);
  }
  const land = [];
  let stream = 2 + random(5), coast = 0;
  for (let y = 0; y < 21; y++) {
    stream = Math.max(1, Math.min(6, stream + random(3) - 1));
    coast = Math.max(-2, Math.min(2, coast + random(3) - 1));
    for (let x = 0; x < 21; x++) {
      const edge = Math.min(x, 20 - x, y, 20 - y);
      let ground = mix[random(mix.length)];
      if (shore && edge < shore + coast + random(3) - 1) ground = 'w';
      if (channel && x === stream) ground = channel;
      land[tileIndex(x, y)] = ground;
    }
  }
  if (core) land.splice(0, 49, ...core.join(''));
  else {
    // Keep the landing pad, housing and initial power sites clear even at sea.
    for (const tile of [16, 17, 18, 23, 24, 25, 30, 31, 32]) land[tile] = '.';
    land[9] = 'o';
    land[22] = world.ice ? 'i' : 's';
    land[35 + random(14)] = '?';
  }
  // A short scroll from the lander always reaches each specialist industry.
  const nearby = [[14, 10], [10, 6], [10, 14], [14, 11]];
  for (const deposit of 'such') {
    const [x, y] = nearby.splice(random(nearby.length), 1)[0];
    land[tileIndex(x, y)] = deposit;
  }
  const tier = Math.floor(index / 3);
  return { ...world, tier, system: systems[tier], land: land.join('') };
}

export function makeWorlds(seed = 1) {
  return planets.map((planet, i) => generate(seed, i, planet));
}

export const worlds = makeWorlds(1);

const stages = [
  { title: 'Clear the skies', effect: '+1 solar power', climate: 'Stable', atmosphere: 'Filtered',
    cost: { credits: 12, alloy: 8, oxygen: 4 } },
  { title: 'Seed rain clouds', effect: '+2 water · New ice', climate: 'Rainy', atmosphere: 'Water vapor',
    cost: { water: 12, fuel: 6, steel: 6 } },
  { title: 'Plant a biosphere', effect: '+2 farm food · Green dunes', climate: 'Temperate', atmosphere: 'Breathable',
    cost: { food: 20, machinery: 6, crystal: 4 } },
];

export function worldAt(state, i = state.active) {
  const base = (state.worlds ?? worlds)[i], c = state.colonies[i];
  if (!c) return base;
  const level = c.terraform ?? 0;
  if (!level) return c.land ? { ...base, land: c.land } : base;
  const stage = stages[level - 1];
  return {
    ...base, land: c.land ?? base.land, climate: stage.climate, atmosphere: stage.atmosphere,
    sun: base.sun + 1, ice: base.ice + (level >= 2 ? 2 : 0), food: base.food + (level >= 3 ? 2 : 0),
    trait: `Solar +1${level >= 2 ? ' · Water +2' : ''}${level >= 3 ? ' · Food +2' : ''}`,
  };
}

const projects = [
  { id: 'level', from: 'r', title: 'Level cliffs', tech: 1, cost: { alloy: 4 }, to: '.' },
  { id: 'prospect', from: 'h', title: 'Prospect cave', tech: 1, cost: { alloy: 3 }, to: null },
  { id: 'sow', from: '.d', title: 'Plant fertile soil', tech: 1, cost: { water: 4, food: 2 }, to: 'g' },
  { id: 'bridge', from: 'b', title: 'Bridge river', tech: 1, cost: { alloy: 5 }, to: '.' },
  { id: 'float', from: 'w', title: 'Float a platform', tech: 2, cost: { steel: 4, fuel: 2 }, to: '.' },
  { id: 'cool', from: 'v', title: 'Cool lava', tech: 2, cost: { water: 8, steel: 2 }, to: 'r' },
  { id: 'clear', from: 'iosuc', title: 'Remove deposit', tech: 2, cost: { machinery: 2 }, to: '.' },
];

function price(state, tech, cost) {
  if (state.mode === 'creative') return 'Free';
  const lock = (state.tech?.terraform ?? 0) < tech ? `Terraform ${tech} · ` : '';
  return lock + Object.entries(cost).map(([good, n]) => `${n} ${good}`).join(' · ');
}

export function terraformPanel(state, page = {}) {
  const i = state.active, c = state.colonies[i], w = worldAt(state), tile = page.tile;
  const level = c.terraform ?? 0, stage = stages[level], ground = w.land[tile];
  const rows = [];
  if (ground && !c.sites[tile]) {
    for (const p of projects) {
      if (!p.from.includes(ground)) continue;
      rows.push({
        title: `${p.title} → ${p.to ? terrain[p.to] : 'Deposit'}`, detail: price(state, p.tech, p.cost),
        action: { type: 'terrain', planet: i, project: p.id, tile },
      });
    }
  }
  if (stage) rows.push({
    title: `${level + 1}. ${stage.title}`, detail: price(state, level + 1, stage.cost),
    action: { type: 'terrain', planet: i, project: 'climate', stage: level + 1 },
  });
  rows.push(
    { title: `${w.type} · ${w.system}`, detail: `${w.climate} · ${w.atmosphere} · ${w.gravity} g · ${w.dayLength} h day`, action: null },
    { title: `Solar ${w.sun} · Ore ${w.ore} · Ice ${w.ice} · Food ${w.food}`, detail: w.trait, action: null },
    { title: ground ? `${terrain[ground]} · Site ${tile + 1}` : 'Site projects',
      detail: ground && c.sites[tile] ? 'Occupied · Select an empty site' : 'Select cliffs, caves or water on the map', action: null },
  );
  if (c.discovered) rows.push({ title: 'Signal decoded', detail: w.discovery, action: null });
  return { title: `${w.name} · Terraform ${level}/3`, subtitle: stage ? `Next climate: ${stage.effect}` : 'Biosphere complete', rows };
}

// Apply permanent changes once, skipping sites that already have buildings.
function changeClimate(c, land, stage) {
  if (stage === 1) return land;
  const next = land.split('');
  if (stage === 2) {
    let seams = 0;
    for (let i = 0; i < next.length && seams < 8; i++) {
      if (!c.sites[i] && 'rd'.includes(next[i])) {
        next[i] = 'i';
        seams++;
      }
    }
  } else {
    next.forEach((ground, i) => {
      if (!c.sites[i] && (ground === 'd' || (ground === '.' && i % 4 === 1))) next[i] = 'g';
    });
  }
  return next.join('');
}

export function terrainAction(state, action) {
  const { project, tile, stage, planet } = action, i = state.active, c = state.colonies[i];
  if (action.type !== 'terrain' || planet !== i || !c) return 'Select a project on this world.';
  const w = worldAt(state), climate = project === 'climate';
  const plan = climate ? stages[stage - 1] : projects.find(p => p.id === project);
  if (!plan) return 'Unknown terrain project.';
  if (climate) {
    if (stage !== (c.terraform ?? 0) + 1) return 'Complete climate projects in order.';
  } else {
    if (!Number.isInteger(tile) || !plan.from.includes(w.land[tile])) return 'Choose a suitable site.';
    if (c.sites[tile]) return 'That site is occupied.';
  }
  if (state.mode !== 'creative') {
    const tech = climate ? stage : plan.tech;
    if ((state.tech?.terraform ?? 0) < tech) return `Research Terraform ${tech} first.`;
    const costs = Object.entries(plan.cost);
    for (const [good, amount] of costs) {
      const available = (good === 'credits' ? state : c)[good] ?? 0;
      if (available < amount) return `Need ${amount - available} more ${good}.`;
    }
    for (const [good, amount] of costs) (good === 'credits' ? state : c)[good] -= amount;
  }
  if (climate) {
    c.terraform = stage;
    c.land = changeClimate(c, w.land, stage);
    state.news = `${w.name}: ${plan.title} complete! ${plan.effect}.`;
  } else {
    const ground = plan.to ?? 'suc'[(tile + i) % 3];
    c.land = w.land.slice(0, tile) + ground + w.land.slice(tile + 1);
    state.news = `${plan.title} complete! ${terrain[ground]} at site ${tile + 1}.`;
  }
  return null;
}
