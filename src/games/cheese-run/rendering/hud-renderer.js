import { config } from '../config.js';
import { DECK } from '../../../shared/gamepad.js';
import { dashDelay, getCurrentWeapon } from '../systems/player-system.js';
import { modNames } from '../data/shop.js';
import { box, button, contains, disc, label, touch, wedge } from './ui.js';

const pauseButtons = { resume: [246, 303, 308, 52], auto: [246, 370, 148, 45], map: [406, 370, 148, 45] };
const ink = '#17182df2';
const pauseRect = [722, 9, 69, 45];

export function pauseRequested(input) {
  const m = input.getMouse();
  return input.isPressed('KeyP') || (!touch && m.clicked && contains(pauseRect, m.x, m.y));
}

export function hitPause(x, y) {
  return Object.keys(pauseButtons).find(k => contains(pauseButtons[k], x, y));
}

export function renderGate(ctx, goal) {
  ctx.save();
  ctx.translate(goal.x + 16, goal.y + 16);
  box(ctx, -18, -27, 36, 43, [18, 18, 2, 2], '#261d36', '#ffc574');
  for (let i = -1; i <= 1; i++) box(ctx, i * 9 - 2, -21, 4, 35, 2, '#a695a8');
  disc(ctx, 0, -8, 8, '#ffd675');
  disc(ctx, 0, -8, 5, '#261d36');
  box(ctx, -11, -6, 22, 16, 4, '#ffad51');
  disc(ctx, 0, 1, 3, '#612f34');
  ctx.restore();
}

function heart(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 9);
  ctx.bezierCurveTo(-21, -5, -5, -14, 0, -6);
  ctx.bezierCurveTo(5, -14, 21, -5, 0, 9);
  ctx.fillStyle = filled ? '#ff5974' : '#544760';
  ctx.fill();
  if (filled) disc(ctx, -5, -5, 2, '#ffc2bc');
  ctx.restore();
}

export function renderHUD(ctx, game, locked, bonus = false) {
  const { player: p, currentLevel: level, home, boss } = game;
  ctx.save();
  box(ctx, 10, 9, 703, 45, 15, ink);
  for (let i = 0; i < p.maxHP; i++) heart(ctx, 32 + i * (p.maxHP > 5 ? 22 : 24), 32, i < p.hp);
  wedge(ctx, 172, 31, .9);
  label(ctx, home.cheese, 190, 32, 17, '#ffe286', 'left');
  label(ctx, level.name, 362, 31, 16);
  label(ctx, p.score.toLocaleString() + ' pts', 571, 32, 15, '#ffdea1', 'right');
  label(ctx, 'DASH', 643, 24, 12, '#a6f5f5');
  box(ctx, 596, 36, 94, 6, 3, '#49405f');
  const ratio = 1 - p.dashCooldown / dashDelay(p);
  if (ratio > 0) box(ctx, 596, 36, ratio * 94, 6, 3, p.dashCooldown ? '#609bad' : '#71ffea');
  if (!touch) {
    box(ctx, ...pauseRect, 14, ink);
    label(ctx, DECK ? 'Start  Ⅱ' : 'P   Ⅱ', 757, 31, 14);
  }

  if (!bonus) {
    const weapon = getCurrentWeapon(p);
    ctx.save();
    if (p.y - game.camera.y > 505 && Math.abs(p.x - game.camera.x - 400) < 155) ctx.globalAlpha = .2;
    box(ctx, 277, 538, 246, 51, 17, ink);
    const mods = p.mods.length > 1 ? `${p.mods.length} mods` : modNames[p.mods[0]];
    label(ctx, mods ? `${weapon.name} / ${mods}` : weapon.name, 400, 554, mods ? 13 : 15, '#ffe6a4');
    const mode = p.autoFire ? 'AUTO' : DECK ? 'X  SHOOT' : touch ? 'SHOOT' : 'Z  SHOOT';
    const swap = DECK ? 'Y  SWAP' : touch ? 'SWAP' : 'Q / E  SWAP';
    label(ctx, `${mode}${p.weapons.length > 1 ? '    •    ' + swap : ''}`,
      400, 575, 12, p.autoFire ? '#8cf3cb' : '#d7d3ed');
    ctx.restore();
    const target = locked && boss?.alive ? boss : level.goal;
    const dx = target.x - p.x;
    if (Math.abs(dx) > 335) {
      const left = dx < 0;
      const x = left ? 10 : 694;
      box(ctx, x, 144, 96, 29, 12, ink);
      label(ctx, `${left ? '◀  ' : ''}${locked ? 'Boss' : 'Exit'}${left ? '' : '  ▶'}`, x + 48, 158, 14,
        locked ? '#ff958a' : '#ffe580');
    }
    if (game.currentLevelIdx === 0 && game.levelTime < 9) {
      const hints = DECK
        ? ['D-pad or left stick to move', 'Hold A for height • Jump twice', 'B to dodge • RB for auto-fire']
        : touch
        ? ['Hold Jump for height', 'Jump again in the air', 'Dash through danger']
        : ['Move with A / D or arrows', 'Hold Space • Jump twice', 'C / Shift to dodge • F for auto-fire'];
      const hint = hints[Math.floor(game.levelTime / 3)];
      const width = Math.min(358, hint.length * 8 + 36);
      box(ctx, 400 - width / 2, 72, width, 34, 13, ink);
      label(ctx, hint, 400, 89, 14);
    }
  }
  ctx.restore();
}

