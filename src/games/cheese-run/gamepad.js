import { config } from './config.js';

const difficulties = Object.keys(config.difficulties);
const arrows = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

export function updateCheesePad(game, { held, pressed, move, horizontal }) {
  const { input, state } = game;
  if (state === 'playing' || state === 'bonus') {
    const keys = [];
    if (horizontal) keys.push(horizontal < 0 ? 'ArrowLeft' : 'ArrowRight');
    if (held.a) keys.push('Space');
    if (held.b) keys.push('KeyC');
    if (state === 'playing') {
      if (held.x) keys.push('KeyZ');
      if (held.y) keys.push('KeyE');
      if (held.rb) keys.push('KeyF');
    }
    if (pressed.start) keys.push('KeyP');
    input.setGamepadKeys(keys);
    return;
  }

  let key;
  if (pressed.b) key = 'Escape';
  else if (pressed.a) key = 'Enter';
  else if (state === 'paused' && pressed.start) key = 'KeyP';
  else if (state === 'map' && pressed.y) key = 'KeyH';
  else if (state === 'map' && pressed.x) key = 'KeyE';
  else if (state === 'hideout' && game.hideout?.shop && (pressed.lb || pressed.rb)) {
    key = pressed.lb ? 'PageUp' : 'PageDown';
  }
  else if ((state === 'map' || state === 'paused') && pressed.rb) key = 'KeyF';
  else if (state === 'map' && pressed.lb) {
    game.setDifficulty(difficulties[(difficulties.indexOf(game.difficulty) + 1) % difficulties.length]);
  } else if (move && (state === 'map' || state === 'hideout')) key = arrows[move];
  input.setGamepadKeys([], key ? [key] : []);
}
