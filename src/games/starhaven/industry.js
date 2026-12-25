import { coordinates, tileIndex } from './planets.js';
import { allowed } from './phases.js';

// Trade lots contain five units. Keep the original three price cycles first.
const market = {
  alloy: 9, water: 6, food: 6, iron: 8, steel: 14, materials: 20,
  silicon: 9, chips: 18, machinery: 30, oxygen: 8, hydrogen: 9, fuel: 16,
  uranium: 17, crystal: 24,
};
export const goods = Object.keys(market);

export function prices(sol, good) {
  const buy = market[good] + (sol + goods.indexOf(good)) % 4;
  return { buy, sell: buy - 3 };
}

function branch(name, effects) {
  return { name, tiers: effects.map((effect, i) => ({ cost: [6, 18, 36][i], effect })) };
}

export const techs = {
  engineering: branch('Engineering', [
    '+1 mineral yield · Steel, chips & rail',
    '+1 mineral yield · Machinery & materials',
    '+1 mineral yield · Robotics & arcologies',
  ]),
  biology: branch('Biology', [
    '+1 food yield · Hydroponics & clinics',
    '+1 food yield · Hospitals & aquaculture',
    '+1 food yield · Gene vault & biosphere',
  ]),
  energy: branch('Energy', [
    '+1 solar power · Electrolysis & fuel',
    '+1 solar power · Nuclear & shields',
    '+1 solar power · Fusion & Dyson sphere',
  ]),
  space: branch('Space', [
    'Orbital science & launch pads',
    'Orbital industry & space tourism',
    'Star gate & orbital ring',
  ]),
  terraform: branch('Terraform', [
    'Desalination & desert farming',
    'Atmosphere plants & lava power',
    'Climate engine & world tree',
  ]),
};

function rank(state, key) {
  return state?.tech?.[key] ?? 0;
}

export function researchPanel(state) {
  return {
    title: 'Research',
    subtitle: `${state.science ?? 0} science · Labs generate science each sol`,
    rows: Object.entries(techs).map(([branch, { name, tiers }]) => {
      const level = rank(state, branch), next = tiers[level];
      return {
        title: `${name} ${level}/${tiers.length}`,
        detail: next ? `${state.mode === 'creative' ? 'Free' : `${next.cost} science`} · ${next.effect}` : 'All tiers researched',
        action: { type: 'research', branch },
      };
    }),
  };
}

export function research(state, branch) {
  if (!Object.hasOwn(techs, branch)) return 'Choose a research branch.';
  const level = rank(state, branch), { name, tiers } = techs[branch];
  const next = tiers[level];
  if (!next) return 'Already fully researched.';
  if (state.mode !== 'creative') {
    if ((state.science ?? 0) < next.cost) return `Need ${next.cost} science.`;
    state.science -= next.cost;
  }
  state.tech ??= {};
  state.tech[branch] = level + 1;
  state.news = `${name} ${level + 1} · ${next.effect}`;
  return null;
}

function amounts(bundle) {
  return Object.entries(bundle).map(([good, n]) => `${n} ${good}`).join(' + ');
}

// parts are paid once at construction; inputs are consumed per operating level per sol.
function category(group) {
  return (name, cost, power, art, text, options = {}) => {
    const { inputs, yields } = options;
    const makes = yields ? Object.keys(yields)[0] : options.makes;
    if (inputs) text = `${amounts(inputs)} → ${text || amounts(yields)}`;
    return { name, cost, power, art, group, text, makes, ...options };
  };
}

const housing = category('Housing');
const resource = category('Resources');
const grid = category('Power');
const infrastructure = category('Infrastructure');
const service = category('Services');
const leisure = category('Entertainment');
const factory = category('Factories');
const science = category('Science');
const space = category('Space');
const wonder = category('Wonders');

