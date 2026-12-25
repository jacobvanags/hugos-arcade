import { dailyNeeds, reserveFor } from './supplies.js';

const hulls = {
  cargo:     { name: 'Atlas', cargo: 24, seats: 0, alloy: 14, credits: 24, role: 'Heavy freight' },
  passenger: { name: 'Lark', cargo: 10, seats: 8, alloy: 12, credits: 22, role: 'Passenger liner' },
  explorer:  { name: 'Nova', cargo: 8, seats: 0, alloy: 10, credits: 20, role: 'Fast survey ship' },
  mining:    { name: 'Forge', cargo: 16, seats: 0, alloy: 16, credits: 26, role: 'Asteroid miner' },
};

const modules = {
  hold: 'Cargo racks · +10 cargo',
  cabin: 'Habitat pod · +4 seats',
  scanner: 'Survey array · chart new worlds',
  drill: 'Rock drill · mine asteroids',
  drive: 'Ion drive · 1 sol faster',
  recycler: 'Fuel recycler · save 1 fuel per trip',
  armor: 'Armor plating · halve wear',
};

const belts = {
  inner: { name: 'Iron belt', goods: ['iron', 'silicon'], risk: 0 },
  outer: { name: 'Crystal belt', goods: ['crystal', 'uranium'], risk: 1 },
};

export function initFleet(state) {
  state.ships ??= [];
  state.fleetReports ??= [];
  state.deliveries ??= 0;
  state.tech ??= {};
  state.tech.space ??= 0;
  state.surveyed ??= [];
  for (let i = 0; i < Math.max(12, state.colonies.length); i++) {
    if (i < 3 || state.colonies[i] || state.mode === 'creative') state.surveyed[i] = true;
    else state.surveyed[i] ??= false;
  }
}

function stats({ hull, mods, level = 1 }) {
  const base = hulls[hull], seats = base.seats + (mods.includes('cabin') ? 4 : 0);
  return {
    cargo: base.cargo + (mods.includes('hold') ? 10 : 0) + 4 * (level - 1),
    seats: seats && seats + 2 * (level - 1),
    survey: hull === 'explorer' || mods.includes('scanner'),
    mining: hull === 'mining' || mods.includes('drill'),
    speed: Number(hull === 'explorer') + Number(mods.includes('drive')) + Number(level === 3),
  };
}

function options(hull, mods) {
  return Object.keys(modules).filter(m => !mods.includes(m)
    && !(m === 'scanner' && hull === 'explorer') && !(m === 'drill' && hull === 'mining'));
}

function validDesign({ hull, mods }) {
  return typeof hull === 'string' && Object.hasOwn(hulls, hull) && Array.isArray(mods)
    && mods.length <= 2 && new Set(mods).size === mods.length
    && [...mods].every(m => options(hull, []).includes(m));
}

function buildCost({ hull, mods }) {
  return { credits: hulls[hull].credits + 5 * mods.length, alloy: hulls[hull].alloy + 3 * mods.length };
}

function serviceCost(ship, op) {
  if (op === 'repair') return { alloy: Math.ceil((100 - ship.health) / 10) };
  return ship.level === 1 ? { credits: 16, steel: 4 } : { credits: 30, steel: 8, chips: 4 };
}

function describe(items) {
  return Object.entries(items).map(([good, n]) => `${n} ${good}`).join(' + ');
}

function pay(state, colony, cost) {
  if (state.mode === 'creative') return null;
  const stock = g => g === 'credits' ? state : colony;
  if (Object.entries(cost).some(([g, n]) => (stock(g)[g] ?? 0) < n)) return `Need ${describe(cost)}.`;
  for (const [g, n] of Object.entries(cost)) stock(g)[g] -= n;
  return null;
}

function portError(state, home, worlds, forecast) {
  const colony = state.colonies[home];
  if (!colony || !worlds[home]) return 'Select a colony.';
  if (state.mode === 'creative') return null;
  if (!colony.sites.includes('port')) return `Build a shipyard on ${worlds[home].name}.`;
  if (forecast(colony, worlds[home], state).power < 0) return `Restore power on ${worlds[home].name}.`;
  return null;
}

