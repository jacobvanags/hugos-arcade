import { buildings, techs } from './industry.js';
import { open } from './panels.js';

export const branches = Object.keys(techs);

export function scienceStatus(s, stats = []) {
  const rate = stats.reduce((total, f) => total + (f?.science ?? 0), 0);
  const options = branches.flatMap(branch => {
    const level = s.tech[branch], tier = techs[branch].tiers[level];
    return tier ? [{ branch, level, cost: tier.cost, key: `${branch}${level}` }] : [];
  });
  const ready = options.filter(o => s.science >= o.cost);
  const next = options.sort((a, b) => a.cost - b.cost)[0];
  return { rate, ready, next };
}

const tip = (key, title, detail, label, action, icon) => ({ key, title, detail, label, action, icon });

// One live suggestion, not a queue. If the problem goes away, so does the tip.
// Acknowledgments belong to this save, never the profile's other campaigns.
export function discovery(s, w, f, science, guided = false) {
  const c = s.colonies[s.active];
  if (s.mode === 'creative' || c.phase < 4 || s.event) return null;
  const seen = s.learned ?? {};
  const has = kind => c.sites.includes(kind);
  const expanded = !(c.phase < 5);
  const { rate, ready, next } = science;
  const trade = { type: 'tab', tab: 2, good: 'alloy' };
  const power = w.sun < 3 && c.alloy >= buildings.wind.cost && c.sites.some((v, i) => !v && w.land[i] === 'r') ? 'wind' : 'solar';
  function placement(key, title, detail, label, kind, icon) {
    const needed = buildings[kind].cost - c.alloy;
    if (needed > 0) {
      return tip(key, title, `You need ${needed} more alloy. Sell spare goods or buy alloy in Trade.`, 'Open trade', trade, 'credits');
    }
    if (kind !== power && f.power + buildings[kind].power < 0) {
      return tip(key, title, `Add power before placing a ${buildings[kind].name.toLowerCase()}.`,
        power === 'wind' ? 'Place turbine' : 'Place solar', { type: 'plan', kind: power }, 'power');
    }
    return tip(key, title, detail, label, { type: 'plan', kind }, icon);
  }
  if (f.power < 0) {
    if (!guided && !seen.power) return placement('power', 'Machines need power', 'A negative balance shuts down production.',
      power === 'wind' ? 'Place turbine' : 'Place solar', power, 'power');
    return null;
  }
  const shortage = f.risk?.good;
  if (shortage && (guided || seen[shortage])) return null;
  if (shortage) {
    const days = f.risk.sols;
    const detail = days ? `At this rate your supply lasts ${days} more ${days === 1 ? 'sol' : 'sols'}.` : 'Make more before ending the next sol.';
    if (shortage === 'water') return tip('water', 'Water is running low',
      has('reclaimer') ? 'A pipe beside the reclaimer boosts its output.' : detail, 'Show water', { type: 'water' }, 'water');
    return placement(shortage, shortage === 'food' ? 'Grow more food' : 'Make more oxygen', detail,
      shortage === 'food' ? 'Place dome' : 'Place scrubber', shortage === 'food' ? 'farm' : 'air', shortage);
  }
  if (f.problem === 'Overcrowded') {
    if (guided || seen.beds) return null;
    return placement('beds', 'Not enough beds', 'Each habitat adds eight beds. Overcrowding drives settlers away.',
      'Place habitat', 'home', 'settlers');
  }
  if (f.problem) return null;
  if (expanded && has('lab') && !seen.lab && next) {
    return tip('lab', ready.length ? 'Research ready' : 'Your lab is online',
      ready.length ? `Lab online · +${rate} science per sol for upgrades on all worlds.` :
        `Earn ${rate} science per sol. Your next upgrade costs ${next.cost}.`, 'View research', open('research'), 'science');
  }
  if (expanded) {
    const available = ready.find(o => !s.reviewedTech?.includes(o.key));
    if (available) return tip('science', 'Research ready',
      `${s.science} science saved. See what you can unlock.`, 'View research', open('research', { branch: available.branch }), 'science');
  }
  if (expanded && has('port')) {
    const arrival = s.colonies.findIndex((other, i) => other?.phase === 2 && i !== s.active);
    if (arrival >= 0 && !seen[`arrival${arrival}`]) return tip(`arrival${arrival}`, 'Probe in orbit',
      `Scan ${s.worlds[arrival].name} and choose a landing site.`, 'Visit world', { type: 'visit', to: arrival }, 'ship');
    if (!guided && !seen.orbit && c.people >= 8 && !s.flights.length && !s.colonies.slice(1).some(Boolean)) return tip('orbit', 'Your shipyard is ready',
      'Send a probe from Orbit for 20 credits and 8 alloy.', 'Open orbit', { type: 'tab', tab: 1 }, 'ship');
    if (!seen.fleet && !s.ships.length && s.colonies.filter(colony => colony?.people).length > 1) {
      return tip('fleet', 'Connect your worlds', 'Build a cargo ship to move supplies between colonies.',
        'Choose ship', open('fleet', { view: 'hulls', home: s.active }), 'ship');
    }
    if (s.ships.some(ship => ship.home === s.active && !ship.trip) && !c.fuel && !seen.fuel) {
      return tip('fuel', 'Your ship needs fuel', 'Buy fuel in Trade or refine hydrogen locally.',
        'Find fuel', { ...trade, good: 'fuel' }, 'ship');
    }
  }
  if (expanded && (c.terraform ?? 0) < 3) {
    const level = c.terraform ?? 0;
    if (s.tech.terraform > level && !seen[`climate${level}`]) {
      return tip(`climate${level}`, 'Change the climate', [
        'Clear the skies to get more power from every solar array.',
        'Seed clouds to create ice seams and improve water output.',
        'Plant a biosphere to grow more food.',
      ][level], 'View project', open('planet'), 'planet');
    }
    if (!s.tech.terraform && !seen.terraform && s.active && (!w.ice || w.sun < 3)) {
      return tip('terraform', 'Reshape this world', 'Research Terraform to improve sunlight, water and soil.',
        'See technology', open('research', { branch: 'terraform' }), 'planet');
    }
  }
  if (!seen.people && c.people && (c.phase === 4 || c.request)) {
    return tip('people', 'Meet your settlers', 'Check their health, jobs and requests to keep morale up.',
      'Meet crew', open('people'), 'settlers');
  }
  if (!seen.trade && (c.alloy < 4 || !w.ore)) return tip('trade', 'Trade in lots of five',
    'Sell a surplus for credits or buy alloy for construction.', 'Open trade', trade, 'credits');
  if (!guided && !seen.beds && c.people >= f.beds && c.phase !== 4) {
    return placement('beds', 'Every bed is full', 'A habitat adds eight beds. Plan for more food, water and air.',
      'Place habitat', 'home', 'settlers');
  }
  if (!guided && expanded && !has('lab') && !seen.buildLab && !rate && next) {
    return placement('buildLab', 'How to earn science', 'A powered lab earns 2 science per sol, or 3 beside a school.',
      'Place lab', 'lab', 'science');
  }
  return null;
}
