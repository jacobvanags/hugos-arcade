import { config } from './config.js';
import { achievements as achievementDefs } from './achievements.js';
import { levels } from './data/levels.js';
import { destinations, courseCount, mainCount } from './data/destinations.js';
import { mapNodes, findNodeInDirection } from './data/map-data.js';
import { createInputManager } from '../../shared/input-manager.js';
import { DECK } from '../../shared/gamepad.js';
import { createParticleSystem, emitExplosion, emitSparkle } from '../../shared/particle-system.js';
import { createPlayer, updatePlayer, damagePlayer, tryShoot, getCurrentWeapon, scoreValue } from './systems/player-system.js';
import { createEnemy, updateEnemies, damageEnemy } from './systems/enemy-system.js';
import { createBullets, updateProjectiles, checkBulletEnemyHits, checkEnemyBulletPlayerHits, checkSplashDamage } from './systems/projectile-system.js';
import { createCamera, updateCamera, shakeCamera, getCameraOffset } from './systems/camera-system.js';
import { createSecretState, updateSecret, loadBonusRoom } from './systems/secret-system.js';
import { renderPlayer } from './rendering/player-renderer.js';
import { renderEnemy } from './rendering/enemy-renderer.js';
import { renderLevel, renderPickups, renderGoal, renderSecretObjects } from './rendering/level-renderer.js';
import { renderHUD, renderLevelComplete, renderGameOver, renderPause, renderGate, hitPause, pauseRequested } from './rendering/hud-renderer.js';
import { renderProjectiles, renderFloatingTexts, updateFloatingTexts, addFloatingText } from './rendering/effects-renderer.js';
import { renderWorldMap, isNodeAccessible, isNodeVisible, hitTestDifficultyButton, mapAction } from './rendering/map-renderer.js';
import { renderBonusHint, renderTunnel, renderSecretFoundOverlay } from './rendering/tunnel-renderer.js';
import { setupWorld, updateWorld, afterWorld } from './systems/world-system.js';
import { renderWorld } from './rendering/world-renderer.js';
import { setupBoss, updateBoss, hurtBoss, bossLocked } from './systems/boss-system.js';
import { renderBoss, renderBossHUD } from './rendering/boss-renderer.js';
import { createHome, openHideout, updateHideout, setupTreasure, updateTreasure } from './systems/hideout-system.js';
import { renderHideout, renderTreasure } from './rendering/hideout-renderer.js';
import { checkpointFlags, drawFlags } from './systems/checkpoints.js';
import { createScore } from './systems/score.js';

export const manifest = {
  id: 'cheese-run',
  title: 'Cheese Run',
  description: 'A brave mouse with a gun battles through an army of cats to find the golden cheese!',
  genre: ['platformer', 'action'],
  version: '2.0.0',
  thumbnail: null,
  comingSoon: false,
  controls: {
    keyboard: {
      'Arrows / WASD': 'Move • Jump twice or kick off a wall',
      'Space': 'Jump (hold for height) / Confirm',
      'C / Shift': 'Dash & dodge',
      'Z / X / Click': 'Shoot',
      'F': 'Toggle auto-fire',
      'H': 'Visit hideout from the map',
      'Q / E': 'Change world on the map / Switch weapon',
      '1-4': 'Switch weapon',
      'P': 'Pause',
      'Escape': 'Exit',
    },
  },
};

export { achievementDefs as achievements };

export class Game {
  get selectedNode() { return this.routes[this.building].selectedNode; }
  set selectedNode(id) { this.routes[this.building].selectedNode = id; }
  get unlockedLevels() { return this.routes[this.building].unlockedLevels; }
  set unlockedLevels(count) { this.routes[this.building].unlockedLevels = count; }
  get levelOffset() { return this.building * courseCount; }
  get openWorldCount() {
    // 18 means the last main level is playable; 19 means it was cleared.
    // Stop at the first unfinished world, even on old out-of-order saves.
    const unfinished = this.routes.findIndex(route => route.unlockedLevels <= mainCount);
    return unfinished < 0 ? this.routes.length : unfinished + 1;
  }

  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.api = null;
    this.input = null;
    this.particles = null;

    this.state = 'map';
    this.totalTime = 0;
    this.levelTime = 0;

    // Map state
    this.building = 0;
    this.routes = destinations.map(() => ({ unlockedLevels: 1, selectedNode: 0 }));
    this.mouseMapX = mapNodes[0].x;
    this.mouseMapY = mapNodes[0].y;

    // Progression
    this.secretLevelsUnlocked = [];
    this.home = createHome();
    this.autoFire = false;
    this.unlockedWeapons = ['pistol'];
    this.lastWeaponUnlock = null;
    this.lastWeaponIdx = 0;

    // In-level state
    this.player = null;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.camera = null;
    this.currentLevel = null;
    this.currentLevelIdx = 0;

    // Secret system
    this.secretState = null;        // active secret puzzle in current level
    this.activeTunnel = null;       // { duration, timer, secret }
    this.bonusSecret = null;        // the secret def that triggered the bonus room
    this.secretFoundFlash = 0;      // overlay timer

