import { config } from '../config.js';
import { clamp } from '../../../shared/math-utils.js';

/**
 * Creates and manages the player (mouse) state and physics.
 */
export function createPlayer(spawnX, spawnY, unlockedWeapons) {
  return {
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    width: config.player.width,
    height: config.player.height,
    facing: 1,            // 1 = right, -1 = left
    grounded: false,
    onWall: 0,            // -1 = left wall, 1 = right wall, 0 = none
    canDoubleJump: true,
    extraJumpUsed: false,
    coyote: 0, buffer: 0, wallGrace: 0, wallSide: 0, kickTimer: 0,
    dashTimer: 0, dashCooldown: 0, dashDir: 1, airDash: true,
    flowX: 0, slippery: false, cutting: false,
    clock: 0, recoil: 0, landTimer: 0, motion: null,
    petX: spawnX - 28, petY: spawnY - 20,
    hp: config.player.maxHP,
    maxHP: config.player.maxHP,
    alive: true,
    invincibleTimer: 0,
    fireCooldown: 0,
    animTime: 0,
    damageTaken: false,
    score: 0,
    catsDefeated: 0,

    // Weapon inventory
    weapons: unlockedWeapons || ['pistol'],
    mods: [],
    currentWeaponIdx: 0,
  };
}

/**
 * Returns the current weapon definition.
 */
export function getCurrentWeapon(player) {
  const weaponId = player.weapons[player.currentWeaponIdx];
  const w = config.weapons[weaponId] || config.weapons.pistol;
  const rapid = player.mods?.includes('rapid');
  const power = player.mods?.includes('power');
  const spread = player.mods?.includes('spread');
  if (!rapid && !power && !spread) return w;
  // fireRate is seconds between shots. Combine rate multipliers before
  // converting back to a delay so equip order never changes the result.
  const weapon = { ...w, fireRate: w.fireRate / ((rapid ? 1.3 : 1) * (power ? .8 : 1)) };
  if (power) weapon.damage++;
  if (spread) {
    weapon.pellets = (w.pellets || 1) + 2;
    weapon.spread = .18;
  }
  return weapon;
}

const jumps = ['Space', 'ArrowUp', 'KeyW'];
export const dashDelay = player => config.player.dashCooldown * (player.mods.includes('dash') ? 0.5 : 1);
export const scoreValue = (player, points) => points * (player.mods.includes('points') ? 2 : 1);
const countdowns = ['coyote', 'buffer', 'kickTimer', 'wallGrace', 'dashTimer', 'dashCooldown',
  'fireCooldown', 'invincibleTimer', 'recoil', 'landTimer'];

// Save a late press for the landing instead of burning the second jump
// just above a shelf. Ignore platforms we are still passing through.
function aboutToLand(p, tiles, ts) {
  if (p.vy <= 0) return false;
  const feet = p.y + p.height / 2;
  const row = Math.ceil(feet / ts);
  if (row * ts - feet > Math.min(24, p.vy * 0.09 + 4)) return false;
  for (const x of [p.x - 8, p.x, p.x + 8]) {
    const tile = tiles[row]?.[Math.floor(x / ts)];
    if (tile === 1 || tile === 2) return true;
  }
  return false;
}

/**
 * Updates player movement, physics, and tile collision.
 */
