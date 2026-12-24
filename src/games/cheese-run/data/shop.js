// Each chart covers six courses. Coordinates are [column, supporting tile row].
export const chartSpots = [
  [29, 10], [36, 9], [24, 8], [42, 6], [25, 7], [8, 12],
  [42, 9], [31, 7], [46, 10], [61, 9], [57, 10], [35, 10],
  [45, 10], [56, 7], [64, 10], [8, 12], [74, 9], [76, 12],
];
export const chestReward = 6;

export const shelves = [
  {
    slot: 'hat', title: 'Hats', items: [
      { id: 'cap', name: 'Berry Cap', cost: 4, detail: 'A sporty cap for your next run.' },
      { id: 'crown', name: 'Royal Crown', cost: 24, detail: 'A little gold for the ruler of the pantry.' },
      { id: 'wizard', name: 'Starry Hat', cost: 14, detail: 'Dress like a wizard of the night sky.' },
    ],
  },
  {
    slot: 'mod', title: 'Mods', items: [
      { id: 'rapid', name: 'Quick Spring', cost: 14, detail: 'Fire 30% faster with any weapon.' },
      { id: 'power', name: 'Power Core', cost: 18, detail: '+1 damage per hit. Fire 20% slower.' },
      { id: 'spread', name: 'Split Shot', cost: 26, detail: 'Fire two extra shots in a fan.' },
    ],
  },
  {
    slot: 'furniture', title: 'Furniture', items: [
      { id: 'plant', name: 'Teacup Fern', cost: 5, detail: 'A tiny garden beside your bed.' },
      { id: 'rug', name: 'Sunburst Rug', cost: 9, detail: 'A soft, handwoven rug for the hearth.' },
      { id: 'lamp', name: 'Firefly Lamp', cost: 12, detail: 'Light the room with a jar of fireflies.' },
    ],
  },
  {
    slot: 'pet', title: 'Pets', items: [
      { id: 'bee', name: 'Bumble', cost: 12, detail: 'This busy bee pulls nearby cheese to you.' },
      { id: 'bird', name: 'Pip', cost: 16, detail: 'This little bird draws nearby cheese to you.' },
    ],
  },
  {
    slot: 'maps', title: 'Maps', items: [
      { id: 'pantry', name: 'Pantry Trail', cost: 6, start: 0 },
      { id: 'garden', name: 'Garden Trail', cost: 9, start: 6 },
      { id: 'roofs', name: 'Skyline Trail', cost: 12, start: 12 },
    ],
  },
  {
    slot: 'hints', title: 'Hints', items: [
      { id: 'pot', name: 'Counter Tops', cost: 4, level: 1 },
      { id: 'tomato', name: 'Pipe Maze', cost: 5, level: 10 },
      { id: 'keycard', name: 'Security Wing', cost: 6, level: 16 },
    ],
  },
  {
    slot: 'outfit', title: 'Outfits', items: [
      { id: 'racer', name: 'Speed Suit', cost: 8, detail: 'A red racing suit with a checkered scarf.' },
      { id: 'sailor', name: 'Deckhand', cost: 10, detail: 'Blue stripes and a bright yellow neckerchief.' },
      { id: 'comet', name: 'Night Flight', cost: 16, detail: 'A violet flight suit with a trail of stars.' },
    ],
  },
];

// Canvas-space hit areas shared by the input and drawing code.
export const backButton = { x: 16, y: 10, w: 128, h: 50 };
export const actionButton = { x: 548, y: 420, w: 192, h: 66 };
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

export function itemButton(i, count) {
  return { x: 400 + (i - count / 2) * 246 + 8, y: 166, w: 230, h: 205 };
}

export function contains(rect, point) {
  return point && point.x >= rect.x && point.x < rect.x + rect.w &&
    point.y >= rect.y && point.y < rect.y + rect.h;
}