// Mining and survey orders include the return in their duration. Transfers dock
// at the destination, where a repeating route must pay for its next leg.
function plan(state, ship, worlds, to, belt) {
  const from = worlds[ship.home], dest = worlds[to];
  const tech = state.mode === 'creative' ? 3 : state.tech.space;
  const tier = Math.max(from.tier ?? 0, dest?.tier ?? 0);
  const distance = belt ? 1 + belt.risk * 2 : tier * 2 + Number(from.system !== dest.system);
  return {
    locked: tier > tech && !belt ? `Research Space ${tier} first.` : null,
    sols: Math.max(1, 3 + distance - tech - stats(ship).speed),
    fuel: state.mode === 'creative' ? 0 : 2 + Math.ceil(distance / 2) - Number(ship.mods.includes('recycler')),
    wear: Math.ceil((belt ? 16 + belt.risk * 8 : 8 + tier * 2) / (ship.mods.includes('armor') ? 2 : 1)),
  };
}

function haul(ship, belt) {
  const amount = Math.min(stats(ship).cargo, (ship.hull === 'mining' ? 16 : 8) + (ship.level - 1) * 4);
  const total = belt.risk ? Math.floor(amount / 2) : amount;
  return { [belt.goods[0]]: Math.ceil(total * 0.75), [belt.goods[1]]: Math.floor(total / 4) };
}

function surveying(state, to) {
  return state.ships.some(s => s.trip?.op === 'survey' && s.trip.to === to);
}

function depart(state, ship, order, worlds, goods, forecast) {
  const { op, to, good, count } = order;
  const error = portError(state, ship.home, worlds, forecast);
  if (error) return error;
  if (!Number.isInteger(to) || to === ship.home) return 'Choose another world.';
  const colony = state.colonies[ship.home], dest = state.colonies[to], capacity = stats(ship);
  let belt;
  if (op === 'mine') {
    if (!capacity.mining || to !== -1 || typeof order.belt !== 'string'
      || !Object.hasOwn(belts, order.belt)) return 'Choose a mining ship and belt.';
    belt = belts[order.belt];
  } else {
    if (!worlds[to]) return 'Choose another world.';
    if (op === 'survey') {
      if (!capacity.survey) return 'Fit a survey array first.';
      if (state.surveyed[to] || dest) return 'This world is already charted.';
      if (surveying(state, to)) return 'Survey already in progress.';
    } else if (!dest || dest.phase < 4) return 'Choose a world where the pioneers have landed.';
  }
  const { locked, sols, fuel, wear } = plan(state, ship, worlds, to, belt);
  if (locked) return locked;
  if (ship.health < wear) return `Repair ${ship.name} before launch.`;
  if ((colony.fuel ?? 0) < fuel) return `Need ${fuel} fuel on ${worlds[ship.home].name}.`;

  const trip = { op, to, departure: state.sol, arrival: state.sol + sols };
  if (op === 'freight') {
    if (!goods.includes(good)) return 'Choose cargo.';
    // Reserve propulsion fuel first, even when hauling fuel as cargo.
    const reserve = reserveFor(colony, dailyNeeds(colony, state.mode))[good] ?? 0;
    const stock = Math.floor(colony[good] ?? 0) - (good === 'fuel' ? fuel : reserve);
    if (stock <= 0) return `Waiting for ${good} on ${worlds[ship.home].name}.${reserve ? ` Keeping ${reserve} for residents.` : ''}`;
    trip.good = good;
    trip.count = Math.min(capacity.cargo, stock);
    colony[good] -= trip.count;
  } else if (op === 'move') {
    if (!Number.isInteger(count) || count < 1 || count > capacity.seats) return 'Choose a valid passenger count.';
    if (colony.people - count < 2) return 'Leave at least 2 settlers behind.';
    const incoming = state.ships.reduce((n, s) => n +
      (s.trip?.op === 'move' && s.trip.to === to ? s.trip.count : 0), 0);
    if (dest.people + incoming + count > forecast(dest, worlds[to], state).beds) return 'Not enough free beds.';
    trip.count = count;
    colony.people -= count;
    if (colony.residents) trip.passengers = colony.residents.splice(colony.people);
  } else if (belt) trip.haul = haul(ship, belt);

  if (fuel) colony.fuel -= fuel;
  ship.health -= wear;
  ship.trip = trip;
  return null;
}

function nextLeg(ship, route) {
  return ship.home === route.from
    ? { op: 'freight', to: route.to, good: route.good }
    : { op: 'freight', to: route.from, good: route.returnGood };
}

