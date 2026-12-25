import { useEffect, useRef } from 'react';
import { usePlayer } from '../../context/PlayerContext';
import { useAchievements } from '../../context/AchievementContext';
import { connectPad, DECK } from '../../shared/gamepad';
import { createSoundtrack, theme } from '../../shared/soundtrack';
import { playSFX } from '../../shared/audio-engine';
import { achievements, manifest } from './index';
import { session } from './session';
import { population } from './colony';
import { draw, target } from './interface';
import { crewAt, pan, position, tileAt } from './landscape';
import { open } from './panels';
import { buildings } from './industry';

const song = theme(90, 60, 'major', 'bells', 'drift', '16452541',
  '5--.38-9 a--8.6-. 4--.68-b 9---.5.. 6-4.2-46 7-9.5--. 8-.64-23 1----.3.');
const keys = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Enter: 'a', ' ': 'a', Escape: 'b', x: 'x', y: 'y', q: 'lb', e: 'rb',
  m: 'start', t: 'view', r: 'rs', '-': 'lt', '+': 'rt', '=': 'rt',
};

function checkTrophies(state, unlock) {
  if (state.mode === 'creative') return;
  if (state.colonies.some(c => c?.people >= 8)) unlock('starhaven-settlers');
  if (state.meteors) unlock('starhaven-meteor');
  if (state.colonies.filter(c => c?.people).length >= 2) unlock('starhaven-outpost');
  if (state.deliveries) unlock('starhaven-cargo');
  if (state.colonies.slice(0, 3).every(c => c?.discovered)) unlock('starhaven-signal');
  if (state.won) unlock('starhaven-haven');
  if (state.ships.some(s => s.route)) unlock('starhaven-trader');
  if (state.colonies.some(c => c?.terraform === 3)) unlock('starhaven-climate');
  if (state.colonies.some(c => c?.discovery?.treaty)) unlock('starhaven-choir');
  if (state.colonies.some(c => c?.sites.includes('dyson'))) unlock('starhaven-sun');
  if (state.safeSols === 100) unlock('starhaven-survival');
  if (state.colonies.every(c => c?.people)) unlock('starhaven-galaxy');
  if (population(state) >= 1000000) unlock('starhaven-million');
  if (state.sol >= 60001) unlock('starhaven-millennium');
}

