import { buildings, marketPrice, missions, siteError } from './colony.js';
import { coordinates } from './planets.js';
import { foundation, lifeSupport } from './phases.js';

export function guiding(s, ui) {
  if (!s.colonies[s.active].phase || ui.tab !== 0 || ui.water != null) return false;
  return ui.guide ?? (s.mode === 'campaign' && !s.active && !s.colonies.slice(1).some(Boolean) && !s.flights.length);
}

// Stay near the lander, keep good farmland clear, and prefer fertile soil for food.
export function suggestedTile(s, w, kind) {
  const c = s.colonies[s.active], [x, y] = coordinates(c.base ?? 24);
  let best = -1, score = Infinity;
  c.sites.forEach((_, i) => {
    if (siteError(c, w, kind, i, s)) return;
    const [a, b] = coordinates(i);
    const soil = w.land[i] === 'g' ? (kind === 'farm' ? -4 : 4) : 0;
    const distance = Math.abs(x - a) + Math.abs(y - b) + soil;
    if (distance < score) { best = i; score = distance; }
  });
  return best;
}

const lessons = {
  solar: ['Power up', 'Sunlight powers your machines. Keep some power spare for the next building.'],
  wind: ['Catch the wind', 'Sunlight is weak here. A turbine on a cliff gives you 6 power.'],
  pump: ['Find water', 'Those blue crystals are ice. A pump turns them into drinking water.'],
  reclaimer: ['Recycle water', 'There’s no ice here. A reclaimer cleans water so your crew can reuse it.'],
  air: ['Make air', 'The crew needs oxygen. An air scrubber fills the tanks each day.'],
  farm: ['Grow food', 'Grow domes feed your settlers. Green soil gives you two extra food.'],
  home: ['Make room', 'Each habitat has eight beds. People only move in if they have a place to sleep.'],
  park: ['A place to meet', 'A sky garden lifts everyone’s mood and attracts new families.'],
  mine: ['Mine alloy', 'Orange rocks contain ore. Turn it into alloy to pay for new buildings.'],
  lab: ['Start research', 'A lab earns science each day. Spend it on better technology for every planet.'],
  port: ['Build a shipyard', 'A shipyard lets you send probes and supplies to other worlds.'],
};

const ask = (title, why, label, action, kind) => ({ title, why, label, action, kind });
const next = (title, why) => ask(title, why, 'End sol', { type: 'next' });

