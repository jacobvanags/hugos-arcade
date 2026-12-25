import { buildings, goods, forecast, modes, missions, population, system } from './colony.js';
import { blueprintInfo, upgradeInfo, researchPanel } from './industry.js';
import { terrain, terraformPanel, worldAt } from './planets.js';
import { fleetPanel } from './fleet.js';
import { societyPanel } from './society.js';
import { allowed, stages, phaseGoal } from './phases.js';
import { guiding } from './guide.js';

export const open = (id, fields) => ({ type: 'open', page: { id, ...fields } });
const row = (title, detail, action = null) => ({ title, detail, action });
const panel = (title, subtitle, rows) => ({ title, subtitle, rows });
export const capital = s => s[0].toUpperCase() + s.slice(1);
export const signed = n => n > 0 ? `+${n}` : String(n);
export const basics = ['mine', 'solar', 'pump', 'farm', 'home', 'park', 'port'];
const groups = [...new Set(Object.values(buildings).map(b => b.group))];

function catalog(state, page) {
  const c = state.colonies[state.active];
  const world = worldAt(state);
  const list = Object.entries(buildings).filter(([k, b]) => b.cost && allowed(c, world, k, b) &&
    (state.mode === 'creative' || !b.site || world.land.includes(b.site)) &&
    (k !== 'pump' || world.ice) && !(k === 'reclaimer' && c.sites.includes(k)));
  if (!page.group) {
    return panel('Construction', `${list.length} blueprints available · Choose a category, then a building`, groups.filter(g =>
      list.some(([, b]) => b.group === g)).map(group => {
      const names = list.filter(([, b]) => b.group === group).map(([, b]) => b.name);
      return row(group, `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`, open('catalog', { group }));
    }));
  }
  const f = forecast(c, worldAt(state), state);
  return panel(page.group, `${c.alloy} alloy · ${f.power} free power · Upgrade buildings by selecting their sites`,
    list.filter(([, b]) => b.group === page.group).map(([kind, b]) => {
      const power = kind === 'solar' ? worldAt(state).sun + state.tech.energy : b.power;
      const site = b.site ? ` · ${terrain[b.site]}` : '';
      return row(`${b.name}${site}${power ? ` · ${signed(power)} power` : ''}`,
        `${blueprintInfo(state, kind)}  /  ${b.text}`, { type: 'plan', kind });
    }));
}

function sitePanel(state, tile) {
  const c = state.colonies[state.active], kind = c.sites[tile], b = buildings[kind];
  const ground = worldAt(state).land[tile];
  const rows = [];
  if (b?.cost) {
    if (!(c.phase < 4)) rows.push(row(`Upgrade ${b.name}`, `${upgradeInfo(c, tile, state)} · Output and power scale with level`,
      (c.levels[tile] ?? 1) < 3 ? { type: 'upgrade', tile } : null));
    if (kind === 'port') rows.push(row('Fleet', 'Design and dispatch ships', open('fleet')));
    if (kind === 'lab') rows.unshift(row('Research', `${state.science} science · Preview upgrades for every world`, open('research')));
    if (kind === 'ring' || kind === 'elevator') {
      rows.push(row(`${c.orbital.toLocaleString()} in orbit`, 'Pair ring + elevator. Each 50k residents use 1 food, water and oxygen per sol.'));
    }
    rows.push(row('Recycle building', 'Return construction parts and upgrade costs', { type: 'recycle', tile }));
  } else if (!b) {
    if (ground === '?') rows.push(row('Field journal', 'Study this signal and meet local life', open('journal')));
    for (const [key, def] of Object.entries(buildings)) {
      if (!def.cost || !def.site || def.site !== ground || !allowed(c, worldAt(state), key, def)) continue;
      rows.push(row(`Build ${def.name}`, `${blueprintInfo(state, key)} · ${def.text}`, { type: 'build', kind: key, tile }));
    }
    if ('.gd'.includes(ground)) rows.push(row('Construction', 'Choose a blueprint to place here', open('catalog', { tile })));
  } else if (c.phase) rows.push(row('Drone lander', '2 power · No beds. Pioneers live in sealed habitats.', open('journey')));
  else rows.push(row('Meet the crew', 'Residents, families and requests', open('people')));
  if (!(c.phase < 5)) rows.push(row('Terrain & climate', 'Site projects and planet-wide terraforming', open('planet', { tile })));
  if (c.phase < 5 && !rows.length) rows.push(row('Site unavailable', 'More site projects unlock during Expansion.'));
  return panel(`${b?.name ?? terrain[ground]} · Site ${tile + 1}`,
    kind === 'hub' && c.phase ? 'Remote construction base' : b ? `Level ${c.levels[tile] ?? 1} · ${b.text}` : 'Select a project for this site', rows);
}