export default function GameCanvas({ onExit }) {
  const canvas = useRef(null);
  const counted = useRef(false);
  const { loadGameProgress, saveGameProgress, incrementGamesPlayed, incrementPlayTime } = usePlayer();
  const { registerAchievements, unregisterAchievements, unlock } = useAchievements();
  const award = useRef(unlock);
  useEffect(() => { award.current = unlock; }, [unlock]);

  useEffect(() => {
    const el = canvas.current, c = el.getContext('2d');
    const game = session({
      load: key => loadGameProgress(manifest.id, key),
      save: (key, value) => saveGameProgress(manifest.id, key, value),
      exit: onExit,
      notify(type, state) {
        if (type === 'error') return playSFX(160, .15, 'triangle', .16);
        checkTrophies(state, award.current);
        if (type !== 'auto') playSFX(type === 'next' ? 440 : type === 'build' ? 660 : 880, .2, 'sine', .18);
      },
    });
    const { ui, input, select } = game;
    ui.pad = DECK;
    ui.touch = matchMedia('(pointer: coarse)').matches;
    const music = createSoundtrack(), controller = connectPad(() => { ui.speed = 0; });
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    registerAchievements(manifest.id, achievements);
    if (!counted.current) {
      counted.current = true;
      incrementGamesPlayed();
    }
    let frame, previous = performance.now(), elapsed = 0, time = 0, drag = null;
    function paint() {
      time = reduced.matches ? 0 : performance.now() / 1000;
      draw(c, game.state, ui, time);
    }
    function keydown(e) {
      const key = keys[e.key];
      if (!key || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (e.repeat && !e.key.startsWith('Arrow')) return;
      ui.pad = false;
      ui.touch = false;
      input(key);
      paint();
    }
    const onMap = () => !ui.stack.length && !game.state.event && ui.tab !== 1 &&
      !(game.state.colonies[game.state.active].phase < 2);
    function move(e) {
      if (!e.isPrimary) return;
      const bounds = el.getBoundingClientRect();
      const x = (e.clientX - bounds.left) * 1152 / bounds.width;
      const y = (e.clientY - bounds.top) * 720 / bounds.height;
      ui.pointer = { x, y };
      ui.pad = false;
      ui.touch = e.pointerType === 'touch';
      el.style.cursor = target(ui, ui.pointer) || (onMap() && tileAt(x, y, ui.cam) >= 0) ? 'pointer' : 'default';
      if (drag?.pan && Math.hypot(x - drag.x, y - drag.y) > 9) {
        drag.moved = true;
        const [a, b] = position(24, drag.cam), [u, v] = position(25, drag.cam);
        const dx = (drag.x - x) / (u - a), dy = (drag.y - y) / (v - b);
        ui.cam = { ...drag.cam };
        pan(ui.cam, (dy + dx) / 2, (dy - dx) / 2);
        el.style.cursor = 'grabbing';
      }
    }
    function down(e) {
      if (e.button !== 0 || !e.isPrimary) return;
      move(e);
      el.setPointerCapture(e.pointerId);
      const { x, y } = ui.pointer, hit = target(ui, ui.pointer);
      drag = { x, y, hit, cam: ui.cam, pan: !hit && ui.water === null && onMap() && x < 790 && y >= 190 && y < 595 };
    }
    function up(e) {
      if (!drag || !e.isPrimary) return;
      move(e);
      const { hit, moved, x, y } = drag;
      drag = null;
      if (!moved && Math.hypot(x - ui.pointer.x, y - ui.pointer.y) < 20) {
        if (hit) select(hit);
        else if (onMap()) {
          const colony = game.state.colonies[game.state.active];
          const tile = tileAt(x, y, ui.cam);
          const source = buildings[colony.sites[tile]]?.makes === 'water';
          const person = ui.kind || source || ui.water !== null ? null : crewAt(colony, ui.cam, time, x, y);
          if (person !== null) select(open('people', { person }));
          else if (tile >= 0) select({ type: 'site', tile });
          else select({ type: 'cancel' });
        }
      }
      if (ui.touch) ui.pointer = null;
      paint();
    }
    function endDrag() { drag = null; }
    function wheel(e) {
      if (!onMap() || ui.water !== null) return;
      e.preventDefault();
      select({ type: 'zoom', step: -e.deltaY });
    }
    function loop(now) {
      frame = requestAnimationFrame(loop);
      const pad = controller.poll(now, ui.stack.at(-1)?.id ?? (game.state.event ? 'event' : ui.map ? 'map' : 'panel'));
      if (pad) {
        const key = ['a', 'b', 'x', 'y', 'lb', 'rb', 'start', 'view', 'lt', 'rt', 'rs'].find(k => pad.pressed[k]) || pad.move;
        if (key) { ui.pad = true; input(key); paint(); }
      }
      music.tick(song);
      if (now - previous >= 1000 / 30) {
        const dt = Math.min(now - previous, 250);
        elapsed += dt;
        if (!document.hidden && !drag) game.tick(dt);
        previous = now;
        paint();
      }
    }
    window.addEventListener('keydown', keydown);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('wheel', wheel, { passive: false });
    paint();
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      music.stop();
      controller.destroy();
      window.removeEventListener('keydown', keydown);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', endDrag);
      el.removeEventListener('wheel', wheel);
      unregisterAchievements(manifest.id);
      if (elapsed >= 1000) incrementPlayTime(Math.floor(elapsed / 1000));
    };
  }, [loadGameProgress, saveGameProgress, incrementGamesPlayed, incrementPlayTime, onExit,
    registerAchievements, unregisterAchievements]);

  return (
    <main style={{ display: 'grid', placeItems: 'center', height: '100dvh', background: '#080f23' }}>
      <canvas ref={canvas} width="1152" height="720" aria-label="Starhaven. M for menu, arrows to navigate, Enter to select, X for map, R for research, T for speed, Y to end sol, Escape to go back."
        style={{ width: 'min(100vw, 160dvh)', height: 'auto', touchAction: 'none' }} />
    </main>
  );
}
