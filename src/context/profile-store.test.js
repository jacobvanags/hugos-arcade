import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerStore } from './profile-store.js';

class Storage extends Map {
  get length() { return this.size; }
  key(i) { return [...this.keys()][i]; }
  getItem(key) { return this.get(key) ?? null; }
  setItem(key, value) {
    if (this.full) throw new Error('Storage full');
    this.set(key, value);
  }
  removeItem(key) { this.delete(key); }
}

const defense = 'tower-defense';
const runner = 'cheese-run';

test('same-frame saves survive creating a player, stale callbacks, switching and reboot', () => {
  const storage = new Storage();
  const { getSnapshot: current } = createPlayerStore(storage);
  current().createProfile('Hugo', 2);
  const hugo = current();
  hugo.saveGameProgress(defense, '_signalCampaign', { stars: { 'space-station': 3 } });
  hugo.saveGameProgress(defense, '_skillTree', { owned: ['funds', 'bonus'] });
  hugo.saveGameProgress(defense, '_save_space-station', { currentWave: 12, towers: [{ type: 'laser' }] });
  hugo.saveGameProgress(defense, '_workshop', { maps: [{ name: 'Moon' }] });
  hugo.saveGameProgress(runner, 'progress', {
    unlockedLevels: 7, unlockedWeapons: ['pistol', 'laser'], secretLevelsUnlocked: [18],
    home: { cheese: 42, owned: ['cape'], outfit: 'cape' },
  });
  hugo.saveGameProgress(runner, 'progress', { autoFire: true });
  hugo.incrementPlayTime(42);
  hugo.incrementGamesPlayed();
  hugo.submitScore(defense, 12);
  hugo.updateSettings({ musicVolume: 0 });
  hugo.unlockAchievement('td-first-blood');
  assert.ok(hugo.isAchievementUnlocked('td-first-blood'));
  assert.equal(hugo.loadGameProgress(runner, 'progress').home.cheese, 42);
  const expected = current();
  hugo.signOut();
  current().createProfile('Guest');
  const guest = current();
  assert.deepEqual(guest.gameProgress, {});
  assert.deepEqual(guest.achievements, {});
  assert.equal(hugo.saveGameProgress(runner, 'progress', { unlockedLevels: 1 }), false);
  guest.saveGameProgress(runner, 'progress', { unlockedLevels: 2 });
  guest.unlockAchievement('td-rich');
  guest.signOut();
  current().switchProfile(hugo.activeProfileId);
  const reboot = createPlayerStore(storage).getSnapshot();
  for (const key of ['player', 'settings', 'gameProgress', 'scores', 'achievements']) {
    assert.deepEqual(current()[key], expected[key]);
    assert.deepEqual(reboot[key], expected[key]);
  }
  reboot.switchProfile(guest.activeProfileId);
  const again = createPlayerStore(storage).getSnapshot();
  assert.equal(again.loadGameProgress(runner, 'progress').unlockedLevels, 2);
  assert.deepEqual(Object.keys(again.achievements), ['td-rich']);
});

test('legacy game progress is preserved, and a broken primary or missing index can recover', () => {
  const storage = new Storage();
  const gameProgress = { [runner]: { progress: { unlockedLevels: 15 } } };
  storage.setItem('hugos-arcade', JSON.stringify({ player: { name: 'Hugo' }, gameProgress }));
  const { activeProfileId: id } = createPlayerStore(storage).getSnapshot();
  const key = `hugos-arcade-profile-${id}`;
  storage.setItem(key, '{');
  const recovered = createPlayerStore(storage).getSnapshot();
  assert.deepEqual(recovered.gameProgress, gameProgress);
  recovered.incrementPlayTime(5);
  assert.deepEqual(JSON.parse(storage.getItem(key)).gameProgress, gameProgress);
  storage.removeItem('hugos-arcade-meta');
  const store = createPlayerStore(storage);
  assert.deepEqual(store.getSnapshot().listProfiles().map(p => p.id), [id]);
  store.getSnapshot().switchProfile(id);
  assert.deepEqual(store.getSnapshot().gameProgress, gameProgress);
});

test('an unreadable profile is never replaced by a blank save', () => {
  const storage = new Storage();
  storage.setItem('hugos-arcade-meta', JSON.stringify({ activeProfileId: 'a', profileOrder: ['a'] }));
  storage.setItem('hugos-arcade-profile-a', 'broken');
  const profile = createPlayerStore(storage).getSnapshot();
  assert.equal(profile.hasActiveProfile(), false);
  assert.ok(profile.saveError);
  assert.equal(profile.switchProfile('a'), false);
  assert.equal(profile.incrementGamesPlayed(), false);
  assert.equal(storage.getItem('hugos-arcade-profile-a'), 'broken');
});

test('failed writes keep progress in memory and block switching until retry succeeds', () => {
  const storage = new Storage();
  const { getSnapshot: current } = createPlayerStore(storage);
  current().createProfile('Hugo');
  const id = current().activeProfileId;
  current().unlockAchievement('td-first-blood');
  storage.full = true;
  assert.equal(current().saveGameProgress(defense, '_endless', { moon: 12 }), false);
  assert.ok(current().saveError);
  assert.equal(current().signOut(), false);
  assert.equal(current().createProfile('Guest'), false);
  assert.equal(current().activeProfileId, id);
  storage.full = false;
  assert.equal(current().retrySave(), true);
  const restored = createPlayerStore(storage).getSnapshot();
  assert.equal(restored.loadGameProgress(defense, '_endless').moon, 12);
  assert.ok(restored.isAchievementUnlocked('td-first-blood'));
});

test('a stale window cannot overwrite a newer save, and explicit deletion removes both copies', () => {
  const storage = new Storage();
  const { getSnapshot: current } = createPlayerStore(storage);
  current().createProfile('Hugo');
  const id = current().activeProfileId;
  const other = createPlayerStore(storage).getSnapshot();
  current().unlockAchievement('td-first-blood');
  assert.equal(other.incrementPlayTime(10), false);
  assert.ok(createPlayerStore(storage).getSnapshot().isAchievementUnlocked('td-first-blood'));
  current().deleteProfile(id);
  assert.equal(storage.getItem(`hugos-arcade-profile-${id}`), null);
  assert.equal(storage.getItem(`hugos-arcade-backup-${id}`), null);
});