export function fleetAction(state, action, worlds, goods, forecast) {
  if (action?.type !== 'fleet') return 'Unknown fleet order.';
  const { op, home, hull, mods } = action;
  if (!Number.isInteger(home) || !worlds[home] || !state.colonies[home]) return 'Select a colony.';
  if (op === 'build') {
    if (home !== state.active || !validDesign(action)) return 'Choose a valid design at your current colony.';
    const error = portError(state, home, worlds, forecast) || pay(state, state.colonies[home], buildCost(action));
    if (error) return error;
    const id = state.ships.length + 1, name = `${hulls[hull].name} ${id}`;
    state.ships.push({ id, name, hull, mods: [...mods], home, health: 100, level: 1, trip: null, route: null });
    state.news = `${name} built on ${worlds[home].name}.`;
    return null;
  }

  const ship = state.ships.find(s => s.id === action.ship);
  if (!ship || ship.home !== home) return 'Reopen the ship to refresh its location.';
  if (op === 'stop') {
    if (!ship.route) return 'No repeating route to stop.';
    ship.route = null;
    state.news = `${ship.name}: route canceled.${ship.trip ? ' Current cargo will arrive.' : ''}`;
    return null;
  }
  if (ship.trip) return 'Wait for the ship to dock.';
  if (op === 'repair' || op === 'upgrade') {
    if (op === 'repair' && ship.health === 100) return 'Hull already at full health.';
    if (op === 'upgrade' && ship.level >= 3) return 'Ship fully upgraded.';
    const error = portError(state, home, worlds, forecast) || pay(state, state.colonies[home], serviceCost(ship, op));
    if (error) return error;
    if (op === 'repair') ship.health = 100;
    else ship.level++;
    state.news = `${ship.name}: ${op === 'repair' ? 'hull repaired' : `upgraded to Mk ${ship.level}`}.`;
    return null;
  }
  if (ship.route) return 'Stop the current route first.';
  if (!['freight', 'route', 'move', 'survey', 'mine'].includes(op)) return 'Unknown fleet order.';
  let route = null;
  if (op === 'route') {
    const { to, good, returnGood } = action;
    if (!goods.includes(returnGood) || good === returnGood) return 'Select a different return cargo.';
    route = { from: home, to, good, returnGood };
  }
  const error = depart(state, ship, route ? nextLeg(ship, route) : action, worlds, goods, forecast);
  if (error) return error;
  ship.route = route;
  state.news = `${ship.name} launched. Arrival: sol ${ship.trip.arrival}.`;
  return null;
}

function arrive(state, ship, worlds) {
  const { op, to, count, good, haul, passengers } = ship.trip;
  ship.trip = null;
  if (op === 'mine') {
    const colony = state.colonies[ship.home];
    for (const [g, n] of Object.entries(haul)) colony[g] = (colony[g] ?? 0) + n;
    return `Mined ${describe(haul)}`;
  }
  const name = worlds[to].name;
  if (op === 'survey') {
    state.surveyed[to] = true;
    return `${name} charted! Launch a lander from your shipyard`;
  }
  const dest = state.colonies[to];
  ship.home = to;
  if (op === 'move') {
    dest.people += count;
    if (passengers && dest.residents) {
      for (const p of passengers) {
        p.arrived = state.sol;
        dest.residents.push(p);
      }
    }
    return `${count} settlers moved to ${name}`;
  }
  dest[good] = (dest[good] ?? 0) + count;
  state.deliveries++;
  return `${name} received ${count} ${good}`;
}

export function advanceFleet(state, worlds, goods, forecast) {
  const reports = [];
  // Settle all arrivals first so another ship's delivery can supply a return leg.
  for (const ship of state.ships) {
    if (ship.trip && ship.trip.arrival <= state.sol) reports.push(`${ship.name}: ${arrive(state, ship, worlds)}`);
  }
  for (const ship of state.ships) {
    if (!ship.route || ship.trip) continue;
    const error = depart(state, ship, nextLeg(ship, ship.route), worlds, goods, forecast);
    if (error && error !== ship.route.wait) reports.push(`${ship.name}: ${error}`);
    ship.route.wait = error;
  }
  state.fleetReports.unshift(...reports.map(text => ({ sol: state.sol, text })));
  state.fleetReports.length = Math.min(30, state.fleetReports.length);
  return reports;
}

