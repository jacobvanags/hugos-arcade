import { REGIONS, STORY_KEY } from './missions.js';

export const SKILL_KEY = '_skillTree';

// Each branch splits after its first skill. Both paths power the final core.
function branch(name, color, nodes) {
  const [root, left, right] = nodes;
  const requirements = [[], [root[0]], [root[0]], [left[0], right[0]]];
  return {
    name, color,
    skills: nodes.map(([id, title, cost, effect], i) => ({
      id, title, cost, effect, requires: requirements[i], color,
    })),
  };
}

export const BRANCHES = [
  branch('Firepower', '#ff997d', [
    ['power', 'Power Core', 1, 'Towers deal 8% more damage.'],
    ['range', 'Long Shot', 2, 'Attacking towers reach 10% farther.'],
    ['hunter', 'Boss Hunter', 2, 'Bosses and their parts take 15% more damage.'],
    ['finisher', 'Finisher', 3, 'Hits destroy non-boss enemies below 12% health.'],
  ]),
  branch('Defense', '#66d5ff', [
    ['hull', 'Steel Hull', 1, 'Start each mission with 5 extra lives.'],
    ['drag', 'Slow Field', 2, 'Non-boss enemies move 8% slower.'],
    ['relay', 'Fast Relay', 2, 'Tower abilities recharge 20% faster.'],
    ['shield', 'Force Field', 4, 'Block the first non-boss escape of every wave.'],
  ]),
  branch('Supplies', '#ffce67', [
    ['funds', 'Head Start', 1, 'Start each mission with $100 more.'],
    ['bonus', 'Payday', 2, 'Earn an extra $20 for every wave you clear.'],
    ['rush', 'Early Bird', 2, 'Send waves early for $7 per second instead of $5.'],
    ['salvage', 'Scrap Magnet', 3, 'Every 10th kill earns an extra $30.'],
  ]),
];
export const SKILLS = BRANCHES.flatMap(branch => branch.skills);

export function canUnlock(tree, skill) {
  return !tree.owned.includes(skill.id) && tree.points >= skill.cost &&
    skill.requires.every(id => tree.owned.includes(id));
}

// Derive the budget from best ratings, never a mutable currency counter.
// This credits old saves and makes replaying a region safe.
export function loadTree(progress) {
  const stars = progress?.load(STORY_KEY)?.stars;
  const total = REGIONS.reduce((sum, { map }) => {
    const rating = stars?.[map];
    return sum + (Number.isInteger(rating) ? Math.max(0, Math.min(3, rating)) : 0);
  }, 1);
  const tree = { total, points: total, owned: [] };
  const saved = progress?.load(SKILL_KEY)?.owned;
  if (Array.isArray(saved)) {
    for (const skill of SKILLS) {
      if (saved.includes(skill.id) && canUnlock(tree, skill)) {
        tree.owned.push(skill.id);
        tree.points -= skill.cost;
      }
    }
  }
  return tree;
}

export function missionSkills(owned) {
  return Object.fromEntries(owned.map(id => [id, true]));
}

export function startingBonus(skills) {
  return { cash: skills.funds ? 100 : 0, lives: skills.hull ? 5 : 0 };
}

export const towerDamage = (value, skills) => skills?.power ? Math.round(value * 108) / 100 : value;
export const attackRange = (value, skills) => skills?.range ? Math.round(value * 110) / 100 : value;