export const buildings = {
  hub: housing('Lander', 0, 2, 'hub', '4 beds · Landing supplies', { beds: 4 }),
  mine: resource('Alloy mine', 4, -2, 'mine', 'Alloy from ore', { site: 'o', makes: 'alloy' }),
  solar: grid('Solar array', 3, 0, 'solar', 'Power from local sunlight'),
  pump: resource('Ice pump', 3, -1, 'pump', 'Water from ice', { site: 'i', makes: 'water' }),
  farm: resource('Grow dome', 4, -2, 'farm', 'Food · +2 on fertile soil', { makes: 'food' }),
  home: housing('Habitat', 4, -1, 'home', '8 beds for new settlers', { beds: 8 }),
  park: leisure('Sky garden', 5, -1, 'park', '+15 morale · Faster growth', { gardens: 1 }),
  port: space('Shipyard', 8, -3, 'port', 'Launch ships · Upgrades earn credits', { unique: true }),
  air: resource('Air scrubber', 2, -1, 'pump', '2 oxygen per sol', { yields: { oxygen: 2 } }),
  reclaimer: resource('Water reclaimer', 3, -1, 'pump', '2 water per sol · One per base', {
    yields: { water: 2 }, unique: true,
  }),

  cabin: housing('Crew cabin', 2, 0, 'home', '3 beds · No power needed', { beds: 3 }),
  tower: housing('Residential tower', 9, -3, 'home', '22 beds', { beds: 22, requires: { engineering: 1 } }),
  lodge: housing('Cave lodge', 6, -1, 'home', '12 beds in a cave', { site: 'h', beds: 12 }),
  arcology: housing('Arcology', 26, -6, 'home', '60 beds · +5 morale', {
    beds: 60, morale: 5, requires: { engineering: 3 }, parts: { materials: 8, machinery: 4 },
  }),

  road: infrastructure('Road', 1, 0, 'port', '+2 beds in neighboring homes'),
  rail: infrastructure('Railway', 3, -1, 'port', '+1 yield in neighboring mines', { requires: { engineering: 1 } }),
  pipeline: infrastructure('Pipeline', 2, 0, 'pump', '+1 output at nearby water sources'),
  grid: infrastructure('Power grid', 4, 0, 'solar', '+2 power per adjacent solar array'),
  depot: infrastructure('Freight depot', 8, -2, 'port', '3 credits · +2 beside rail', {
    income: 3, requires: { engineering: 1 },
  }),
  market: infrastructure('Trading post', 6, -1, 'home', '3 credits', { income: 3, inputs: { food: 1 }, stage: 2 }),
  bridge: infrastructure('River crossing', 4, 0, 'port', '1 credit · +2 nearby beds', { site: 'b', income: 1 }),

  iron: resource('Iron mine', 4, -2, 'mine', '4 iron from ore', { site: 'o', yields: { iron: 4 } }),
  silicon: resource('Silicon pit', 4, -2, 'mine', '4 silicon from sand', { site: 's', yields: { silicon: 4 } }),
  uranium: resource('Uranium mine', 8, -3, 'mine', '2 uranium', {
    site: 'u', yields: { uranium: 2 }, requires: { energy: 1 },
  }),
  crystal: resource('Crystal quarry', 8, -3, 'mine', '2 crystal', {
    site: 'c', yields: { crystal: 2 }, requires: { engineering: 1 },
  }),
  river: resource('River intake', 5, -2, 'pump', '4 fresh water', { site: 'b', yields: { water: 4 } }),
  desal: resource('Desalination plant', 7, -3, 'pump', '7 water from the sea', {
    site: 'w', yields: { water: 7 }, requires: { terraform: 1 },
  }),
  oasis: resource('Oasis farm', 6, -2, 'farm', '5 food on desert', {
    site: 'd', yields: { food: 5 }, requires: { terraform: 1 },
  }),
  hydroponics: resource('Hydroponics', 6, -2, 'farm', '', {
    inputs: { water: 1 }, yields: { food: 7 }, requires: { biology: 1 },
  }),
  fishery: resource('Aquaculture', 9, -2, 'farm', '8 food from the sea', {
    site: 'w', yields: { food: 8 }, requires: { biology: 2 },
  }),

  wind: grid('Cliff turbine', 5, 6, 'solar', '6 power on cliffs', { site: 'r' }),
  dam: grid('Hydro dam', 8, 9, 'pump', '9 power on a river', { site: 'b', requires: { energy: 1 } }),
  geothermal: grid('Geothermal tap', 10, 14, 'mine', '14 power from lava', { site: 'v', requires: { terraform: 2 } }),
  generator: grid('Fuel generator', 6, 12, 'mine', '12 power', { inputs: { fuel: 1 } }),
  reactor: grid('Nuclear reactor', 14, 30, 'solar', '30 power', {
    inputs: { uranium: 1 }, requires: { energy: 2 }, parts: { steel: 4 },
  }),
  fusion: grid('Fusion plant', 24, 50, 'solar', '50 power', {
    inputs: { hydrogen: 2 }, requires: { energy: 3 }, parts: { machinery: 4, crystal: 3 },
  }),

  clinic: service('Clinic', 5, -1, 'home', '+6 health', { health: 6, requires: { biology: 1 } }),
  hospital: service('Hospital', 10, -3, 'home', '+18 health · 1 cr upkeep', {
    health: 18, upkeep: 1, requires: { biology: 2 },
  }),
  school: service('School', 5, -1, 'home', '+6 education · 1 science', { education: 6, science: 1 }),
  university: service('University', 12, -3, 'home', '+16 education · 4 science · 1 cr upkeep', {
    education: 16, science: 4, upkeep: 1, requires: { engineering: 2 },
  }),
  police: service('Police station', 5, -1, 'home', '+8 safety', { safety: 8 }),
  fire: service('Fire station', 6, -2, 'port', '+6 safety · +3 health', { safety: 6, health: 3 }),
  shield: service('Meteor shield', 14, -4, 'solar', '+20 safety · 1 cr upkeep', {
    safety: 20, upkeep: 1, requires: { energy: 2 }, parts: { chips: 3 },
  }),
  atmosphere: service('Atmosphere plant', 12, -3, 'pump', '+12 health · +6 morale', {
    inputs: { oxygen: 2 }, health: 12, morale: 6, requires: { terraform: 2 },
  }),

  cinema: leisure('Holo cinema', 6, -2, 'home', '+8 morale · 2 credits', { morale: 8, income: 2 }),
  stadium: leisure('Low-G stadium', 12, -3, 'park', '+14 morale · +4 health', { morale: 14, health: 4 }),
  arcade: leisure('Moon arcade', 4, -1, 'home', '+5 morale · 1 credit', { morale: 5, income: 1 }),
  museum: leisure('Crystal museum', 9, -2, 'park', '+8 morale · +6 education', {
    morale: 8, education: 6, parts: { crystal: 2 },
  }),
  resort: leisure('Island resort', 12, -3, 'park', '+10 morale · 6 credits', {
    site: 'w', morale: 10, income: 6, requires: { space: 2 },
  }),

  smelter: factory('Steel mill', 7, -2, 'mine', '', {
    inputs: { iron: 2 }, yields: { steel: 2 }, requires: { engineering: 1 },
  }),
  foundry: factory('Materials foundry', 10, -3, 'mine', '', {
    inputs: { steel: 2 }, yields: { materials: 2 }, requires: { engineering: 2 }, stage: 2,
  }),
  fab: factory('Chip fab', 8, -2, 'home', '', {
    inputs: { silicon: 2 }, yields: { chips: 2 }, requires: { engineering: 1 },
  }),
  assembly: factory('Machine works', 10, -3, 'port', '', {
    inputs: { chips: 2 }, yields: { machinery: 1 }, requires: { engineering: 2 }, stage: 2,
  }),
  electrolyzer: factory('Electrolyzer', 6, -2, 'pump', '', {
    inputs: { water: 2 }, yields: { oxygen: 1, hydrogen: 2 }, requires: { energy: 1 },
  }),
  refinery: factory('Fuel refinery', 7, -2, 'mine', '', {
    inputs: { hydrogen: 2 }, yields: { fuel: 2 }, requires: { energy: 1 }, stage: 2,
  }),
  recycler: factory('Alloy recycler', 8, -2, 'mine', '', {
    inputs: { iron: 2 }, yields: { alloy: 3 }, requires: { engineering: 1 },
  }),
  robotics: factory('Robotics plant', 16, -4, 'port', '12 credits', {
    inputs: { machinery: 1, materials: 1 }, income: 12, requires: { engineering: 3 }, stage: 3,
  }),

  lab: science('Research lab', 5, -2, 'home', '2 science · +1 beside school', { science: 2 }),
  observatory: science('Observatory', 8, -2, 'solar', '4 science on cliffs', {
    site: 'r', science: 4, requires: { space: 1 },
  }),
  quantum: science('Quantum lab', 14, -4, 'solar', '12 science', {
    inputs: { crystal: 1, chips: 1 }, science: 12, requires: { engineering: 2 }, stage: 2,
  }),
  vault: science('Gene vault', 16, -3, 'farm', '8 science · +12 health', {
    inputs: { food: 2 }, science: 8, health: 12, requires: { biology: 3 }, stage: 2,
  }),

  launchpad: space('Launch pad', 10, -2, 'port', '7 credits', {
    inputs: { fuel: 1 }, income: 7, requires: { space: 1 }, stage: 3,
  }),
  orbital: space('Orbital factory', 18, -4, 'port', '', {
    inputs: { fuel: 1, crystal: 1 }, yields: { machinery: 3 }, requires: { space: 2 }, stage: 3,
  }),
  elevator: space('Space elevator', 36, -8, 'port', 'Access orbital cities · 8 credits', {
    income: 8, requires: { space: 2, engineering: 2 }, parts: { steel: 12, machinery: 4 },
  }),
  gate: space('Star gate', 28, -6, 'port', '20 credits', {
    inputs: { crystal: 2 }, income: 20, parts: { machinery: 6 }, requires: { space: 3 },
  }),

  biosphere: wonder('Biosphere', 32, -6, 'farm', '20 food · +20 health', {
    unique: true, yields: { food: 20 }, health: 20, requires: { biology: 3 }, parts: { materials: 10 },
  }),
  climate: wonder('Climate engine', 40, -8, 'pump', '24 water · +15 morale', {
    unique: true, yields: { water: 24 }, morale: 15, requires: { terraform: 3 }, parts: { machinery: 8 },
  }),
  tree: wonder('World tree', 45, -4, 'park', '+25 health · +25 morale', {
    unique: true, health: 25, morale: 25, site: 'g', requires: { terraform: 3 }, parts: { oxygen: 15 },
  }),
  ring: wonder('Orbital ring', 60, -12, 'port', '100 beds · 20 credits', {
    unique: true, beds: 100, income: 20, requires: { space: 3 }, parts: { materials: 20, machinery: 10 },
  }),
  sun: wonder('Artificial sun', 55, 90, 'solar', '90 power · +10 morale', {
    unique: true, morale: 10, requires: { energy: 3 }, parts: { uranium: 10, machinery: 5 },
  }),
  dyson: wonder('Dyson sphere', 100, 200, 'solar', '200 power · 10 science', {
    unique: true, science: 10, requires: { energy: 3, space: 3 }, parts: { materials: 30, machinery: 20, crystal: 15 },
  }),
};

