import { config } from '../config.js';
import { gimmicks } from '../data/gimmicks.js';
import { scoreValue } from './player-system.js';

const tile = config.tileSize;
const { gravity, jumpForce } = config.player;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const inSpan = (p, item) => Math.abs(p.x - item.x) < item.width / 2;
const railY = (item, x) => item.y + 56 * ((x - item.x) / item.width + 0.5);

// Keep motion, warnings, hitboxes and art on the same clock. All moving
// coordinates live on the level instance, never on the shared definitions.
function animate(item, time) {
  const t = time + item.offset;
  const { x, y, width, kind } = item;
  switch (kind) {
    case 'pin':
      item.cx = x + Math.sin(t * 1.9) * (width / 2 - 23);
      break;
    case 'cereal': {
      const fall = (t % 1.85) / 1.5;
      const cycle = Math.floor(t / 1.85);
      if (cycle !== item.cycle) item.taken = false;
      item.cycle = cycle;
      item.cx = x + Math.sin(fall * Math.PI * 2) * 14;
      item.cy = y - 142 * (1 - fall * fall);
      item.active = !item.taken && fall < 1;
      break;
    }
    case 'leaf':
      item.cx = x + Math.sin(t * 2) * 38;
      item.cy = y + Math.sin(t * 3) * 9;
      break;
    case 'vine': {
      const angle = Math.sin(t * 2.7) * 0.75;
      item.cx = x + Math.sin(angle) * 104;
      item.cy = y - 104 + Math.cos(angle) * 104;
      break;
    }
    case 'steam':
    case 'spray': {
      const pulse = t % 3;
      item.power = clamp(Math.min(pulse, 2.1 - pulse) * 4, 0, 1);
      item.active = item.power > 0.25;
      break;
    }
    case 'wind':
      item.power = 0.62 + 0.38 * Math.sin(t * 2.4);
      break;
    case 'tide':
      item.cy = y - 75 - 51 * Math.sin(t * 1.22);
      break;
    case 'laser':
    case 'bolt':
    case 'press': {
      const phase = t % (kind === 'laser' ? 3.2 : 3.8);
      item.warning = phase >= 1 && phase < 2;
      item.active = phase >= 2 && phase < (kind === 'laser' ? 3 : kind === 'press' ? 2.62 : 2.26);
      if (kind === 'press') {
        item.drop = clamp(Math.min((phase - 2) * 6, (3.18 - phase) * 1.8), 0, 1);
      }
      break;
    }
  }
}

export function setupWorld(game) {
  const level = game.currentLevel;
  const start = level.spawn.x + 100;
  const end = game.boss ? game.boss.x - 450 : level.width;
  const items = [];
  for (const def of level.devices ?? gimmicks[level.id] ?? []) {
    const radius = def.width / 2 || (def.kind === 'vine' ? 74 : def.kind === 'leaf' ? 68 : 20);
    if (def.x - radius < start || (def.exitX || def.x) + radius > end) continue;
    const item = { ...def, offset: (items.length * 1.37) % 3.8, cooldown: 0 };
    if (item.kind === 'shelf') {
      item.row = def.y / tile;
      item.col = (def.x - radius) / tile;
      item.end = (def.x + radius) / tile;
      const row = level.tiles[item.row];
      if (!row || !row.slice(item.col, item.end).every(v => v === 2)) continue;
    }
    animate(item, 0);
    items.push(item);
  }
  game.worldState = { items, player: game.player, ride: null, carry: 0, leaf: null };
}

function launch(game, force, sound, carry = 0) {
  const p = game.player;
  p.grounded = false;
  p.cutting = false;
  p.coyote = p.buffer = 0;
  p.vy = -force;
  p.canDoubleJump = true;
  p.airDash = true;
  game.worldState.carry = carry;
  game.sound(sound);
}

function updateShelf(game, item, dt) {
  if (!item.cooldown) return;
  item.cooldown = Math.max(0, item.cooldown - dt);
  const broken = item.cooldown > 0 && item.cooldown <= 2.2;
  if (broken === item.broken) return;
  item.broken = broken;
  game.currentLevel.tiles[item.row].fill(broken ? 0 : 2, item.col, item.end);
  if (broken && Math.abs(game.player.x - item.x) < 240) game.sound('slam');
}