const clip = (text, n) => text.length > n ? `${text.slice(0, n - 1)}…` : text;
const row = (title, detail, action = null) => ({ title: clip(title, 40), detail: clip(detail, 78), action });
const panel = (title, subtitle, rows) => ({ title: clip(title, 40), subtitle: clip(subtitle, 78), rows });
const open = (view, fields) => ({ type: 'open', page: { id: 'fleet', view, ...fields } });
const order = (op, fields) => ({ type: 'fleet', op, ...fields });
const price = (state, cost) => state.mode === 'creative' ? 'Free' : describe(cost);
const specs = ship => `${stats(ship).cargo} cargo · ${stats(ship).seats} seats`;
const journey = p => p.locked || `${p.sols} sol${p.sols === 1 ? '' : 's'} · ${p.fuel} fuel · ${p.wear}% wear`;

function designPanel(state, page, worlds) {
  const { home, hull, mods } = page;
  if (page.view === 'hulls') {
    return panel('Design a ship', `${worlds[home].name} · Choose a hull, then up to two modules`,
      Object.entries(hulls).map(([key, h]) => row(`${h.name} · ${h.role}`,
        `${h.cargo} cargo · ${h.seats} seats · ${price(state, buildCost({ hull: key, mods: [] }))}`,
        open('design', { home, hull: key, mods: [] }))));
  }
  const design = { home, hull, mods }, name = hulls[hull].name;
  const rows = [row(`Build ${name}`, `${specs(design)} · ${price(state, buildCost(design))}`,
    order('build', { ...design, back: true }))];
  if (mods.length < 2) {
    for (const m of options(hull, mods)) {
      rows.push(row(modules[m], price(state, { credits: 5, alloy: 3 }),
        open('design', { home, hull, mods: [...mods, m] })));
    }
  }
  return panel(`${name} · ${mods.length}/2 modules`, mods.map(m => modules[m].split(' · ')[0]).join(' + ')
    || 'Build the base hull or fit a module', rows);
}

function status(ship, worlds) {
  const t = ship.trip;
  if (!t) return ship.route?.wait || `Docked at ${worlds[ship.home].name} · ${specs(ship)}`;
  const target = worlds[t.to]?.name ?? 'Asteroids';
  const load = t.good ? `${t.count} ${t.good}` : t.op === 'move' ? `${t.count} passengers` : t.op;
  return `${load} → ${target} · Sol ${t.arrival}${ship.route ? ' · Repeat' : ''}`;
}

function shipPanel(state, ship, worlds) {
  const { home, id, route, trip, level, health } = ship;
  const fields = { home, ship: id }, rows = [], cap = stats(ship);
  if (route) rows.push(row('Stop repeating route', `${route.good} ↔ ${route.returnGood} · Finish any current delivery`,
    order('stop', fields)));
  if (!trip && !route) {
    rows.push(row('Send freight', `Move up to ${cap.cargo} goods and dock there`, open('freight', fields)),
      row('Set repeating route', 'Swap two goods · Both colonies need fuel and powered shipyards', open('route', fields)));
    if (cap.seats) rows.push(row('Move settlers', `Up to ${cap.seats} passengers · Leave at least 2 behind`, open('move', fields)));
    if (cap.survey) rows.push(row('Survey worlds', 'Chart a world to unlock lander launches at your shipyard', open('survey', fields)));
    if (cap.mining) rows.push(row('Mine asteroids', 'Bring a haul back to this colony', open('mine', fields)));
  }
  if (!trip) {
    if (health < 100) rows.push(row('Repair hull', `Restore to 100% · ${price(state, serviceCost(ship, 'repair'))}`, order('repair', fields)));
    if (level < 3) rows.push(row(`Upgrade to Mk ${level + 1}`,
      `+4 cargo${cap.seats ? ' · +2 seats' : ''}${level === 2 ? ' · Faster' : ''} · ${price(state, serviceCost(ship, 'upgrade'))}`,
      order('upgrade', fields)));
  }
  rows.push(row(`${hulls[ship.hull].role} · ${specs(ship)}`,
    `${worlds[home].name}: ${state.colonies[home].fuel ?? 0} fuel · ${ship.mods.map(m => modules[m].split(' · ')[0]).join(' + ') || 'Base hull'}`));
  return panel(`${ship.name} · Mk ${level} · ${health}% hull`, status(ship, worlds), rows);
}