export function output(world, kind, tile) {
  if (kind === 'solar') return world.sun;
  if (kind === 'mine') return world.ore;
  if (kind === 'pump') return world.ice;
  if (kind === 'farm') return world.food + (world.land[tile] === 'g' ? 2 : 0);
  const b = buildings[kind];
  return b?.yields?.[b.makes] ?? (b?.power > 0 && kind !== 'hub' ? b.power : 0);
}

const terrain = {
  o: 'an ore vein', i: 'an ice seam', s: 'a silicon deposit', u: 'a uranium deposit',
  c: 'a crystal deposit', b: 'a river', w: 'the sea', d: 'desert', v: 'lava',
  r: 'a cliff', h: 'a cave', g: 'fertile soil',
};
const maxLevel = 3;

function buildCost(b) {
  return { alloy: b.cost, ...b.parts };
}

export function upgradeCost(b, level) {
  return { alloy: Math.ceil(b.cost * level / 2) };
}

function missing(c, cost) {
  for (const [good, n] of Object.entries(cost)) {
    if ((c[good] ?? 0) < n) return `Need ${n - (c[good] ?? 0)} more ${good}.`;
  }
  return null;
}

function spend(c, cost) {
  for (const [good, n] of Object.entries(cost)) c[good] -= n;
}

