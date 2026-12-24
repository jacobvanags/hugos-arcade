import { vecDistSq } from '../../../shared/math-utils.js';

// Render snapshots outlive their owners, including after the last wave stops ticking.
function burst(gs, e, kind) {
  const effects = gs.bossEffects ??= [];
  effects.push({
    kind, start: gs.gameTime ?? 0, x: e.x, y: e.y, angle: e.angle,
    color: e.color, size: e.size, type: e.type,
  });
  if (effects.length > 48) effects.shift();
}

function deploy(system, gs, boss, type) {
  return system.spawnEnemy(gs, type, boss.pathIndex, boss.spawnWave, boss);
}

export function initBoss(system, gs, boss) {
  boss.bossClock = 0;
  burst(gs, boss, 'entry');
  switch (boss.type) {
    case 'carrier': boss.actionTimer = 2.4; break;
    case 'worm': boss.actionTimer = 4.6; break;
    case 'hacker':
      boss.actionTimer = 2;
      boss.hackTargets = [];
      break;
    case 'aegis':
    case 'fortress': {
      boss.parts = {};
      const types = boss.type === 'aegis' ? ['generator'] : ['plating', 'drive'];
      for (const type of types) {
        const part = deploy(system, gs, boss, type);
        part.parentId = boss.id;
        boss.parts[type] = part;
      }
      positionParts(boss);
      break;
    }
  }
}

function offset(e, forward, lateral) {
  const cos = Math.cos(e.angle), sin = Math.sin(e.angle);
  e.x += forward * cos - lateral * sin;
  e.y += forward * sin + lateral * cos;
}

export function positionParts(boss) {
  for (const type in boss.parts) {
    const part = boss.parts[type];
    if (part.hp <= 0) continue;
    part.x = boss.x;
    part.y = boss.y;
    part.angle = boss.angle;
    part.pathProgress = boss.pathProgress;
    part.pathDistance = boss.pathDistance;
    if (type === 'generator') {
      // Orbit in world space, independent of abrupt turns in the path.
      part.angle = boss.bossClock * 1.4;
      offset(part, 46, 0);
    } else {
      const side = type === 'plating' ? 1 : -1;
      offset(part, side * 12, side * 30);
    }
  }
}

export function positionFighter(e, dt) {
  e.launchTime += dt;
  const spread = Math.max(0, 1 - e.launchTime / 1.1);
  offset(e, 0, e.launchSide * spread * (16 + 52 * (1 - spread)));
}

function hack(gs, boss) {
  const now = gs.gameTime ?? 0;
  const towers = gs.towers ?? [];
  if (!boss.hackTargets.length) {
    // Telegraph the exact pair before committing the pulse.
    boss.hackTargets = towers
      .filter(t => !(t.hackedUntil > now) && vecDistSq(t, boss) <= 155 ** 2)
      .sort((a, b) => vecDistSq(a, boss) - vecDistSq(b, boss))
      .slice(0, 2);
    boss.actionTimer = boss.hackTargets.length ? 0.85 : 0.3;
    return;
  }
  for (const tower of boss.hackTargets) {
    if (towers.includes(tower)) tower.hackedUntil = Math.max(tower.hackedUntil || 0, now + 2.6);
  }
  boss.hackTargets = [];
  boss.actionTimer = 5;
  burst(gs, boss, 'pulse');
}

// Called before path movement. Recompute speed from the underlying slow each
// tick so burrowing and broken drives never compound or cancel tower effects.
export function tickBoss(system, gs, boss, dt) {
  boss.bossClock += dt;
  if (boss.actionTimer != null) boss.actionTimer -= dt;
  switch (boss.type) {
    case 'carrier':
      if (boss.actionTimer <= 0 && boss.pathLength - boss.pathDistance > 125) {
        boss.actionTimer = 5.5;
        for (const side of [-1, 1]) {
          const ship = deploy(system, gs, boss, 'fighter');
          ship.launchSide = side;
          ship.launchTime = 0;
          ship.speed *= 1 + side * 0.09;
          ship.currentSpeed = ship.speed;
          positionFighter(ship, 0);
        }
      }
      break;
    case 'worm': {
      const nearExit = boss.pathLength - boss.pathDistance <= 100;
      if (boss.burrowed && (boss.actionTimer <= 0 || nearExit)) {
        boss.burrowed = false;
        boss.actionTimer = 4.6;
        burst(gs, boss, 'breach');
      } else if (!nearExit && boss.actionTimer <= 0) {
        boss.burrowed = true;
        boss.actionTimer = 1.55;
      }
      boss.currentSpeed = boss.speed * boss.slowFactor * (boss.burrowed ? 2.5 : 1);
      break;
    }
    case 'hacker':
      if (boss.actionTimer <= 0) hack(gs, boss);
      break;
    case 'fortress':
      boss.currentSpeed = boss.speed * boss.slowFactor * (boss.parts.drive.hp > 0 ? 1 : 0.65);
      break;
  }
}

export function removeBoss(gs, boss, killed) {
  if (killed) burst(gs, boss, 'death');
  if (!boss.parts) return;
  for (const part of Object.values(boss.parts)) {
    const index = gs.enemies.indexOf(part);
    if (index < 0) continue;
    part.hp = 0;
    if (killed) burst(gs, part, 'break');
    gs.enemies.splice(index, 1);
  }
}

export function breakPart(gs, part) {
  burst(gs, part, 'break');
  const index = gs.enemies.indexOf(part);
  if (index >= 0) gs.enemies.splice(index, 1);
}
