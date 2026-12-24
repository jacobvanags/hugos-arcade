import test from 'node:test';
import assert from 'node:assert/strict';
import { DECK, connectPad, createPadReader } from './gamepad.js';
import { createInputManager } from './input-manager.js';
import { updateCheesePad } from '../games/cheese-run/gamepad.js';
import { createDefensePointer } from '../games/tower-defense/gamepad.js';
import { createEditorInput } from '../games/tower-defense/editor/input.js';

function pad(buttons = [], axes = []) {
  return {
    mapping: 'standard', connected: true, index: 0, axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: buttons.includes(i) })),
  };
}

test('stick drift, single-axis menu repeat and held activation across screens', () => {
  assert.equal(DECK, false);
  const read = createPadReader();
  const idle = read(pad([], [.16, -.14]), 0, 'room');
  assert.equal(idle.move, null);
  assert.equal(idle.lx, 0);
  const stick = pad([], [.9, .8]);
  assert.equal(read(stick, 10, 'room').move, 'right');
  assert.equal(read(stick, 150, 'room').move, null);
  assert.equal(read(stick, 355, 'room').move, 'right');
  stick.buttons[0].pressed = true;
  assert.equal(read(stick, 360, 'room').pressed.a, true);
  assert.equal(read(stick, 390, 'map').held.a, false);
  assert.equal(read(stick, 900, 'map').move, null);
  read(pad(), 920, 'map');
  assert.equal(read(pad([0, 14]), 930, 'map').move, 'left');
});

class InputEventStub extends Event {
  constructor(name, { bubbles, cancelable, ...options }) {
    super(name, { bubbles, cancelable });
    Object.assign(this, options);
  }
}

function setup(t) {
  const pads = [pad()];
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { hasFocus: () => true });
  globalThis.PointerEvent = globalThis.MouseEvent = globalThis.WheelEvent = InputEventStub;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  const canvas = Object.assign(new EventTarget(), {
    width: 1000, height: 700, style: {},
    getBoundingClientRect: () => ({ left: 100, top: 20, width: 1100, height: 770 }),
    setAttribute() {}, removeAttribute() {},
    setPointerCapture() { assert.fail('Synthetic pointer must not attempt OS pointer capture'); },
  });
  const input = createInputManager(canvas);
  t.after(() => input.destroy());
  return { pads, canvas, input };
}

test('disconnect and focus loss suspend input and require fresh presses', t => {
  const { pads } = setup(t);
  let count = 0;
  const controller = connectPad(() => count++);
  t.after(controller.destroy);
  const poll = () => controller.poll(0, 'map');
  poll();
  pads[0] = pad([0]);
  assert.ok(poll().pressed.a);
  window.dispatchEvent(new Event('blur'));
  assert.equal(poll(), null);
  window.dispatchEvent(new Event('focus'));
  assert.equal(poll().held.a, false);
  pads[0] = null;
  assert.equal(poll(), null);
  assert.equal(count, 2);
  pads[0] = pad([0]);
  assert.equal(poll().pressed.a, false);
  pads[0] = pad();
  poll();
  pads[0] = pad([0]);
  assert.ok(poll().pressed.a);
});

test('Cheese Run maps menu actions separately from gameplay and preserves physical keys', t => {
  const { canvas, input } = setup(t);
  const game = { input, state: 'map', difficulty: 'easy', setDifficulty(d) { this.difficulty = d; } };
  const read = createPadReader();
  let now = 0;
  function tick(buttons, axes) {
    input.update();
    updateCheesePad(game, read(pad(buttons, axes), now += 16, game.state));
  }
  tick([]);
  tick([4]);
  assert.equal(game.difficulty, 'medium');
  tick([3]);
  assert.ok(input.isPressed('KeyH'));
  game.state = 'hideout';
  tick([3]);
  assert.ok(!input.isPressed('KeyE'));
  tick([13]);
  assert.ok(input.isPressed('ArrowDown'));
  tick([1]);
  assert.ok(input.isPressed('Escape'));
  game.state = 'map';
  tick([0]);
  assert.ok(input.isPressed('Enter'));
  game.state = 'playing';
  tick([0], [.8]);
  assert.ok(!input.isDown('Space'));
  assert.ok(input.isDown('ArrowRight'));
  canvas.dispatchEvent(new InputEventStub('keydown', { code: 'ArrowRight' }));
  tick([]);
  assert.ok(input.isDown('ArrowRight'));
  tick([0, 1, 2, 3, 5]);
  for (const code of ['Space', 'KeyC', 'KeyZ', 'KeyE', 'KeyF']) assert.ok(input.isPressed(code));
  tick([0, 2]);
  assert.ok(input.isDown('Space') && input.isDown('KeyZ') && !input.isPressed('Space'));
  tick([9]);
  assert.ok(input.isPressed('KeyP'));
  game.state = 'paused';
  tick([9]);
  assert.ok(!input.isPressed('KeyP'));
  tick([1]);
  assert.ok(input.isPressed('Escape'));
});

test('Robot Defense clicks once, scrolls, and commits or cancels scaled workshop drags', t => {
  const { canvas, input } = setup(t);
  const game = { canvas, input, gs: { state: 'hub' } };
  const pointer = createDefensePointer(game);
  t.after(pointer.destroy);
  const read = createPadReader();
  let now = 0;
  function tick(buttons, axes) {
    input.update();
    pointer.update(read(pad(buttons, axes), now += 20, game.gs.state), .02, now);
  }
  tick([]);
  tick([0]);
  assert.equal(input.getMouse().x, 550);
  assert.ok(input.getMouse().clicked && input.getMouse().down);
  tick([0, 7]);
  assert.ok(!input.getMouse().clicked && input.getMouse().down);
  tick([]);
  assert.ok(!input.getMouse().down);
  tick([5]);
  assert.ok(input.getMouse().wheelDeltaY > 0);
  game.gs.state = 'playing';
  tick([9]);
  assert.ok(input.isPressed('KeyP'));
  tick([2]);
  assert.ok(input.isPressed('Space'));
  tick([3]);
  assert.ok(input.isPressed('KeyQ'));

  const paths = [];
  game.gs.state = 'editor';
  const state = { map: { points: [] }, buttons: [], tool: 'path' };
  const editor = createEditorInput(canvas, state, { path: points => paths.push(points) });
  editor.setActive(true);
  tick([]);
  tick([7]);
  for (let i = 0; i < 10; i++) tick([7], [-1]);
  tick([]);
  assert.equal(paths.length, 1);
  assert.ok(paths[0][0].x - paths[0].at(-1).x > 150);
  tick([0]);
  tick([0], [0, 0, .85]);
  pointer.suspend();
  assert.equal(state.stroke, null);
  tick([]);
  assert.equal(paths.length, 1);
  editor.setActive(false);
});
