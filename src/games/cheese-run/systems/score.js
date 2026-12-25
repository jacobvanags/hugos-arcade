import { getAudioContext } from '../../../shared/audio-engine.js';
import { createSoundtrack } from '../../../shared/soundtrack.js';
import { updateMusic } from '../data/music.js';

// Start/end Hz, duration, wave, gain and delay. Layered sweeps are scheduled
// on the audio clock (no lingering timers when the game is closed).
const cues = {
  jump: [[220, 590, .14]], double: [[395, 790, .12], [590, 1180, .12, 'sine', .07, .05]],
  wall: [[160, 90, .075], [290, 820, .16]], land: [[125, 45, .09, 'triangle', .08]],
  dash: [[720, 70, .14, 'sawtooth', .055], [160, 35, .18]],
  bounce: [[180, 830, .19], [350, 1190, .22, 'sine', .05, .04]],
  tap: [[660, 850, .07]], pickup: [[780, 980, .08], [1175, 1370, .18, 'sine', .12, .055]],
  shot: [[720, 175, .085, 'triangle', .13], [220, 60, .065, 'square', .035]],
  machinegun: [[540, 130, .05, 'square', .035]], shotgun: [[195, 38, .16, 'sawtooth', .085], [110, 35, .2]],
  launcher: [[138, 32, .28, 'triangle', .2], [750, 60, .09, 'sawtooth', .06]],
  hit: [[310, 79, .095, 'square', .065]], hurt: [[290, 48, .26, 'sawtooth', .095], [145, 42, .32]],
  slam: [[110, 26, .32, 'sine', .28], [190, 31, .21, 'sawtooth', .09]],
  splash: [[290, 940, .1], [203, 625, .13, 'sine', .1, .06]],
  zap: [[1310, 78, .16, 'sawtooth', .075]],
  stun: [[950, 330, .18], [760, 1270, .2, 'sine', .085, .1]],
  warning: [[520, 490, .14, 'square', .05], [520, 490, .16, 'square', .05, .18]],
  boss: [[160, 80, .45, 'sawtooth', .09], [220, 110, .66, 'triangle', .18, .16]],
  buy: chime([523, 660, 784, 1047]), flag: chime([587, 880, 1175]),
  win: chime([392, 523, 659, 784, 1047, 1319, 1568]), lost: chime([392, 330, 196]),
};

function chime(notes) {
  return notes.map((hz, i) => [hz, hz, .32, 'triangle', .16, .082 * i]);
}

export function createScore(api) {
  if (typeof window === 'undefined' || !(window.AudioContext || window.webkitAudioContext)) {
    return { tick() {}, stop() {}, destroy() {}, play(name) {
      const [hz, , duration, type] = (cues[name] || cues.tap)[0];
      api.audio.playSFX(hz, duration, type || 'triangle');
    } };
  }
  const audio = getAudioContext();
  const { ctx, sfx } = audio;
  const player = createSoundtrack(audio);
  const effects = ctx.createGain();
  effects.connect(sfx);
  function tone(out, at, from, to, length, wave = 'triangle', level = .14) {
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    env.gain.setValueAtTime(.0001, at);
    env.gain.linearRampToValueAtTime(level, at + .006);
    env.gain.exponentialRampToValueAtTime(.0001, at + length);
    osc.connect(env);
    env.connect(out);
    osc.start(at);
    osc.stop(at + length + .01);
  }
  return {
    play(name) {
      if (ctx.state !== 'running') return;
      for (const [a, b, dur, wave, vol, delay = 0] of cues[name] || cues.tap) {
        tone(effects, ctx.currentTime + delay, a, b, dur, wave, vol);
      }
    },
    tick(game) { updateMusic(player, game); },
    stop: player.stop,
    destroy() { player.stop(); effects.disconnect(); },
  };
}