export function blueprintInfo(state, kind) {
  const b = buildings[kind];
  if (!b?.cost) return 'Lander only';
  if (state?.mode === 'creative') return 'Free · Creative';
  const requirements = Object.entries(b.requires ?? {}).map(([key, level]) => `${techs[key].name} ${level}`);
  return [amounts(buildCost(b)), ...requirements].join(' · ');
}

export function siteError(c, w, kind, tile, state) {
  const b = buildings[kind];
  if (!b?.cost || !Number.isInteger(tile) || tile < 0 || tile >= c.sites.length || !w.land[tile]) {
    return 'Choose a building and a site.';
  }
  if (!allowed(c, w, kind, b)) return 'Complete the current colony phase first.';
  if (c.sites[tile]) return 'That site is occupied.';
  const ground = w.land[tile];
  if (b.site && ground !== b.site) return `Choose ${terrain[b.site]}.`;
  if (!b.site && !'.gd'.includes(ground)) return 'Build on open ground, fertile soil or desert.';
  if (b.unique && c.sites.includes(kind)) return `One ${b.name.toLowerCase()} per colony.`;
  if (state?.mode === 'creative') return null;
  for (const [key, level] of Object.entries(b.requires ?? {})) {
    if (rank(state, key) < level) return `Research ${techs[key].name} ${level} first.`;
  }
  return missing(c, buildCost(b));
}

