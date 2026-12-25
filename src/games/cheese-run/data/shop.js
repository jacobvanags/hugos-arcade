// The original three charts use numeric course IDs. New stashes use the
// map ID, so both rewards can exist on a course without resetting old saves.
export const chartSpots = [
  [29, 10], [36, 9], [24, 8], [42, 6], [25, 7], [8, 12],
  [42, 9], [31, 7], [46, 10], [61, 9], [57, 10], [35, 10],
  [45, 10], [56, 7], [64, 10], [8, 12], [74, 9], [76, 12],
];
export const chestReward = 6;
export const stashReward = 12;
export const modLimit = 3;

function stash(id, name, cost, level, col, row) {
  return { id, name, cost, level, spot: [col, row] };
}

function heartGuide(id, name, level, detail) {
  return { id, name, level, detail, cost: 3, heart: true };
}

export const shelves = [
  {
    slot: 'hat', title: 'Hats', items: [
      { id: 'cap', name: 'Berry Cap', cost: 4, detail: 'A sporty cap for your next run.' },
      { id: 'crown', name: 'Royal Crown', cost: 24, detail: 'A little gold for the ruler of the pantry.' },
      { id: 'wizard', name: 'Starry Hat', cost: 14, detail: 'Dress like a wizard of the night sky.' },
      { id: 'chef', name: 'Chef’s Puff', cost: 7, detail: 'A tall hat for a tiny pastry chef.' },
      { id: 'sprout', name: 'Bean Sprout', cost: 5, detail: 'Two little leaves bob as you run.' },
      { id: 'pirate', name: 'Captain Crumb', cost: 15, detail: 'A gold-trimmed pirate hat.' },
      { id: 'mushroom', name: 'Toadstool', cost: 9, detail: 'Red with vanilla spots.' },
      { id: 'topper', name: 'Top Hat', cost: 12, detail: 'Dressed for a midnight feast.' },
      { id: 'beanie', name: 'Snowball', cost: 8, detail: 'A woolly blue hat with a fluffy pom.' },
      { id: 'propeller', name: 'Whirly Cap', cost: 17, detail: 'A spinning propeller just for show.' },
      { id: 'ranger', name: 'Trail Ranger', cost: 11, detail: 'A wide brim for sunny trails.' },
      { id: 'viking', name: 'Horned Helm', cost: 20, detail: 'Polished steel and two curling horns.' },
      { id: 'halo', name: 'Sun Halo', cost: 22, detail: 'A floating ring of sunlight.' },
    ],
  },
  {
    slot: 'mod', title: 'Mods', items: [
      { id: 'rapid', name: 'Quick Spring', cost: 14, detail: 'Fire 30% faster with any weapon.' },
      { id: 'jump', name: 'Moon Boots', cost: 10, detail: '1.2× jump power, even off walls.', symbol: '↑' },
      { id: 'triple', name: 'Triple Jump', cost: 24, detail: 'Jump twice in the air before landing.', symbol: '3↑' },
      { id: 'glide', name: 'Feather Float', cost: 12, detail: 'Hold Jump while falling to glide.', symbol: '↓' },
      { id: 'sprint', name: 'Turbo Shoes', cost: 14, detail: 'Run at 1.2× normal speed.', symbol: '»' },
      { id: 'dash', name: 'Dash Dynamo', cost: 16, detail: 'Dash recharges twice as fast.', symbol: '2»' },
      { id: 'heart', name: 'Big Heart', cost: 18, detail: 'Start and respawn with 1 extra heart.', symbol: '♥' },
      { id: 'guard', name: 'Bubble Shield', cost: 18, detail: '2× protection time after taking a hit.', symbol: '◎' },
      { id: 'cheese', name: 'Double Dip', cost: 28, detail: 'Each cheese pickup is worth 2 cheese.', symbol: '2×' },
      { id: 'points', name: 'Score Rush', cost: 20, detail: 'Earn 2× points during your run.', symbol: '2★' },
      { id: 'prize', name: 'Victory Vault', cost: 22, detail: '2× cheese for finishing a level.', symbol: '2×' },
      { id: 'power', name: 'Power Core', cost: 18, detail: '+1 damage per hit. Fire 20% slower.' },
      { id: 'spread', name: 'Split Shot', cost: 26, detail: 'Fire two extra shots in a fan.' },
    ],
  },
  {
    slot: 'furniture', title: 'Furniture', items: [
      { id: 'plant', name: 'Teacup Fern', cost: 5, detail: 'A tiny garden beside your bed.' },
      { id: 'rug', name: 'Sunburst Rug', cost: 9, detail: 'A soft, handwoven rug for the hearth.' },
      { id: 'lamp', name: 'Firefly Lamp', cost: 12, detail: 'Light the room with a jar of fireflies.' },
      { id: 'books', name: 'Story Stack', cost: 5, detail: 'Bedtime stories beside your bed.' },
      { id: 'aquarium', name: 'Fish Tank', cost: 16, detail: 'A little goldfish swims by the shop.' },
      { id: 'pillow', name: 'Heart Pillow', cost: 6, detail: 'A soft heart on your quilt.' },
      { id: 'portrait', name: 'Cheese Art', cost: 8, detail: 'A framed snack above the mantel.' },
      { id: 'kite', name: 'Rainbow Kite', cost: 8, detail: 'A bright kite next to the window.' },
      { id: 'ball', name: 'Beach Ball', cost: 5, detail: 'A striped ball on the floor.' },
      { id: 'train', name: 'Toy Train', cost: 12, detail: 'A little steam engine by the rug.' },
      { id: 'bonsai', name: 'Tiny Bonsai', cost: 10, detail: 'A miniature tree on the windowsill.' },
      { id: 'banner', name: 'Star Pennants', cost: 9, detail: 'Hang a row of flags over the shop.' },
      { id: 'radio', name: 'Pocket Radio', cost: 11, detail: 'A vintage radio with a glowing dial.' },
    ],
  },
  {
    slot: 'pet', title: 'Pets', items: [
      { id: 'bee', name: 'Bumble', cost: 12, detail: 'Pulls nearby cheese to you.', tip: 'Collect it from up to three tiles away.' },
      { id: 'bird', name: 'Pip', cost: 16, detail: 'Double jumps recharge your dash.', tip: 'Dash, jump in midair, then dash again!' },
      { id: 'bat', name: 'Echo', cost: 12, detail: 'Finds clues to secret doors.', tip: 'Follow the blue arrow in all three worlds.' },
      { id: 'frog', name: 'Sprig', cost: 10, detail: 'Stomp cats for 3× damage.', tip: 'Bounce higher off their heads, too!' },
      { id: 'ghost', name: 'Boo Bean', cost: 14, detail: 'Blocks the first hit in a level.', tip: 'One save per run. Watch out for pits!' },
      { id: 'fish', name: 'Bubbles', cost: 11, detail: 'Every 4 cheese pickups heal 1 heart.', tip: 'Double Dip still counts as one pickup.' },
      { id: 'fox', name: 'Ember', cost: 18, detail: 'Earn 1 cheese per cat defeated.', tip: 'Shooting and stomping both count.' },
      { id: 'bunny', name: 'Mochi', cost: 15, detail: 'Jump up to 0.3s after a ledge.', tip: 'Save your double jump for later.' },
      { id: 'butterfly', name: 'Flutter', cost: 16, detail: 'Steer twice as fast in midair.', tip: 'Turn or brake faster to land on tiny ledges.' },
      { id: 'bot', name: 'Beep', cost: 20, detail: 'Zaps a nearby enemy bullet.', tip: 'Recharges in 3 seconds. Avoid boss hazards!' },
      { id: 'octopus', name: 'Inky', cost: 17, detail: 'Slows nearby cats by half.', tip: 'They walk and fire slower. Bosses resist ink.' },
      { id: 'dragon', name: 'Cinder', cost: 25, detail: 'Every 4th shot explodes on a cat.', tip: 'Cannon blasts get double the radius instead.' },
    ],
  },
  {
    slot: 'maps', title: 'Maps', items: [
      { id: 'pantry', name: 'Pantry Trail', cost: 6, start: 0 },
      { id: 'garden', name: 'Garden Trail', cost: 9, start: 6 },
      { id: 'roofs', name: 'Skyline Trail', cost: 12, start: 12 },
      stash('toastTrail', 'Toast Trail', 4, 0, 53, 10),
      stash('royalTrail', 'Royal Reserve', 5, 2, 12, 5),
      stash('spiceTrail', 'Spice Stash', 5, 3, 33, 3),
      stash('shelfTrail', 'Top Shelf', 5, 5, 12, 3),
      stash('leafTrail', 'Leafy Loot', 6, 6, 35, 6),
      stash('hedgeTrail', 'Hedge Hoard', 6, 7, 67, 9),
      stash('drainTrail', 'Drain Drop', 6, 9, 57, 6),
      stash('windTrail', 'Windfall', 7, 12, 63, 9),
      stash('nightTrail', 'Moon Cache', 7, 14, 42, 4),
      stash('crateTrail', 'Crate Cache', 8, 15, 4, 6),
    ],
  },
  {
    slot: 'hints', title: 'Hints', items: [
      { id: 'pot', name: 'Counter Tops', cost: 4, level: 1 },
      { id: 'tomato', name: 'Pipe Maze', cost: 5, level: 10 },
      { id: 'keycard', name: 'Security Wing', cost: 6, level: 16 },
      heartGuide('kingHeart', 'Kitchen King', 2, 'Look low for a heart near the king.'),
      heartGuide('spiceHeart', 'Spice Rack', 3, 'Stay high after the falling cereal.'),
      heartGuide('knifeHeart', 'Knife Block Run', 4, 'Jump off shaky shelves before they fall.'),
      heartGuide('gardenHeart', 'Garden Path', 6, 'Drop below the last vine for a heart.'),
      heartGuide('hedgeHeart', 'Hedge Maze', 7, 'Follow the lower path near the exit.'),
      heartGuide('drainHeart', 'Storm Drain', 9, 'Wait for the water to drop before crossing.'),
      heartGuide('gutterHeart', 'Gutter Run', 12, 'Drop down after the last gust.'),
      heartGuide('chimneyHeart', 'Chimney Tops', 13, 'Land low after the last lightning bolt.'),
      heartGuide('canyonHeart', 'Crate Canyon', 15, 'Pass the presses, then go right.'),
      heartGuide('chaseHeart', 'The Final Chase', 17, 'Take the lower route under the cheese.'),
    ],
  },
  {
    slot: 'outfit', title: 'Outfits', items: [
      { id: 'racer', name: 'Speed Suit', cost: 8, detail: 'A red racing suit with a checkered scarf.' },
      { id: 'sailor', name: 'Deckhand', cost: 10, detail: 'Blue stripes and a bright yellow neckerchief.' },
      { id: 'comet', name: 'Night Flight', cost: 16, detail: 'A violet flight suit with a trail of stars.' },
      { id: 'mint', name: 'Mint Chip', cost: 8, detail: 'Mint green with chocolate chips.' },
      { id: 'tiger', name: 'Tiger Paws', cost: 13, detail: 'Orange fur and bold black stripes.' },
      { id: 'knight', name: 'Silver Knight', cost: 18, detail: 'Shiny plate armor and a crimson scarf.' },
      { id: 'sunflower', name: 'Sunflower', cost: 10, detail: 'Sunny petals on garden green.' },
      { id: 'tux', name: 'Dinner Jacket', cost: 15, detail: 'A crisp shirt and red bow tie.' },
      { id: 'candy', name: 'Peppermint', cost: 9, detail: 'A striped pink candy suit.' },
      { id: 'diver', name: 'Deep Diver', cost: 14, detail: 'A teal suit with a brass porthole.' },
      { id: 'denim', name: 'Overalls', cost: 11, detail: 'Blue denim with brass buttons.' },
      { id: 'ember', name: 'Fire Trail', cost: 20, detail: 'Flames flicker behind your scarf.' },
      { id: 'aurora', name: 'Aurora', cost: 24, detail: 'A shimmering scarf in polar colors.' },
    ],
  },
];

