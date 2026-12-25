import { config } from '../config.js';

// Each row starts with the signature move for that phase. The first tell is
// guarded so a single close-range burst cannot skip an entire phase.
const encounters = [
  {
    color: '#ff965a', intro: 'Jump on the toaster to stun the chef!',
    moves: [['pan', 'slam', 'oil'], ['slam', 'pan', 'oil'], ['oil', 'slam', 'pan', 'slam']],
  },
  {
    color: '#ffc454', intro: 'Vault the charge. Watch for falling jars!',
    moves: [['roll', 'peas'], ['jars', 'roll', 'peas'], ['peas', 'jars', 'roll']],
  },
  {
    color: '#a5ec63', intro: 'Keep moving when the roots glow.',
    moves: [['roots', 'seeds'], ['bloom', 'roots', 'seeds'], ['seeds', 'roots', 'bloom']],
  },
  {
    color: '#40ead6', intro: 'Dodge the jets. Jump over the tide!',
    moves: [['jets', 'slime'], ['tide', 'jets', 'slime'], ['slime', 'tide', 'jets']],
  },
  {
    color: '#ce9aff', intro: 'Sidestep the dive. Strike on landing!',
    moves: [['dive', 'quills'], ['knives', 'dive'], ['quills', 'knives', 'dive', 'dive']],
  },
  {
    color: '#ffb744', intro: 'Jump the beam. Stay clear of the cargo!',
    moves: [['laser', 'ram'], ['cargo', 'laser', 'ram'], ['ram', 'cargo', 'laser']],
  },
];

// Keep each boss's opening tell, then mix in a move from another fight
// as the second and third phases open.
const guestMoves = [
  null,
  ['knives', 'quills', 'jars', 'roots', 'bloom', 'dive'],
  ['peas', 'pan', 'jets', 'roll', 'laser', 'slam'],
];

const tells = {
  pan: 'PAN TOSS', slam: 'BELLY SLAM', oil: 'HOT OIL',
  roll: 'BARREL ROLL', jars: 'JAR DROP', peas: 'BOUNCING PEAS',
  roots: 'THORN PATCH', seeds: 'SEED FAN', bloom: 'POUNCE',
  jets: 'PIPE BURST', slime: 'SLUDGE SKIP', tide: 'HIGH TIDE',
  dive: 'MOON DIVE', quills: 'FEATHER FAN', knives: 'SHADOW RAIN',
  laser: 'CUTTING BEAM', cargo: 'CARGO DROP', ram: 'FORKLIFT RUSH',
};
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const tile = config.tileSize;

// Resolve the landing surface beneath a point, including one-way shelves.
function floorAt(level, x, y) {
  const col = Math.floor(x / tile);
  for (let r = Math.max(0, Math.floor(y / tile)); r < level.tiles.length; r++) {
    const cell = level.tiles[r][col];
    if (cell === 1 || cell === 2 || cell === 4) return r * tile;
  }
  return level.height;
}

// Pick a nearby perch with headroom, preferring the player's firing lane.
function perch(level, x, floor) {
  let best;
  let cost = Infinity;
  for (let row = 3; row < level.tiles.length; row++) {
    for (let i = -5; i <= 5; i++) {
      const px = clamp(x + i * tile, 48, level.width - 48);
      const col = Math.floor(px / tile);
      const cell = level.tiles[row][col];
      if (cell !== 1 && cell !== 2) continue;
      const score = Math.abs(px - x) + Math.abs(row * tile - floor) * 1.6;
      if (score >= cost || level.tiles[row - 1][col] === 3) continue;
      if ([1, 2, 3].some(d => level.tiles[row - d].slice(col - 1, col + 2).includes(1))) continue;
      best = { x: px, floor: row * tile };
      cost = score;
    }
  }
  return best || { x: clamp(x, 48, level.width - 48), floor };
}

function state(b, mode, duration) {
  b.mode = mode;
  b.elapsed = 0;
  b.duration = duration;
}

