import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { games } from '../games/registry';
import { DECK } from '../shared/gamepad';
import { generateAvatarDataURL } from '../shared/sprite-factory';
import { playSFX, resumeAudio, setMasterVolume, setMusicVolume, setSFXVolume } from '../shared/audio-engine';
import { createSoundtrack, theme } from '../shared/soundtrack';
import Cabinet from '../components/arcade/Cabinet';
import { Marquee, Workshop, TrophyCase, Runner } from '../components/arcade/RoomArt';
import '../styles/arcade.css';

const trophies = games.flatMap(game => game.achievements);
const lobby = theme(112, 60, 'major', 'keys', 'shuffle', '15644125',
  '3-5.8-a8 7--.5-2. 3-6.8-a8 6--.4-.. 4-6.8-b8 a-5..38. 9.6-4.23 5---..12');

export default function Home({ onPlayGame }) {
  const { player, settings, achievements, hasActiveProfile, createProfile } = usePlayer();
  const navigate = useNavigate();
  const [launching, setLaunching] = useState(null);
  const timer = useRef();
  const avatar = useMemo(() => generateAvatarDataURL(player.avatar, 96), [player.avatar]);
  const earned = trophies.filter(item => achievements[item.id])
    .sort((a, b) => achievements[b.id].unlockedAt - achievements[a.id].unlockedAt);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!(window.AudioContext || window.webkitAudioContext)) return;
    setMasterVolume(settings.masterVolume);
    setMusicVolume(settings.musicVolume);
    setSFXVolume(settings.sfxVolume);
    const player = createSoundtrack();
    const tick = () => player.tick(lobby);
    const events = ['pointerdown', 'keydown', 'touchend'];
    for (const event of events) window.addEventListener(event, resumeAudio);
    document.addEventListener('visibilitychange', tick);
    const interval = setInterval(tick, 60);
    return () => {
      clearInterval(interval);
      for (const event of events) window.removeEventListener(event, resumeAudio);
      document.removeEventListener('visibilitychange', tick);
      player.stop();
    };
  }, [settings.masterVolume, settings.musicVolume, settings.sfxVolume]);

  function enter() {
    if (!hasActiveProfile() && !createProfile('Hugo', player.avatar)) return false;
    if (window.AudioContext || window.webkitAudioContext) {
      resumeAudio();
      playSFX(740, .16, 'triangle', .18);
    }
    return true;
  }

  function visit(path) {
    if (launching || !enter()) return;
    navigate(path);
  }

  function play(game) {
    if (launching || !enter()) return;
    setLaunching(game.manifest.id);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer.current = setTimeout(() => onPlayGame(game), reduced ? 0 : 560);
  }

  return (
    <main className="arcade" aria-label="Hugo's Arcade" data-launch={launching}>
      <div className="arcade-camera">
        <div className="arcade-stage">
          <Marquee />
          <TrophyCase earned={earned} total={trophies.length} onClick={() => visit('/achievements')} />
          <Workshop />
          <div className="arcade-machines">
            {games.map(game => (
              <Cabinet key={game.manifest.id} game={game} onPlay={() => play(game)} />
            ))}
          </div>
          <Runner />
        </div>
      </div>
      <nav className="room-tools" aria-label="Arcade controls">
        <button onClick={() => visit('/profile')} className="room-player" aria-label="Player profile">
          <img src={avatar} alt="" />
          <span>{hasActiveProfile() ? player.name : 'Hugo'}</span>
        </button>
        <button onClick={() => visit('/settings')} aria-label="Settings">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M10 2h4l.7 3 1.7.9 3-.9 2 3.5-2.2 2.2v2.6l2.2 2.2-2 3.5-3-.9-1.7.9-.7 3h-4l-.7-3-1.7-.9-3 .9-2-3.5 2.2-2.2v-2.6L2.6 8.5l2-3.5 3 .9L9.3 5Z" />
            <circle cx="12" cy="12" r="3.4" />
          </svg>
        </button>
        {DECK && (
          <button className="deck-quit" disabled={!!launching} onClick={() => window.close()}>
            Exit app
          </button>
        )}
      </nav>
    </main>
  );
}