export function updatePlayer(player, input, tiles, dt) {
  if (!player.alive) return;

  const cfg = config.player;
  const ts = config.tileSize;
  player.clock += dt;
  player.motion = null;
  for (const k of countdowns) player[k] = Math.max(0, player[k] - dt);
  const dir = Number(input.isDown('ArrowRight') || input.isDown('KeyD'))
    - Number(input.isDown('ArrowLeft') || input.isDown('KeyA'));
  if (dir && !player.kickTimer && !player.dashTimer) player.facing = dir;
  if (jumps.some(k => input.isPressed(k))) player.buffer = cfg.jumpBuffer;

  const wasGrounded = player.grounded;
  if (wasGrounded) {
    player.extraJumpUsed = false;
    player.coyote = player.pet === 'bunny' ? .3 : cfg.coyoteTime;
    player.wallGrace = 0;
    player.airDash = true;
  }
  player.onWall = 0;
  if (!wasGrounded && !player.kickTimer && !player.dashTimer) {
    for (const side of [-1, 1]) {
      const col = Math.floor((player.x + side * (player.width / 2 + 2)) / ts);
      if (isSolid(tiles, col, Math.floor((player.y - 6) / ts)) ||
          isSolid(tiles, col, Math.floor((player.y + 6) / ts))) {
        player.wallSide = side;
        player.wallGrace = 0.09;
        if (side === dir) player.onWall = side;
        break;
      }
    }
  }

  if (!player.dashCooldown && (wasGrounded || player.airDash) &&
      (input.isPressed('KeyC') || input.isPressed('ShiftLeft') || input.isPressed('ShiftRight'))) {
    player.dashDir = dir || player.facing;
    player.dashTimer = cfg.dashDuration;
    player.dashCooldown = dashDelay(player);
    player.airDash = false;
    player.cutting = false;
    player.onWall = player.wallGrace = player.kickTimer = 0;
    player.motion = 'dash';
  }
  if (player.dashTimer) {
    player.vx = player.dashDir * cfg.dashSpeed;
    player.vy = 0;
  } else {
    // A wall kick has a short committed launch before air steering returns.
    if (!player.kickTimer) {
      const rate = player.slippery && wasGrounded ? (dir ? 610 : 125)
        : wasGrounded ? (dir ? 2200 : 2650) : (dir ? 1500 : 840);
      const step = rate * dt * (!wasGrounded && player.pet === 'butterfly' ? 2 : 1);
      const speed = cfg.speed * (player.mods.includes('sprint') ? 1.2 : 1);
      player.vx += clamp(dir * speed - player.vx, -step, step);
      player.vx = clamp(player.vx, -cfg.wallJumpForceX, cfg.wallJumpForceX);
    }
    if (player.buffer) {
      if (player.coyote) {
        player.motion = 'jump';
        player.vy = -cfg.jumpForce;
      } else if (player.wallGrace) {
        player.motion = 'wall';
        player.facing = -player.wallSide;
        player.vx = player.facing * cfg.wallJumpForceX;
        player.vy = -cfg.wallJumpForceY;
        player.kickTimer = 0.145;
        player.onWall = 0;
        player.airDash = true;
      } else if (player.canDoubleJump && !aboutToLand(player, tiles, ts)) {
        player.motion = 'double';
        player.vy = -cfg.doubleJumpForce;
        if (player.pet === 'bird') {
          player.airDash = true;
          player.dashCooldown = 0;
        }
      }
      if (player.motion) {
        if (player.mods.includes('jump')) player.vy *= 1.2;
        if (player.motion !== 'double') player.extraJumpUsed = false;
        const extra = player.mods.includes('triple') && !player.extraJumpUsed;
        player.canDoubleJump = player.motion !== 'double' || extra;
        if (player.motion === 'double') player.extraJumpUsed = true;
        player.buffer = player.coyote = player.wallGrace = 0;
        player.cutting = true;
      }
    }
    if (player.cutting && !jumps.some(k => input.isDown(k))) {
      if (player.vy < -210) player.vy = -210;
      player.cutting = false;
    }
    const glide = player.mods.includes('glide') && jumps.some(k => input.isDown(k));
    const limit = player.onWall ? cfg.wallSlideSpeed : glide ? 140 : cfg.maxFallSpeed;
    player.vy = Math.min(limit, player.vy + cfg.gravity * dt);
    if (player.vy >= 0) player.cutting = false;
  }

  const dx = (player.vx + (player.dashTimer ? 0 : player.flowX)) * dt;
  player.x += dx;
  resolveCollisionX(player, tiles, ts, dx);
  if (player.dashTimer && !player.vx) player.dashTimer = 0;

  const prevY = player.y;
  const impact = player.vy;
  player.y += player.vy * dt;
  player.grounded = false;
  resolveCollisionY(player, tiles, ts, prevY);

  if (player.grounded) {
    player.canDoubleJump = true;
    player.airDash = true;
    player.onWall = 0;
    if (!wasGrounded && impact > 220) {
      player.landTimer = 0.12;
      player.motion = 'land';
    }
  }

  // ─── Spike check — any overlap with spike tiles damages ───
  {
    const hw = player.width / 2;
    const hh = player.height / 2;
    const sLeft = Math.floor((player.x - hw + 2) / ts);
    const sRight = Math.floor((player.x + hw - 2) / ts);
    const sTop = Math.floor((player.y - hh + 2) / ts);
    const sBot = Math.floor((player.y + hh - 2) / ts);
    player._touchedSpike = false;
    for (let r = sTop; r <= sBot; r++) {
      for (let c = sLeft; c <= sRight; c++) {
        if (isSpike(tiles, c, r)) {
          player._touchedSpike = true;
        }
      }
    }
  }

  // ─── Weapon switching (Q/E or 1-4) ───
  if (player.weapons.length > 1) {
    if (input.isPressed('KeyQ')) {
      player.currentWeaponIdx = (player.currentWeaponIdx - 1 + player.weapons.length) % player.weapons.length;
    }
    if (input.isPressed('KeyE')) {
      player.currentWeaponIdx = (player.currentWeaponIdx + 1) % player.weapons.length;
    }
    for (let i = 0; i < Math.min(player.weapons.length, 4); i++) {
      if (input.isPressed(`Digit${i + 1}`)) {
        player.currentWeaponIdx = i;
      }
    }
  }

  // Animation
  if (player.vx !== 0) {
    player.animTime += dt;
  } else {
    player.animTime = 0;
  }

  // Fall off bottom = death
  if (player.y > tiles.length * ts + 100) {
    player.hp = 0;
    player.alive = false;
  }
}

