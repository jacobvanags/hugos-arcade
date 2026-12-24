import { connectPad } from '../../shared/gamepad.js';

export function defenseHint({ state, dialog, mode }) {
  const aim = 'L Aim · R Fine aim · A / RT Select';
  if (state === 'editor') return 'L Aim · R Fine aim · Hold A / RT + move to draw · B Cancel / Back';
  if (dialog) return `${aim} · B Back`;
  if (state === 'playing') {
    return `${aim} · LB RB Scroll panel${mode === 'sandbox' ? '' : ' · X Send wave'} · Y Ability · B Cancel · Start Pause`;
  }
  return `${aim}${state === 'mapSelect' ? ' · LB RB Scroll' : ''} · B Back`;
}

export function createDefensePointer(game) {
  const { canvas, input } = game;
  let x = canvas.width / 2;
  let y = canvas.height / 2;
  let visible = false;
  let connected = false;
  let dragScene = null;
  let scrollAt = 0;

  function send(type, down) {
    const rect = canvas.getBoundingClientRect();
    const init = {
      clientX: rect.left + x * rect.width / canvas.width,
      clientY: rect.top + y * rect.height / canvas.height,
      buttons: down ? 1 : 0, button: 0, bubbles: true, cancelable: true,
      pointerType: 'mouse', pointerId: 10001, isPrimary: true,
    };
    // The workshop listens for raw pointer gestures. Synthetic pointer events
    // don't produce compatibility mouse events for the other canvas screens.
    canvas.dispatchEvent(new PointerEvent(`pointer${type}`, init));
    if ((dragScene ?? game.gs.state) !== 'editor') {
      canvas.dispatchEvent(new MouseEvent(`mouse${type === 'cancel' ? 'up' : type}`, init));
    }
  }

  function cancel() {
    if (dragScene) send('cancel', false);
    dragScene = null;
  }

  function hide() {
    cancel();
    visible = false;
    canvas.removeAttribute('data-deck-pointer');
  }

  function physicalPointer(event) {
    if (event.isTrusted) hide();
  }
  canvas.addEventListener('pointermove', physicalPointer);
  canvas.addEventListener('pointerdown', physicalPointer);

  function update({ lx, ly, rx, ry, held, pressed }, dt, now) {
    const gs = game.gs;
    const click = held.a || held.rt;
    const scroll = Number(held.rb || held.down) - Number(held.lb || held.up);
    const dx = lx * 720 + rx * 170;
    const dy = ly * 720 + ry * 170;
    const active = dx || dy || scroll || pressed.a || pressed.rt;
    // Never deliver a Hub press as a gesture in the newly opened Workshop.
    if (dragScene && dragScene !== gs.state) cancel();
    if (active || !connected) {
      connected = visible = true;
      canvas.setAttribute('data-deck-pointer', '');
      x = Math.max(1, Math.min(canvas.width - 1, x + dx * Math.min(dt, .05)));
      y = Math.max(1, Math.min(canvas.height - 1, y + dy * Math.min(dt, .05)));
      send('move', !!dragScene);
    }

    const playing = gs.state === 'playing' && !gs.dialog;
    if (pressed.b || (pressed.start && gs.state === 'playing')) {
      const drawing = dragScene === 'editor';
      cancel();
      if (drawing) return;
      if (pressed.b && playing && gs.selectedTowerType) {
        gs.selectedTowerType = null;
        return;
      }
      const pause = playing && !gs.selectedTower && !gs.selectedHero && !gs.selectedHeroType;
      input.setGamepadKeys([], [pressed.start || pause ? 'KeyP' : 'Escape']);
      return;
    }
    if (dragScene && !click) {
      send('up', false);
      dragScene = null;
    } else if (!dragScene && (pressed.a || pressed.rt)) {
      dragScene = gs.state;
      send('down', true);
    } else if (!dragScene && playing && (pressed.x || pressed.y)) {
      input.setGamepadKeys([], [pressed.y ? 'KeyQ' : 'Space']);
    } else if (!dragScene && scroll && now >= scrollAt) {
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: scroll * 40, cancelable: true }));
      scrollAt = now + 85;
    }
    if (!scroll) scrollAt = 0;
  }

  function draw() {
    if (!visible) return;
    const ctx = game.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, x, y);
    ctx.beginPath();
    ctx.arc(0, 0, dragScene ? 6 : 9, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#08051d';
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = dragScene ? '#6dfff7' : '#fff27a';
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.restore();
  }

  function suspend() {
    hide();
    connected = false;
    input.disable();
    input.enable();
    if (game.gs.state === 'playing' && !game.gs.dialog) game.showDialog('pause');
  }

  return {
    update, draw, suspend,
    destroy() {
      hide();
      canvas.removeEventListener('pointermove', physicalPointer);
      canvas.removeEventListener('pointerdown', physicalPointer);
    },
  };
}

export function connectDefensePad(game, hint) {
  const pointer = createDefensePointer(game);
  const controller = connectPad(pointer.suspend);
  return {
    update(dt, now) {
      const pad = controller.poll(now, game.gs.dialog || game.gs.state);
      if (pad) pointer.update(pad, dt, now);
    },
    draw() {
      pointer.draw();
      const text = defenseHint(game.gs);
      if (hint.textContent !== text) hint.textContent = text;
    },
    destroy() {
      pointer.destroy();
      controller.destroy();
    },
  };
}
