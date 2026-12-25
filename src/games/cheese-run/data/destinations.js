// Keep the House at indices 0–20: old checkpoints, maps, shop hints and
// secret rewards all refer to those exact indices.
export const mainCount = 18;
export const courseCount = 21;
export const destinations = [
  { name: 'House' },
  {
    name: 'Mansion',
    rooms: ['Grand Hall', 'Library', 'Glasshouse', 'Catacombs', 'Ballroom', 'Clock Tower'],
    bosses: ['Duke Flambé', 'Book Baron', 'Rose Regent', 'Count Ripple', 'The Masque', 'Clockwork Earl'],
    rewards: ['Ruby Brooch', 'Silver Chalice', 'Clockwork Heart'],
    courses: [
      ['Velvet Stairs', 'Apjrasb'],
      ['Portrait Passage', 'sbpkArjf'],
      ['Banquet Crash', 'rpjAb'],
      ['Bookshelf Bend', 'Aftbsfja'],
      ['The Rolling Ladder', 'trAfjbfsp'],
      ['Overdue Trouble', 'fbsftA'],
      ['Orchid Walk', 'vjlravsb'],
      ['Vine Swing', 'lavjvsjlb'],
      ['Thorn Throne', 'rvljsb'],
      ['Candlelit Crypt', 'wdjtbwsA'],
      ['The Lost Chapel', 'sdwkjAftb'],
      ['Sunken Crown', 'dwrjws'],
      ['Chandelier Chase', 'Azgjvzrb'],
      ['Midnight Waltz', 'gbszpjgafr'],
      ['Masquerade', 'vzgrsjb'],
      ['Pendulum Path', 'bmprtjxfA'],
      ['Behind the Dial', 'mfxajkprtb'],
      ['The Thirteenth Bell', 'pmbxtfj'],
      ['The Hidden Gallery', 'sAfzpajvr'],
      ['The Family Tomb', 'djswtfxwa'],
      ['The Music Box', 'mgxzbpfjtr'],
    ],
  },
  {
    name: 'Hotel',
    rooms: ['Lobby', 'Buffet', 'Pool Deck', 'Laundry', 'Sky Lounge', 'Penthouse'],
    bosses: ['Chef Soufflé', 'Brunch Bandit', 'Lifeguard Lynx', 'Suds Captain', 'Sky Porter', 'The Grand Manager'],
    rewards: ['Golden Bell', 'Pearl Button', 'Penthouse Pass'],
    courses: [
      ['Check-In Dash', 'Bbrmtjs'],
      ['Bellhop Express', 'mrBjskbp'],
      ['Room Service', 'apmBr'],
      ['Waffle Stack', 'trfBpstb'],
      ['Dessert Trolley', 'ptbmrfjBt'],
      ['Last Croissant', 'trbpfa'],
      ['Diving Boards', 'rljwvbda'],
      ['Lazy River', 'dlvwjdslr'],
      ['Deep End', 'vlrdjw'],
      ['Spin Cycle', 'mrwdjtfB'],
      ['Laundry Chute', 'jmdfrkwtB'],
      ['Bubble Trouble', 'wmrdtj'],
      ['Balcony Breeze', 'gzBbgjzrv'],
      ['Neon Nights', 'bxzgsjvztm'],
      ['Rooftop Rush', 'zgavjxb'],
      ['Express Lift', 'rmxjBtfxsa'],
      ['Do Not Disturb', 'xfpmkarjxb'],
      ['Late Checkout', 'xmzpjtfb'],
      ['The Coat Check', 'Bfmrzajtp'],
      ['Linen Labyrinth', 'wdxrmfjbs'],
      ['The Sky Suite', 'gzmxrvjbzt'],
    ],
  },
];

