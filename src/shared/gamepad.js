// Only the Electron renderer opts in. Native node:test imports have no Vite env.
export const DECK = import.meta.env?.MODE === 'deck';

const names = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start',
  'ls', 'rs', 'up', 'down', 'left', 'right'];

function axis(value = 0) {
  const magnitude = Math.max(0, (Math.abs(value) - .18) / .82);
  return Math.sign(value) * magnitude * magnitude;
}

// Read values, not references: Chromium mutates the same Gamepad objects in place.
export function createPadReader() {
  let previous = {};
  let direction = null;
  let repeatAt = 0;
  let scene;
  let blocked = new Set();

  return (pad, now, context) => {
    const held = {};
    const pressed = {};
    const changed = scene !== context;
    scene = context;
    for (const [index, name] of names.entries()) {
      const button = pad.buttons[index];
      const down = button?.pressed || button?.value >= .5;
      if (changed && down && (previous[name] || previous[name] === undefined)) blocked.add(name);
      if (!down) blocked.delete(name);
      held[name] = down && !blocked.has(name);
      pressed[name] = held[name] && !previous[name];
    }
    previous = held;

    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
    const dx = Number(held.right) - Number(held.left);
    const dy = Number(held.down) - Number(held.up);
    const x = dx || dy ? dx : lx;
    const y = dx || dy ? dy : ly;
    let next = null;
    if (Math.max(Math.abs(x), Math.abs(y)) >= (direction ? .32 : .52)) {
      next = Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
    }
    // Don't let a held menu direction scroll through a newly opened screen.
    if (changed && next) blocked.add('move');
    if (!next) blocked.delete('move');
    let move = null;
    if (next && !blocked.has('move') && (direction !== next || now >= repeatAt)) {
      move = next;
      repeatAt = now + (direction === next ? 135 : 340);
    }
    direction = next;
    return {
      held, pressed, move,
      horizontal: dx || (Math.abs(lx) > .28 ? Math.sign(lx) : 0),
      lx: axis(lx), ly: axis(ly), rx: axis(rx), ry: axis(ry),
    };
  };
}

/** Poll from the owning screen's RAF, before the game's own update. */
export function connectPad(onLost = () => {}) {
  let index = null;
  let read = createPadReader();
  let focused = document.hasFocus();

  function reset() {
    index = null;
    read = createPadReader();
    onLost();
  }
  function blur() { focused = false; reset(); }
  function focus() { focused = true; }
  function visibility() { if (document.hidden) reset(); }
  function disconnect(event) { if (event.gamepad.index === index) reset(); }

  window.addEventListener('blur', blur);
  window.addEventListener('focus', focus);
  window.addEventListener('gamepaddisconnected', disconnect);
  document.addEventListener('visibilitychange', visibility);
  return {
    poll(now, context) {
      if (!focused || document.hidden) return null;
      const pads = navigator.getGamepads?.() ?? [];
      if (index !== null && !pads[index]?.connected) reset();
      const pad = pads[index] ?? Array.from(pads).find(p => p?.connected && p.mapping === 'standard');
      if (!pad) return null;
      index = pad.index;
      return read(pad, now, context);
    },
    destroy() {
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      window.removeEventListener('gamepaddisconnected', disconnect);
      document.removeEventListener('visibilitychange', visibility);
    },
  };
}
