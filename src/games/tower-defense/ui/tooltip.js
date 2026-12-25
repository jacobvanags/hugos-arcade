/**
 * Tooltip rendering — multi-line hover information.
 * Supports tower button hover, placed tower hover, enemy hover.
 */
import { config } from '../config.js';
import { TOWER_TYPES } from '../data/tower-defs.js';
import { attackRange, towerDamage } from '../data/skills.js';
import { roundedRect } from '../../../shared/canvas-utils.js';
import { ARC_RANGE, CLOUD_LIFE } from '../systems/tower-combos.js';
import { handleTowerPanelClick } from './tower-panel.js';

const tips = {
  cryo: ['#9ceaff', 'SHATTER  •  Pair with Mortar', 'Ice shards mark targets for one 2× hit.'],
  mortar: ['#9ceaff', 'SHATTER  •  Pair with Cryo', 'Shells and splash deal 2× to icy targets.'],
  tesla: ['#79f2ff', 'CONDUCT  •  Cover a water crossing', '+50% damage to enemies in water.',
    `First wet hit arcs to 2 more in ${ARC_RANGE}px.`],
  venom: ['#adff7b', 'IGNITION  •  Pair with Plasma', `Leaves a ${CLOUD_LIFE}s cloud at half poison DPS.`,
    'Plasma blasts ignite the cloud.'],
  plasma: ['#ffbd70', 'IGNITION  •  Pair with Venom', 'Blast a cloud for an extra explosion:',
    'shot damage + 2s of poison, past armor.'],
  support: ['#78ffc1', 'LINK  •  Place drones in relay range', 'Share the best damage, speed and range.',
    '+5% damage per extra drone (max +15%).'],
};

function addComboTip(lines, type) {
  if (!tips[type]) return;
  const [color, title, ...details] = tips[type];
  lines.push({ text: title, color, font: 'bold 10px monospace' });
  for (const text of details) lines.push({ text, color: '#cad6e8', font: '10px monospace' });
}

/**
 * Build tooltip lines for a tower button (sidebar hover).
 */
export function buildTowerButtonTooltip(towerKey, skills) {
  const def = TOWER_TYPES[towerKey];
  if (!def) return null;

  const lines = [
    { text: def.name, color: def.color, font: 'bold 11px monospace' },
    { text: def.description, color: '#8892b0', font: '10px monospace' },
    { text: '', color: '', font: '4px monospace' }, // spacer
  ];

  const stats = [];
  if (def.baseDamage > 0) stats.push(`DMG ${towerDamage(def.baseDamage, skills)}`);
  if (def.baseRange > 0) stats.push(`RNG ${attackRange(def.baseRange, skills)}`);
  if (def.baseFireRate > 0) stats.push(`${(1 / def.baseFireRate).toFixed(1)}/s`);
  if (stats.length > 0) {
    lines.push({ text: stats.join(' | '), color: '#6a7490', font: '9px monospace' });
  }

  // Special attributes
  if (def.baseSplashRadius > 0) {
    lines.push({ text: `Splash: ${def.baseSplashRadius}px`, color: '#ff8844', font: '9px monospace' });
  }
  if (def.baseSlowFactor > 0) {
    lines.push({ text: `Slow: ${Math.round((1 - def.baseSlowFactor) * 100)}%`, color: '#88ddff', font: '9px monospace' });
  }
  if (def.baseChainCount > 0) {
    lines.push({ text: `Chain: ${def.baseChainCount} targets`, color: '#ffdd44', font: '9px monospace' });
  }
  if (def.baseBuffRadius > 0) {
    lines.push({ text: `Buff radius: ${def.baseBuffRadius}px`, color: '#44ff88', font: '9px monospace' });
  }

  addComboTip(lines, towerKey);
  lines.push({ text: `Cost: $${def.baseCost}`, color: '#ffd700', font: 'bold 10px monospace' });

  return lines;
}

/**
 * Build tooltip lines for a placed tower.
 */
export function buildPlacedTowerTooltip(tower) {
  const def = TOWER_TYPES[tower.type];
  if (!def) return null;

  const lines = [
    { text: def.name, color: tower.color, font: 'bold 11px monospace' },
  ];

  // Current stats
  const dmg = tower.effectiveDamage || tower.damage;
  const rng = tower.type === 'support' ? tower.buffRadius : (tower.effectiveRange || tower.range);
  const rate = tower.effectiveFireRate || tower.fireRate;
  const stats = [];
  if (dmg > 0) stats.push(`DMG ${dmg}`);
  if (rng > 0) stats.push(`RNG ${rng}`);
  if (rate > 0) stats.push(`${(1 / rate).toFixed(1)}/s`);
  if (stats.length > 0) {
    lines.push({ text: stats.join(' | '), color: '#6a7490', font: '9px monospace' });
  }

  if (tower.offline) {
    lines.push({ text: 'HACKED  •  Weapons and abilities offline', color: '#ff819a', font: 'bold 10px monospace' });
  } else if (tower.droneBuff) {
    const b = tower.droneBuff;
    const bonuses = [`+${Math.round(b.damage * 100)}% DMG`];
    if (b.speed) bonuses.push(`−${Math.round(b.speed * 100)}% delay`);
    if (b.range) bonuses.push(`+${Math.round(b.range * 100)}% RNG`);
    lines.push({ text: `LINK ×${tower.networkSize}  ${bonuses.join('  ')}`, color: '#72ffbc', font: 'bold 10px monospace' });
    if (b.detect) lines.push({ text: 'Cloak detection online', color: '#72ffbc' });
  } else if (tower.buffed) {
    lines.push({ text: 'OVERCHARGED', color: '#ffdb67', font: 'bold 10px monospace' });
  }
  addComboTip(lines, tower.type);

  // Upgrade levels
  const upgLevels = tower.upgrades.map((u, i) => `${def.upgradePaths[i].name.substring(0, 3)}:${u}`).join(' ');
  lines.push({ text: upgLevels, color: '#a1aec6', font: '10px monospace' });

  // Targeting
  if (rate > 0) lines.push({ text: `Target: ${tower.targetingMode}`, color: '#a1aec6', font: '10px monospace' });

  // Sell value
  const sellValue = Math.floor(tower.totalSpent * config.sellRefund);
  lines.push({ text: `Sell: $${sellValue}`, color: '#ff6644', font: '9px monospace' });

  return lines;
}