function card(ctx) {
  ctx.fillStyle = '#070b21aa';
  ctx.fillRect(0, 0, 800, 600);
  box(ctx, 179, 142, 442, 325, 35, '#0d0c21');
  box(ctx, 179, 133, 442, 325, 35, '#22223c', '#ffcb74');
}

export function renderPause(ctx, game) {
  ctx.save();
  card(ctx);
  label(ctx, 'Paused', 400, 185, 35, '#ffe087');
  const { mods } = game.player;
  const jumps = mods.includes('triple') ? 'Triple jump' : 'Jump twice';
  label(ctx, DECK ? `D-pad / L  Move   •   A  ${jumps}   •   B  Dash` :
    touch ? `Hold Jump for height. ${jumps} to go higher.` : 'A / D to move  •  Hold Space for height',
    400, 233, 15);
  label(ctx, DECK ? 'X  Shoot   •   Y  Swap   •   RB  Auto-fire' :
    touch ? 'Kick off walls or dash through danger.' : `${jumps}, kick off walls or dodge with C.`,
    400, 260, 15, '#cdcee8');
  if (mods.length) label(ctx, mods.map(id => modNames[id]).join('  •  '), 400, 284, 14, '#8cf3cb');
  const m = game.input.getMouse();
  button(ctx, pauseButtons.resume, DECK ? 'A / Start   Resume' : touch ? 'Keep playing' : 'Resume   P', m, '#ffd976', 20);
  button(ctx, pauseButtons.auto, `${DECK ? 'RB  Auto' : 'Auto-fire'}: ${game.autoFire ? 'On' : 'Off'}`, m, game.autoFire ? '#81e8c5' : null);
  button(ctx, pauseButtons.map, DECK ? 'B  World map' : 'World map', m);
  ctx.restore();
}

export function renderGameOver(ctx, game) {
  ctx.save();
  ctx.fillStyle = `rgba(15,16,44,${Math.sin(game.retryTimer / .62 * Math.PI) * .55})`;
  ctx.fillRect(0, 0, 800, 600);
  box(ctx, 262, 270, 276, 60, 20, ink);
  label(ctx, game.checkpoint.lit ? 'Back to checkpoint!' : 'Back in a squeak!', 400, 300, 20, '#ffe087');
  ctx.restore();
}

export function renderLevelComplete(ctx, game) {
  ctx.save();
  card(ctx);
  ctx.save();
  ctx.translate(400, 142 + 5 * Math.sin(game.totalTime * 3));
  ctx.rotate(.12 * Math.sin(game.totalTime * 3));
  wedge(ctx, 0, 0, 2.3);
  ctx.restore();
  const finale = ['The vault is yours!', 'Mansion mastered!', 'Five-star finish!'][game.building];
  label(ctx, game.currentLevelIdx - game.levelOffset === 17 ? finale : 'Level complete!', 400, 207, 33, '#ffe087');
  label(ctx, game.currentLevel.name, 400, 248, 19);
  label(ctx, `${game.player.score} points    •    +${game.runCheese} cheese`, 400, 289, 18, '#a0efd6');
  const unlocks = [game.lastWorldUnlock, config.weapons[game.lastWeaponUnlock]?.name].filter(Boolean);
  label(ctx, unlocks.length ? `Unlocked: ${unlocks.join(' + ')}` : `${game.player.catsDefeated} cats defeated   •   ${game.levelTime.toFixed(1)}s`,
    400, 327, 16, unlocks.length ? '#ffcd61' : '#c4c9e6');
  button(ctx, [269, 366, 262, 54], DECK ? 'A   Back to map' : touch ? 'Back to map' : 'Back to map   ↵', game.input.getMouse(), '#ffd976', 18);
  ctx.restore();
}
