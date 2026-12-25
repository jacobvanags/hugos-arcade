import { makeWorlds, worldAt, worlds, terrainAction } from './planets.js';
import { goods, buildings, construct, upgrade, recycle, industryForecast, prices, research, techs } from './industry.js';
import { initSociety, advanceSociety, syncResidents, wellBeing, scanSignal, societyAction } from './society.js';
import { initFleet, advanceFleet, fleetAction } from './fleet.js';
import { advancePhase, expeditionOrder, phaseGoal } from './phases.js';
import { dailyNeeds, essentials, firstShortfall, reserveFor } from './supplies.js';

export { worlds, terrain } from './planets.js';
export { buildings, goods, output, siteError, prices } from './industry.js';

export const modes = {
  campaign: 'Scout a planet, build life support and welcome the first pioneers.',
  sandbox: 'Start with extra resources and open borders. No required missions.',
  survival: 'Scarce supplies and frequent emergencies. Keep 12 settlers safe for 100 sols.',
  creative: 'Free construction, unlimited supplies, all tech and worlds unlocked. No disasters.',
};

function landing(mode, phase, world) {
  const sites = Array(441).fill(null);
  if (!phase) sites[24] = 'hub';
  const c = { sites, people: phase ? 0 : 4, levels: {}, discovered: false, orbital: 0, mood: 0, reputation: 0 };
  for (const g of goods) c[g] = mode === 'sandbox' ? 20 : 0;
  if (mode === 'survival') Object.assign(c, { alloy: 9, water: 5, food: 5 });
  else if (mode !== 'sandbox') Object.assign(c, { alloy: 12, water: 8, food: 8 });
  if (phase) {
    c.phase = phase;
    // 13 alloy for air, water, food and shelter. The lander powers two
    // units; even a dim rogue world can afford the remaining solar arrays.
    c.alloy = 13 + 3 * Math.ceil(3 / world.sun) + (mode === 'sandbox' ? 20 : mode === 'survival' ? 2 : 5);
    // No ore on Rime: pack enough extra parts for power and a garden.
    if (!world.ore) c.alloy += 8;
    c.oxygen = 0;
  }
  return c;
}

function replenish(state) {
  if (state.mode !== 'creative') return;
  state.credits = state.science = 9999;
  for (const c of state.colonies) if (c) for (const g of goods) c[g] = 9999;
}

export function newGame(mode = 'campaign', seed = 1) {
  const phased = mode !== 'creative';
  return restore({
    mode, seed, sol: 1, credits: mode === 'sandbox' ? 150 : mode === 'survival' ? 6 : 12,
    active: 0, phased, colonies: [landing(mode, phased ? 1 : 0, worlds[0])],
    flights: [], deliveries: 0, meteors: 0, streak: 0, won: false,
    news: phased ? 'A faint signal beyond the moon. Your pioneers are waiting back home.' : 'Creative mode · All blueprints available.',
  });
}

// Keep the original save key and all old site indices. Generated terrain is
// reconstructed from the seed; permanent landscaping is stored on the colony.
export function restore(saved) {
  const s = structuredClone(saved);
  s.mode ??= 'campaign';
  s.seed ??= 1;
  s.worlds = makeWorlds(s.seed);
  s.completed ??= [];
  s.history ??= [];
  s.safeSols ??= 0;
  s.tech ??= {};
  for (const branch of Object.keys(techs)) s.tech[branch] ??= s.mode === 'creative' ? 3 : 0;
  while (s.colonies.length < worlds.length) s.colonies.push(null);
  for (const c of s.colonies) {
    if (!c) continue;
    while (c.sites.length < 441) c.sites.push(null);
    c.levels ??= {};
    c.orbital ??= 0;
    for (const g of goods) c[g] ??= 0;
  }
  initFleet(s);
  if (s.mode === 'sandbox') s.surveyed.fill(true);
  initSociety(s);
  replenish(s);
  return s;
}

export function serialize(s) {
  const data = { ...s };
  delete data.worlds;
  return structuredClone(data);
}

export function system(state) {
  return state.worlds.map((_, i) => worldAt(state, i));
}

