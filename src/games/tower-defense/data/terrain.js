import { config, pixelToCell } from '../config.js';

// Map-local centres and radii. Crossings cover every lane, with room on
// either bank for a Tesla coil. Editor maps supply their own painted cells.
const crossings = {
  'space-station': [[205, 260, 54, 36], [440, 352, 38, 62]],
  'crystal-caves': [[320, 320, 62, 33], [580, 430, 38, 60]],
  'alien-planet': [[266, 330, 43, 68], [509, 192, 66, 40]],
  'frozen-tundra': [[426, 204, 58, 54], [256, 436, 71, 40]],
  'asteroid-field': [[338, 300, 74, 37], [535, 360, 60, 42]],
  'volcanic-core': [[390, 404, 62, 72], [390, 610, 64, 36]],
  'cyberpunk-city': [[400, 180, 36, 56], [520, 300, 61, 36]],
  'quantum-rift': [[376, 346, 72, 57], [199, 133, 60, 42]],
};

const pools = new Map();
for (const [id, shapes] of Object.entries(crossings)) {
  const cells = [];
  for (let row = 0; row < config.gridRows; row++) {
    for (let col = 0; col < config.gridCols; col++) {
      const x = (col + 0.5) * config.cellSize;
      const y = (row + 0.5) * config.cellSize;
      if (shapes.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)) {
        cells.push({ col, row, type: 'water' });
      }
    }
  }
  pools.set(id, cells);
}

export function terrainFor(mapDef) {
  return mapDef?.terrain ?? pools.get(mapDef?.id) ?? [];
}

export function isWaterAt(mapDef, x, y) {
  const { col, row } = pixelToCell(x, y);
  return terrainFor(mapDef).some(cell => cell.type === 'water' && cell.col === col && cell.row === row);
}
