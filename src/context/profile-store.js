const META = 'hugos-arcade-meta';
const PROFILE = 'hugos-arcade-profile-';
const BACKUP = 'hugos-arcade-backup-';
const LEGACY = 'hugos-arcade';

const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);

function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

function profileData(data = {}) {
  return {
    ...data,
    player: {
      name: 'Player', avatar: 0, totalPlayTime: 0, gamesPlayed: 0, createdAt: Date.now(),
      ...data.player,
    },
    settings: {
      masterVolume: 0.7, sfxVolume: 0.8, musicVolume: 0.5, difficulty: 'normal',
      particles: true, screenShake: true, ...data.settings,
    },
    achievements: data.achievements ?? {},
    scores: data.scores ?? {},
    gameProgress: data.gameProgress ?? {},
  };
}

function validProfile(data) {
  return isRecord(data?.player) && typeof data.player.name === 'string' &&
    ['settings', 'achievements', 'scores', 'gameProgress'].every(key =>
      data[key] === undefined || isRecord(data[key]));
}

function readProfile(storage, id) {
  const raw = storage.getItem(PROFILE + id);
  const primary = parse(raw);
  const data = validProfile(primary) ? primary : parse(storage.getItem(BACKUP + id));
  if (!validProfile(data)) return null;
  return { raw, data: profileData(data) };
}

function writeProfile(storage, id, data) {
  const raw = JSON.stringify(data);
  // localStorage replaces a single key atomically. Never discard the last good
  // copy to make space, or report a primary write failure as a successful save.
  storage.setItem(PROFILE + id, raw);
  try { storage.setItem(BACKUP + id, raw); } catch { /* Primary is durable. */ }
  return raw;
}