// Landers scavenge local resources even during a blackout. Missing deposits
// must be supplied by another colony, the orbital market or a passing meteor.
export function landerSupply(world, good) {
  return Number(good === 'food' || (good === 'water' && world.ice > 0) || (good === 'alloy' && world.ore > 0));
}

export function population(state) {
  return state.colonies.reduce((total, c) => total + (c ? c.people + c.orbital : 0), 0);
}

// Civilian districts are counted separately from the named ground crew.
// Supply the ring only after ground needs have been met.
function orbitalGrowth(c, stats) {
  const ring = c.sites.indexOf('ring');
  if (ring < 0 || !c.sites.includes('elevator') || stats.power < 0) return -Math.min(5000, c.orbital);
  const level = c.levels[ring] ?? 1;
  const target = Math.min(100000 * level, c.orbital + 2500 * level);
  const lots = Math.ceil(target / 50000);
  if (!essentials.every(g => c[g] + stats.net[g] >= lots + 2)) return -Math.min(2500, c.orbital);
  for (const g of essentials) stats.net[g] -= lots;
  return target - c.orbital;
}

export function forecast(colony, world, state) {
  const { people } = colony;
  const demand = dailyNeeds(colony, state?.mode);
  const industry = industryForecast(colony, world, state, reserveFor(colony, demand, true));
  const { net, power, beds, gardens } = industry;
  const social = wellBeing(colony, industry);
  for (const good of ['alloy', 'food', 'water']) {
    const scavenged = !colony.phase || (good === 'alloy' && colony.phase >= 3) ? landerSupply(world, good) : 0;
    net[good] += scavenged;
  }
  for (const good of essentials) net[good] -= demand[good];
  if (colony.phase < 4) {
    const status = colony.phase < 3 ? 'No surface base' : `Drone base · ${colony.oxygen} oxygen`;
    return { ...industry, ...net, morale: 0, growth: 0, orbit: 0, status, problem: power < 0 ? 'Power outage' : '', income: 0 };
  }
  const orbit = orbitalGrowth(colony, industry);
  const risk = firstShortfall(colony, net);
  const shortage = risk?.sols === 0 ? risk.good : null;
  const cramped = people > beds;
  const problem = power < 0 ? 'Power outage' : shortage ? `No ${shortage}` : cramped ? 'Overcrowded' : '';
  const morale = problem ? 25 : Math.max(0, Math.min(100, 70 + gardens * 15 + (people < beds ? 5 : 0) + social.morale + industry.morale));
  const reserves = !risk && colony.food + net.food >= 2 && colony.water + net.water >= 2 &&
    (!colony.phase || colony.oxygen + net.oxygen >= 2);
  const inbound = state?.ships?.reduce((n, ship) => n + (ship.trip?.op === 'move' &&
    state.colonies[ship.trip.to] === colony ? ship.trip.count : 0), 0) ?? 0;
  const limit = colony.phase === 4 ? Math.min(8, beds) : beds;
  const growth = problem ? -Math.min(2, people - 2) : !reserves ? 0
    : Math.min(Math.max(0, limit - people - inbound), (gardens ? 4 : 2) + social.growth);
  const status = problem || (risk ? `${risk.good} left: ${risk.sols} sol${risk.sols === 1 ? '' : 's'}`
    : people === beds ? 'All beds full' : !reserves ? 'Stock life support' : `+${growth} settlers next sol`);
  return { ...industry, ...net, morale, growth, orbit, status, problem, risk, demand,
    income: Math.floor(people / 4) + industry.income + Math.floor(colony.orbital / 10000) };
}

export function meteor(state) {
  const cycle = Math.floor(state.sol / 5);
  if (!cycle || state.sol % 5 > 1 || state.lastCatch === cycle) return null;
  const good = cycle % 2 ? 'alloy' : 'water';
  return { cycle, good, amount: 8, remaining: 2 - state.sol % 5 };
}

export function marketPrice(state, good) {
  const buy = Math.max(4, prices(state.sol, good).buy + state.marketShift);
  return { buy, sell: buy - 3 };
}

