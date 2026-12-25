import { theme } from '../../../shared/soundtrack.js';

const command = theme(102, 57, 'minor', 'neon', 'lounge', '16374651',
  '1--.5.78 6--.3-.. a--9.75- 7--.9-.. 8.6-4-.. 3-6-8-.. 7--.529- 8---..53');
const workshop = theme(92, 60, 'major', 'keys', 'shuffle', '64153625',
  '3-.56-8. 6--.4.3. 5-.38--. 7--.2-.. 3.5-7.9- 8-.6.3.. 4-6.9-8. 7---..52');
const custom = theme(119, 59, 'minor', 'pulse', 'drive', '14176157',
  '1.3.5--3 4..68-64 5.3.1--5 7--.92.. 6.8.a--8 5--38-.. 9.7.5--2 7--.2.43');

export const mapThemes = {
  'space-station': theme(116, 57, 'minor', 'neon', 'drive', '16173647',
    '1--5.8-7 6--3.8-- 5--3.1-3 2--.7-9. a--7.5-7 8--6.3-- 4-6.8-b- 9---..75'),
  'crystal-caves': theme(98, 62, 'minor', 'bells', 'drift', '16457361',
    '8---.53. 6-.8.a-- b--8.6-. 7----.5. 9-.7.2-- 3--5.7-. 6.8.a--9 8----...'),
  'alien-planet': theme(113, 55, 'minor', 'reed', 'break', '14167451',
    '.15.3-.1 4--6.8.. .85.3-.5 6-.8a-.. .97.2-.7 8--6.4.. 5.7.9-75 3--1..3.'),
  'frozen-tundra': theme(94, 59, 'major', 'flute', 'drift', '64513645',
    '6---.38- 8--6.4-- 5---.79- 8----.5. 7---.59- a--8.6-- b--.8-64 5----...'),
  'asteroid-field': theme(137, 57, 'minor', 'pulse', 'break', '13761475',
    '1.15.35. 7-5.3.57 2.27.97. 8-6.3-.. 8.85.35. 6-8.b.86 7.79.72. 5--.257.'),
  'volcanic-core': theme(126, 53, 'minor', 'neon', 'march', '11641475',
    '1-1..531 1-1..578 6-6..386 4--.6-.. 8-8..538 b-8..648 9-7..297 5--.2-..'),
  'cyberpunk-city': theme(128, 58, 'minor', 'keys', 'drive', '61457361',
    '.6-8.a-8 5-.38-.5 .4-6.8-6 7-.59-.. .9-b.d-b a-.75-.3 6.8-a--9 8-..5.3.'),
  'quantum-rift': theme(144, 60, 'minor', 'pulse', 'break', '16573145',
    '85.38.53 6.8.a86. 75.29.75 2.7.9b9. a7.5a.75 8.5.358. b8.6b.86 9.7.5257'),
};

export function updateMusic(player, gs) {
  if (gs.gamePaused || gs.dialog || gs.gameResult || gs.state === 'victory' || gs.state === 'gameOver') {
    player.stop();
  } else if (gs.state === 'editor') {
    player.tick(workshop);
  } else if (gs.state !== 'playing') {
    player.tick(command);
  } else {
    const song = Object.hasOwn(mapThemes, gs.mapDef?.id) ? mapThemes[gs.mapDef.id] : custom;
    const boss = gs.bossWarningTimer > 0 || gs.enemies.some(e => e.isBoss);
    const combat = gs.wavePhase === 'active' || gs.enemies.length > 0;
    player.tick(song, boss ? 2 : combat ? 1 : 0);
  }
}