// Each letter is a nine-tile encounter. Landing strips at both ends let
// the lower recovery route and the higher cheese route rejoin safely.
function courseRows(plan, boss) {
  const floor = 14;
  const end = 6 + plan.length * 9;
  const width = end + (boss ? 26 : 7);
  const rows = Array.from({ length: floor + 1 }, (_, r) => Array(width).fill(r === floor ? '#' : '.'));
  const devices = [];
  rows[13][2] = 'S';
  rows[13][width - 3] = 'G';
  for (const [i, piece] of [...plan].entries()) {
    const x = 6 + i * 9;
    const put = (col, row, value) => { rows[row][x + col] = value; };
    const ledge = (col, row, size, prize = 'c') => {
      rows[row].fill('=', x + col, x + col + size);
      if (prize) put(col + Math.floor(size / 2), row - 1, prize);
    };
    const device = (kind, col, row, span = 0, speed = 0) => devices.push({
      kind, x: (x + col) * 32, y: row * 32, width: span * 32, speed,
    });
    const gap = () => rows[floor].fill('.', x + 3, x + 6);
    switch (piece) {
      case 'A': // Grand staircase, with a return jump to the chandelier.
        for (let j = 0; j < 3; j++) {
          for (let r = 13 - j; r <= 13; r++) rows[r].fill('#', x + 1 + j * 2, x + 3 + j * 2);
          put(1 + j * 2, 12 - j, 'c');
        }
        ledge(3, 8, 3); ledge(0, 5, 3); put(2, 4, 'c'); break;
      case 'B': // Luggage stacks, with a spring between them.
        rows[13].fill('#', x + 1, x + 3);
        rows[13].fill('#', x + 6, x + 8);
        rows[12].fill('#', x + 6, x + 8);
        put(1, 12, 'c'); put(4, 13, '~'); put(7, 11, 'c');
        ledge(0, 9, 3); ledge(5, 7, 4); put(6, 6, 'c'); break;
      case 'a': // Staircase
        ledge(0, 11, 4); ledge(5, 8, 4); ledge(1, 5, 3); put(6, 13, '1'); break;
      case 'b': // Descending balconies
        ledge(0, 9, 4); ledge(5, 11, 3); put(3, 13, '2'); break;
      case 'j': // Broken floor
        gap(); ledge(2, 11, 5); put(7, 13, 'c'); break;
      case 's': // Spring to a high shelf
        put(1, 13, '~'); ledge(3, 8, 5); put(6, 7, 'c'); put(5, 13, '3'); ledge(0, 5, 3, 'h'); break;
      case 'p':
        device('pin', 4.5, floor, 7); ledge(3, 10, 3); break;
      case 'r':
        device('steam', 2, floor); ledge(4, 10, 4); put(6, 13, '^'); break;
      case 'f':
        ledge(1, 11, 4); device('shelf', 3, 11, 4); ledge(6, 9, 3); put(5, 13, '1');
        ledge(2, 6, 3); device('shelf', 3.5, 6, 3); break;
      case 't':
        ledge(3, 11, 3); device('cereal', 4.5, 11); put(7, 13, '4'); break;
      case 'v':
        gap(); device('vine', 4.5, 10); put(4, 8, 'c'); ledge(7, 11, 2); break;
      case 'l':
        device('leaf', 4.5, 11); ledge(6, 8, 3); put(4, 13, '^'); break;
      case 'w':
        device('tide', 4.5, floor, 7, 45); ledge(2, 9, 4); put(6, 13, '^'); break;
      case 'd':
        device('current', 4.5, floor, 7, 95); device('spray', 5, floor); ledge(0, 11, 3); ledge(6, 9, 3); break;
      case 'z':
        gap(); ledge(0, 11, 2); device('zip', 4.5, 7, 9, 370); put(5, 9, 'c'); break;
      case 'g':
        device('wind', 4.5, floor, 7, i % 2 ? -72 : 106); device('bolt', 6, floor); ledge(2, 10, 4); break;
      case 'm':
        device('belt', 4.5, floor, 7, i % 2 ? -85 : 135); put(6, 13, '3'); ledge(1, 11, 4); break;
      case 'x':
        device('laser', 3, floor, 4); device('press', 7, floor); ledge(1, 11, 4); break;
      case 'k': // Key on the top step, door at the foot of the stairs.
        ledge(0, 11, 4); ledge(4, 8, 4, null); break;
      default: throw new Error(`Unknown course piece: ${piece}`);
    }
  }
  rows[13][end + 1] = 'h';
  if (boss) {
    rows[13][end + 13] = '5';
    rows[10].fill('=', end + 4, end + 8);
    rows[10].fill('=', end + 18, end + 22);
    rows[9][end + 6] = rows[9][end + 19] = 'c';
  }
  return { rows: rows.map(row => row.join('')), devices };
}

export function buildCourses(parse) {
  return destinations.slice(1).flatMap(({ courses, bosses }, index) => {
    const building = index + 1;
    return courses.map(([name, plan], number) => {
      const secret = number >= mainCount;
      const world = secret ? [0, 3, 5][number - mainCount] : Math.floor(number / 3);
      const boss = !secret && number % 3 === 2;
      const { rows, devices } = courseRows(plan, boss);
      return {
        id: building * courseCount + number + 1, building, world, name, secret, devices,
        bossName: boss ? bosses[world] : null, ...parse(rows),
      };
    });
  });
}

export const extraSecrets = destinations.slice(1).flatMap(({ courses, rewards }, index) =>
  [1, 10, 16].map((course, i) => {
    const offset = (index + 1) * courseCount;
    const col = 6 + courses[course][1].indexOf('k') * 9;
    return {
      world: [0, 3, 5][i], levelIdx: offset + course,
      trigger: { type: 'key', label: 'Pass', x: (col + 6.5) * 32, y: 8 * 32 - 12, width: 16, height: 12 },
      door: { x: (col + 7.5) * 32, y: 14 * 32 - 12, width: 28, height: 32, visual: index === 0 ? 'mansion' : 'hotel' },
      tunnel: { duration: 3.5 },
      bonusRoomId: ['kitchenBonus', 'gardenBonus', 'warehouseBonus'][i],
      reward: { name: rewards[i], unlocksLevelIdx: offset + mainCount + i },
    };
  }));