/**
 * Damages the player if not invincible.
 */
export function damagePlayer(player, amount) {
  if (player.invincibleTimer > 0 || player.dashTimer > 0 || !player.alive) return false;
  if (player.pet === 'ghost' && !player.booUsed) {
    player.booUsed = true;
    player.invincibleTimer = config.player.invincibleTime;
    return false;
  }
  player.hp -= amount;
  player.damageTaken = true;
  player.invincibleTimer = config.player.invincibleTime * (player.mods.includes('guard') ? 2 : 1);
  if (player.hp <= 0) {
    player.hp = 0;
    player.alive = false;
  }
  return true;
}

/**
 * Check if player can fire, and reset cooldown.
 */
export function tryShoot(player, input, targetInSight = true) {
  if (!player.alive) return false;
  if (player.fireCooldown > 0) return false;

  const weapon = getCurrentWeapon(player);
  const fireInput = (player.autoFire && targetInSight) ||
    input.isPressed('KeyZ') || input.isPressed('KeyX') || input.getMouse().clicked ||
    (weapon.auto && (input.isDown('KeyZ') || input.isDown('KeyX') || input.getMouse().down));

  if (fireInput) {
    player.fireCooldown = weapon.fireRate;
    player.recoil = 0.09;
    return true;
  }
  return false;
}

// ─── Tile Collision Helpers ──────────────────────────────────────

function isSolid(tiles, col, row) {
  if (row < 0 || row >= tiles.length) return false;
  if (col < 0 || col >= tiles[0].length) return true; // walls
  return tiles[row][col] === 1; // solid block
}

function isPlatform(tiles, col, row) {
  if (row < 0 || row >= tiles.length || col < 0 || col >= tiles[0].length) return false;
  return tiles[row][col] === 2;
}

function isSpike(tiles, col, row) {
  if (row < 0 || row >= tiles.length || col < 0 || col >= tiles[0].length) return false;
  return tiles[row][col] === 3;
}

function isSpring(tiles, col, row) {
  if (row < 0 || row >= tiles.length || col < 0 || col >= tiles[0].length) return false;
  return tiles[row][col] === 4;
}

function resolveCollisionX(player, tiles, ts, dx) {
  const hw = player.width / 2;
  const hh = player.height / 2;

  const top = Math.floor((player.y - hh) / ts);
  const bot = Math.floor((player.y + hh - 1) / ts);

  if (dx < 0) {
    const col = Math.floor((player.x - hw) / ts);
    for (let r = top; r <= bot; r++) {
      if (isSolid(tiles, col, r)) {
        player.x = (col + 1) * ts + hw;
        player.vx = 0;
        break;
      }
    }
  } else if (dx > 0) {
    const col = Math.floor((player.x + hw) / ts);
    for (let r = top; r <= bot; r++) {
      if (isSolid(tiles, col, r)) {
        player.x = col * ts - hw;
        player.vx = 0;
        break;
      }
    }
  }

  // Clamp to level bounds
  player.x = Math.max(hw, player.x);
  if (tiles[0]) {
    player.x = Math.min(tiles[0].length * ts - hw, player.x);
  }
}

function resolveCollisionY(player, tiles, ts, prevY) {
  const hw = player.width / 2;
  const hh = player.height / 2;

  const left = Math.floor((player.x - hw + 0.01) / ts);
  const right = Math.floor((player.x + hw - 0.01) / ts);

  if (player.vy > 0) {
    // Falling — check ground & platforms
    const row = Math.floor((player.y + hh) / ts);
    for (let c = left; c <= right; c++) {
      if (isSolid(tiles, c, row)) {
        player.y = row * ts - hh;
        player.vy = 0;
        player.grounded = true;
        break;
      }
      // One-way platforms — use actual previous Y, not hardcoded frame time
      if (isPlatform(tiles, c, row) && player.vy > 0) {
        const prevBottom = (prevY !== undefined ? prevY : player.y) + hh;
        if (prevBottom <= row * ts + 4) {
          player.y = row * ts - hh;
          player.vy = 0;
          player.grounded = true;
          break;
        }
      }
      // Springs
      if (isSpring(tiles, c, row)) {
        player.y = row * ts - hh;
        player.vy = -config.player.jumpForce * 1.5;
        player.motion = 'bounce';
        player.coyote = 0;
        player.cutting = false;
        player.grounded = false;
        player.canDoubleJump = true;
        break;
      }
    }
  } else if (player.vy < 0) {
    // Rising — check ceiling
    const row = Math.floor((player.y - hh) / ts);
    for (let c = left; c <= right; c++) {
      if (isSolid(tiles, c, row)) {
        player.y = (row + 1) * ts + hh;
        player.vy = 0;
        break;
      }
    }
  }
}