export function flightError(state, to, good) {
  const from = state.active, colony = state.colonies[from];
  if (!Number.isInteger(to) || !worlds[to] || from === to) return 'Choose another world.';
  if (!state.surveyed[to]) return 'Send an explorer from Fleet first.';
  if (colony.phase < 5) return 'Shipyards unlock in Expansion.';
  if (state.colonies[to]?.phase < 3) return 'Visit the planet and land your drones first.';
  const free = state.mode === 'creative';
  if (!free && !colony.sites.includes('port')) return 'Build a shipyard first.';
  if (!free && forecast(colony, worldAt(state), state).power < 0) return 'Restore power to the shipyard.';
  if (state.flights.some(f => f.from === from)) return 'Your ship is in flight.';
  if (!state.colonies[to]) {
    if (state.flights.some(f => f.to === to)) return 'A lander is already on its way.';
    if (free) return null;
    if (colony.people < 8) return 'Reach 8 settlers before launching.';
    if (state.credits < 20 || colony.alloy < 8) return 'Need 20 credits and 8 alloy.';
  } else {
    if (!goods.includes(good) || colony[good] < 6 || state.credits < 2) return `Need 2 credits and 6 ${good}.`;
    const reserve = reserveFor(colony, dailyNeeds(colony, state.mode))[good] ?? 0;
    if (colony[good] - 6 < reserve) return `Keep ${reserve} ${good} for residents before shipping 6.`;
  }
  return null;
}

function advance(state) {
  const reports = [], warnings = [];
  const local = system(state);
  let income = 0;
  state.colonies.forEach((c, i) => {
    if (!c) return;
    const next = forecast(c, local[i], state);
    for (const g of goods) c[g] = Math.max(0, c[g] + next[g]);
    income += next.income;
    state.science += next.science;
    c.people += next.growth;
    c.orbital += next.orbit;
    if (next.orbit < 0) warnings.push(`${local[i].name}: orbital evacuation`);
    // Apply departures on the ground before incoming passenger ships dock.
    if (next.growth < 0) syncResidents(state, c, i);
    if (next.risk && !next.problem && [5, 2].includes(next.risk.sols)) {
      warnings.push(`${local[i].name}: ${next.risk.sols - 1} more sols of ${next.risk.good}`);
    }
    if (next.problem) reports.push(`${worlds[i].name}: ${next.problem.toLowerCase()}`);
    else if (next.growth) reports.push(`${worlds[i].name}: +${next.growth} settlers`);
  });
  state.credits = Math.max(0, state.credits + income);
  state.sol++;
  state.colonies.forEach((c, i) => {
    if (!c?.phase || c.phase === 6) return;
    const notice = advancePhase(state, c, local[i], forecast(c, local[i], state));
    if (notice) reports.unshift(notice);
  });
  state.flights = state.flights.filter(f => {
    if (f.arrival > state.sol) return true;
    if (f.good) {
      state.colonies[f.to][f.good] += 6;
      state.deliveries++;
      reports.unshift(`${worlds[f.to].name} received 6 ${f.good}`);
    } else {
      state.colonies[f.to] = landing(state.mode, f.probe ? 2 : 0, local[f.to]);
      reports.unshift(f.probe ? `Probe reached ${worlds[f.to].name}. Visit via Orbit to survey.` : `Landed on ${worlds[f.to].name}! Visit via Orbit`);
    }
    return false;
  });
  reports.unshift(...advanceFleet(state, local, goods, forecast));
  reports.unshift(...advanceSociety(state, local, buildings, forecast));
  const thriving = state.colonies.slice(0, 3).every((c, i) => c && c.people >= 12 && forecast(c, local[i], state).morale >= 80);
  state.streak = thriving ? Math.min(3, state.streak + 1) : 0;
  if (!state.won && state.streak === 3) {
    state.won = true;
    reports.unshift('Home system thriving! Explore distant stars in Fleet.');
  }
  if (state.mode === 'survival' && state.safeSols < 100) {
    const safe = state.colonies.every((c, i) => !c || !forecast(c, local[i], state).problem);
    state.safeSols = safe && state.colonies[0].people >= 12 ? state.safeSols + 1 : 0;
    if (state.safeSols === 100) reports.unshift('Survival complete! 100 safe sols.');
  }
  state.history.unshift(...[...warnings, ...reports].map(text => ({ sol: state.sol, text })));
  state.history.length = Math.min(60, state.history.length);
  state.news = [...warnings, ...reports].slice(0, 3).join('   •   ') || 'All colonies stable.';
}