function rideLine(game, item, dt, jump) {
  const { player: p, input, worldState: state } = game;
  const vine = item.kind === 'vine';
  const end = vine ? item.cx > item.x + 62 : p.x >= item.x + item.width / 2 - 8;
  const left = input.isDown('ArrowLeft') || input.isDown('KeyA');
  const right = input.isDown('ArrowRight') || input.isDown('KeyD');
  if (jump || end || left || input.isPressed('KeyC') || p.dashTimer) {
    item.cooldown = 0.55;
    state.ride = null;
    launch(game, jump || vine ? jumpForce : 245, 'dash', left ? 0 : 135);
    // Let updatePlayer consume the same press as a normal jump.
    if (jump) p.grounded = true;
    return;
  }
  const dx = vine ? clamp((item.cx - p.x) / dt, -320, 320) : item.speed;
  const target = vine ? item.cy + 12 : railY(item, p.x + dx * dt) + 22;
  // Keep the grip centered even when the rider releases the direction pad.
  p.vx = right ? config.player.speed : 0;
  p.flowX = dx - p.vx;
  p.vy = clamp((target - p.y) / dt, -380, 380) - gravity * dt;
  p.buffer = 0;
  p.cutting = false;
  p.grounded = false;
  p.canDoubleJump = true;
}

export function updateWorld(game, dt) {
  const { player: p, worldState: state, input } = game;
  if (!state || !p.alive || dt <= 0) return;
  // Checkpoint respawns replace the player but retain level and shelf clocks.
  if (state.player !== p) {
    state.player = p;
    state.ride = state.leaf = null;
    state.carry = 0;
  }
  const foot = p.y + p.height / 2;
  state.prevFoot = foot;
  const jump = input.isPressed('Space') || input.isPressed('ArrowUp') || input.isPressed('KeyW');
  if (p.grounded) state.carry = 0;
  p.flowX += state.carry;
  state.carry *= Math.exp(-2.4 * dt);

  for (const item of state.items) {
    const { x, y, kind, cx, active, warning } = item;
    item.prevY = item.cy;
    animate(item, game.levelTime);
    if (kind === 'shelf') {
      updateShelf(game, item, dt);
      continue;
    }
    item.cooldown = Math.max(0, item.cooldown - dt);
    const dx = Math.abs(p.x - x);
    if (dx < 260) {
      if (item.warning && !warning) game.sound('warning');
      if (item.active && !active && (kind === 'bolt' || kind === 'laser')) game.sound('zap');
      if (kind === 'press' && item.drop === 1 && !item.slammed) {
        game.sound('slam');
        game.shake(3);
      }
    }
    if (kind === 'press') item.slammed = item.drop === 1;
    if (state.ride) continue;
    switch (kind) {
      case 'leaf':
        if (state.leaf === item && p.grounded) p.flowX += (item.cx - cx) / dt;
        break;
      case 'wind':
        if (inSpan(p, item) && foot <= y + 8 && foot > y - 215) {
          p.flowX += item.speed * item.power * (p.grounded ? 0.25 : 1);
        }
        break;
      case 'belt':
      case 'current':
        if (inSpan(p, item) && foot <= y + 3 && foot >= y - (kind === 'belt' ? 2 : 26)) {
          p.flowX += item.speed;
          if (jump && p.grounded) state.carry = item.speed;
        }
        break;
      case 'tide': {
        const wet = inSpan(p, item) && foot > item.cy && foot <= y + 2;
        if (wet) {
          if (!item.wet && !item.cooldown) {
            game.sound('splash');
            item.cooldown = 0.55;
          }
          p.flowX += item.speed;
          p.canDoubleJump = true;
          // Deep water floats the mouse over spikes; jump to swim out.
          const depth = foot - item.cy;
          p.vy = Math.min(p.vy, Math.max(-165, 85 - depth * 7) - gravity * dt);
        }
        item.wet = wet;
        break;
      }
      case 'steam':
      case 'spray': {
        const spray = kind === 'spray';
        const height = y - foot;
        if (item.active && height >= -4 && height < item.power * (spray ? 92 : 116)
            && dx < (spray ? 23 + height * 0.38 : 19)) {
          if (!item.cooldown) game.sound(spray ? 'splash' : 'bounce');
          item.cooldown = 0.5;
          if (spray) p.flowX += 105;
          p.vy = Math.min(p.vy, spray ? -325 : -385);
          p.canDoubleJump = true;
        }
        break;
      }
    }
  }
  if (state.ride) rideLine(game, state.ride, dt, jump);
}