function readMeta(storage) {
  const meta = parse(storage.getItem(META));
  if (Array.isArray(meta?.profileOrder) && meta.profileOrder.every(id => typeof id === 'string')) {
    return meta;
  }
  // Rebuild a missing index without silently creating a second empty Hugo.
  const ids = new Set();
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    for (const prefix of [PROFILE, BACKUP]) {
      if (key.startsWith(prefix)) ids.add(key.slice(prefix.length));
    }
  }
  const recovered = { version: 2, activeProfileId: null, profileOrder: [...ids] };
  const legacy = storage.getItem(LEGACY);
  if (!ids.size && legacy) {
    const old = parse(legacy);
    if (!validProfile(old)) throw new Error('Unreadable legacy save');
    const id = generateId();
    writeProfile(storage, id, profileData(old));
    recovered.activeProfileId = id;
    recovered.profileOrder.push(id);
  }
  storage.setItem(META, JSON.stringify(recovered));
  if (legacy && recovered.activeProfileId) storage.removeItem(LEGACY);
  return recovered;
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// A game can make several saves and exit before React renders even once.
// Each mounted session owns its callbacks, profile ID and latest snapshot.
export function createPlayerStore(storage) {
  const listeners = new Set();
  let meta = readMeta(storage);
  let session;
  let snapshot;
  let error = '';

  function publish() {
    snapshot = {
      ...session.data, ...session.actions, activeProfileId: session.id,
      hasActiveProfile: () => !!session.id,
      listProfiles, switchProfile, createProfile, deleteProfile,
      signOut: () => switchProfile(null),
      saveError: error, retrySave: session.dirty ? flush : null,
    };
    for (const notify of listeners) notify();
  }

  function fail(message) {
    error = message;
    publish();
    return false;
  }

  function flush() {
    if (!session.dirty) return true;
    try {
      // Another tab may have played this profile since we loaded it.
      if (storage.getItem(PROFILE + session.id) !== session.raw) {
        return fail('This profile changed in another window. Reopen the arcade to load its latest save.');
      }
      session.raw = writeProfile(storage, session.id, session.data);
      session.dirty = false;
      error = '';
      publish();
      return true;
    } catch {
      return fail('Progress is only in memory. Keep the arcade open, free up storage and retry.');
    }
  }

  function activate(id, saved) {
    const current = { id, data: saved?.data ?? profileData(), raw: saved?.raw, dirty: false };
    session = current;
    const update = changes => {
      // Never apply an unmount callback from a previous game to a new player.
      if (!id || session !== current) return false;
      current.data = { ...current.data, ...changes };
      current.dirty = true;
      return flush();
    };
    const updatePlayer = changes => update({ player: { ...current.data.player, ...changes } });
    current.actions = {
      updatePlayer,
      updateSettings: changes => update({ settings: { ...current.data.settings, ...changes } }),
      incrementPlayTime: seconds => updatePlayer({ totalPlayTime: current.data.player.totalPlayTime + seconds }),
      incrementGamesPlayed: () => updatePlayer({ gamesPlayed: current.data.player.gamesPlayed + 1 }),
      resetProfile: () => update(profileData()),
      isAchievementUnlocked: key => !!current.data.achievements[key],
      unlockAchievement(key) {
        const { achievements } = current.data;
        if (achievements[key]) return false;
        return update({ achievements: { ...achievements, [key]: { unlockedAt: Date.now() } } });
      },
      getHighScores: (game, limit = 10) => (current.data.scores[game] || []).slice(0, limit),
      submitScore(game, score, details = {}) {
        const { scores } = current.data;
        const entries = [...(scores[game] || []), { score, date: Date.now(), ...details }];
        return update({ scores: { ...scores, [game]: entries.sort((a, b) => b.score - a.score).slice(0, 20) } });
      },
      loadGameProgress(game, key) {
        const progress = current.data.gameProgress[game] ?? {};
        return key ? progress[key] ?? {} : progress;
      },
      saveGameProgress(game, key, data) {
        const { gameProgress } = current.data;
        const progress = gameProgress[game] ?? {};
        const record = { ...progress[key], ...data };
        return update({ gameProgress: { ...gameProgress, [game]: { ...progress, [key]: record } } });
      },
    };
    publish();
  }

  function listProfiles() {
    return meta.profileOrder.map(id => {
      const player = readProfile(storage, id)?.data.player;
      return { ...player, id, name: player?.name ?? 'Save unavailable', avatar: player?.avatar ?? 0 };
    });
  }

  function switchProfile(id) {
    if (!flush()) return false;
    try {
      const latest = readMeta(storage);
      const next = id && latest.profileOrder.includes(id) && readProfile(storage, id);
      if (id && !next) return fail('Unable to open this save. The original has not been overwritten.');
      const nextMeta = { ...latest, activeProfileId: id };
      storage.setItem(META, JSON.stringify(nextMeta));
      meta = nextMeta;
      error = '';
      activate(id, next);
      return true;
    } catch {
      return fail('Could not switch profiles. Check device storage and try again.');
    }
  }

  function createProfile(name, avatar = 0) {
    if (!flush()) return false;
    try {
      const latest = readMeta(storage);
      const id = generateId();
      const data = profileData({ player: { name, avatar } });
      const raw = writeProfile(storage, id, data);
      const next = { ...latest, activeProfileId: id, profileOrder: [...latest.profileOrder, id] };
      storage.setItem(META, JSON.stringify(next));
      meta = next;
      error = '';
      activate(id, { data, raw });
      return true;
    } catch {
      return fail('Could not create a profile. Free up storage and try again.');
    }
  }

  function deleteProfile(id) {
    if (!flush()) return false;
    try {
      const latest = readMeta(storage);
      const profileOrder = latest.profileOrder.filter(other => other !== id);
      const activeProfileId = latest.activeProfileId === id ? null : latest.activeProfileId;
      const next = { ...latest, activeProfileId, profileOrder };
      storage.setItem(META, JSON.stringify(next));
      meta = next;
      storage.removeItem(PROFILE + id);
      storage.removeItem(BACKUP + id);
      error = '';
      if (session.id === id) activate(null);
      else publish();
      return true;
    } catch {
      return fail('Could not delete the profile. Check device storage and try again.');
    }
  }

  const saved = meta.activeProfileId && readProfile(storage, meta.activeProfileId);
  if (meta.activeProfileId && !saved) error = 'Unable to read the last profile. Its save has not been overwritten.';
  activate(saved ? meta.activeProfileId : null, saved);
  return {
    getSnapshot: () => snapshot,
    subscribe(notify) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    flush,
  };
}