    // Stats
    this.totalScore = 0;
    this.totalCatsDefeated = 0;

    // Difficulty (easy | medium | hard)
    this.difficulty = config.defaultDifficulty;
  }

  init(canvas, arcadeAPI) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.api = arcadeAPI;
    this.input = createInputManager(canvas);
    // Shared input reports CSS pixels. Keep tap targets aligned when the
    // canvas is letterboxed or enlarged on a tablet.
    const getPointer = this.input.getMouse;
    this.input.getMouse = () => {
      const point = getPointer();
      const rect = canvas.getBoundingClientRect?.();
      if (rect?.width && rect.height) {
        point.x *= config.width / rect.width;
        point.y *= config.height / rect.height;
      }
      return point;
    };
    this.music = createScore(arcadeAPI);
    this.particles = createParticleSystem({ maxParticles: 500 });

    canvas.width = config.width;
    canvas.height = config.height;

    this.setState(this.api.progress.load('progress') || {});
    this.mouseMapX = mapNodes[this.selectedNode].x;
    this.mouseMapY = mapNodes[this.selectedNode].y;
  }

  sound(name) { this.music?.play(name); }
  shake(amount) {
    if (this.camera && this.api.settings.screenShake !== false) shakeCamera(this.camera, amount);
  }

  hurtPlayer(amount = 1) {
    const p = this.player;
    const shield = p.booUsed;
    if (!damagePlayer(p, amount)) {
      if (!shield && p.booUsed) {
        addFloatingText(this.floatingTexts, p.x, p.y - 32, 'Blocked!', '#d8c2ff');
        this.sound('flag');
      }
      return false;
    }
    this.shake(5);
    this.sound('hurt');
    if (this.api.settings.particles) emitExplosion(this.particles, p.x, p.y, { count: 9, color: '#ff5b76' });
    return true;
  }

  toggleFire() {
    this.autoFire = !this.autoFire;
    if (this.player) this.player.autoFire = this.autoFire;
    this.sound('tap');
    this.saveProgress();
  }

  spawnPlayer(point, previous) {
    const hp = (config.worldHP[this.currentLevel.world] || config.player.maxHP) + (this.home.mods.includes('heart') ? 1 : 0);
    const p = createPlayer(point.x, point.y, [...this.unlockedWeapons]);
    Object.assign(p, {
      hp, maxHP: hp, invincibleTimer: config.player.spawnSafetyTime,
      currentWeaponIdx: Math.min(previous?.currentWeaponIdx ?? this.lastWeaponIdx, p.weapons.length - 1),
      hat: this.home.hat, outfit: this.home.outfit, pet: this.home.pet,
      mods: [...this.home.mods], autoFire: this.autoFire,
      score: previous?.score || 0, catsDefeated: previous?.catsDefeated || 0,
      booUsed: previous?.booUsed ?? false, petPickups: previous?.petPickups ?? 0,
      petShots: previous?.petShots ?? 0, zapReady: 0,
      damageTaken: Boolean(previous),
    });
    this.player = p;
    this.camera = createCamera(p.y, this.currentLevel.height);
    this.camera.x = Math.min(Math.max(0, this.currentLevel.width - config.width), Math.max(0, p.x - config.width / 2));
  }

  // ─── Level loading ────────────────────────────────────────────

  loadLevel(levelIdx) {
    const source = levels[levelIdx];
    if (!source || (source.building ?? 0) >= this.openWorldCount) return;
    // Local mutable terrain: a collapsing shelf must not change replays.
    const level = { ...source, goal: { ...source.goal }, tiles: source.tiles.map(row => row.slice()) };

    this.currentLevel = level;
    this.currentLevelIdx = levelIdx;
    this.building = level.building ?? 0;
    this.state = 'playing';
    this.levelTime = 0;
    this.lastWeaponUnlock = null;
    this.lastWorldUnlock = null;
    this.secretFoundFlash = 0;

    this.boss = null;
    this.runCheese = 0;
    this.checkpoint = level.spawn;
    this.spawnPlayer(level.spawn);

    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.floatingTexts = [];

    for (const ent of level.entities) {
      if (ent.type === 'cheese' || ent.type === 'heart' || ent.type === 'reward') {
        this.pickups.push({ ...ent, collected: false });
      } else {
        const enemy = createEnemy(ent);
        if (enemy) {
          if (enemy.type === 'boss') {
            const scaling = config.bossScaling[level.world];
            const diffMod = config.difficulties[this.difficulty] || config.difficulties[config.defaultDifficulty];
            if (scaling) {
              // Ensure all three signature phases play even on easy.
              const hp = 4 + Math.round(enemy.hp * scaling.hpMult * diffMod.bossHpMult);
              enemy.currentHP = hp;
              enemy.hp = hp;
              enemy.shootInterval = enemy.shootInterval * scaling.shootMult;
              enemy.bulletSpeed = enemy.bulletSpeed * scaling.speedMult;
              enemy.bossName = level.bossName ?? scaling.name;
            }
          }
          this.enemies.push(enemy);
        }
      }
    }

    this.particles.clear();
    this.secretState = createSecretState(levelIdx, this.secretLevelsUnlocked);
    const boss = this.enemies.find(e => e.type === 'boss');
    if (boss) setupBoss(this, boss);
    this.patrols = this.enemies.filter(e => e.type !== 'boss');
    this.flags = checkpointFlags(level, boss);
    setupWorld(this);
    setupTreasure(this);
    if (this.secretState?.def.trigger.type === 'push') {
      // Standable lip beneath the pot/cap, including its full push path.
      const t = this.secretState.def.trigger;
      const row = level.tiles[Math.ceil((t.y + t.height / 2) / config.tileSize)];
      const col = Math.floor(t.x / config.tileSize);
      for (let x = col - 2; x <= col + 2; x++) if (!row[x]) row[x] = 2;
    }
  }

  loadBonusRoomFromSecret(secret) {
    const room = loadBonusRoom(secret);
    if (!room) { this.state = 'map'; return; }

    this.bonusSecret = secret;
    this.currentLevel = { ...room, building: this.building };
    if (this.building) {
      this.currentLevel.world = secret.def.world;
      this.currentLevel.name = `${destinations[this.building].rooms[secret.def.world]} Treasure Room`;
    }
    this.state = 'bonus';
    this.levelTime = 0;

    this.spawnPlayer(room.spawn);
    this.checkpoint = room.spawn;
    this.boss = null;

    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.floatingTexts = [];

    for (const ent of room.entities) {
      if (ent.type === 'cheese' || ent.type === 'heart' || ent.type === 'reward') {
        this.pickups.push({ ...ent, collected: false });
      }
    }

    this.secretState = null;
    this.particles.clear();
  }

  // ─── Update loop ──────────────────────────────────────────────

  update(dt) {
    // Bound physics travel to <10 px per step, even at 10 fps. Edge presses
    // are consumed exactly once and never leak across a scene transition.
    dt = Math.min(.1, Math.max(0, dt));
    this.totalTime += dt;
    const scene = this.state;
    const steps = Math.max(1, Math.ceil(dt * 60));
    const step = dt / steps;
    for (let i = 0; i < steps && this.state === scene; i++) {
      switch (scene) {
        case 'map':      this.updateMap(step); break;
        case 'hideout':  updateHideout(this, step); break;
        case 'playing':  this.updatePlaying(step); break;
        case 'bonus':    this.updateBonus(step); break;
        case 'paused':   this.updatePaused(); break;
        case 'complete': this.updateComplete(step); break;
        case 'dead':     this.updateDead(step); break;
        case 'tunnel':   this.updateTunnel(step); break;
      }
      this.input.update();
    }
    this.music?.tick(this);
  }

  // ─── Map navigation ───────────────────────────────────────────

  updateMap(dt) {
    const mouse = this.input.getMouse();
    const action = mouse.clicked && mapAction(mouse.x, mouse.y);
    if (this.input.isPressed('Escape') || action === 'exit') {
      this.api.exitToMenu();
      return;
    }
    if (this.input.isPressed('KeyH') || action === 'home') {
      openHideout(this);
      return;
    }
    if (this.input.isPressed('KeyF') || action === 'auto') return this.toggleFire();

    const step = this.input.isPressed('KeyQ') ? -1 : this.input.isPressed('KeyE') ? 1 : 0;
    if (step || Number.isInteger(action)) {
      const count = this.openWorldCount;
      if ((step && count === 1) || action >= count) return this.sound('warning');
      this.building = step ? (this.building + step + count) % count : action;
      this.mouseMapX = mapNodes[this.selectedNode].x;
      this.mouseMapY = mapNodes[this.selectedNode].y;
      this.sound('tap');
      this.saveProgress();
      return;
    }

    const isAccessible = node => isNodeAccessible(node, this.unlockedLevels, this.secretLevelsUnlocked, this.levelOffset);

    // Navigate between nodes
    const dirs = [
      ['ArrowLeft', 'KeyA', 'left'],
      ['ArrowRight', 'KeyD', 'right'],
      ['ArrowUp', 'KeyW', 'up'],
      ['ArrowDown', 'KeyS', 'down'],
    ];
    for (const [key1, key2, dir] of dirs) {
      if (this.input.isPressed(key1) || this.input.isPressed(key2)) {
        const next = findNodeInDirection(this.selectedNode, dir, isAccessible);
        if (next !== null) {
          this.selectedNode = next;
          this.sound('tap');
        }
      }
    }

    // Smooth mouse movement toward selected node
    const target = mapNodes[this.selectedNode];
    if (target) {
      this.mouseMapX += (target.x - this.mouseMapX) * Math.min(1, dt * 8);
      this.mouseMapY += (target.y - this.mouseMapY) * Math.min(1, dt * 8);
    }

    // Click-to-select node (or difficulty button)
    if (mouse.clicked) {
      const diffHit = hitTestDifficultyButton(mouse.x, mouse.y);
      if (diffHit && diffHit !== this.difficulty) {
        this.setDifficulty(diffHit);
        return;
      }
      if (diffHit) return; // clicked the active button — consume click
      for (const node of mapNodes) {
        if (!isNodeVisible(node, this.unlockedLevels, this.secretLevelsUnlocked, this.levelOffset)) continue;
        const dx = mouse.x - node.x;
        const dy = mouse.y - node.y;
        if (dx * dx + dy * dy < 25 * 25) {
          if (isAccessible(node)) {
            if (this.selectedNode === node.id) {
              // Double-click / already selected → launch
              this.loadLevel(this.levelOffset + node.levelIdx);
              this.sound('jump');
            } else {
              this.selectedNode = node.id;
              this.sound('tap');
            }
          }
          break;
        }
      }
    }

    // Start level
    if (this.input.isPressed('Enter') || this.input.isPressed('Space') || action === 'play') {
      const node = mapNodes[this.selectedNode];
      if (node && isAccessible(node)) {
        this.loadLevel(this.levelOffset + node.levelIdx);
        this.sound('jump');
      }
    }
  }

  // ─── Gameplay update ──────────────────────────────────────────

  move(dt, bonus = false) {
    const p = this.player;
    p.flowX = 0;
    p.slippery = false;
    if (!bonus) updateWorld(this, dt);
    updatePlayer(p, this.input, this.currentLevel.tiles, dt);
    if (!bonus) afterWorld(this, dt);
    if (p._touchedSpike) this.hurtPlayer(1);
    if (p.motion) {
      this.sound(p.motion);
      if (this.api.settings.particles) {
        emitExplosion(this.particles, p.x, p.y + 11, {
          count: p.motion === 'land' ? 4 : 8, speed: 52,
          color: p.motion === 'dash' ? '#82faff' : '#ffedca', gravity: 75,
        });
      }
    }
    if (p.pet) {
      const follow = 1 - Math.exp(-dt * 9);
      p.petX += (p.x - p.facing * 30 - p.petX) * follow;
      p.petY += (p.y - 24 + 4 * Math.sin(p.clock * 5) - p.petY) * follow;
    }
  }

  shoot() {
    const p = this.player;
    if (p.fireCooldown > 0) return;
    // A gentle aim assist keeps airborne enemies accessible with two thumbs.
    // Only acquire a visible target in front of the mouse, never behind it.
    let angle = 0, closest = Infinity;
    for (const e of this.enemies) {
      if (!e.alive || e.x < this.camera.x || e.x > this.camera.x + config.width) continue;
      const dx = (e.x - p.x) * p.facing;
      const dy = e.y - p.y - 2;
      if (dx < 0 || Math.abs(dy) > 32 + dx * (p.autoFire || e === this.boss ? .85 : .35)) continue;
      const dist = Math.hypot(dx, dy);
      if (dist >= closest || dist > 480) continue;
      angle = Math.atan2(dy, Math.max(8, dx - 12));
      closest = dist;
    }
    if (!tryShoot(p, this.input, closest < Infinity)) return;
    const weapon = getCurrentWeapon(p);
    // Count volleys, not pellets, so Split Shot and shotguns stay in sync.
    const blast = p.pet === 'dragon' && ++p.petShots % 4 === 0;
    for (const b of createBullets(p.x + p.facing * 12, p.y + 2, p.facing, weapon)) {
      if (blast) {
        b.explosive = true;
        b.splashRadius = b.splashRadius ? b.splashRadius * 2 : 64;
        b.color = '#ff693f';
      }
      const theta = angle + Math.atan2(b.vy, Math.abs(b.vx));
      b.vx = p.facing * weapon.speed * Math.cos(theta);
      b.vy = weapon.speed * Math.sin(theta);
      this.projectiles.push(b);
    }
    this.sound(weapon.id === 'pistol' ? 'shot' : weapon.id);
  }

  hitEnemy(enemy, amount) {
    return enemy === this.boss ? hurtBoss(this, enemy, amount) : damageEnemy(enemy, amount);
  }

  collect(dt) {
    const player = this.player;
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (player.pet === 'bee' && p.type === 'cheese' && Math.hypot(player.x - p.x, player.y - p.y) < 98) {
        p.x += (player.x - p.x) * dt * 14;
        p.y += (player.y - p.y) * dt * 14;
      }
      if (!pickupOverlap(player, p)) continue;
      p.collected = true;
      if (p.type === 'cheese') {
        const amount = player.mods.includes('cheese') ? 2 : 1;
        const points = scoreValue(player, config.pickups.cheese);
        player.score += points;
        this.home.cheese += amount;
        this.runCheese += amount;
        if (player.pet === 'fish' && ++player.petPickups % 4 === 0 && player.hp < player.maxHP) {
          player.hp++;
          addFloatingText(this.floatingTexts, player.x, player.y - 38, '+1 heart', '#ff8da8');
          this.sound('flag');
        }
        this.saveProgress();
        addFloatingText(this.floatingTexts, p.x, p.y - 10, amount === 2 ? '+2 cheese' : `+${points}`, '#FFD700');
        this.sound('pickup');
        if (this.api.settings.particles) emitSparkle(this.particles, p.x, p.y, { count: 8, color: '#FFD700' });
      } else if (p.type === 'heart') {
        player.hp = Math.min(player.hp + 1, player.maxHP);
        addFloatingText(this.floatingTexts, p.x, p.y - 10, '+HP', '#FF4466');
        this.sound('flag');
      } else if (p.type === 'reward') {
        this.collectSecretReward();
      }
    }
  }

  die() {
    this.retryState = this.state;
    this.state = 'dead';
    this.retryTimer = .62;
    this.sound('lost');
    if (this.api.settings.particles) emitExplosion(this.particles, this.player.x, this.player.y, {
      count: 22, color: '#ff9954', speed: 115,
    });
  }

  updatePlaying(dt) {
    this.levelTime += dt;
    const level = this.currentLevel;
    const player = this.player;

    if (pauseRequested(this.input)) { this.pauseFrom = 'playing'; this.state = 'paused'; return; }
    if (this.input.isPressed('Escape')) { this.state = 'map'; return; }
    if (this.input.isPressed('KeyF')) this.toggleFire();

    this.move(dt);
    if (this.boss) updateBoss(this, dt);
    if (!player.alive) return this.die();
    this.shoot();

    // ─── Enemies ───
    const enemyProjectiles = updateEnemies(this.patrols, level.tiles, player.x, player.y, dt, player.pet);
    for (const ep of enemyProjectiles) this.projectiles.push(ep);

    // ─── Projectiles ───
    updateProjectiles(this.projectiles, level.tiles, dt);
    if (player.pet === 'bot' && player.clock >= player.zapReady) {
      let nearest = -1, range = 80;
      for (const [i, bullet] of this.projectiles.entries()) {
        if (!bullet.fromEnemy) continue;
        const distance = Math.hypot(bullet.x - player.x, bullet.y - player.y);
        if (distance < range) { nearest = i; range = distance; }
      }
      if (nearest !== -1) {
        const [bullet] = this.projectiles.splice(nearest, 1);
        player.zapReady = player.clock + 3;
        addFloatingText(this.floatingTexts, bullet.x, bullet.y, 'Zap!', '#82faff');
        this.sound('zap');
      }
    }

    // ─── Bullet-enemy hits (on-screen only) ───
    const hits = checkBulletEnemyHits(this.projectiles, this.enemies, this.camera);
    const bulletsToRemove = new Set();

    for (const hit of hits) {
      const enemy = this.enemies[hit.enemyIdx];
      const bullet = this.projectiles[hit.bulletIdx];
      if (!bullet || !enemy) continue;

      bulletsToRemove.add(hit.bulletIdx);

      if (this.api.settings.particles) {
        emitExplosion(this.particles, bullet.x, bullet.y, { count: 5, color: bullet.color || '#FFD700', speed: 60 });
      }
      if (bullet.explosive && bullet.splashRadius) {
        const splashed = checkSplashDamage(bullet.x, bullet.y, bullet.splashRadius, this.enemies, hit.enemyIdx);
        for (const si of splashed) {
          if (this.hitEnemy(this.enemies[si], Math.max(1, bullet.damage - 1))) {
            this.onEnemyKilled(this.enemies[si], player);
          }
        }
        if (this.api.settings.particles) {
          emitExplosion(this.particles, bullet.x, bullet.y, { count: 20, color: '#FF6644', speed: 120, gravity: 100 });
        }
        this.shake(4);
      }

      if (this.hitEnemy(enemy, bullet.damage)) {
        this.onEnemyKilled(enemy, player);
      } else if (enemy !== this.boss) {
        this.sound('hit');
      }
    }

    // ─── Enemy bullet-player hits ───
    const playerHits = checkEnemyBulletPlayerHits(this.projectiles, player);
    for (const idx of playerHits) {
      const ep = this.projectiles[idx];
      if (!ep) continue;
      bulletsToRemove.add(idx);
      this.hurtPlayer(ep.damage);
    }

    // Remove all hit projectiles at once (in reverse order to preserve indices)
    if (bulletsToRemove.size > 0) {
      const sorted = [...bulletsToRemove].sort((a, b) => b - a);
      for (const idx of sorted) {
        this.projectiles.splice(idx, 1);
      }
    }

    // ─── Enemy-player contact ───
    for (const e of this.patrols) {
      if (!player.alive || player.dashTimer) break;
      if (!e.alive) continue;
      if (!aabbOverlapEntities(player, e)) continue;

      const playerBottom = player.y + player.height / 2;
      const enemyTop = e.y - e.height / 2;
      const isFallingOnTop = player.vy > 0 && playerBottom < e.y && playerBottom >= enemyTop - 8;

      if (isFallingOnTop) {
        const sprig = player.pet === 'frog';
        player.vy = -config.player.enemyBounceForce * (sprig ? 1.4 : 1);
        player.cutting = false;
        player.canDoubleJump = true;
        player.airDash = true;
        if (damageEnemy(e, sprig ? 3 : 1)) {
          this.onEnemyKilled(e, player);
        } else {
          this.sound('bounce');
          addFloatingText(this.floatingTexts, e.x, e.y - 20, 'BONK!', '#FF8844');
        }
        if (this.api.settings.particles) {
          emitExplosion(this.particles, e.x, e.y - e.height / 2, { count: 6, color: '#FFAA44', speed: 50 });
        }
      } else {
        if (this.hurtPlayer(e.damage)) {
          player.vx = (player.x < e.x ? -1 : 1) * 200;
          player.vy = -200;
          player.kickTimer = .08;
        }
      }
    }

    if (!player.alive) return this.die();
    for (const flag of this.flags) {
      if (flag.lit || player.x < flag.x) continue;
      flag.lit = true;
      this.checkpoint = flag;
      this.sound('flag');
      addFloatingText(this.floatingTexts, player.x, player.y - 32, 'Checkpoint!', '#89ffda');
      if (this.api.settings.particles) emitSparkle(this.particles, flag.x, flag.y - 35, { count: 16, color: '#89ffda' });
    }
    this.collect(dt);
    const balance = this.home.cheese;
    updateTreasure(this, dt);
    this.runCheese += this.home.cheese - balance;

    // ─── Secret system ───
    if (this.secretState) {
      const event = updateSecret(this.secretState, player, dt);
      if (event === 'enter_tunnel') {
        return this.startTunnel(this.secretState);
      }
    }

    // ─── Goal ───
    const goal = level.goal;
    const toGoal = goal.y + 16 - player.y;
    if (!bossLocked(this) && Math.abs(player.x - goal.x - 16) < 27 && toGoal >= -38 && toGoal < 24) {
      this.completeLevel();
    }

    updateCamera(this.camera, player.x, player.y, level.width, level.height, dt);
    this.particles.update(dt);
    updateFloatingTexts(this.floatingTexts, dt);
  }

  // ─── Bonus room update (similar to playing but simpler) ───────

  updateBonus(dt) {
    this.levelTime += dt;
    const level = this.currentLevel;
    const player = this.player;

    if (this.input.isPressed('Escape')) { this.state = 'map'; return; }
    if (pauseRequested(this.input)) { this.pauseFrom = 'bonus'; this.state = 'paused'; return; }
    this.move(dt, true);
    if (!player.alive) return this.die();
    this.collect(dt);

    updateCamera(this.camera, player.x, player.y, level.width, level.height, dt);
    this.particles.update(dt);
    updateFloatingTexts(this.floatingTexts, dt);

    // Flash timer
    if (this.secretFoundFlash > 0) {
      this.secretFoundFlash -= dt;
      if (this.secretFoundFlash <= 0) {
        this.state = 'map';
      }
    }
  }

  // ─── Tunnel transition ────────────────────────────────────────

  startTunnel(secretState) {
    this.activeTunnel = {
      duration: secretState.def.tunnel.duration,
      timer: 0,
      secret: secretState,
    };
    this.state = 'tunnel';
    this.sound('dash');
  }

  updateTunnel(dt) {
    if (!this.activeTunnel) { this.state = 'map'; return; }
    this.activeTunnel.timer += dt;

    if (this.activeTunnel.timer >= this.activeTunnel.duration) {
      // Tunnel complete — load bonus room
      const secret = this.activeTunnel.secret;
      this.activeTunnel = null;
      this.loadBonusRoomFromSecret(secret);
    }
  }

  // ─── Secret reward collection ─────────────────────────────────

  collectSecretReward() {
    if (!this.bonusSecret) return;
    const reward = this.bonusSecret.def.reward;

    // Unlock the secret level
    if (!this.secretLevelsUnlocked.includes(reward.unlocksLevelIdx)) {
      this.secretLevelsUnlocked.push(reward.unlocksLevelIdx);
      this.selectedNode = mapNodes.find(n => this.levelOffset + n.levelIdx === reward.unlocksLevelIdx).id;
    }

    this.secretFoundFlash = 3.0; // show overlay for 3 seconds
    this.saveProgress();
    this.sound('win');
    addFloatingText(this.floatingTexts, this.player.x, this.player.y - 30, reward.name, '#FFD700');
    if (this.api.settings.particles) {
      emitSparkle(this.particles, this.player.x, this.player.y, { count: 40, color: '#FFD700', speed: 150 });
    }
  }

  // ─── Other state updates ──────────────────────────────────────

  onEnemyKilled(enemy, player) {
    const points = scoreValue(player, enemy.score);
    player.score += points;
    player.catsDefeated++;
    this.totalCatsDefeated++;
    if (player.pet === 'fox') {
      this.home.cheese++;
      this.runCheese++;
      addFloatingText(this.floatingTexts, enemy.x, enemy.y - 44, '+1 cheese', '#ffde81');
    }
    this.saveProgress();
    addFloatingText(this.floatingTexts, enemy.x, enemy.y - 20, `+${points}`, '#FFD700');
    if (enemy !== this.boss) this.sound('hit');
    if (this.api.settings.particles) {
      emitExplosion(this.particles, enemy.x, enemy.y, { count: 12, color: enemy.bodyColor, speed: 80, gravity: 200 });
    }
    if (this.totalCatsDefeated >= 100) this.api.achievements.unlock('cheese-run-100-cats');
  }

  updatePaused() {
    const m = this.input.getMouse();
    const action = m.clicked && hitPause(m.x, m.y);
    if (action === 'auto' || this.input.isPressed('KeyF')) return this.toggleFire();
    if (action === 'map' || this.input.isPressed('Escape')) this.state = 'map';
    else if (action === 'resume' || this.input.isPressed('KeyP') || this.input.isPressed('Space') ||
      this.input.isPressed('Enter')) this.state = this.pauseFrom || 'playing';
  }

  updateComplete(dt) {
    this.particles.update(dt);
    if (this.input.isPressed('Enter') || this.input.isPressed('Space') || this.input.getMouse().clicked) {
      this.state = 'map';
    }
    if (this.input.isPressed('Escape')) this.state = 'map';
  }

  updateDead(dt) {
    this.particles.update(dt);
    if (this.input.isPressed('Escape')) { this.state = 'map'; return; }
    this.retryTimer -= dt;
    if (this.retryTimer <= 0 || this.input.isPressed('Enter') || this.input.isPressed('Space')) {
      this.spawnPlayer(this.checkpoint, this.player);
      this.projectiles.length = this.floatingTexts.length = 0;
      this.state = this.retryState;
      this.sound('bounce');
    }
  }

  completeLevel() {
    if (this.state !== 'playing' || !this.player.alive || bossLocked(this)) return;
    this.state = 'complete';
    const reward = (this.boss ? 8 : 4) * (this.player.mods.includes('prize') ? 2 : 1);
    this.home.cheese += reward;
    this.runCheese += reward;
    this.totalScore += this.player.score;
    this.lastWeaponIdx = this.player.currentWeaponIdx;

    const completedIdx = this.currentLevelIdx - this.levelOffset;

    if (completedIdx < mainCount && completedIdx + 1 === this.unlockedLevels) {
      this.unlockedLevels = completedIdx + 2;
      if (completedIdx < mainCount - 1) this.selectedNode = mapNodes.find(n => n.levelIdx === completedIdx + 1).id;
      else this.lastWorldUnlock = destinations[this.building + 1]?.name;
    }

    // Weapon unlock
    const weaponReward = config.weaponUnlocks[completedIdx];
    if (weaponReward && !this.unlockedWeapons.includes(weaponReward)) {
      this.unlockedWeapons.push(weaponReward);
      this.lastWeaponUnlock = weaponReward;
    }

    this.saveProgress();
    this.sound('win');
    if (this.api.settings.particles && this.player) {
      emitSparkle(this.particles, this.player.x, this.player.y, { count: 30, color: '#FFD700', speed: 120 });
    }

    this.api.scores.submit(this.player.score, {
      level: completedIdx + 1,
      building: destinations[this.building].name,
      time: Math.floor(this.levelTime),
      catsDefeated: this.player.catsDefeated,
    });

    this.api.achievements.unlock('cheese-run-first-level');
    if (!this.player.damageTaken) this.api.achievements.unlock('cheese-run-no-damage');
    if (this.levelTime < 30) this.api.achievements.unlock('cheese-run-speedrun');
    if (this.building === 0) {
      if (this.unlockedLevels >= 7) this.api.achievements.unlock('cheese-run-world-1');
      if (this.unlockedLevels >= 13) this.api.achievements.unlock('cheese-run-world-2');
      if (this.unlockedLevels > mainCount) {
        this.api.achievements.unlock('cheese-run-world-3');
        this.api.achievements.unlock('cheese-run-all-levels');
      }
    } else if (this.unlockedLevels > mainCount) {
      this.api.achievements.unlock(this.building === 1 ? 'cheese-run-mansion' : 'cheese-run-hotel');
    }
  }

  setDifficulty(diff) {
    if (!config.difficulties[diff]) return;
    this.difficulty = diff;
    this.saveProgress();
    this.sound('tap');
  }

  saveProgress() {
    this.api.progress.save('progress', this.getState());
  }

  // ─── Render ───────────────────────────────────────────────────

  render(ctx) {
    ctx.clearRect(0, 0, config.width, config.height);

    switch (this.state) {
      case 'map':
        renderWorldMap(ctx, this, this.totalTime);
        break;
      case 'hideout':
        renderHideout(ctx, this);
        break;
      case 'tunnel':
        if (this.activeTunnel) renderTunnel(ctx, this);
        break;
      case 'playing':
      case 'paused':
      case 'complete':
      case 'dead':
        if ((this.state === 'paused' && this.pauseFrom === 'bonus') ||
            (this.state === 'dead' && this.retryState === 'bonus')) this.renderBonusRoom(ctx);
        else this.renderGameplay(ctx);
        if (this.state === 'paused') renderPause(ctx, this);
        if (this.state === 'complete') renderLevelComplete(ctx, this);
        if (this.state === 'dead') renderGameOver(ctx, this);
        break;
      case 'bonus':
        this.renderBonusRoom(ctx);
        break;
    }
  }

  renderGameplay(ctx) {
    const level = this.currentLevel;
    const worldTheme = config.worlds[level.world];
    const offset = getCameraOffset(this.camera);

    ctx.save();
    ctx.translate(offset.x, offset.y);
    renderLevel(ctx, level, worldTheme, this.camera, this.levelTime);
    renderWorld(ctx, this);
    drawFlags(ctx, this.flags, this.levelTime);
    renderPickups(ctx, this.pickups, this.levelTime);
    if (bossLocked(this)) renderGate(ctx, level.goal);
    else renderGoal(ctx, level.goal, this.levelTime, level.secret);
    renderSecretObjects(ctx, this.secretState, this.levelTime, level);
    renderTreasure(ctx, this);
    for (const e of this.patrols) {
      if (Math.abs(e.x - this.camera.x - config.width / 2) < config.width / 2 + 70) renderEnemy(ctx, e);
    }
    if (this.boss) renderBoss(ctx, this);
    renderProjectiles(ctx, this.projectiles);
    if (this.player) renderPlayer(ctx, this.player);
    this.particles.render(ctx);
    renderFloatingTexts(ctx, this.floatingTexts);
    ctx.restore();

    renderHUD(ctx, this, bossLocked(this));
    if (this.boss) renderBossHUD(ctx, this);
  }

  renderBonusRoom(ctx) {
    const level = this.currentLevel;
    const worldTheme = config.worlds[level.world];
    const offset = getCameraOffset(this.camera);

    ctx.save();
    ctx.translate(offset.x, offset.y);
    renderLevel(ctx, level, worldTheme, this.camera, this.totalTime);
    renderPickups(ctx, this.pickups, this.totalTime);
    if (this.player) renderPlayer(ctx, this.player);
    this.particles.render(ctx);
    renderFloatingTexts(ctx, this.floatingTexts);
    ctx.restore();

    renderHUD(ctx, this, false, true);
    if (this.secretFoundFlash > 0 && this.bonusSecret) {
      const reward = this.bonusSecret.def.reward;
      renderSecretFoundOverlay(ctx, reward.name, levels[reward.unlocksLevelIdx].name, this.secretFoundFlash);
    } else if (this.levelTime < 2) renderBonusHint(ctx, this.levelTime);
  }

  pause() {
    if (this.state === 'playing' || this.state === 'bonus') {
      this.pauseFrom = this.state;
      this.state = 'paused';
    }
    this.music?.stop();
    this.input.disable();
  }
  resume() { if (this.state === 'paused') this.state = this.pauseFrom || 'playing'; this.input.enable(); }

  destroy() {
    this.music?.destroy();
    this.input.destroy();
    this.saveProgress();
    this.api.scores.submit(this.totalScore, { totalCats: this.totalCatsDefeated });
  }

  getState() {
    return {
      building: this.building,
      routes: this.routes.map(route => ({ ...route })),
      // Preserve the legacy House fields for existing players.
      unlockedLevels: this.routes[0].unlockedLevels,
      totalScore: this.totalScore,
      totalCatsDefeated: this.totalCatsDefeated,
      selectedNode: this.routes[0].selectedNode,
      unlockedWeapons: [...this.unlockedWeapons],
      secretLevelsUnlocked: [...this.secretLevelsUnlocked],
      difficulty: this.difficulty,
      home: JSON.parse(JSON.stringify(this.home)),
      autoFire: this.autoFire,
    };
  }

  setState(state) {
    if (state) {
      this.totalScore = state.totalScore || 0;
      this.totalCatsDefeated = state.totalCatsDefeated || 0;
      this.unlockedWeapons = [...(state.unlockedWeapons || ['pistol'])];
      this.secretLevelsUnlocked = [...(state.secretLevelsUnlocked || [])];
      this.building = Number.isInteger(state.building) && destinations[state.building] ? state.building : 0;
      this.routes = destinations.map((_, i) => {
        const route = state.routes?.[i] ?? (i === 0 ? state : {});
        const unlockedLevels = Number.isInteger(route.unlockedLevels)
          ? Math.max(1, Math.min(mainCount + 1, route.unlockedLevels)) : 1;
        const selected = mapNodes[route.selectedNode];
        const selectedNode = selected && isNodeAccessible(selected, unlockedLevels, this.secretLevelsUnlocked, i * courseCount)
          ? selected.id : mapNodes.find(n => n.levelIdx === Math.min(mainCount - 1, unlockedLevels - 1)).id;
        return { unlockedLevels, selectedNode };
      });
      this.building = Math.min(this.building, this.openWorldCount - 1);
      this.home = createHome(state.home);
      this.autoFire = state.autoFire ?? (!DECK && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
      if (state.difficulty && config.difficulties[state.difficulty]) {
        this.difficulty = state.difficulty;
      }
    }
  }
}

function aabbOverlapEntities(a, b) {
  const ahw = a.width / 2;
  const ahh = a.height / 2;
  const bhw = b.width / 2;
  const bhh = b.height / 2;
  return a.x - ahw < b.x + bhw && a.x + ahw > b.x - bhw && a.y - ahh < b.y + bhh && a.y + ahh > b.y - bhh;
}

function pickupOverlap(player, pickup) {
  const dx = player.x - pickup.x;
  const dy = player.y - pickup.y;
  return dx * dx + dy * dy < 20 * 20;
}
