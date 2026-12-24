import { isWaterAt } from '../data/terrain.js';
import { vecDistSq } from '../../../shared/math-utils.js';

export const CLOUD_LIFE = 2.5;
export const ARC_RANGE = 100;
const CLOUD_TICK = 0.5;
// Account for roundoff when the last pulse lands exactly on expiry.
const EPS = 1e-8;

export function isHacked(tower, gs) {
  return tower.hackedUntil > (gs.gameTime ?? 0);
}

// Keep the bursts, but coalesce text when a whole pack reacts at once.
export function comboBurst(gs, point, kind, radius, label, color) {
  const effects = gs.effects ??= [];
  const nearby = effects.find(fx => fx.kind === kind && fx.label &&
    fx.age < 0.45 && vecDistSq(fx, point) < 75 ** 2);
  effects.push({
    type: 'combo', kind, color, x: point.x, y: point.y, radius,
    label: nearby ? null : label, duration: nearby ? 0.45 : 1, age: 0, progress: 0,
  });
}

// A Cryo charge is distinct from generic slows (e.g. Pulse's EMP).
// Spend only the charge; the original movement penalty still runs its course.
export function primeFrost(enemy, duration) {
  enemy.frostTime = Math.max(enemy.frostTime || 0, duration);
}

export function mortarDamage(gs, enemy, damage) {
  if (!(enemy.frostTime > 0)) return damage;
  enemy.frostTime = 0;
  comboBurst(gs, enemy, 'shatter', 28, 'SHATTER ×2', '#a8f6ff');
  return damage * 2;
}

// Resolve targets before applying damage: a kill can splice the enemy array
// and spawn children. The two bonus arcs never re-hit the original chain.
export function dischargeTesla(gs, tower, targets, damage, allowFork = true) {
  const wet = e => gs.mapDef && isWaterAt(gs.mapDef, e.x, e.y);
  const charged = new Set(targets.filter(wet));
  if (charged.size) {
    const origin = charged.values().next().value;
    comboBurst(gs, origin, 'conduct', 43, 'CONDUCT +50%', '#65efff');
    if (allowFork) {
      const extras = gs.enemies.filter(e => e.hp > 0 && !e.burrowed && !targets.includes(e) &&
        vecDistSq(e, origin) <= ARC_RANGE ** 2 && wet(e))
        .sort((a, b) => vecDistSq(a, origin) - vecDistSq(b, origin)).slice(0, 2);
      for (const extra of extras) {
        charged.add(extra);
        targets.push(extra);
        gs.lightningChains.push({
          points: [{ x: origin.x, y: origin.y }, { x: extra.x, y: extra.y }],
          color: '#40eaff', timer: 0.22,
        });
      }
    }
  }
  for (const e of targets) {
    gs.enemySystem.damageEnemy(e, damage * (charged.has(e) ? 1.5 : 1), gs, tower.armorPierce || 0);
  }
}

export function leaveVenomCloud(gs, shot) {
  const clouds = gs.venomClouds ??= [];
  // Renew nearby deposits instead of piling up identical clouds on a boss.
  const cloud = clouds.find(c => vecDistSq(c, shot) < 16 ** 2);
  const radius = 32 + (shot.splashRadius || 0) * 0.4;
  if (cloud) {
    cloud.life = CLOUD_LIFE;
    cloud.radius = Math.max(cloud.radius, radius);
    cloud.dps = Math.max(cloud.dps, shot.dotDps);
  } else {
    clouds.push({ x: shot.x, y: shot.y, radius, dps: shot.dotDps, life: CLOUD_LIFE });
  }
}

export function updateCombos(dt, gs) {
  for (const enemy of gs.enemies) {
    if (enemy.frostTime > 0) enemy.frostTime = Math.max(0, enemy.frostTime - dt);
  }
  const clouds = gs.venomClouds;
  if (!clouds?.length) return;

  // One shared pulse clock: only the strongest overlapping cloud damages
  // each enemy. Do not add per-frame DOT stacks to the enemy system.
  let remaining = dt;
  while (remaining > 0 && clouds.length) {
    const untilTick = gs.cloudTick ?? CLOUD_TICK;
    const elapsed = Math.min(untilTick, remaining);
    remaining -= elapsed;
    gs.cloudTick = untilTick - elapsed;
    if (gs.cloudTick <= EPS) {
      gs.cloudTick = CLOUD_TICK;
      for (let i = gs.enemies.length - 1; i >= 0; i--) {
        const e = gs.enemies[i];
        if (e.hp <= 0 || e.burrowed) continue;
        let dps = 0;
        for (const cloud of clouds) {
          if (cloud.life + EPS >= elapsed && vecDistSq(e, cloud) <= cloud.radius ** 2) {
            dps = Math.max(dps, cloud.dps);
          }
        }
        if (dps) gs.enemySystem.damageEnemy(e, dps * 0.5 * CLOUD_TICK, gs, 999);
      }
    }
    for (let i = clouds.length - 1; i >= 0; i--) {
      clouds[i].life -= elapsed;
      if (clouds[i].life <= EPS) clouds.splice(i, 1);
    }
  }
  if (!clouds.length) gs.cloudTick = CLOUD_TICK;
}

export function igniteClouds(gs, impact, splashRadius, plasmaDamage) {
  const clouds = gs.venomClouds;
  if (!clouds?.length) return;
  for (let i = clouds.length - 1; i >= 0; i--) {
    const cloud = clouds[i];
    if (vecDistSq(impact, cloud) > (splashRadius + cloud.radius) ** 2) continue;
    clouds.splice(i, 1);
    const blast = cloud.radius + 20;
    comboBurst(gs, cloud, 'ignite', blast, 'IGNITION', '#ffc46a');
    for (let j = gs.enemies.length - 1; j >= 0; j--) {
      const e = gs.enemies[j];
      if (e.hp > 0 && !e.burrowed && vecDistSq(e, cloud) <= blast ** 2) {
        gs.enemySystem.damageEnemy(e, plasmaDamage + 2 * cloud.dps, gs, 999);
      }
    }
  }
  if (!clouds.length) gs.cloudTick = CLOUD_TICK;
}