// Validate before spending. Invalid commands never mutate the current save.
export function act(state, action) {
  if (state.event && action.type !== 'society') return 'Resolve the emergency first.';
  const error = command(state, action);
  if (error) return error;
  replenish(state);
  return null;
}

function command(state, action) {
  const { type, kind, tile, to, good } = action;
  const from = state.active, world = worldAt(state), c = state.colonies[from];
  if (['depart', 'survey', 'land', 'invite'].includes(type)) return expeditionOrder(state, action, world, forecast(c, world, state));
  if (!from && c.phase < 3 && !c.eta && type === 'next') return phaseGoal(state, c, world, forecast(c, world, state));
  if (c.phase < 4 && !['next', 'visit', 'build', 'recycle', 'society'].includes(type)) return 'Land your pioneers first.';
  if (c.phase === 4 && ['research', 'terrain', 'fleet'].includes(type)) return 'Unlock Expansion first.';
  switch (type) {
    case 'build': return construct(c, world, kind, tile, state);
    case 'upgrade': return upgrade(c, tile, state);
    case 'recycle':
      if (c.sites[tile] === 'port' && state.flights.some(f => f.from === from)) return 'Wait for your ship to return.';
      return recycle(c, tile, state);
    case 'terrain': return terrainAction(state, action);
    case 'research': return research(state, action.branch);
    case 'society': return societyAction(state, action, system(state));
    case 'fleet': {
      const error = fleetAction(state, action, system(state), goods, forecast);
      if (!error && action.op === 'move') initSociety(state);
      return error;
    }
    case 'claim': return claim(state, action.mission);
    case 'trade': {
      if (!goods.includes(good)) return 'Choose cargo.';
      const { buy, sell } = marketPrice(state, good);
      if (action.buy ? state.credits < buy : c[good] < 5) return action.buy ? 'Not enough credits.' : `Need 5 ${good} to sell.`;
      c[good] += action.buy ? 5 : -5;
      state.credits += action.buy ? -buy : sell;
      state.news = action.buy ? `Bought 5 ${good}.` : `Sold 5 ${good}.`;
      break;
    }
    case 'launch': {
      const error = flightError(state, to, good);
      if (error) return error;
      const freight = !!state.colonies[to];
      state.credits -= freight ? 2 : 20;
      if (freight) c[good] -= 6;
      else c.alloy -= 8;
      const arrival = state.sol + 2 + worlds[to].tier;
      state.flights.push({ from, to, good: freight ? good : null, departure: state.sol, arrival, probe: !freight && state.mode !== 'creative' });
      state.news = `Ship bound for ${worlds[to].name}. Arrival: sol ${arrival}.`;
      break;
    }
    case 'visit':
      if (!state.colonies[to]) return 'No colony here yet.';
      state.active = to;
      state.news = `${worlds[to].name} • ${worlds[to].trait}`;
      break;
    case 'catch': {
      const m = meteor(state);
      if (!m || state.credits < 2) return 'Need a passing meteor and 2 credits.';
      state.credits -= 2;
      c[m.good] += m.amount;
      state.lastCatch = m.cycle;
      state.meteors++;
      state.news = `Meteor captured! +${m.amount} ${m.good}.`;
      break;
    }
    case 'scan':
      if (world.land[tile] !== '?' || c.discovered) return 'No new signal.';
      return scanSignal(state, state.worlds);
    case 'next': advance(state); break;
    default: return 'Unknown order.';
  }
  return null;
}

