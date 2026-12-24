import { getAudioContext } from '../../../shared/audio-engine.js';

// Eighth-note phrases, in semitones above the tonic. A dot is a rest.
// The B phrase answers the A phrase over a different four-bar progression.
const songs = [
  [126, 62, 'triangle', [0, 5, 7, 0, 9, 5, 2, 7],
    '4 . 7 9 . 7 4 2  0 4 . 7 5 . 2 .  2 . 5 7 11 9 . 7  4 2 0 . 7 . . .',
    '9 12 . 11 9 7 4 .  5 9 . 12 14 . 12 9  5 4 2 . 9 . 7 .  11 9 7 . 2 . 4 .'],
  [112, 57, 'square', [0, 3, 5, 7, 0, 8, 7, 0],
    '12 7 . 3 . 7 10 .  15 . 10 7 3 . 7 .  5 8 12 . 8 . 5 3  2 . 7 . 11 7 . .',
    '0 3 7 . 12 . 15 12  8 . 12 . 15 12 8 .  7 5 2 . 11 7 . 2  3 7 12 . . . 7 .'],
  [104, 65, 'sine', [0, 7, 9, 5, 2, 5, 7, 0],
    '12 . 9 7 . 4 7 .  2 . . 7 9 11 7 .  9 . 12 . 16 14 12 .  9 . 5 . . 7 9 .',
    '5 4 2 . 9 . 12 .  14 . 12 9 5 . . 4  2 . 7 9 . 11 14 .  12 . 7 . 4 . . .'],
  [92, 55, 'triangle', [0, 0, 5, 3, 0, 8, 5, 7],
    '0 . . 7 10 . 7 .  . 3 . 12 . . 10 7  5 . 8 . . 12 8 .  3 . . 10 7 . . .',
    '12 . 10 7 . 3 . .  8 . . 12 15 . . 12  5 . 12 . 8 7 5 .  2 . 11 . . 7 . .'],
  [136, 60, 'sine', [0, 7, 5, 9, 5, 0, 2, 7],
    '7 12 14 . 16 . 12 .  11 14 . 19 14 11 7 .  9 12 . 17 . 16 12 9  7 . 4 7 9 . . .',
    '5 . 9 12 17 . 16 .  12 7 . 4 7 12 . .  14 . 12 9 5 . 9 12  11 . 7 . 14 . 7 .'],
  [144, 52, 'square', [0, 0, 3, 7, 8, 5, 3, 7],
    '0 7 12 . 0 7 12 .  3 7 10 . 12 . 15 .  10 7 3 . 10 7 3 .  7 . 11 14 . 11 7 .',
    '8 12 15 . 8 12 15 .  5 . 8 12 . 8 . 5  3 7 10 . 12 10 . 7  2 . 7 11 . 7 . .'],
  [86, 60, 'triangle', [0, 9, 5, 7, 0, 4, 5, 7],
    '4 . 7 . 12 . . 11  9 . . 4 7 . . .  5 . 9 12 . 9 5 .  2 . . 7 . . . .',
    '12 . 7 . 4 . . .  11 . 7 4 . 2 . .  5 . 9 . 12 . 9 5  7 . 2 . . . . .'],
  [154, 50, 'triangle', [0, 0, 1, 7, 0, 8, 5, 7],
    '12 0 7 0 12 0 15 0  10 0 7 0 12 . 7 .  13 1 8 1 13 1 16 1  11 . 14 . 11 7 . .',
    '0 7 12 0 15 0 12 0  8 0 12 0 15 . 12 .  5 8 12 5 8 . 5 .  7 . 11 . 14 . 11 .'],
].map(([bpm, root, wave, bass, a, b]) => ({ bpm, root, wave, bass, lead: `${a} ${b}`.split(/\s+/) }));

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

const pitch = midi => 440 * 2 ** ((midi - 69) / 12);

export function createScore(api) {
  if (typeof window === 'undefined' || !(window.AudioContext || window.webkitAudioContext)) {
    return { tick() {}, destroy() {}, play(name) {
      const [hz, , duration, type] = (cues[name] || cues.tap)[0];
      api.audio.playSFX(hz, duration, type || 'triangle');
    } };
  }
  const { ctx, sfx, music } = getAudioContext();
  const effects = ctx.createGain();
  effects.connect(sfx);
  let track = -1, channel, next = 0, step = 0;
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
    tick(id) {
      const now = ctx.currentTime;
      if (id !== track) {
        channel?.disconnect();
        track = id;
        step = 0;
        next = now;
        if (id >= 0) {
          channel = ctx.createGain();
          channel.connect(music);
        }
      }
      if (id < 0 || ctx.state !== 'running') return;
      const { bpm, root, wave, bass, lead } = songs[id];
      const beat = 30 / bpm;
      next = Math.max(now, next);
      while (next < now + .1) {
        const low = pitch(root - 12 + bass[Math.floor(step / 8)]);
        const note = lead[step];
        if (note !== '.') {
          const hz = pitch(root + Number(note));
          tone(channel, next, hz, hz, beat * 1.9, wave, wave === 'square' ? .027 : .075);
          if (id === 3 || id === 4) tone(channel, next + beat * 1.5, hz, hz, beat * 2, 'sine', .022);
        }
        if (step % 4 === 0 || step % 8 === 6) {
          tone(channel, next, low, low, beat * 3, 'triangle', .105);
          tone(channel, next, 124, 40, .13, 'sine', .08);
        } else if (step % 4 === 2) {
          tone(channel, next, low * 3, low * 3, beat, 'triangle', .046);
        } else if (id !== 6) {
          tone(channel, next, 2800, 530, .042, 'square', .009);
        }
        step = (step + 1) % lead.length;
        next += beat;
      }
    },
    destroy() { channel?.disconnect(); effects.disconnect(); },
  };
}