export function construct(c, w, kind, tile, state) {
  const error = siteError(c, w, kind, tile, state);
  if (error) return error;
  const b = buildings[kind];
  if (state.mode !== 'creative') spend(c, buildCost(b));
  c.sites[tile] = kind;
  state.news = `${b.name} built.`;
  return null;
}

export function upgradeInfo(c, tile, state) {
  const b = buildings[c.sites[tile]], level = c.levels?.[tile] ?? 1;
  if (!b?.cost) return 'Select a building to upgrade.';
  if (level >= maxLevel) return 'Max level';
  return `Lv ${level + 1} · ${state.mode === 'creative' ? 'Free' : amounts(upgradeCost(b, level))}`;
}

export function upgrade(c, tile, state) {
  const b = buildings[c.sites[tile]], level = c.levels?.[tile] ?? 1;
  if (!Number.isInteger(tile) || !b?.cost) return 'Select a building to upgrade.';
  if (c.phase < 4) return 'Upgrades unlock when the pioneers arrive.';
  if (level >= maxLevel) return 'Max level';
  if (state.mode !== 'creative') {
    const cost = upgradeCost(b, level), error = missing(c, cost);
    if (error) return error;
    spend(c, cost);
  }
  c.levels ??= {};
  c.levels[tile] = level + 1;
  state.news = `${b.name} upgraded to level ${level + 1}.`;
  return null;
}

export function recycle(c, tile, state) {
  const b = buildings[c.sites[tile]];
  if (!Number.isInteger(tile) || !b?.cost) return 'Select a building to recycle.';
  if (state.mode !== 'creative') {
    const refund = buildCost(b);
    for (let i = 1; i < (c.levels?.[tile] ?? 1); i++) refund.alloy += upgradeCost(b, i).alloy;
    for (const [good, n] of Object.entries(refund)) c[good] = (c[good] ?? 0) + n;
  }
  c.sites[tile] = null;
  if (c.levels) delete c.levels[tile];
  state.news = `${b.name} recycled.`;
  return null;
}

// Sector boundaries are storage details, not barriers to a road or pipeline.
export function neighbors(tile) {
  const [x, y] = coordinates(tile);
  return [tileIndex(x - 1, y), tileIndex(x, y - 1), tileIndex(x + 1, y), tileIndex(x, y + 1)]
    .filter(i => i >= 0);
}

function nearby(c, tile, ...kinds) {
  return neighbors(tile).reduce((n, i) => n + (kinds.includes(c.sites[i]) ? c.levels?.[i] ?? 1 : 0), 0);
}