function place(game, b, spot) {
  b.x = spot.x;
  b.floor = spot.floor;
  b.y = b.floor - b.height / 2;
  if (b.world === 0) {
    const side = b.x > game.player.x ? -1 : 1;
    const pad = perch(game.currentLevel, b.x + side * 156, b.floor);
    b.toaster = { x: pad.x, y: pad.floor, cooldown: 0 };
  }
}

export function setupBoss(game, enemy) {
  const level = game.currentLevel;
  const world = level.world;
  const def = encounters[world];
  game.boss = enemy;
  Object.assign(enemy, {
    world, bodyColor: def.color, intro: def.intro,
    bossName: enemy.bossName || config.bossScaling[world].name,
    width: world === 5 ? 86 : 66, height: world === 5 ? 90 : 78,
    home: enemy.x, facing: -1, vx: 0, vy: 0, phase: 1,
    phases: Math.min(3, enemy.hp), turn: 0, guarded: true,
    hazards: [], bursts: [], move: '', tell: '', lagHP: enemy.hp,
    pace: game.difficulty === 'easy' ? 1.18 : game.difficulty === 'hard' ? 0.9 : 1,
  });
  // A marker can hang in a gap between shelves. Search around its intended
  // height instead of dropping all the way to a floor several stories down.
  place(game, enemy, perch(level, enemy.x, enemy.y + tile / 2));
  state(enemy, 'waiting', 0);
}

export function bossLocked(game) {
  return !!game.boss && game.boss.mode !== 'gone';
}

function burst(b, x, y, size = 1, color = b.bodyColor) {
  b.bursts.push({ x, y, size, color, age: 0 });
}

export function hurtBoss(game, b, amount) {
  if (!b.alive || b.mode === 'waiting' || b.mode === 'intro') return false;
  if (b.guarded) {
    if (b.flashTimer <= 0) burst(b, b.x + b.facing * 34, b.y, 0.4, '#c9edff');
    b.flashTimer = 0.09;
    return false;
  }
  const boundary = Math.floor(b.hp * (b.phases - b.phase) / b.phases);
  b.currentHP = Math.max(boundary, b.currentHP - amount * (b.mode === 'stun' ? 2 : 1));
  b.flashTimer = 0.13;
  burst(b, b.x + b.facing * 26, b.y, 0.55);
  if (b.currentHP === 0) {
    b.alive = false;
    b.hazards.length = 0;
    state(b, 'defeat', 1.25);
    game.shake(8);
    game.sound('boss');
    return true;
  }
  if (b.currentHP === boundary) {
    b.phase++;
    b.turn = 0;
    b.guarded = true;
    b.startY = b.y;
    state(b, 'shift', 0.65);
    game.shake(4);
    game.sound('boss');
  } else {
    game.sound('hit');
  }
  return false;
}

function hazard(b, kind, x, y, rx, ry, life, props = {}) {
  b.hazards.push({ kind, x, y, rx, ry, life, age: 0, vx: 0, vy: 0, gravity: 0, ...props });
}

function warn(game, b) {
  const p = game.player;
  const level = game.currentLevel;
  const pattern = encounters[b.world].moves[b.phase - 1];
  const guest = guestMoves[level.building]?.[b.world];
  const turn = b.turn++ % pattern.length;
  b.move = guest && b.phase > 1 && turn === 0 ? guest : pattern[turn];
  b.tell = tells[b.move];
  b.facing = Math.sign(p.x - b.x) || b.facing;
  b.startX = b.x;
  b.startY = b.y;
  const floor = floorAt(level, p.x, p.y);
  b.target = { x: p.x, y: p.y, floor };
  b.marks = [];
  const windup = (0.94 - b.phase * 0.09) * b.pace;
  state(b, 'windup', windup);
  switch (b.move) {
    case 'roll': case 'ram': case 'dive': case 'slam': case 'bloom': {
      const rush = b.move === 'roll' || b.move === 'ram';
      const x = rush ? p.x + b.facing * 104 : p.x;
      b.landing = perch(level, x, floor);
      break;
    }
    case 'jars': case 'roots': case 'jets': case 'knives': case 'cargo': {
      const gap = b.move === 'cargo' ? 130 : 96;
      const count = b.phase === 3 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const x = p.x + (i - (count - 1) / 2) * gap;
        if (x > 18 && x < level.width - 18) b.marks.push({ x, floor: floorAt(level, x, p.y) });
      }
      break;
    }
    case 'laser':
      b.target.y = b.floor - 19;
      b.target.x = clamp(b.x + b.facing * 580, 0, level.width);
      break;
    case 'tide':
      b.target.y = floor - 15;
      break;
  }
  game.sound('warning');
}