export const modNames = Object.fromEntries(shelves.find(s => s.slot === 'mod').items.map(m => [m.id, m.name]));

// Canvas-space hit areas shared by the input and drawing code.
export const backButton = { x: 16, y: 10, w: 128, h: 50 };
export const actionButton = { x: 548, y: 420, w: 192, h: 66 };
export function modSlotButton(i) {
  return { x: 48 + i * 160, y: 460, w: 153, h: 42 };
}
export const stations = [
  { x: 18, y: 276, w: 211, h: 128, stop: 151, label: 'Nap' },
  { x: 288, y: 176, w: 194, h: 228, stop: 384, label: 'Fire' },
  { x: 532, y: 117, w: 244, h: 287, stop: 608, label: 'Shop' },
];

export function stationButton(i) {
  return { x: 16 + i * 171, y: 538, w: 159, h: 51 };
}

export function tabButton(i) {
  const step = Math.floor(750 / shelves.length);
  return { x: 28 + i * step, y: 90, w: step - 6, h: 54 };
}

export const pageSize = 3;
export const prevPage = { x: 32, y: 532, w: 124, h: 52 };
export const nextPage = { x: 644, y: 532, w: 124, h: 52 };

export function shopPage(tab, item) {
  const { items } = shelves[tab];
  const page = Math.floor(item / pageSize);
  const start = page * pageSize;
  return { start, page, pages: Math.ceil(items.length / pageSize), items: items.slice(start, start + pageSize) };
}

export function itemButton(i, count) {
  return { x: 400 + (i - count / 2) * 246 + 8, y: 166, w: 230, h: 205 };
}

export function contains(rect, point) {
  return point && point.x >= rect.x && point.x < rect.x + rect.w &&
    point.y >= rect.y && point.y < rect.y + rect.h;
}