export function waterSites(c) {
  return c.sites.flatMap((kind, tile) => buildings[kind]?.makes === 'water' ? [tile] : []);
}

export function pipeSites(c, w, source) {
  return neighbors(source).filter(i => !c.sites[i] && '.gd'.includes(w.land[i]));
}

export function waterOutput(c, w, tile) {
  return (output(w, c.sites[tile], tile) + nearby(c, tile, 'pipeline')) * (c.levels[tile] ?? 1);
}

function yieldBonus(c, kind, tile, state) {
  const { makes, site } = buildings[kind];
  if (makes === 'food') return rank(state, 'biology');
  if (makes === 'water') return nearby(c, tile, 'pipeline');
  if (site && 'osuc'.includes(site)) return rank(state, 'engineering') + nearby(c, tile, 'rail');
  return 0;
}

export function industryForecast(c, w, state, protectedStock = {}) {
  const net = Object.fromEntries(goods.map(g => [g, 0]));
  const result = {
    power: 0, beds: 0, gardens: 0, net, science: 0, income: 0, morale: 0,
    health: 0, education: 0, safety: 0, jobs: 0,
  };
  // Reserve complete batches, never partial recipes. Within a stage the
  // lower tile gets first claim, even if two factories share an input.
  function reserve(inputs, level) {
    if (!inputs) return level;
    const recipe = Object.entries(inputs);
    let runs = level;
    for (const [good, n] of recipe) {
      const stock = (c[good] ?? 0) + net[good];
      const available = Math.max(0, stock - (protectedStock[good] ?? 0));
      runs = Math.min(runs, Math.floor(available / n));
      if (stock >= n && available < n) result.reserved = good;
    }
    for (const [good, n] of recipe) net[good] -= n * runs;
    return runs;
  }

  // Fueled generators start on stored fuel only. Every connected consumer
  // draws its rated load. No fuel or materials are spent on a failed start.
  const stages = [[], [], [], []];
  c.sites.forEach((kind, tile) => {
    if (!kind) return;
    const b = buildings[kind], level = c.levels?.[tile] ?? 1;
    const power = kind === 'solar' ? w.sun + rank(state, 'energy')
      : kind === 'grid' ? 2 * nearby(c, tile, 'solar') : b.power;
    const online = power > 0 ? reserve(b.inputs, level) : level;
    result.power += power * online;
    result.income -= (b.upkeep ?? 0) * level;
    if (b.beds && !(kind === 'hub' && c.phase)) {
      const extra = b.group === 'Housing' && kind !== 'hub' ? 2 * nearby(c, tile, 'road', 'bridge') : 0;
      result.beds += (b.beds + extra) * level;
    }
    result.gardens += (b.gardens ?? 0) * level;
    const stage = b.stage ?? (b.inputs ? 1 : 0);
    stages[stage].push({ kind, tile, b, online });
  });
  if (result.power < 0) {
    for (const good of goods) net[good] = 0;
    return result;
  }

  // Raw extraction → refining → assembly → finished-goods customers.
  for (const stage of stages) {
    for (const { kind, tile, b, online } of stage) {
      const runs = b.power > 0 ? online : reserve(b.inputs, online);
      if (!runs) continue;
      if (b.makes) {
        net[b.makes] += (output(w, kind, tile) + yieldBonus(c, kind, tile, state)) * runs;
        for (const [good, n] of Object.entries(b.yields ?? {})) {
          if (good !== b.makes) net[good] += n * runs;
        }
      }
      for (const stat of ['science', 'income', 'morale', 'health', 'education', 'safety']) {
        result[stat] += (b[stat] ?? 0) * runs;
      }
      if (kind === 'lab') result.science += nearby(c, tile, 'school') * runs;
      if (kind === 'depot') result.income += 2 * nearby(c, tile, 'rail') * runs;
      if (kind === 'port') result.income += runs - 1;
      if (kind !== 'hub' && b.group !== 'Housing') result.jobs += (b.group === 'Factories' ? 4 : 2) * runs;
    }
  }
  return result;
}
