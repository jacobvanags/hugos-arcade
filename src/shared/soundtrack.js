import { getAudioContext } from './audio-engine.js';

// Numbers are scale degrees, not pitches. 8 is the upper tonic, 9 the
// ninth, a–e the notes above it. A dash holds a note and a dot is a rest.
const major = [0, 2, 4, 5, 7, 9, 11];
const minor = [0, 2, 3, 5, 7, 8, 10];
const pitch = midi => 440 * 2 ** ((midi - 69) / 12);
const note = (song, degree) => song.key + song.scale[(degree - 1) % 7] + 12 * Math.floor((degree - 1) / 7);

// One character per eighth note. The waltz uses six, the others use eight.
// Bass patterns index into the current triad; the fourth note is its octave.
const grooves = {
  shuffle: { bass: '1..32.3.', kick: 'x....x..', snare: '..x...x.', hat: '.x.x.x.x', swing: .23 },
  bounce:  { bass: '1..34.3.', kick: 'x..xx...', snare: '..x...x.', hat: '.x.x.x.x', swing: .09 },
  waltz:   { bass: '1...3.',   kick: 'x.....',   snare: '....x.',   hat: '..x..x',   swing: 0 },
  lounge:  { bass: '1..3..2.', kick: 'x..x..x.', snare: '....x..x', hat: '.x..xx.x', swing: .14 },
  drift:   { bass: '1....3..', kick: 'x.......', snare: '....x...', hat: '...x...x', swing: 0 },
  break:   { bass: '1.14.3.4', kick: 'x..x.x..', snare: '..x...x.', hat: '.x.xx.xx', swing: .06 },
  drive:   { bass: '141.31.4', kick: 'x.x.x.x.', snare: '..x...x.', hat: '.x.x.x.x', swing: 0 },
  march:   { bass: '1.1..313', kick: 'x...xx..', snare: '..x...x.', hat: 'x.x.x.xx', swing: 0 },
};

export function theme(bpm, key, mode, voice, rhythm, chords, melody) {
  const groove = grooves[rhythm];
  const beats = groove.bass.length;
  const bars = melody.split(' ');
  if (!(bpm > 0 && bpm <= 240) || !timbres[voice] || !/^[1-7]{8}$/.test(chords) ||
      bars.length !== 8 || bars.some(bar => bar.length !== beats || /[^1-9a-e.-]/.test(bar))) {
    throw new Error(`Invalid score: ${melody}`);
  }
  return { bpm, key, scale: mode === 'minor' ? minor : major, voice, groove, beats, chords, bars };
}

// Harmonic amplitudes for each instrument. Keep the waves and drum samples
// per audio context.
const timbres = {
  //                            attack, decay, sustain, release
  keys:  [[1, .34, .08, .1, .02, .04], .007, .15, .38, .22],
  mallet:[[1, .08, .03, .36, 0, .04], .003, .11, .16, .14],
  bells: [[1, .46, .03, .12, 0, .1, .05], .005, .22, .25, .43],
  reed:  [[1, .16, .48, .09, .13, .04], .025, .12, .76, .09],
  flute: [[1, .2, .08, .02], .04, .12, .83, .13],
  neon:  [[1, .47, .28, .16, .08, .03, .05], .011, .15, .49, .15],
  pulse: [[1, .07, .36, .04, .16, .03, .07], .005, .08, .42, .08],
  bass:  [[1, .49, .19, .1, .06], .008, .09, .64, .07],
  pad:   [[1, .31, .17, .08, .04], .24, .32, .79, .45],
};
const banks = new WeakMap();

function instruments(ctx) {
  if (banks.has(ctx)) return banks.get(ctx);
  const bank = {};
  for (const [name, [partials]] of Object.entries(timbres)) {
    const harmonics = Float32Array.of(0, ...partials);
    bank[name] = ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics);
  }

  // Synthesize one-shot drums just once. Seeded noise keeps the mix stable
  // without consuming the games' random numbers.
  let seed = 17;
  for (const [name, length] of [['kick', .34], ['snare', .22], ['hat', .1], ['tom', .32]]) {
    const buffer = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let phase = 0, last = 0, low = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      seed = (seed * 16807) % 2147483647;
      const noise = seed / 1073741824 - 1;
      low += .4 * (noise - low);
      if (name === 'hat') data[i] = (noise - last) * .5 * Math.exp(-t * 57);
      else if (name === 'snare') {
        data[i] = (.65 * (noise - low) + .36 * Math.sin(1194 * t) * Math.exp(-t * 17)) * Math.exp(-t * 24);
      } else {
        const kick = name === 'kick';
        phase += 2 * Math.PI * ((kick ? 53 : 108) + (kick ? 108 : 55) * Math.exp(-t * 32)) / ctx.sampleRate;
        data[i] = (Math.sin(phase) + .1 * noise * Math.exp(-t * 90)) * Math.exp(-t * 16);
      }
      last = noise;
    }
    bank[name] = buffer;
  }
  banks.set(ctx, bank);
  return bank;
}

