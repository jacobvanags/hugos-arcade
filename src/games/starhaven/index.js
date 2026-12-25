export const manifest = {
  id: 'starhaven', title: 'Starhaven', version: '0.3.0', comingSoon: false,
  description: 'Build a home among the stars. Grow settlements, mine meteors and trade between worlds.',
  genre: ['strategy', 'simulation'],
};

export const achievements = [
  ['settlers', 'A new home', 'Grow a settlement to 8 people.', '🏡'],
  ['meteor', 'Comet catcher', 'Harvest a passing meteor.', '☄️'],
  ['outpost', 'Beyond the horizon', 'Land a second colony.', '🚀'],
  ['cargo', 'Special delivery', 'Deliver supplies to another world.', '📦'],
  ['signal', 'Someone was here', 'Investigate all three signals in the home system.', '📡'],
  ['haven', 'Starhaven', 'Sustain 12 happy people on each home world for three sols.', '🪐'],
  ['trader', 'Round trip', 'Launch an automated trade route.', '🔄'],
  ['climate', 'Green skies', 'Finish terraforming a planet.', '🌱'],
  ['choir', 'First contact', 'Negotiate a pact with the Choir.', '🎶'],
  ['sun', 'Sun wrangler', 'Build a Dyson sphere.', '☀️'],
  ['survival', 'Against the odds', 'Keep a settlement safe for 100 sols in Survival.', '🛡️'],
  ['galaxy', 'Across the stars', 'Settle all twelve worlds.', '🌌'],
  ['million', 'One million homes', 'Reach one million citizens including orbital cities.', '🏙️'],
  ['millennium', 'A thousand years', 'Keep your civilization going for 60,000 sols.', '⏳'],
].map(([key, title, description, icon]) => ({ id: `starhaven-${key}`, title, description, icon, category: 'progression' }));