function waves(b, kind, speed, size) {
  for (const dir of [-1, 1]) {
    hazard(b, kind, b.x, b.floor - size, size, size, 1.9, { vx: speed * dir });
  }
}

function spill(b, x, floor) {
  hazard(b, 'slick', x, floor - 3, 54, 4, 4.4);
  burst(b, x, floor, 0.8, '#ffca51');
}

function release(game, b) {
  const { move, target, phase, facing } = b;
  const speed = (b.bulletSpeed + 64 + phase * 14) / b.pace;
  const x = b.x + facing * 31;
  const y = b.y;
  switch (move) {
    case 'slam': case 'bloom': case 'roll': case 'ram': case 'dive':
      // Finish the dash or slam before exposing the weak point, including
      // when a rapid-fire weapon is already trained on the landing spot.
      b.guarded = true;
      state(b, 'flight', (move === 'slam' || move === 'bloom' ? 0.68 : 0.46) * b.pace);
      game.sound('bounce');
      return;
    case 'laser':
      hazard(b, move, (b.x + target.x) / 2, target.y, Math.abs(b.x - target.x) / 2, 6, 0.39);
      break;
    case 'roots': case 'jets': case 'jars': case 'cargo': case 'knives': {
      for (const mark of b.marks) {
        if (move === 'roots' || move === 'jets') {
          const h = move === 'jets' ? 124 : 54;
          hazard(b, move, mark.x, mark.floor - h / 2, 15, h / 2, 0.58, { floor: mark.floor });
        } else {
          const r = move === 'cargo' ? 24 : move === 'knives' ? 9 : 14;
          hazard(b, move, mark.x, Math.max(0, mark.floor - 330), r, r, 2, {
            vy: 300 / b.pace, gravity: 600, floor: mark.floor,
          });
        }
      }
      break;
    }
    case 'tide':
      hazard(b, move, x, target.y, 30, 16, 2.25, { vx: speed * facing });
      break;
    case 'oil': {
      const t = 0.85;
      hazard(b, move, x, y, 10, 10, 2, {
        vx: (target.x - x) / t, vy: (target.floor - y - 10) / t - 400 * t,
        gravity: 800, floor: target.floor,
      });
      break;
    }
    case 'peas': case 'slime':
      for (let i = 0; i < (phase === 3 ? 3 : 2); i++) {
        hazard(b, move, x, y, 10, 10, 3.4, {
          vx: facing * speed * (0.56 + i * 0.19), vy: -110 - i * 58,
          gravity: 690, floor: Math.max(b.floor, target.floor),
        });
      }
      break;
    default: {
      const angle = Math.atan2(target.y - y, target.x - x);
      const fan = move === 'pan' ? 0 : phase === 3 ? 2 : 1;
      const r = move === 'pan' ? 14 : 8;
      for (let i = -fan; i <= fan; i++) {
        const a = angle + i * 0.31;
        hazard(b, move, x, y, r, r, 2.8, { vx: speed * Math.cos(a), vy: speed * Math.sin(a) });
      }
      break;
    }
  }
  game.sound(move === 'laser' || move === 'jets' ? 'zap' : 'shot');
  state(b, 'recover', (1.16 - 0.11 * phase) * b.pace);
}