function hit(game, item) {
  if (!game.hurtPlayer(1)) return;
  game.worldState.ride = null;
  item.cooldown = 0.4;
}

export function afterWorld(game, dt) {
  const { player: p, worldState: state } = game;
  if (!state || !p.alive || dt <= 0) return;
  const foot = p.y + p.height / 2;
  const head = p.y - p.height / 2;
  const standing = state.leaf;
  state.leaf = null;
  if (state.ride && p.grounded) {
    state.ride.cooldown = 0.4;
    state.ride = null;
  }
  for (const item of state.items) {
    const { kind, x, y, cx, cy, active, cooldown } = item;
    const dx = Math.abs(p.x - x);
    if (dx > (item.width || 0) / 2 + 110) continue;
    switch (kind) {
      case 'toast':
        if (!cooldown && !p.dashTimer && dx < 22 && foot >= y - 13 && foot <= y + 1 && p.vy >= 0) {
          item.cooldown = 0.75;
          launch(game, jumpForce * 1.45, 'bounce');
        }
        break;
      case 'pin':
        if (!cooldown && Math.abs(p.x - cx) < 23 && foot >= y - 20 && head < y - 1) {
          if (state.prevFoot < y - 12 && p.vy >= 0) {
            item.cooldown = 0.8;
            launch(game, jumpForce, 'bounce');
          } else hit(game, item);
        }
        break;
      case 'cereal':
        if (active && Math.abs(p.x - cx) < 19 && Math.abs(p.y - cy) < 22) {
          item.taken = true;
          item.active = false;
          item.cooldown = 0.42;
          item.catchY = cy;
          p.canDoubleJump = true;
          if (!item.scored) p.score += scoreValue(p, 50);
          item.scored = true;
          game.sound('pickup');
        }
        break;
      case 'shelf':
        if (!cooldown && inSpan(p, item) && p.grounded && foot === y) {
          item.cooldown = 2.85;
          game.sound('warning');
        }
        break;
      case 'leaf':
        if (!state.ride && Math.abs(p.x - cx) < 32 && p.vy >= 0
            && state.prevFoot <= item.prevY + 3 && (foot >= cy || standing === item)) {
          state.leaf = item;
          p.y = cy - p.height / 2;
          p.vy = 0;
          p.grounded = true;
          p.canDoubleJump = true;
        }
        break;
      case 'zip':
      case 'vine': {
        const close = kind === 'vine'
          ? Math.abs(p.x - cx) < 24 && Math.abs(p.y - cy - 12) < 30
          : inSpan(p, item) && Math.abs(p.y - railY(item, p.x) - 22) < 21;
        if (!cooldown && !state.ride && !p.dashTimer && !p.grounded && close && p.vx >= 0) {
          state.ride = item;
          game.sound('pickup');
        }
        break;
      }
      case 'pipe':
        if (!cooldown && !p.dashTimer && dx < 19 && foot >= y - 10 && foot <= y + 1 && p.vy >= 0) {
          p.x = item.exitX;
          p.y = item.exitY - p.height / 2 - 12;
          item.cooldown = 0.9;
          launch(game, jumpForce, 'splash', 55);
          return;
        }
        break;
      case 'bolt':
        if (active && dx < 17 && foot > y - 225 && head < y) hit(game, item);
        break;
      case 'laser':
        if (active && inSpan(p, item) && foot > y - 17 && head < y - 12) hit(game, item);
        break;
      case 'press':
        if (active && dx < 28 && foot > y - 96 && head < y - 86 + 86 * item.drop) hit(game, item);
        break;
    }
    if (!p.alive) return;
  }
}
