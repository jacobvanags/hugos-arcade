import test from 'node:test';
import assert from 'node:assert/strict';
import { createSoundtrack } from './soundtrack.js';
import { levels } from '../games/cheese-run/data/levels.js';
import { updateMusic as cheese } from '../games/cheese-run/data/music.js';
import { mapThemes, updateMusic as defense } from '../games/tower-defense/sounds/td-music.js';

test('Cheese Run routes every level, boss and menu to a score', () => {
  const songs = new Set();
  const player = { tick(song) { songs.add(song.bars.join(' ')); } };
  for (const currentLevel of levels) {
    cheese(player, { state: 'playing', building: currentLevel.building ?? 0, currentLevel });
  }
  assert.equal(songs.size, 19); // 18 rooms plus treasure music
  for (let building = 0; building < 3; building++) {
    cheese(player, { state: 'playing', building, boss: { alive: true, mode: 'attack' } });
  }
  cheese(player, { state: 'map' });
  cheese(player, { state: 'hideout', hideout: { shop: false } });
  cheese(player, { state: 'hideout', hideout: { shop: true } });
  assert.equal(songs.size, 25);
});

test('Robot Defense changes intensity without changing songs during a mission', () => {
  const modes = [];
  const player = {
    tick(song, energy) { assert.equal(song, mapThemes['space-station']); modes.push(energy); },
    stop() { modes.push('silent'); },
  };
  const gs = { state: 'playing', mapDef: { id: 'space-station' }, enemies: [], wavePhase: 'prep' };
  defense(player, gs);
  defense(player, { ...gs, wavePhase: 'active' });
  defense(player, { ...gs, bossWarningTimer: 1 });
  defense(player, { ...gs, enemies: [{ isBoss: true }] });
  defense(player, { ...gs, gamePaused: true });
  defense(player, { ...gs, gameResult: 'victory' });
  assert.deepEqual(modes, [0, 1, 2, 2, 'silent', 'silent']);
  assert.equal(new Set(Object.values(mapThemes).map(s => s.bars.join(' '))).size, 8);
});

test('audio clock schedules once, skips stale beats and respects mute and suspend', () => {
  const starts = [];
  const param = {
    setValueAtTime() {}, cancelScheduledValues() {},
    linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  };
  const node = () => ({
    gain: { ...param }, frequency: {}, detune: { ...param }, pan: {}, delayTime: {},
    setPeriodicWave() {}, connect() {}, start(time) { starts.push(time); }, stop() {},
  });
  const ctx = {
    state: 'running', sampleRate: 8000, currentTime: 0,
    createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
    createPeriodicWave() {}, createBufferSource: node, createOscillator: node,
    createGain: node, createStereoPanner: node, createDelay: node, createBiquadFilter: node,
  };
  const music = { gain: { value: 1 } };
  const player = createSoundtrack({ ctx, music });
  const song = mapThemes['space-station'];
  player.tick(song, 0);
  const initial = starts.length;
  assert.ok(initial > 0);
  player.tick(song, 2);
  assert.equal(starts.length, initial);
  ctx.currentTime = 60;
  player.tick(song, 2);
  assert.ok(starts.length > initial && starts.length < initial + 12);
  assert.ok(starts.slice(initial).every(time => time >= 60 && time < 60.3));
  starts.length = 0;
  music.gain.value = 0;
  ctx.currentTime++;
  player.tick(song);
  music.gain.value = 1;
  ctx.state = 'suspended';
  player.tick(song);
  assert.equal(starts.length, 0);
  ctx.state = 'running';
  player.tick(song);
  assert.ok(starts.length > 0);
  player.stop();
});