function channel(ctx, bus, song, start) {
  const bank = instruments(ctx);
  const mix = ctx.createGain();
  mix.gain.setValueAtTime(0, start);
  mix.gain.linearRampToValueAtTime(1, start + .24);
  mix.connect(bus);
  const unit = 30 / song.bpm;
  const pan = position => {
    const node = ctx.createStereoPanner();
    node.pan.value = position;
    node.connect(mix);
    return node;
  };
  const left = pan(-.36), right = pan(.36), front = pan(-.07);
  // A single quiet, low-passed dotted-eighth reflection, never a feedback loop.
  const delay = ctx.createDelay();
  delay.delayTime.value = unit * 1.5;
  const air = ctx.createBiquadFilter();
  air.frequency.value = 2300;
  const wet = ctx.createGain();
  wet.gain.value = .16;
  front.connect(delay);
  delay.connect(air);
  air.connect(wet);
  wet.connect(right);

  function play(name, midi, at, duration, volume, output = mix, cents = 0) {
    const [, attack, decay, sustain, release] = timbres[name];
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.setPeriodicWave(bank[name]);
    osc.frequency.value = pitch(midi);
    osc.detune.value = cents;
    // The tine rings briefly above a key or bell, then leaves the warmer
    // fundamental. Use a slightly inharmonic ratio for struck metal.
    if (name === 'keys' || name === 'bells') {
      const tine = ctx.createOscillator(), strike = ctx.createGain();
      tine.frequency.value = pitch(midi) * (name === 'bells' ? 2.76 : 3.01);
      strike.gain.setValueAtTime(0, at);
      strike.gain.linearRampToValueAtTime(volume * .29, at + .003);
      const end = at + (name === 'bells' ? .32 : .12);
      strike.gain.exponentialRampToValueAtTime(.0001, end);
      tine.connect(strike);
      strike.connect(output);
      tine.start(at);
      tine.stop(end);
    } else if ((name === 'flute' || name === 'reed') && duration > .32) {
      // Delay vibrato until after the breath attack.
      osc.detune.setValueAtTime(cents, at + .16);
      for (let t = .21; t < duration; t += .1) {
        osc.detune.linearRampToValueAtTime(cents + 9, at + t);
        osc.detune.linearRampToValueAtTime(cents - 9, at + t + .05);
      }
    }
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(volume, at + Math.min(attack, duration * .45));
    env.gain.exponentialRampToValueAtTime(volume * sustain, at + Math.min(duration, attack + decay));
    env.gain.setValueAtTime(volume * sustain, at + duration);
    env.gain.exponentialRampToValueAtTime(.0001, at + duration + release);
    osc.connect(env);
    env.connect(output);
    osc.start(at);
    osc.stop(at + duration + release + .01);
  }

  function drum(name, at, volume) {
    const src = ctx.createBufferSource(), env = ctx.createGain();
    src.buffer = bank[name];
    env.gain.value = volume;
    src.connect(env);
    env.connect(name === 'hat' ? right : mix);
    src.start(at);
  }

  // 32 bars: opening hook, call and answer, instrumental break, full reprise.
  // Intensity changes instrumentation on the next pulse, not playback speed.
  function schedule(step, at, energy) {
    const { beats, bars, chords, groove, voice } = song;
    const bar = Math.floor(step / beats) % 32, i = step % beats;
    const section = Math.floor(bar / 8);
    const root = Number(chords[bar % 8]);
    const tones = [root, root + 2, root + 4, root + 7];
    const chord = tones.map(degree => note(song, degree));
    const intense = energy === 2;
    const quiet = !intense && (energy === 0 || (bar >= 16 && bar < 20));
    const swing = i % 2 ? groove.swing * unit : 0;
    at += swing;

    const jazz = groove === grooves.lounge || groove === grooves.shuffle;
    if (i === 0) {
      for (let n = 0; n < 3; n++) {
        const key = chord[n] > 64 ? chord[n] - 12 : chord[n];
        play('pad', key, at, unit * (beats - .65), jazz ? .022 : .031, n === 1 ? left : right, n * 5 - 5);
      }
    }
    const bass = groove.bass[i];
    if (bass !== '.' && (!quiet || i === 0 || i === 4)) {
      const low = chord[Number(bass) - 1] - 24;
      const short = groove.bass[(i + 1) % beats] !== '.';
      play('bass', low < 32 ? low + 12 : low, at, unit * (quiet ? 2.7 : short ? .73 : 1.4), .146);
    }
    const phrase = bars[bar % 8];
    const degree = parseInt(phrase[i], 16);
    const answer = section === 1 && bar % 2 === 1;
    if (degree && (section !== 2 || bar >= 20 || intense)) {
      let span = 1;
      while (phrase[i + span] === '-') span++;
      const key = note(song, degree);
      const length = unit * (span - .14) - swing;
      const reply = voice === 'keys' ? 'bells' : 'keys';
      play(answer ? reply : voice, key, at, length, (i % 2 ? .092 : .112) * (quiet ? .8 : 1), front);
      if ((section === 3 || intense) && i % 2 === 0) {
        play('flute', key - 12, at + .009, length, .042, left, -5);
      }
    }
    if (jazz && !quiet && section !== 2) {
      // A clipped third and seventh on the offbeats, above the walking bass.
      if (i === 1 || i === 5 || (i === 7 && bar % 2)) {
        play('keys', chord[1] - 12, at, unit * .69, .058, left);
        play('keys', note(song, root + 6) - 12, at + .011, unit * .69, .045, left);
      }
    } else if (beats === 6 && !quiet && section !== 2) {
      if (i === 2 || i === 4) {
        play('mallet', chord[1], at, unit * .85, .055, left);
        play('keys', chord[2], at, unit * .85, .032, right);
      }
    } else if (section === 2 || intense || (!quiet && i % 2)) {
      const idx = [0, 2, 1, 3, 2, 1, 3, 2][i];
      const key = chord[idx];
      const synth = groove === grooves.drive || groove === grooves.break || groove === grooves.march;
      play(synth ? 'pulse' : 'mallet', key, at, unit * .64, section === 2 ? .067 : .035, left);
    }
    if (groove.kick[i] === 'x' && (!quiet || !i)) drum('kick', at, quiet ? .09 : .18);
    if (!quiet && groove.snare[i] === 'x') drum('snare', at, intense ? .114 : .09);
    if (!quiet && groove.hat[i] === 'x') drum('hat', at, i % 2 ? .045 : .03);
    if (intense) {
      drum('hat', at + unit * .43, .025);
      if (i === beats - 1 || i === 2) drum('tom', at, .09);
    }
    if (!quiet && bar % 4 === 3 && i >= beats - 2) {
      drum(i === beats - 1 ? 'tom' : 'snare', at + unit * .44, .065);
    }
  }

  return {
    schedule, unit,
    fade(now) {
      const current = mix.gain.value;
      mix.gain.cancelScheduledValues(now);
      mix.gain.setValueAtTime(current, now);
      mix.gain.linearRampToValueAtTime(0, now + .18);
      // All scheduled sources have finite lifetimes. Once they finish there
      // are no running nodes or feedback paths keeping this graph alive.
    },
  };
}

// Driven by the owner's update loop, never by the simulation's speed or a
// timer per note. A long background pause must not queue missed beats.
export function createSoundtrack(audio) {
  if (!audio && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    audio = getAudioContext();
  }
  const { ctx, music } = audio ?? {};
  let current, track, next, step = 0;
  function stop() {
    track?.fade(ctx.currentTime);
    track = null;
  }
  function tick(song, energy = 1) {
    if (!song || ctx?.state !== 'running' || globalThis.document?.hidden || music.gain.value === 0) {
      if (track) stop();
      return;
    }
    const now = ctx.currentTime;
    if (!track || song !== current) {
      stop();
      if (current !== song) step = 0;
      current = song;
      next = now + .02;
      track = channel(ctx, music, song, next);
    }
    if (next < now) next = now + .01;
    while (next < now + .18) {
      track.schedule(step++, next, energy);
      next += track.unit;
    }
  }
  return { tick, stop };
}
