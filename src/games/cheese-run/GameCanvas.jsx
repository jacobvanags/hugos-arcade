import { memo, useEffect, useRef, useCallback, useState } from 'react';
import { Game, manifest, achievements } from './index.js';
import { usePlayer } from '../../context/PlayerContext.jsx';
import { useAchievements } from '../../context/AchievementContext.jsx';
import { resumeAudio, playSFX, playNote, getMasterVolume, getSFXVolume, getMusicVolume } from '../../shared/audio-engine.js';
import TouchControls from '../../components/TouchControls.jsx';
import { connectPad, DECK } from '../../shared/gamepad.js';
import { updateCheesePad } from './gamepad.js';

// Stable layouts keep a held thumb down through profile/score re-renders.
const Pad = memo(TouchControls);
const size = 'clamp(54px, 10vmin, 84px)';
const edge = 'max(14px, env(safe-area-inset-bottom))';
const next = `calc(24px + ${size})`;
const above = `calc(${edge} + 10px + ${size})`;
const pad = [
  { code: 'ArrowLeft', label: '◀', ariaLabel: 'Move left',
    position: { bottom: edge, left: 14 }, size },
  { code: 'ArrowRight', label: '▶', ariaLabel: 'Move right',
    position: { bottom: edge, left: next }, size },
  { code: 'Space', label: 'Jump', ariaLabel: 'Jump',
    position: { bottom: edge, right: 14 }, size, fontSize: 16 },
  { code: 'KeyC', label: 'Dash', ariaLabel: 'Dash and dodge',
    position: { bottom: above, right: 16 }, size: `calc(${size} - 6px)`, fontSize: 15 },
  { code: 'KeyP', label: '⏸', ariaLabel: 'Pause',
    position: { top: 'max(10px, env(safe-area-inset-top))', right: 12 }, size: 46, shape: 'square' },
];
const shootPad = [...pad, { code: 'KeyZ', label: 'Shoot', position: { bottom: edge, right: next }, size, fontSize: 15 }];
const fullPad = [...shootPad, { code: 'KeyE', label: 'Swap', ariaLabel: 'Switch weapon',
  position: { bottom: above, right: next }, size: `calc(${size} - 8px)`, fontSize: 14, shape: 'square' }];