function missionPanel(state, page, ship, worlds, goods) {
  const { view, to, good } = page, home = ship.home, fields = { home, ship: ship.id };
  const colony = state.colonies[home], cap = stats(ship);
  const subtitle = `${worlds[home].name} · ${colony.fuel ?? 0} fuel · ${ship.health}% hull`;
  if (view === 'mine') {
    return panel('Mine asteroids', subtitle, Object.entries(belts).map(([key, belt]) =>
      row(belt.name, `${describe(haul(ship, belt))} · ${journey(plan(state, ship, worlds, -1, belt))}`,
        order('mine', { ...fields, to: -1, belt: key, back: true }))));
  }
  if (view === 'survey') {
    const rows = [];
    worlds.forEach((w, i) => {
      if (state.surveyed[i]) return;
      rows.push(row(`${w.system} · Signal ${i + 1}`, surveying(state, i) ? 'Survey in progress'
        : `Space ${w.tier} · ${journey(plan(state, ship, worlds, i))}`,
      order('survey', { ...fields, to: i, back: true })));
    });
    return panel('Survey worlds', rows.length ? subtitle : 'All worlds charted! Launch landers from your shipyard.', rows);
  }
  if (!Number.isInteger(to) || !worlds[to] || !state.colonies[to] || to === home) {
    const rows = [];
    worlds.forEach((w, i) => {
      const dest = state.colonies[i];
      if (!dest || dest.phase < 4 || i === home) return;
      rows.push(row(w.name, `${journey(plan(state, ship, worlds, i))}${dest.sites.includes('port') ? '' : ' · No shipyard for return'}`,
        open(view, { ...fields, to: i })));
    });
    return panel('Choose destination', rows.length ? subtitle : 'Launch a lander to settle another world first.', rows);
  }
  const dest = worlds[to].name, leg = plan(state, ship, worlds, to);
  if (view === 'move') {
    const available = Math.max(0, Math.min(cap.seats, colony.people - 2));
    return panel(`Move to ${dest}`, available ? journey(leg) : 'Leave at least 2 settlers behind.',
      Array.from({ length: available }, (_, i) => row(`Move ${i + 1} settler${i ? 's' : ''}`,
        `${colony.people - i - 1} remain · Requires free beds at destination`,
        order('move', { ...fields, to, count: i + 1, back: true }))));
  }
  const returning = view === 'route' && goods.includes(good);
  const source = returning ? state.colonies[to] : colony;
  return panel(returning ? `Bring back from ${dest}` : `Send to ${dest}`,
    returning ? `Outbound: ${good} · Repeat up to ${cap.cargo} each way` : `Up to ${cap.cargo} per load · ${journey(leg)}`,
    goods.filter(g => !returning || g !== good).map(g => {
      const load = Math.max(0, Math.min(cap.cargo, (source[g] ?? 0) - (g === 'fuel' ? leg.fuel : 0)));
      const action = view === 'freight' ? order('freight', { ...fields, to, good: g, back: true })
        : returning ? order('route', { ...fields, to, good, returnGood: g, back: true })
          : open('route', { ...fields, to, good: g });
      return row(g, `${source[g] ?? 0} in stock · Load ${load}${returning ? ' now · Retry if empty' : ''}`, action);
    }));
}

export function fleetPanel(state, page, worlds, goods) {
  const { view, home } = page;
  if (view === 'reports') {
    return panel('Mission reports', 'Latest 30 fleet updates',
      state.fleetReports.map(r => row(`Sol ${r.sol}`, r.text)));
  }
  if (home === state.active && worlds[home] && state.colonies[home]
    && (view === 'hulls' || (view === 'design' && validDesign(page)))) return designPanel(state, page, worlds);
  const ship = state.ships.find(s => s.id === page.ship);
  if (ship && view) {
    if (home === ship.home && !ship.trip && !ship.route && ['freight', 'route', 'move', 'survey', 'mine'].includes(view)) {
      return missionPanel(state, page, ship, worlds, goods);
    }
    return shipPanel(state, ship, worlds);
  }
  const active = state.active;
  return panel('Fleet', `${worlds[active].name} · ${state.ships.length} ships`, [
    row('Design a ship', 'Choose a hull and modules · Build at the local shipyard', open('hulls', { home: active })),
    row('Mission reports', state.fleetReports[0]?.text ?? 'No fleet activity yet', open('reports')),
    ...state.ships.map(s => row(`${s.name} · Mk ${s.level} · ${s.health}% hull`, status(s, worlds),
      open('ship', { ship: s.id }))),
  ]);
}