function missionPanel(state) {
  if (state.mode !== 'campaign') {
    return panel(capital(state.mode), modes[state.mode], [
      row('Colony log', `Sol ${state.sol} · ${state.colonies.filter(Boolean).length} worlds settled · ${state.deliveries} shipments`),
      state.mode === 'survival' ? row(`${state.safeSols}/100 consecutive safe sols`, '12+ on Verdant, no shortages, outages or overcrowding on any world.')
        : row('Free play', 'Build at your own pace. Campaign missions are stored separately.'),
      row('Switch mode', 'Your current game will be saved.', open('modes')),
    ]);
  }
  const next = state.completed.length;
  const rows = missions.map(([name, goal, ready], i) => {
    const claim = i === next && ready(state);
    const label = i < next ? 'Done' : claim ? `Claim ${10 + 5 * i} cr + ${3 + i} science` : i === next ? 'Current' : 'Locked';
    return row(`${name} · ${label}`, goal, claim ? { type: 'claim', mission: i } : null);
  });
  return panel('Campaign', `${next} of ${missions.length} complete · Claim each reward to unlock the next mission`,
    [...rows.slice(next), ...rows.slice(0, next)]);
}

export function panelFor(state, page, ui = {}) {
  const w = worldAt(state), c = state.colonies[state.active];
  const early = c.phase < 4, growing = c.phase < 5;
  switch (page.id) {
    case 'saves':
      return panel('Saved campaigns', 'Choose a campaign to continue.', [
        ...ui.saves.map(({ number, world, sol }) => row(`Campaign ${number}`, `${world}  ·  Sol ${sol}`, { type: 'loadCampaign', number })),
        ...(ui.legacy ? [row('Original campaign', 'Your colony from before the first landing update.', { type: 'mode', mode: 'legacy' })] : []),
      ]);
    case 'journey': {
      const guide = ['Launch a probe and travel to the signal.', 'Scan the planet and select a landing zone.',
        'Build power, water, oxygen, food and shelter. Then call the first shuttle.',
        'Grow to 8 residents and build a school or sky garden.',
        'Run a lab with 12+ people at 80% morale for three sols.',
        'Wonders unlocked. Build orbital cities and settle new worlds.'];
      return panel('Colonization', phaseGoal(state, c, w, forecast(c, w, state)) || 'Your colony is thriving.',
        stages.slice(1).map((name, i) => row(`${i + 1}. ${name}  ·  ${i + 1 < c.phase ? 'Done' : i + 1 === c.phase ? 'Now' : 'Next'}`, guide[i])));
    }
    case 'command':
      return panel('Colony tools', `${w.name}  ·  Sol ${state.sol}`, [
        c.phase < 3 ? row('Colonization', stages[c.phase], open('journey')) : row('Construction', 'Available building categories', open('catalog')),
        !growing && row('Research', `${state.science} science · Five branches`, open('research')),
        !early && row('People', `${c.people} settlers${c.request ? ' · New request' : ''}`, open('people')),
        !growing && row('Fleet', `${state.ships.length} ships · Routes & surveys`, open('fleet')),
        !growing && row('Terraform', `${w.climate} · Stage ${c.terraform ?? 0}/3`, open('planet')),
        !early && row('Field journal', 'Pets, ruins & alien life', open('journal')),
        !early && (state.mode === 'campaign' ? row('Campaign goal', 'Three worlds · Missions & rewards', open('goal'))
          : row('Missions', capital(state.mode), open('missions'))),
        c.phase && !early && row('Colony phases', stages[c.phase], open('journey')),
        early && state.mode === 'campaign' && row('Campaign goal', 'Three worlds · Missions & rewards', open('goal')),
        (!early || state.active > 0) && row('Reports', 'Growth, warnings & arrivals', open('reports')),
        row(c.phase ? 'Guide & help' : 'How to play', 'Controls and strategy', open('help')),
      ].filter(Boolean));
    case 'catalog': return catalog(state, page);
    case 'site': return sitePanel(state, page.tile);
    case 'missions': return missionPanel(state);
    case 'modes':
      return panel('Game modes', 'Switch at any time. Each mode saves independently on this profile.', [
        ...Object.entries(modes).map(([mode, description]) =>
          row(capital(mode) + (mode === state.mode && (mode !== 'campaign' || state.phased) ? ' · Playing' : ''), description, { type: 'mode', mode })),
        ...(ui.legacy ? [row('Original campaign', 'Your colony from before the first landing update.', { type: 'mode', mode: 'legacy' })] : []),
      ]);
    case 'planet': return terraformPanel(state, page);
    case 'research': return researchPanel(state);
    case 'fleet': return fleetPanel(state, page, system(state), goods);
    case 'people': case 'journal': case 'event':
      return societyPanel(state, page, system(state), buildings, forecast);
    case 'cargo':
      return panel('Shuttle cargo', 'Choose a resource, then choose Send in Orbit.', goods.map(g =>
        row(capital(g), `${c[g]} available · 6 per shipment`, { type: 'cargo', good: g })));
    case 'reports':
      return panel('Reports', `${population(state).toLocaleString()} citizens · Year ${Math.floor((state.sol - 1) / 60) + 1} · 60 sols per year`, [
        ...state.colonies.flatMap((colony, i) => {
          if (!colony) return [];
          const f = forecast(colony, worldAt(state, i), state);
          const rows = [row(`${state.worlds[i].name} · ${f.status}`, `${f.morale}% morale · Water ${colony.water} (${signed(f.water)}) · Food ${colony.food} (${signed(f.food)}) · ${signed(f.income)} credits/sol`,
            { type: 'visit', to: i })];
          if (f.reserved) rows.push(row('Industry waiting', `Keeping two sols of ${f.reserved} for residents. Increase production to restart.`));
          if (colony.orbital || colony.sites.includes('ring')) {
            rows.push(row(`${state.worlds[i].name} · ${colony.orbital.toLocaleString()} in orbit`,
              `${signed(f.orbit)} per sol · Requires elevator, power and spare food, water and oxygen`));
          }
          return rows;
        }),
        ...state.history.map(r => row(`Sol ${r.sol}`, r.text)),
      ]);
    case 'help':
      return panel('Flight manual', 'A sol is a day on all colonies. Time starts paused. Each action saves.', [
        ...(c.phase ? [row(guiding(state, ui) ? 'Use full controls' : 'Start guided play',
          'Switch between one step at a time and the full control panel. Your colony stays as it is.',
          { type: 'guide', enabled: !guiding(state, ui) })] : []),
        row('First landing', 'Launch a probe, advance two sols, scan the planet and pick a landing zone.'),
        row('Life support', 'Build the five systems. Store oxygen, water and food before calling settlers.'),
        row('Dry worlds', 'One reclaimer makes 2 water per sol. Upgrade it or put pipelines next to it.'),
        row('Supply priority', 'Industry and freight leave two sols of supplies for residents. Reports show net changes.'),
        row('Build & explore', 'Drag to pan. Zoom with + / − or triggers. Select a site for upgrades or projects.'),
        row('Look after people', 'Open People to fund requests. Add jobs, schools, clinics and parks as you grow.'),
        row('From ore to orbit', 'Build a lab for science. Learn Engineering to turn iron into steel and parts.'),
        row('Fuel your fleet', 'Buy fuel or research Energy, then build an electrolyzer and a fuel refinery.'),
        row('New systems', 'Research Space. Build a Nova in Fleet and survey a signal, then settle in Orbit.'),
        row('Basic shuttles', 'A powered shipyard includes a shuttle. Carry 6 goods or launch a colony.'),
        row('Orbital cities', 'Pair a space elevator with an orbital ring. Each ring level houses 100k people.'),
        row('Supply lots', 'Keep 2 in reserve plus 1 food, water and oxygen for every 50k in orbit.'),
        row('Time controls', 'Select a speed or press View / T to cycle. Menus pause the clock. Y steps a sol.'),
        row('Controller', 'Start: Command · X: map · A: select · B: back · LB/RB: tabs or pages'),
        row('Keyboard', 'M: Command · X: map · Enter: select · Esc: back · Q/E: tabs or pages'),
      ]);
    default: throw new Error(`Unknown Starhaven panel: ${page.id}`);
  }
}