// Derive the next lesson from the actual settlement, including after a reload,
// demolition or a detour through the full controls. Never place or spend for the player.
export function lesson(s, c, w, f) {
  const has = k => c.sites.includes(k);
  const power = c.phase >= 4 && w.sun < 3 ? 'wind' : 'solar';
  function build(kind, heading, tip) {
    const b = buildings[kind];
    if (b.power < 0 && f.power + b.power < 0) {
      return build(power, 'More power', `The ${b.name.toLowerCase()} needs ${-b.power} power. Add a ${buildings[power].name.toLowerCase()} first.`);
    }
    if (c.alloy < b.cost) {
      const need = b.cost - c.alloy;
      if (f.alloy > 0) return next('Collect alloy', `You need ${need} more alloy for the ${b.name.toLowerCase()}. Your base collects ${f.alloy} each sol.`);
      if (c.phase >= 4) {
        const price = marketPrice(s, 'alloy').buy;
        if (s.credits >= price) return ask('Import alloy', `Trade ${price} credits for five alloy to build the ${b.name.toLowerCase()}.`, 'Buy 5 alloy', { type: 'trade', buy: true, good: 'alloy' });
        if (f.income > 0) return next('Save for alloy', `Your settlers earn credits each sol. You need ${price} credits to buy five alloy.`);
        return ask('Trade for alloy', 'Sell surplus supplies for credits, then buy alloy.', 'Open trade', { type: 'tab', tab: 2 });
      }
      return ask('Recover alloy', 'Select a spare building on the map and recycle it to get your alloy back.', 'Inspect map', { type: 'inspect' });
    }
    const [title, why] = lessons[kind];
    return ask(heading ?? title, tip ?? why, `Place ${b.name.toLowerCase()}`, { type: 'plan', kind }, kind);
  }
  if (c.phase === 1) return c.eta
    ? next('On the way', 'A sol is one day. End a sol to move the probe closer to the signal.')
    : ask('Find a home', 'Our crew is waiting in space. Send a probe ahead to find a safe place to live.', 'Launch probe', { type: 'depart' });
  if (c.phase === 2) return c.scanned
    ? ask('Pick a site', 'Choose where the drones land. Extra alloy makes it easier to build.', '', null)
    : ask(`We found ${w.name}`, 'Scan the surface for a place to land your construction drones.', 'Scan surface', { type: 'survey' });
  if (f.power < 0) return build(power, 'Restore power', 'Your machines have stopped. Add power to bring them back online.');
  if (c.phase === 3) {
    const missing = foundation(w).find(k => !has(k));
    if (missing) return build(missing);
    if (lifeSupport(c, w, f)) return next('Test the base', 'End a sol to run the machines and fill the supply tanks before anyone lands.');
    if (!c.eta) return ask('Ready for people', 'The base has food, water, air and beds. Bring down the first four settlers.', 'Call first settlers', { type: 'invite' });
    return next('Crew inbound', c.eta > s.sol ? `The shuttle lands on sol ${c.eta}. Keep the base powered until then.` : 'The base is safe again. Bring the shuttle down from orbit.');
  }
  if (f.water < 0 && has('reclaimer')) {
    return ask('Water is falling', `You use ${-f.water} more water than you make each sol. Connect a pipe or upgrade the reclaimer.`, 'Show water supply', { type: 'water' });
  }
  if (f.risk) {
    const good = f.risk.good;
    return build(good === 'water' ? (w.ice ? 'pump' : 'reclaimer') : good === 'food' ? 'farm' : 'air',
      `Low ${good}`, `We’re using more ${good} than we produce. Increase the supply before more people arrive.`);
  }
  if (f.beds < c.people || f.beds < 8) return build('home');
  if (f.growth === 0 && f.beds > c.people && c.people < 12 && !f.problem) {
    if (c.water < 2 && f.water <= 0 && !w.ice && has('reclaimer')) return ask('Store water', 'Upgrade the reclaimer to build a reserve.', 'Inspect reclaimer', { type: 'site', tile: c.sites.indexOf('reclaimer') });
    if (c.water < 2 && f.water <= 0) return build(w.ice ? 'pump' : 'reclaimer');
    if (c.food < 2 && f.food <= 0) return build('farm');
    if (c.oxygen < 2 && f.oxygen <= 0) return build('air');
  }
  if (!has('park')) return build('park', c.phase === 4 ? 'Welcome home' : undefined,
    c.phase === 4 ? `${c.people} pioneers have landed! Give them a garden to meet in. Happy towns attract more settlers.` : undefined);
  if (c.phase === 4) return next('Grow to eight', `You have ${c.people} settlers. End a sol to welcome more people and unlock industry.`);
  if (w.ore && !has('mine')) return build('mine');
  const mission = s.completed.length;
  if (s.mode === 'campaign' && missions[mission]?.[2](s)) {
    return ask('Mission complete', `${missions[mission][0]} earned you ${10 + 5 * mission} credits and ${3 + mission} science. Find more goals in Missions.`, 'Claim reward', { type: 'claim', mission });
  }
  if (f.beds < 12) return build('home');
  if (!has('lab')) return build('lab');
  if (c.phase === 5) {
    if (f.morale < 80) return build('park', 'Lift morale', 'We need 80% morale. A second garden gives everyone a boost.');
    if (c.people < 12) return next('Grow to twelve', 'More families will arrive each sol while your supplies last.');
    return next('Keep it thriving', `Keep 12 people at 80% morale for three sols. You’ve done ${c.stable ?? 0} of 3.`);
  }
  if (!has('port')) return build('port');
  if (!s.active && !s.colonies.slice(1).some(Boolean) && !s.flights.length &&
      ((c.alloy < 8 && f.alloy > 0) || (s.credits < 20 && f.income > 0))) {
    return next('Save for launch', `A probe costs 8 alloy and 20 credits. You have ${c.alloy} alloy and ${s.credits} credits. Let the colony earn the rest.`);
  }
  return ask('Beyond home', 'You’re ready to explore. Pick a world in Orbit and send a probe when you have 20 credits and 8 alloy.', 'Open orbit', { type: 'finishGuide' });
}
