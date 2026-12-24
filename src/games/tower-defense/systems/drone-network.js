import { vecDistSq } from '../../../shared/math-utils.js';
import { comboBurst, isHacked } from './tower-combos.js';

// Components are undirected: a long-range relay can reach a stock drone.
// A spanning tree and one receiver lead per tower keep dense layouts readable.
function connect(gs) {
  const links = gs.droneLinks = [];
  const drones = gs.towers.filter(t => t.type === 'support' && t.buffRadius > 0 && !isHacked(t, gs));
  const pending = new Set(drones);
  for (const tower of gs.towers) {
    tower.networkSize = 0;
    tower.droneBuff = null;
  }
  for (const root of pending) {
    pending.delete(root);
    const group = [root];
    const buff = { damage: 0, speed: 0, range: 0, detect: false };
    for (const drone of group) {
      buff.damage = Math.max(buff.damage, drone.buffDamage || 0);
      buff.speed = Math.max(buff.speed, drone.buffSpeed || 0);
      buff.range = Math.max(buff.range, drone.buffRange || 0);
      buff.detect ||= drone.ownDetectCloaked;
      for (const other of pending) {
        if (vecDistSq(drone, other) <= Math.max(drone.buffRadius, other.buffRadius) ** 2) {
          links.push({ from: drone, to: other, relay: true });
          group.push(other);
          pending.delete(other);
        }
      }
    }
    buff.damage += Math.min(group.length - 1, 3) * 0.05;
    for (const drone of group) {
      drone.networkSize = group.length;
      drone.droneBuff = buff;
    }
    if (group.length > 1 && root.lastNetworkSize !== group.length) {
      comboBurst(gs, root, 'link', 24, `LINK ×${group.length}`, '#7affbe');
    }
  }
  for (const t of gs.towers) {
    if (t.type === 'support') {
      t.lastNetworkSize = t.networkSize;
      continue;
    }
    if (isHacked(t, gs)) continue;
    let nearest = null;
    let distance = Infinity;
    for (const drone of drones) {
      const d = vecDistSq(t, drone);
      if (d > drone.buffRadius ** 2) continue;
      if (d < distance) {
        distance = d;
        nearest = drone;
      }
      const buff = drone.droneBuff;
      // A receiver in two independent fields takes the best of each
      // stat, but never bridges the networks or stacks the same bonus.
      if (!t.droneBuff) t.droneBuff = { ...buff };
      else {
        t.droneBuff.damage = Math.max(t.droneBuff.damage, buff.damage);
        t.droneBuff.range = Math.max(t.droneBuff.range, buff.range);
        t.droneBuff.speed = Math.max(t.droneBuff.speed, buff.speed);
        t.droneBuff.detect ||= buff.detect;
      }
      t.networkSize = Math.max(t.networkSize, drone.networkSize);
    }
    if (nearest) links.push({ from: nearest, to: t, relay: false });
  }
}

// Tower positions are fixed. Rebuild topology only on placement, removal,
// a drone upgrade or a hack transition, not on every combat frame.
export function applyDroneNetwork(gs) {
  let dirty = gs._networkCount !== gs.towers.length || !gs.droneLinks;
  gs._networkCount = gs.towers.length;
  for (const t of gs.towers) {
    const offline = isHacked(t, gs);
    if (offline !== t.offline || t._networkDirty) dirty = true;
    t.offline = offline;
    t._networkDirty = false;
  }
  if (dirty) connect(gs);

  gs.bonusCashPctTotal = 0;
  for (const tower of gs.towers) {
    const buff = tower.droneBuff;
    tower.buffed = !!buff && (tower.type !== 'support' || tower.networkSize > 1);
    tower.detectCloaked = !tower.offline && !!(tower.ownDetectCloaked || buff?.detect);
    if (!tower.offline) gs.bonusCashPctTotal += tower.bonusCashPct || 0;
    tower.effectiveDamage = Math.round(tower.damage * (1 + (buff?.damage || 0)) * 100) / 100;
    tower.effectiveFireRate = tower.fireRate * (1 - (buff?.speed || 0));
    tower.effectiveRange = tower.type === 'support' ? tower.buffRadius :
      Math.round(tower.range * (1 + (buff?.range || 0)) * 100) / 100;
  }
}
