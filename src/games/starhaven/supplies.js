// Habitats recirculate water. Farms still need to expand sooner than plumbing.
export const essentials = ['water', 'food', 'oxygen'];

export function dailyNeeds(c, mode) {
  const survival = mode === 'survival';
  return {
    water: Math.ceil(c.people / (survival ? 6 : 8)),
    food: Math.ceil(c.people / (survival ? 4 : 6)),
    oxygen: c.phase ? Math.ceil(c.people / 8) : 0,
  };
}

// Industry runs before meals, freight leaves afterwards. Both must leave two
// more sols for the colony, including any occupied orbital districts.
export function reserveFor(c, demand, beforeMeals = false) {
  const lots = Math.ceil((c.orbital ?? 0) / 50000);
  return Object.fromEntries(essentials.map(g => [g, (demand[g] + lots) * (beforeMeals ? 3 : 2)]));
}

export function firstShortfall(c, net) {
  let risk = null;
  for (const good of essentials) {
    if (net[good] >= 0) continue;
    const sols = Math.floor(c[good] / -net[good]);
    if (sols <= 5 && (!risk || sols < risk.sols)) risk = { good, sols };
  }
  return risk;
}
