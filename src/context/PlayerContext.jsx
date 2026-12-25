import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { createPlayerStore } from './profile-store.js';

const PlayerContext = createContext(null);

function openStore() {
  try { return createPlayerStore(window.localStorage); }
  catch { return null; }
}

export function PlayerProvider({ children }) {
  const [store, setStore] = useState(openStore);
  if (!store) return (
    <div role="alert" style={warning}>
      Can't open saved profiles. Check device storage and browser permissions.
      <button className="btn btn-ghost" onClick={() => setStore(openStore())}>Retry</button>
    </div>
  );
  return <Profiles store={store}>{children}</Profiles>;
}

function Profiles({ store, children }) {
  const value = useSyncExternalStore(store.subscribe, store.getSnapshot);
  useEffect(() => {
    window.addEventListener('pagehide', store.flush);
    document.addEventListener('visibilitychange', store.flush);
    return () => {
      window.removeEventListener('pagehide', store.flush);
      document.removeEventListener('visibilitychange', store.flush);
    };
  }, [store]);

  return (
    <PlayerContext.Provider value={value}>
      {children}
      {value.saveError && (
        <div role="alert" style={warning}>
          {value.saveError}
          {value.retrySave && <button className="btn btn-ghost" onClick={value.retrySave}>Retry save</button>}
        </div>
      )}
    </PlayerContext.Provider>
  );
}

const warning = {
  position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 10000,
  display: 'flex', alignItems: 'center', gap: 16, padding: 16, borderRadius: 12,
  color: '#fff', background: '#712438', width: 'min(92vw, 560px)',
};

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