/**
 * Build tooltip lines for an enemy.
 */
export function buildEnemyTooltip(enemy) {
  const lines = [
    { text: enemy.type.charAt(0).toUpperCase() + enemy.type.slice(1), color: enemy.color, font: 'bold 11px monospace' },
  ];

  // HP bar text
  const hpPct = Math.round((enemy.hp / enemy.maxHp) * 100);
  lines.push({ text: `HP: ${Math.ceil(enemy.hp)}/${enemy.maxHp} (${hpPct}%)`, color: '#44ff44', font: '9px monospace' });

  // Shield
  if (enemy.maxShieldHp > 0) {
    lines.push({ text: `Shield: ${Math.ceil(enemy.shieldHp)}/${enemy.maxShieldHp}`, color: '#4488ff', font: '9px monospace' });
  }

  // Armor
  if (enemy.armor > 0) {
    lines.push({ text: `Armor: ${enemy.armor}`, color: '#aaaaaa', font: '9px monospace' });
  }

  // Status effects
  if (enemy.slowDuration > 0) {
    lines.push({ text: `Slowed ${Math.round((1 - enemy.slowFactor) * 100)}%`, color: '#88ddff', font: '9px monospace' });
  }
  if (enemy.frostTime > 0) {
    lines.push({ text: `Mortar 2× ready • ${enemy.frostTime.toFixed(1)}s`, color: '#9ceaff', font: 'bold 10px monospace' });
  }
  if (enemy.cloaked && !enemy.revealed) {
    lines.push({ text: 'Cloaked', color: '#aa44ff', font: '9px monospace' });
  }

  return lines;
}

/**
 * Check if mouse is hovering a sidebar tower button.
 * Returns tower type key or null.
 */
export function getHoveredTowerButton(mx, my, gs = {}) {
  if (mx < config.sidebar.x || my < 34) return null;
  // Reuse the panel's grouped grid and scrolling hit test.
  const hit = handleTowerPanelClick(mx, my, {
    sidebarScrollY: gs.sidebarScrollY, allowedTowerClasses: gs.allowedTowerClasses, heroesPlaced: {},
  });
  return hit?.action === 'selectTower' ? hit.towerType : null;
}

/**
 * Find the enemy closest to the mouse cursor (within 20px).
 */
export function getHoveredEnemy(mx, my, enemies) {
  let closest = null;
  let closestDist = 20 * 20; // 20px max hover distance
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - mx;
    const dy = e.y - my;
    const d = dx * dx + dy * dy;
    if (d < closestDist) {
      closestDist = d;
      closest = e;
    }
  }
  return closest;
}

/**
 * Render a multi-line tooltip at a position.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} gs - Game state with tooltip info
 */
export function renderTooltip(ctx, gs) {
  if (!gs.tooltip) return;

  const { x, y, lines } = gs.tooltip;
  if (!lines || lines.length === 0) return;

  ctx.save();
  const padding = 8;
  const lineHeight = 14;
  const defaultFont = '10px monospace';

  // Measure max width
  let maxW = 0;
  for (const line of lines) {
    ctx.font = line.font || defaultFont;
    const w = ctx.measureText(line.text || '').width;
    if (w > maxW) maxW = w;
  }

  const boxW = maxW + padding * 2;
  const boxH = lines.length * lineHeight + padding * 2;

  // Position — prefer above cursor, stay in bounds
  let tx = Math.min(x, config.width - boxW - 4);
  if (x >= config.sidebar.x) tx = config.sidebar.x - boxW - 8;
  let ty = y - boxH - 12;
  if (ty < 4) ty = y + 20;
  if (tx < 4) tx = 4;

  // Background
  roundedRect(ctx, tx, ty, boxW, boxH, 5, 'rgba(8,8,16,0.92)', 'rgba(255,255,255,0.1)', 1);

  // Lines
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.text) continue;
    ctx.font = line.font || defaultFont;
    ctx.fillStyle = line.color || '#e8e8e8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(line.text, tx + padding, ty + padding + i * lineHeight);
  }
  ctx.restore();
}
