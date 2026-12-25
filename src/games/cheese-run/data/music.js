import { theme } from '../../../shared/soundtrack.js';

// House: Kitchen, Pantry, Garden, Sewers, Rooftops, Warehouse.
const house = [
  theme(127, 60, 'major', 'mallet', 'bounce', '14516425',
    '3.56.53. 4.68.64. 5.79.75. 8--.5-.. a.86.35. 6.48.64. 2.46.98. 7-5..23.'),
  theme(114, 57, 'minor', 'reed', 'shuffle', '13674151',
    '.13.5-3. 7-.53-.. .36.8-6. 7-.92-.. .46.8-6. 5-.38-.. 7.52.75. 3-1-..5.'),
  theme(106, 62, 'major', 'flute', 'lounge', '16452541',
    '5--.38-9 a--8.6-. 4--.68-b 9---.5.. 6-4.2-46 7-9.5--. 8-.64-23 1----.3.'),
  theme(96, 55, 'minor', 'mallet', 'break', '11476151',
    '1..5.3.. .13..85. 4..8.6.. .27..97. 6..3.68. 5..1.35. 7..2.57. 8--..53.'),
  theme(138, 60, 'major', 'bells', 'bounce', '15644125',
    '5.89a-85 7.9.c-97 6.8.a-86 8--.6-.. b.a.86.4 5.8.a-85 6.9.86.4 5--.2.35'),
  theme(141, 57, 'minor', 'pulse', 'march', '13761451',
    '1.531.53 3.753.75 7.927.92 6-.38-.. 8.535.38 6.848.46 7.529.75 8-5.3-..'),
];

// Mansion: Grand Hall, Library, Glasshouse, Catacombs, Ballroom, Clock Tower.
const mansion = [
  theme(126, 62, 'minor', 'keys', 'waltz', '14736151',
    '8--53. 4-6-8- 9--72. 3-5-7- a--86. 5-3-5- 7-9-75 8---..'),
  theme(104, 57, 'minor', 'bells', 'waltz', '16453145',
    '3-.5-8 6---3. 4-.6-8 7---5. 7-.a-7 8--53. 4-6-4- 5---..'),
  theme(122, 60, 'major', 'flute', 'waltz', '41562541',
    '6-8-b- a--85. 7-9-c- a--86. 9-6-4- 5--79. 8-6-4- 3---..'),
  theme(110, 55, 'minor', 'reed', 'march', '15164175',
    '1---.53. 2-5..72. 3---.85. 6-3..68. 4---.68. 5-3..15. 7--92-7. 5--.2-..'),
  theme(142, 65, 'major', 'keys', 'waltz', '15146451',
    '3-5853 2-5797 8--53. 4-6-8- a-868a b-8646 7--92. 1---5.'),
  theme(152, 59, 'minor', 'bells', 'waltz', '17651475',
    '1.535. 2.797. 3.686. 2.575. 8.535. b.868. 9.727. 5-7-9-'),
];

// Hotel: Lobby, Buffet, Pool Deck, Laundry, Sky Lounge, Penthouse.
const hotel = [
  theme(108, 61, 'major', 'keys', 'shuffle', '36251425',
    '.35-7.9- 8-.63-.. .46-9.8- 7-.52-.. .35-8.a- b-.86-.. 9-6.4-23 5---..2.'),
  theme(123, 58, 'major', 'reed', 'shuffle', '14156251',
    '3-.5.63. 4-.6.84. 5-.8.a5. 7.9-5-.. 6-.8.a6. 4-.6.94. 5-79.75. 8--.3.2.'),
  theme(116, 62, 'major', 'mallet', 'lounge', '41652531',
    '6..86-4. .53.8-5. 6..a8-6. .97.5-.. 4..69-6. .75.9-7. 5..7a-7. 8--.3.5.'),
  theme(132, 55, 'major', 'pulse', 'bounce', '16251451',
    '1.35.3.5 6.38.6.3 2.46.4.6 7.52.5.. 8.35.8.5 6.48.6.4 5.79.7.5 3-1..35.'),
  theme(96, 60, 'major', 'keys', 'lounge', '43622531',
    '8--.6-4. 5---.37. a--.8-6. 9---..6. 4-6.9--8 7--.5-2. 3--.7-9. 8----.5.'),
  theme(134, 63, 'major', 'neon', 'shuffle', '64153625',
    '6.8-a.86 4-.68-.. 5.8-a.85 7-.9c-.. a.7-5.37 8-.6a-.. 9.6-4.26 7--.5.23'),
];

const rooms = [house, mansion, hotel];
const bosses = [
  theme(153, 57, 'minor', 'reed', 'break', '11674157',
    '1.153.15 8-5.3.51 6.683.68 9-7.2-.. 4.486.48 8-5.3.58 7.795.79 b-9.7-..'),
  theme(168, 60, 'minor', 'neon', 'waltz', '14736145',
    '1-5385 4-86b8 7-92b9 a-757. 6-a86a 5-8358 b-8646 7-5297'),
  theme(149, 58, 'minor', 'pulse', 'drive', '16374651',
    '8.35.85. 6.38.a8. 7.35.a7. 9--7.29. 8.46.b8. a.36.86. 7.59.c9. 8-53.1..'),
];

const map = theme(107, 60, 'major', 'keys', 'bounce', '16451251',
  '3-5.8--7 6-3..5.. 4-6.8--6 5-2..3.. 5-8.a--8 9-6..4.. 7-9.5--2 3-1..2..');
const hideout = theme(90, 57, 'major', 'flute', 'lounge', '14652541',
  '3--.5-8. 6----.4. 3--.6-8. 7----.5. 6--4.2-. 5--7.9-. 8--6.4-. 3----...');
const shop = theme(119, 62, 'major', 'mallet', 'shuffle', '13642551',
  '3..5.85. 7-5.3-.. 6..8.a8. 6-4.8-.. 4..6.96. 7-5.2-.. 5.79.75. 8--.5.3.');
const treasure = theme(129, 60, 'minor', 'bells', 'waltz', '16473151',
  '1358a- 8--63. 468b8- 9--72. 357a7- 8--53. 2579c- 8---..');

export function updateMusic(player, game) {
  const { state, building, boss, currentLevel } = game;
  if (state === 'paused' || state === 'complete') return player.stop();
  if (state === 'map') return player.tick(map);
  if (state === 'hideout') return player.tick(game.hideout.shop ? shop : hideout);
  if (state === 'bonus' || state === 'tunnel') return player.tick(treasure);
  const encounter = boss?.alive && boss.mode !== 'waiting';
  const song = encounter ? bosses[building] : currentLevel.secret ? treasure : rooms[building][currentLevel.world];
  player.tick(song, state === 'dead' ? 0 : encounter ? 2 : 1);
}
