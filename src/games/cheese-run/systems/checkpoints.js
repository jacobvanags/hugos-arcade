import { config } from '../config.js';

// Anchor flags to solid ground, never a crumbling or moving ledge. Crossing
// the flag's vertical line counts even when taking an upper route.
export function checkpointFlags(level, boss) {
  const { tiles, goal, spawn } = level;
  const ts = config.tileSize;
  const floor = tiles.length - 1;
  const targets = [goal.x * .48];
  if (goal.x > 2100) targets.push(goal.x * .78);
  if (boss) targets.push(boss.x - 335);
  const flags = [];
  for (const target of targets.sort((a, b) => a - b)) {
    if (target < spawn.x + 110 || (flags.length && target - flags.at(-1).x < 230)) continue;
    const start = Math.floor(target / ts);
    for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      const col = start + d;
      if (tiles[floor][col] !== 1 || tiles[floor - 1][col] !== 0) continue;
      if (tiles[floor - 2][col] === 1) continue;
      const x = (col + .5) * ts;
      if (x < spawn.x + 90) continue;
      // A respawn on a conveyor, jet or laser is not safe even on solid tiles.
      if (level.devices?.some(d => d.y === floor * ts && Math.abs(x - d.x) < (d.width / 2 || ts))) continue;
      flags.push({ x, y: floor * ts - config.player.height / 2, lit: false });
      break;
    }
  }
  return flags;
}

export function drawFlags(ctx, flags, time) {
  ctx.save();
  for (const { x, y, lit } of flags) {
    ctx.save();
    ctx.translate(x, y + 12);
    const color = lit ? '#8cffe1' : '#ffbd47';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#38243d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.lineTo(0, -3);
    ctx.stroke();
    ctx.strokeStyle = '#fff6d2';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -62, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(1, -58);
    ctx.quadraticCurveTo(14, -61, 31, -49 + 3 * Math.sin(time * 4));
    ctx.lineTo(1, -36);
    ctx.closePath();
    ctx.strokeStyle = '#38243d';
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#38243d';
    ctx.font = 'bold 13px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(lit ? '✓' : '•', 10, -44);
    ctx.fillRect(-8, -5, 16, 5);
    ctx.fillStyle = color;
    ctx.fillRect(-5, -6, 10, 3);
    ctx.restore();
  }
  ctx.restore();
}
