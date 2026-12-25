import { Fragment, useState, useCallback, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { AchievementProvider } from './context/AchievementContext';
import AchievementToast from './components/AchievementToast';
import RotatePrompt from './components/RotatePrompt';
import Home from './pages/Home';
import Profile from './pages/Profile';
import Achievements from './pages/Achievements';
import Settings from './pages/Settings';
import ProfileSelect from './pages/ProfileSelect';
import DeckMenu from './components/DeckMenu';
import { DECK } from './shared/gamepad';

const Menu = DECK ? DeckMenu : Fragment;

// Lazy load game canvases
const TowerDefense = lazy(() => import('./games/tower-defense/GameCanvas'));
const CheeseRun = lazy(() => import('./games/cheese-run/GameCanvas'));
const Starhaven = lazy(() => import('./games/starhaven/GameCanvas'));

/** Map of game IDs to their canvas components */
const GAME_COMPONENTS = {
  'tower-defense': TowerDefense,
  'cheese-run': CheeseRun,
  starhaven: Starhaven,
};

function ArcadeShell() {
  const { hasActiveProfile, listProfiles } = usePlayer();
  const { pathname } = useLocation();
  const [activeGame, setActiveGame] = useState(null);

  const handlePlayGame = useCallback((game) => {
    if (game.manifest.comingSoon) return;
    setActiveGame(game.manifest.id);
  }, []);

  const handleExitGame = useCallback(() => {
    setActiveGame(null);
  }, []);

  // The first visit opens directly into the room. Existing signed-out players
  // still choose their profile before anything can change their progress.
  if (!hasActiveProfile() && (pathname !== '/' || listProfiles().length)) {
    return <Menu><ProfileSelect /></Menu>;
  }

  // If a game is active, show only the game canvas
  if (activeGame) {
    const GameComponent = GAME_COMPONENTS[activeGame];
    if (!GameComponent) {
      setActiveGame(null);
      return null;
    }
    return (
      <Suspense
        fallback={
          <div style={styles.loading}>
            <div style={styles.loadingText}>Loading game...</div>
          </div>
        }
      >
        <GameComponent onExit={handleExitGame} />
      </Suspense>
    );
  }

  if (pathname === '/') return <Menu><Home onPlayGame={handlePlayGame} /></Menu>;

  return (
    <Menu><div className="room-overlay">
      <main className="room-panel">
        <Link className="room-back" to="/">‹ Arcade</Link>
        <Routes>
          <Route path="/profile" element={<Profile />} />
          <Route path="/achievements" element={<Achievements />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div></Menu>
  );
}

export default function App() {
  return (
    <PlayerProvider>
      <AchievementProvider>
        <BrowserRouter>
          <ArcadeShell />
          <AchievementToast />
          {/* Mounted at the app root so it overlays everything — including
              game canvases — on any touch device in portrait orientation. */}
          {!DECK && <RotatePrompt />}
        </BrowserRouter>
      </AchievementProvider>
    </PlayerProvider>
  );
}

const styles = {
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100vw',
    height: '100vh',
    background: '#000',
  },
  loadingText: {
    color: '#8892b0',
    fontSize: 18,
    fontFamily: "'JetBrains Mono', monospace",
    animation: 'pulse 1.5s ease infinite',
  },
};