function stun(game, b) {
  b.guarded = false;
  b.hazards.length = 0;
  b.startY = b.y;
  b.toaster.cooldown = 6;
  state(b, 'stun', 2.25);
  burst(b, b.x, b.y - 30, 1.25, '#ffdf53');
  game.sound('stun');
  game.shake(5);
}

function fly(game, b, t) {
  const { move, landing } = b;
  const leap = move === 'slam' || move === 'bloom';
  const arc = leap ? 125 : move === 'dive' ? 0 : 10;
  b.x = b.startX + (landing.x - b.startX) * t;
  b.y = b.startY + (landing.floor - b.height / 2 - b.startY) * t - arc * 4 * t * (1 - t);
  if (t < 1) return;
  b.floor = landing.floor;
  burst(b, b.x, b.floor, 1.2);
  game.sound('slam');
  game.shake(leap ? 6 : 4);
  if (move === 'slam' && b.toaster && b.toaster.cooldown <= 0 && Math.abs(b.x - b.toaster.x) < 52 &&
      Math.abs(b.floor - b.toaster.y) < 28) {
    stun(game, b);
    return;
  }
  if (leap) {
    waves(b, move === 'bloom' ? 'seeds' : 'wave', 196 / b.pace, 10);
    if (move === 'slam' && b.phase >= 2) spill(b, b.x, b.floor);
  }
  if (move === 'ram' && b.phase === 3) waves(b, 'spark', 245, 12);
  b.guarded = false;
  state(b, 'recover', 1.12 * b.pace);
}

function overlaps(p, h) {
  return Math.abs(p.x - h.x) < h.rx + p.width / 2 && Math.abs(p.y - h.y) < h.ry + p.height / 2;
}

function updateHazards(game, b, dt) {
  const p = game.player;
  for (let i = b.hazards.length - 1; i >= 0; i--) {
    const h = b.hazards[i];
    h.age += dt;
    h.x += h.vx * dt;
    h.y += (h.vy + h.gravity * dt / 2) * dt;
    h.vy += h.gravity * dt;
    if (h.age >= h.life) {
      b.hazards.splice(i, 1);
      continue;
    }
    if (h.kind === 'slick') {
      // Player input resets vx each frame; coast only on clear, level floor.
      if (p.grounded && overlaps(p, h)) {
        h.slide ||= Math.sign(p.vx) || p.facing;
        const dx = (h.slide * 142 - p.vx * 0.58) * dt;
        const edge = p.x + dx + Math.sign(dx) * p.width / 2;
        if (edge > 0 && edge < game.currentLevel.width &&
            floorAt(game.currentLevel, edge, p.y - p.height / 2) === h.y + 3) p.x += dx;
      }
      continue;
    }
    if (overlaps(p, h)) game.hurtPlayer(1);
    if (h.floor != null && h.vy > 0 && h.y + h.ry >= h.floor) {
      if (h.kind === 'peas' || h.kind === 'slime') {
        h.y = h.floor - h.ry;
        h.vy = -Math.min(260, h.vy * 0.9);
      } else {
        if (h.kind === 'oil') spill(b, h.x, h.floor);
        else burst(b, h.x, h.floor, h.kind === 'cargo' ? 1 : 0.55);
        b.hazards.splice(i, 1);
      }
    }
  }
}

function contact(game, b, dt) {
  const p = game.player;
  const feet = p.y + p.height / 2;
  const pad = b.toaster;
  if (pad && pad.cooldown <= 0 && Math.abs(p.x - pad.x) < 26 &&
      feet >= pad.y - 24 && feet <= pad.y + 2 && p.vy >= 0) {
    p.vy = -480;
    p.grounded = false;
    p.canDoubleJump = true;
    burst(b, pad.x, pad.y - 18, 1, '#fff9af');
    stun(game, b);
    return;
  }
  const top = b.y - b.height / 2;
  if (Math.abs(p.x - b.x) > (b.width + p.width) / 2 - 5 ||
      feet < top || p.y - p.height / 2 > b.y + b.height / 2) return;
  if (p.vy > 0 && feet - top < 10 + p.vy * dt) {
    p.vy = -config.player.enemyBounceForce;
    p.canDoubleJump = true;
    p.grounded = false;
    game.sound('bounce');
    if (hurtBoss(game, b, 1)) game.onEnemyKilled(b, p);
  } else if (b.mode !== 'stun' && game.hurtPlayer(1)) {
    p.vy = -220;
    p.grounded = false;
  }
}

