import { WAVES } from './wave-defs.js';

export const MODE_NAMES = {
  quick: 'Quick Battle', story: 'Campaign', classic: 'Classic',
  endless: 'Endless', arena: 'Boss Arena', sandbox: 'Sandbox',
  editor: 'Map Editor', custom: 'Custom Map', test: 'Test Flight',
};
export const ARENA_BOSSES = ['carrier', 'worm', 'hacker', 'aegis', 'fortress'];

// The signal changes hands after each region. Each defence features the
// locals in its second half, then a specific boss guarding the next relay.
export const REGIONS = [
  {
    map: 'space-station', title: 'A voice in the static', boss: 'carrier', threat: 'scout',
    brief: 'A tiny robot named Pip is calling for help. Stop the fleet before it steals our radio!',
    ending: 'Pip’s signal bounced off the crystal caves. Follow the echo.',
  },
  {
    map: 'crystal-caves', title: 'Echo chamber', boss: 'worm', threat: 'splitter',
    brief: 'The crystals are singing Pip’s message. Something huge is digging straight for the relay.',
    ending: 'The crystals lit up a star chart. Pip is heading for the jungle!',
  },
  {
    map: 'alien-planet', title: 'Into the canopy', boss: 'carrier', threat: 'swarm',
    brief: 'A carrier has trapped the forest scouts. Free them so they can track Pip’s ship.',
    ending: 'The scouts found a trail of frozen fuel. Set course for the ice.',
  },
  {
    map: 'frozen-tundra', title: 'Cold trail', boss: 'aegis', threat: 'shielded',
    brief: 'An ice shield hides the flight recorder. Break its generator to get the coordinates.',
    ending: 'The recorder shows two decoys entering the asteroid belt.',
  },
  {
    map: 'asteroid-field', title: 'Double trouble', boss: 'worm', threat: 'warper',
    brief: 'Watch both lanes! Catch the decoys and find out who has been copying Pip’s voice.',
    ending: 'The decoys came from a factory buried in a volcano.',
  },
  {
    map: 'volcanic-core', title: 'The furnace', boss: 'fortress', threat: 'tank',
    brief: 'The factory is building a walking army. Take apart its first fortress before more roll out.',
    ending: 'Inside the wreck is a control cable. It leads to the city.',
  },
  {
    map: 'cyberpunk-city', title: 'Ghost in the wires', boss: 'hacker', threat: 'sprinter',
    brief: 'The hacker has taken over the power grid. Protect both streets while Pip sends a real signal.',
    ending: '“I’m stuck in the rift!” Pip transmitted one last set of coordinates.',
  },
  {
    map: 'quantum-rift', title: 'Bring Pip home', boss: 'fortress', threat: 'brute',
    brief: 'Three portals, one rescue. Hold the rift open until Pip can fly through.',
    ending: 'Pip is safe! Eight regions are back online. The last signal says “Thank you, Commander!”',
  },
];

export const STORY_KEY = '_signalCampaign';
export const ENDLESS_KEY = '_endless';

export function unlockedRegions(stars) {
  const next = REGIONS.findIndex(({ map }) => !(stars?.[map] > 0));
  return next < 0 ? REGIONS.length : next + 1;
}

function group(type, count, path, delay = 0, interval = 0.55) {
  return { type, count, interval, path, delay };
}

function campaignWaves(map, chapter) {
  const region = REGIONS[chapter];
  const lanes = map.paths.length;
  const count = region ? 8 + chapter : 10;
  const roster = ['grunt', 'scout', 'swarm', 'grunt', 'shielded', 'sprinter', 'tank', 'splitter', 'grunt', 'warper', 'shielded', 'swarm', 'tank', 'brute'];
  return Array.from({ length: count }, (_, i) => {
    const last = i === count - 1;
    const type = last ? 'grunt' : roster[i];
    const size = type === 'swarm' ? 4 : type === 'tank' || type === 'brute' ? 5 : 8 + i;
    const groups = [group(type, size, i % lanes)];
    if (i >= 3) {
      const escort = region?.threat ?? (i % 2 ? 'scout' : 'shielded');
      groups.push(group(escort, escort === 'swarm' || escort === 'brute' ? 3 : 5, (i + 1) % lanes, 2));
    }
    if (lanes === 3 && i >= 5) groups.push(group('sprinter', 8, (i + 2) % lanes, 3.5));
    // The final boss only traverses one lane. On split maps a smaller
    // fraction of the player's weapons can reach it before the exit.
    if (last) groups.push({
      ...group(region?.boss ?? 'carrier', 1, i % lanes, 3),
      level: Math.max(3, i - 3 * (lanes - 1)),
    });
    return { groups, prepTime: i === 0 ? 25 : last ? 14 : 7, bonus: 95 + 10 * i };
  });
}

// Generate one wave at a time. HP and shields scale with the unbounded wave
// index in enemy-defs; density and speed increase to a tablet-safe ceiling.
export function endlessWave(index, lanes) {
  const rotation = ['grunt', 'scout', 'swarm', 'sprinter', 'shielded', 'tank', 'splitter', 'warper', 'brute', 'horde'];
  const groups = [];
  const packs = Math.min(4, 1 + Math.floor(index / 4));
  for (let p = 0; p < packs; p++) {
    const type = rotation[(index + p * 3) % rotation.length];
    const weight = { horde: 8, swarm: 4, brute: 3, tank: 2 }[type] || 1;
    const count = Math.ceil(Math.min(32, 9 + index) / weight);
    groups.push(group(type, count, (index + p) % lanes, p * 2.5, Math.max(0.2, 0.65 - index / 90) * weight));
  }
  if ((index + 1) % 5 === 0) {
    const boss = ARENA_BOSSES[Math.floor(index / 5) % ARENA_BOSSES.length];
    groups.push(group(boss, 1, index % lanes, 3));
  }
  return { groups, prepTime: index === 0 ? 25 : 9, bonus: 100 + Math.min(400, index * 8) };
}

export function missionFor(mode, map) {
  const chapter = REGIONS.findIndex(region => region.map === map.id);
  // Splitting fire across multiple entrances requires a second opening build.
  const stipend = 450 * (map.paths.length - 1);
  switch (mode) {
    case 'quick':
    case 'story': {
      const story = mode === 'story';
      return {
        waves: campaignWaves(map, story ? chapter : -1), chapter: story ? chapter : null,
        cash: 900 + stipend, lives: 40, hp: story ? 0.8 + chapter * 0.09 : 1,
      };
    }
    case 'arena':
      return {
        waves: ARENA_BOSSES.map((boss, i) => ({
          groups: [group(boss, 1, i % map.paths.length)], prepTime: i ? 18 : 35,
          bonus: 450 + i * 100, level: 3 + i * 4,
        })),
        cash: 2000 + 2 * stipend, lives: 100,
      };
    case 'endless': return { cash: 850 + stipend, lives: 50 };
    case 'sandbox': return { cash: Infinity, lives: Infinity };
    case 'test':
    case 'custom': return { waves: map.waves, cash: map.startingCash, lives: map.startingLives };
    default: return { waves: WAVES };
  }
}
