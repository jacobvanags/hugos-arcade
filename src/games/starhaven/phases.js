// Phase is per world. Saves predating expeditions and Creative settlements
// have no phase: they keep their original life support and full building list.
export const stages = ['', 'Approach', 'Site survey', 'Life support', 'Outpost', 'Expansion', 'Thriving'];

export function foundation(w) {
  return ['solar', w.ice ? 'pump' : 'reclaimer', 'air', 'farm', 'home'];
}

const localWorks = ['mine', 'solar', 'pump', 'reclaimer', 'air', 'farm', 'home', 'park',
  'cabin', 'school', 'road', 'grid', 'pipeline', 'wind', 'river', 'police', 'fire'];

export function allowed(c, w, kind, building) {
  if (!c.phase || c.phase === 6) return true;
  if (c.phase < 3) return false;
  if (c.phase === 3) return foundation(w).includes(kind);
  if (c.phase === 4) return localWorks.includes(kind);
  return building.group !== 'Wonders';
}

export function landingSites(world) {
  const tiles = [24, ...Array.from({ length: 49 }, (_, i) => i)
    .filter(i => i !== 24 && '.gd'.includes(world.land[i]))];
  return [
    { name: 'Central plain', detail: 'Salvage pod · +5 alloy', tile: 24, good: 'alloy', amount: 5 },
    { name: 'North ridge', detail: 'Supply cache · +12 water', tile: tiles[1], good: 'water', amount: 12 },
    { name: 'South basin', detail: 'Research cache · +5 science', tile: tiles.at(-1), good: 'science', amount: 5 },
  ].filter((site, i, all) => site.tile !== undefined && all.findIndex(s => s.tile === site.tile) === i);
}

// Check actual working systems, not just the presence of a passenger berth.
// The same checks run at dispatch and again when the shuttle reaches orbit.
export function lifeSupport(c, w, stats) {
  const has = kind => c.sites.includes(kind);
  if (!has('solar')) return 'Build a solar array on open ground.';
  if (stats.power < 0) return 'Power deficit. Add another solar array.';
  if (w.ice ? !has('pump') : !has('reclaimer')) return w.ice ? 'Place an ice pump on blue ice.' : 'No ice here. Build a water reclaimer.';
  if (!has('air')) return 'Build an air scrubber for breathable oxygen.';
  if (!has('farm')) return 'Build a grow dome for food.';
  if (!has('home')) return 'Build a sealed habitat for the pioneers.';
  if (c.oxygen < 2 || c.food < 4 || c.water < 4) return 'End a sol to store 2 oxygen, 4 food and 4 water.';
  return null;
}

export function phaseGoal(s, c, w, f) {
  switch (c.phase) {
    case 1: return c.eta ? `Probe in flight · Arrives on sol ${c.eta}.` : 'Launch a probe to find a new home.';
    case 2: return c.scanned ? 'Choose where to land your construction drones.' : 'Scan the surface to reveal landing sites.';
    case 3: return lifeSupport(c, w, f) || (c.eta ? `Four pioneers inbound · Sol ${c.eta}` : 'All systems go. Call your first four settlers!');
    case 4: return !c.sites.includes('park') && !c.sites.includes('school') ? 'Build a sky garden or school for your crew.'
      : `Grow to 8 people to unlock industry · ${c.people}/8`;
    case 5:
      if (f.beds < 12) return 'Add another habitat for 12 or more residents.';
      if (!c.sites.includes('lab')) return 'Build a research lab to develop new technology.';
      if (f.morale < 80) return 'Reach 80% morale with gardens and services.';
      return `Sustain 12 people and 80% morale · ${c.stable ?? 0}/3 sols`;
    default: return '';
  }
}

export function expeditionOrder(state, action, w, stats) {
  const c = state.colonies[state.active];
  if (action.type === 'depart' && c.phase === 1 && !c.eta) {
    c.eta = state.sol + 2;
    state.news = 'Probe launched. Advance two sols to intercept the signal.';
  } else if (action.type === 'survey' && c.phase === 2 && !c.scanned) {
    c.scanned = true;
    state.news = `${w.name} mapped. Choose a landing zone and the supplies to recover.`;
  } else if (action.type === 'land' && c.phase === 2 && c.scanned) {
    const site = landingSites(w).find(site => site.tile === action.tile);
    if (!site) return 'Pick one of the surveyed landing zones.';
    c.sites[site.tile] = 'hub';
    c.base = site.tile;
    c.phase = 3;
    if (site.good === 'science') state.science += site.amount;
    else c[site.good] += site.amount;
    state.news = `Drones landed at ${site.name}. ${site.detail}. No people on the surface yet.`;
  } else if (action.type === 'invite' && c.phase === 3 && !c.eta) {
    const error = lifeSupport(c, w, stats);
    if (error) return error;
    c.eta = state.sol + 2;
    state.news = `Crew shuttle launched! Keep all five systems online until sol ${c.eta}.`;
  } else return 'That step is not available now.';
  return null;
}

export function advancePhase(state, c, w, f) {
  const due = c.eta && c.eta <= state.sol;
  if (c.phase === 1 && due) {
    c.phase = 2;
    delete c.eta;
    return `Signal found! Entering orbit around ${w.name}.`;
  }
  if (c.phase === 3 && due) {
    if (lifeSupport(c, w, f)) return `${w.name}: crew holding in orbit until the base is safe.`;
    c.phase = 4;
    c.people = 4;
    delete c.eta;
    return `${w.name}: four pioneers have landed! Community buildings unlocked.`;
  }
  if (c.phase === 4 && c.people >= 8 && !f.problem && (c.sites.includes('park') || c.sites.includes('school'))) {
    c.phase = 5;
    return `${w.name}: industry, research and shipyards unlocked!`;
  }
  if (c.phase === 5) {
    c.stable = c.people >= 12 && f.morale >= 80 && c.sites.includes('lab') ? (c.stable ?? 0) + 1 : 0;
    if (c.stable >= 3) {
      c.phase = 6;
      return `${w.name} is thriving! Wonders unlocked.`;
    }
  }
  return null;
}