export function updateBoss(game, dt) {
  const b = game.boss;
  if (!b) return;
  b.bursts = b.bursts.filter(fx => (fx.age += dt) < 0.72);
  b.elapsed += dt;
  b.flashTimer = Math.max(0, b.flashTimer - dt);
  b.lagHP = Math.max(b.currentHP, b.lagHP - b.hp * dt * 0.6);
  if (!b.alive) {
    if (b.mode !== 'defeat') return;
    if (Math.floor(b.elapsed * 8) !== Math.floor((b.elapsed - dt) * 8)) {
      burst(b, b.x + Math.sin(b.elapsed * 36) * 35, b.y - Math.sin(b.elapsed * 2.5) * 60, 1.3);
    }
    if (b.elapsed >= b.duration) {
      state(b, 'gone', 0);
      burst(b, b.x, b.y, 2.4, '#ffda55');
      burst(b, game.currentLevel.goal.x + 16, game.currentLevel.goal.y + 16, 1.8, '#ffda55');
      game.shake(5);
      game.sound('win');
    }
    return;
  }

  const p = game.player;
  if (!p.alive) return;
  const level = game.currentLevel;
  const atGoal = Math.abs(p.x - level.goal.x - 16) < 80;
  // On checkpoint respawn, preserve damage and re-introduce the current
  // phase only when the player returns. A runner past the arena gets pursued.
  if (Math.abs(p.x - b.x) > 440 || b.mode === 'waiting') {
    const ahead = p.x > b.home + 330;
    if (Math.abs(p.x - b.home) > 350 && !ahead && !atGoal) {
      if (b.mode !== 'waiting') {
        b.hazards.length = 0;
        state(b, 'waiting', 0);
      }
      return;
    }
    b.hazards.length = 0;
    if (Math.abs(p.x - b.x) > 350) {
      const side = p.x + 240 < level.width ? 1 : -1;
      place(game, b, perch(level, p.x + side * 210, floorAt(level, p.x, p.y)));
    }
    b.facing = Math.sign(p.x - b.x) || -1;
    b.guarded = true;
    b.turn = 0;
    state(b, 'intro', b.seen ? 0.85 : 1.95);
    b.seen = true;
    game.sound('boss');
  }

  if (b.toaster) b.toaster.cooldown = Math.max(0, b.toaster.cooldown - dt);
  const t = Math.min(1, b.elapsed / b.duration);
  const restingY = b.floor - b.height / 2;
  switch (b.mode) {
    case 'intro':
      b.y = restingY - 100 * (1 - Math.min(1, t * 2)) ** 2;
      if (t === 1) warn(game, b);
      return;
    case 'shift': case 'stun':
      b.y = b.startY + (restingY - b.startY) * Math.min(1, t * 4);
      if (t === 1) warn(game, b);
      break;
    case 'windup':
      if (b.move === 'dive') b.y = restingY - Math.min(125, restingY - 68) * Math.sin(t * Math.PI / 2);
      if (t === 1) {
        b.startY = b.y;
        release(game, b);
      }
      break;
    case 'flight':
      fly(game, b, t);
      break;
    case 'recover':
      if (b.elapsed >= 0.36) b.guarded = false;
      b.facing = Math.sign(p.x - b.x) || b.facing;
      if (t === 1) warn(game, b);
      break;
  }
  updateHazards(game, b, dt);
  if (p.alive && b.mode !== 'shift') contact(game, b, dt);
}