export const missions = [
  ['First light', 'Run a mine and a solar array on Verdant.', s => ['mine', 'solar'].every(k => s.colonies[0].sites.includes(k))],
  ['Home sweet home', 'Grow Verdant to 12 residents with a sky garden.', s => s.colonies[0].people >= 12 && s.colonies[0].sites.includes('park')],
  ['Liftoff', 'Welcome the first crew on another planet.', s => s.colonies.filter(c => c?.people).length >= 2],
  ['Supply lines', 'Deliver a shipment between colonies.', s => s.deliveries > 0],
  ['Starhaven', 'Keep 12 people at 80% morale on all 3 home worlds for 3 sols.', s => s.won],
  ['First contact', 'Decode an alien signal and negotiate a pact in the journal.', s => s.colonies.some(c => c?.discovery?.treaty)],
  ['Beyond the sun', 'Research Space and use an explorer to chart a new world.', s => s.surveyed.slice(3).some(Boolean)],
  ['Trade winds', 'Set up an automatic two-way cargo route in Fleet.', s => s.ships.some(ship => ship.route)],
  ['New skies', 'Complete all three climate stages on one world.', s => s.colonies.some(c => c?.terraform === 3)],
  ['A thousand windows', 'House 100 settlers across your colonies.', s => s.colonies.reduce((n, c) => n + (c?.people ?? 0), 0) >= 100],
  ['Harness a star', 'Build a Dyson sphere using Energy 3 and Space 3.', s => s.colonies.some(c => c?.sites.includes('dyson'))],
  ['One galaxy', 'Settle all 12 worlds.', s => s.colonies.every(c => c?.people)],
  ['One million', 'Grow orbital cities with rings, space elevators and oxygen to reach 1M people.', s => population(s) >= 1000000],
];

function claim(state, mission) {
  if (state.mode !== 'campaign' || mission !== state.completed.length || !missions[mission]?.[2](state)) return 'Complete the current mission first.';
  state.completed.push(mission);
  state.credits += 10 + mission * 5;
  state.science += 3 + mission;
  state.news = `${missions[mission][0]} complete! +${10 + mission * 5} credits and +${3 + mission} science.`;
  return null;
}

export function objective(state) {
  const c = state.colonies[state.active], w = worldAt(state);
  const f = forecast(c, w, state);
  if (c.phase < 4) return phaseGoal(state, c, w, f);
  if (f.power < 0) return w.sun < 3 ? 'Build a cliff turbine for 6 power.' : 'Restore power with a solar array.';
  if (f.risk?.good === 'water') {
    if (w.ice) return 'Low water. Build or upgrade an ice pump.';
    if (!c.sites.includes('reclaimer')) return 'Low water. Build a water reclaimer.';
    return 'Low water. Upgrade the reclaimer or add a pipeline beside it.';
  }
  if (f.risk?.good === 'food') return 'Low food. Build or upgrade a grow dome.';
  if (f.risk?.good === 'oxygen') return 'Build or upgrade an air scrubber.';
  if (f.problem) return `${f.problem}! Build a habitat.`;
  if (c.phase < 6) return phaseGoal(state, c, w, f);
  if (state.mode === 'survival') return `Survival · ${state.safeSols}/100 safe sols with 12+ on Verdant`;
  if (state.mode === 'creative') return 'Creative · Free builds and all research unlocked';
  const mission = missions[state.completed.length];
  if (state.mode === 'campaign' && mission?.[2](state)) return `Claim reward: ${mission[0]} in Missions`;
  if (state.won) return state.mode === 'campaign' && mission ? mission[1] : 'Starhaven established • Free play';
  if (state.colonies.slice(0, 3).every(Boolean)) {
    if (f.beds < 12) return 'Build a habitat for 12 settlers.';
    if (f.morale < 80) return 'Build a sky garden to boost morale.';
    return `12 people + 80% morale on each world • ${state.streak}/3 sols`;
  }
  if (w.ore && !c.sites.includes('mine')) return 'Build an alloy mine on orange ore.';
  if (!c.sites.includes('solar')) return 'Build a solar array on open ground.';
  if (f.beds < 8) return 'Build a habitat for new settlers.';
  if (w.ice && !c.sites.includes('pump')) return 'Build an ice pump on blue crystals.';
  if (!c.sites.includes('farm')) return 'Grow food in a grow dome.';
  if (state.flights.length) return 'Track your flight in Orbit.';
  if (c.people < 8) return 'Keep food and water stocked to reach 8 settlers.';
  if (!c.sites.includes('port')) return 'Build a shipyard to reach other worlds.';
  return 'Launch a colony from Orbit • 20 credits + 8 alloy';
}
