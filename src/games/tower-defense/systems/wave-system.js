/**
 * Wave sequencing, spawning, and early-send mechanic.
 */
import { WAVES } from '../data/wave-defs.js';
import { ENEMY_TYPES } from '../data/enemy-defs.js';
import { endlessWave } from '../data/missions.js';

export function createWaveSystem(waves = WAVES, mode = 'classic') {
  let spawnGroups = [];   // Active spawn groups for current wave
  let allSpawned = false;
  const sandbox = mode === 'sandbox';
  const endless = mode === 'endless';
  const total = endless || sandbox ? Infinity : waves.length;

  return {
    /**
     * Start prep phase for the next wave.
     */
    startPrep(gs) {
      const waveIndex = gs.currentWave; // 0-based for array index
      gs.totalWaves = total;
      if (sandbox) {
        gs.wavePhase = 'sandbox';
        return;
      }
      if (waveIndex >= total) return;
      if (endless) gs.enemySpeedMult = 1 + Math.min(1.25, waveIndex * 0.012);
      const waveDef = endless ? endlessWave(waveIndex, gs.paths.length) : waves[waveIndex];
      gs.waveDef = waveDef;
      gs.wavePhase = 'prep';
      gs.prepTimeLeft = waveDef.prepTime;
      gs.shieldReady = !!gs.skills?.shield;
    },

    /**
     * Start the actual wave — populate spawn queue.
     */
    startWave(gs) {
      const waveIndex = gs.currentWave;
      if (sandbox || waveIndex >= total) return;

      const waveDef = gs.waveDef ?? waves[waveIndex];
      gs.wavePhase = 'active';
      allSpawned = false;

      let groups = waveDef.groups;

      // Boss Rush challenge: inject a boss every 3rd wave
      if (gs.bossRush && (waveIndex + 1) % 3 === 0) {
        const hasBoss = groups.some(g => g.type === 'boss');
        if (!hasBoss) {
          groups = [
            ...groups,
            { type: 'boss', count: 1, interval: 0, path: 0, delay: 1.5 },
          ];
        }
      }

      spawnGroups = groups.map(g => ({
        type: g.type,
        remaining: g.count,
        interval: g.interval,
        path: g.path,
        level: g.level ?? waveDef.level ?? waveIndex,
        delay: g.delay,
        timer: g.delay, // Delay before first spawn
        started: g.delay <= 0,
      }));
    },

    queueEnemies(gs, type, count, path, level) {
      const def = ENEMY_TYPES[type];
      if (!sandbox || !def || def.internal || !gs.paths[path] || !Number.isInteger(count) || count < 1) return false;
      const cost = (key, n) => n * (ENEMY_TYPES[key].spawnCount || (ENEMY_TYPES[key].isBoss ? 12 : 1));
      const pending = spawnGroups.reduce((sum, g) => sum + cost(g.type, g.remaining), 0);
      if (gs.enemies.length + pending + cost(type, count) > 160) return false;
      spawnGroups.push({ type, remaining: count, path, level, interval: 0.28, timer: 0, started: true });
      return true;
    },

    clearSandbox(gs) {
      if (!sandbox) return;
      spawnGroups = [];
      gs.enemies.length = gs.projectiles.length = 0;
      for (const tower of gs.towers) tower.hackedUntil = 0;
    },

    /**
     * Update — handle prep countdown or active spawning.
     */
    update(dt, gs) {
      if (gs.wavePhase === 'prep') {
        gs.prepTimeLeft -= dt * gs.speedMultiplier;
        if (gs.prepTimeLeft <= 0) {
          gs.prepTimeLeft = 0;
          this.startWave(gs);
        }
        return;
      }

      if (!sandbox && gs.wavePhase !== 'active') return;

      // Spawn enemies from groups
      let anyRemaining = false;
      for (const group of spawnGroups) {
        if (group.remaining <= 0) continue;
        anyRemaining = true;

        group.timer -= dt * gs.speedMultiplier;

        if (!group.started) {
          if (group.timer <= 0) {
            group.started = true;
            group.timer = 0;
          }
          continue;
        }

        if (group.timer <= 0) {
          gs.enemySystem.spawnEnemy(gs, group.type, group.path, group.level);
          group.remaining--;
          group.timer += group.interval;
        }
      }

      if (sandbox) {
        if (spawnGroups.length) spawnGroups = spawnGroups.filter(g => g.remaining > 0);
      } else if (!anyRemaining) {
        allSpawned = true;
      }
    },

    /**
     * Check if the current wave is fully complete.
     */
    isWaveComplete(gs) {
      return !sandbox && allSpawned && gs.enemies.length === 0;
    },

    waveBonus(gs) {
      const wave = gs.waveDef ?? waves[gs.currentWave];
      return wave ? Math.floor(wave.bonus * (gs.cashMultiplier || 1)) + (gs.skills?.bonus ? 20 : 0) : 0;
    },

    /** Award bonus, advance to next wave. */
    completeWave(gs) {
      if (sandbox) return 'continue';
      const waveDef = gs.waveDef ?? waves[gs.currentWave];
      if (waveDef) {
        const bonus = this.waveBonus(gs);
        gs.cash += bonus;
        gs.totalCashEarned += bonus;

        // Income from towers
        const incomeMultiplier = gs.motherLodeNextWave ? 2 : 1;
        for (const tower of gs.towers) {
          if (tower.income > 0) {
            const inc = tower.income * incomeMultiplier;
            gs.cash += inc;
            gs.totalCashEarned += inc;
          }
        }
        if (gs.motherLodeNextWave) gs.motherLodeNextWave = false;
      }

      gs.currentWave++;

      // Check victory
      if (gs.currentWave >= total) {
        return 'victory';
      }

      this.startPrep(gs);
      return 'continue';
    },

    /**
     * Send next wave early for bonus cash.
     */
    sendEarly(gs) {
      if (gs.wavePhase !== 'prep') return 0;
      const bonus = Math.floor(gs.prepTimeLeft * (gs.skills?.rush ? 7 : 5));
      gs.cash += bonus;
      gs.totalCashEarned += bonus;
      this.startWave(gs);
      return bonus;
    },

    /** Total waves available */
    get totalWaves() {
      return total;
    },
  };
}