export default function GameCanvas({ onExit }) {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const animFrameRef = useRef(null);
  const lastTimeRef = useRef(null);
  // Ref pointing at the game's input manager, so TouchControls can inject
  // virtual key presses once the game is initialized.
  const inputRef = useRef(null);
  const [layout, setLayout] = useState(null);

  const { player, settings, submitScore, getHighScores, incrementPlayTime, incrementGamesPlayed, saveGameProgress, loadGameProgress } = usePlayer();
  const { unlock, isUnlocked, getAllAchievements, registerAchievements, unregisterAchievements } = useAchievements();

  const exitToMenu = useCallback(() => {
    onExit();
  }, [onExit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.tabIndex = 1;
    canvas.focus();

    const handleInteraction = () => resumeAudio();
    canvas.addEventListener('pointerdown', handleInteraction, { once: true });
    canvas.addEventListener('touchend', handleInteraction, { once: true });
    canvas.addEventListener('keydown', handleInteraction, { once: true });

    // Re-focus canvas on click so input never gets stuck
    const refocusCanvas = () => { if (canvas) canvas.focus(); };
    canvas.addEventListener('click', refocusCanvas);
    canvas.addEventListener('mousedown', refocusCanvas);

    // Also refocus canvas when clicking anywhere in the parent container
    const parentDiv = canvas.parentElement;
    if (parentDiv) {
      parentDiv.addEventListener('click', refocusCanvas);
      parentDiv.addEventListener('mousedown', refocusCanvas);
    }

    // Refocus when any key is pressed anywhere in the window
    const windowKeyRefocus = () => {
      if (canvas && document.activeElement !== canvas) {
        canvas.focus();
      }
    };
    window.addEventListener('keydown', windowKeyRefocus);

    registerAchievements(manifest.id, achievements);

    const arcadeAPI = {
      player: { name: player.name, avatar: player.avatar, settings },
      achievements: {
        unlock: (id) => unlock(id),
        isUnlocked: (id) => isUnlocked(id),
        getAll: () => getAllAchievements(),
      },
      audio: {
        playSFX: (freq, dur, type) => playSFX(freq, dur, type),
        playNote,
        getMasterVolume,
        getSFXVolume,
        getMusicVolume,
      },
      scores: {
        submit: (score, meta) => submitScore(manifest.id, score, meta),
        getHighScores: (gameId, limit) => getHighScores(gameId || manifest.id, limit),
      },
      settings: {
        difficulty: settings.difficulty,
        particles: settings.particles,
        screenShake: settings.screenShake,
      },
      progress: {
        save: (key, data) => saveGameProgress(manifest.id, key, data),
        load: (key) => loadGameProgress(manifest.id, key),
      },
      exitToMenu,
    };

    const game = new Game();
    gameRef.current = game;
    game.init(canvas, arcadeAPI);
    // Expose input manager so TouchControls can dispatch virtual key presses.
    inputRef.current = game.input;
    incrementGamesPlayed();

    let playTimeAccum = 0;
    let lastLayout = null;
    const suspend = () => {
      game.pause();
      game.input.enable();
      lastTimeRef.current = null;
    };
    const hide = () => { if (document.hidden) suspend(); };
    const controller = DECK ? connectPad(suspend) : null;
    if (!DECK) document.addEventListener('visibilitychange', hide);

    function loop(timestamp) {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = timestamp;

      try {
        const controls = controller?.poll(timestamp,
          game.state === 'hideout' && game.hideout.shop ? 'shop' : game.state);
        if (controls) updateCheesePad(game, controls);
        game.update(dt);
        game.render(game.ctx || canvas.getContext('2d'));
        const nextLayout = DECK ? null : game.state === 'bonus' ? pad :
          game.state === 'playing' ? (game.player.weapons.length > 1 ? fullPad : shootPad) : null;
        if (lastLayout !== nextLayout) {
          setLayout(nextLayout);
          lastLayout = nextLayout;
        }
      } catch (err) {
        console.error('Cheese Run loop error:', err);
        // CRITICAL: ensure input state is cleared even on error,
        // otherwise justPressed flags stay set forever and cause
        // the same error to repeat every frame (appears as freeze)
        game.input.update();
      }

      // Periodically ensure canvas has focus so input works
      if (canvas && document.activeElement !== canvas &&
          document.activeElement === document.body) {
        canvas.focus();
      }

      playTimeAccum += dt;
      if (playTimeAccum >= 10) {
        incrementPlayTime(Math.floor(playTimeAccum));
        playTimeAccum -= Math.floor(playTimeAccum);
      }

      animFrameRef.current = requestAnimationFrame(loop);
    }
    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      controller?.destroy();
      if (gameRef.current) {
        gameRef.current.destroy();
        gameRef.current = null;
      }
      if (playTimeAccum > 0) {
        incrementPlayTime(Math.floor(playTimeAccum));
      }
      canvas.removeEventListener('click', refocusCanvas);
      canvas.removeEventListener('mousedown', refocusCanvas);
      canvas.removeEventListener('pointerdown', handleInteraction);
      canvas.removeEventListener('touchend', handleInteraction);
      canvas.removeEventListener('keydown', handleInteraction);
      document.removeEventListener('visibilitychange', hide);
      if (parentDiv) {
        parentDiv.removeEventListener('click', refocusCanvas);
        parentDiv.removeEventListener('mousedown', refocusCanvas);
      }
      window.removeEventListener('keydown', windowKeyRefocus);
      unregisterAchievements(manifest.id);
      lastTimeRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
      height: '100dvh',
      backgroundColor: '#0e1022',
      overflow: 'hidden',
      touchAction: 'none',
      userSelect: 'none',
      WebkitTouchCallout: 'none',
    }}>
      <canvas
        ref={canvasRef}
        style={{
          outline: 'none',
          width: 'min(100%, 133.333dvh)',
          height: 'auto',
          aspectRatio: '4 / 3',
          touchAction: 'none',
        }}
      />
      {layout && <Pad inputRef={inputRef} layout={layout} />}
    </div>
  );
}
