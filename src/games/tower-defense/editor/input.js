import { getPathLength } from '../systems/path-system.js';
import { copy, HEIGHT, WIDTH, paint, simplify } from './model.js';
import { BOARD } from './art.js';
import { contains } from './view.js';

function local(point) {
  return {
    x: Math.max(0, Math.min(WIDTH - 1, Math.floor((point.x - BOARD.x) / BOARD.scale))),
    y: Math.max(0, Math.min(HEIGHT - 1, Math.floor((point.y - BOARD.y) / BOARD.scale))),
  };
}

function routePoint({ x, y }) {
  return { x: Math.max(20, Math.min(WIDTH - 20, x)), y: Math.max(20, Math.min(HEIGHT - 20, y)) };
}

function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// The shared input manager interprets finger drags as scrolling. Use raw pointers
// for all workshop gestures so release-click synthesis never applies a second edit.
export function createEditorInput(canvas, s, act) {
  let pointer = null;
  let repeatTime = 0;
  let repeated = false;
  let active = false;
  let oldCursor;

  function position(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * canvas.width / rect.width,
      y: (event.clientY - rect.top) * canvas.height / rect.height,
    };
  }

  function brush(point) {
    const stroke = s.stroke;
    if (stroke.points) {
      const next = routePoint(point);
      if (distance(next, stroke.points.at(-1)) >= 6 && stroke.points.length < 1500) {
        stroke.points.push(next);
      }
    } else {
      paint(s.map, s.mask, s.tool, s.size, stroke.last, point);
      stroke.last = point;
      s.tilesDirty = true;
    }
  }

  function down(event) {
    if (event.button !== 0 || pointer !== null || s.pending || event.isPrimary === false) return;
    const pos = position(event);
    const hit = s.buttons.find(button => contains(button, pos));
    if (!hit && (s.modal || !contains(BOARD, pos))) return;
    event.preventDefault();
    canvas.focus?.({ preventScroll: true });
    pointer = event.pointerId;
    // Gamepad gestures already target the canvas; capture only exists for
    // hardware pointer IDs (Chromium throws NotFoundError for synthetic IDs).
    if (event.isTrusted) canvas.setPointerCapture?.(pointer);
    s.notice = null;
    s.mouse = null;
    if (hit) {
      s.press = hit;
      repeatTime = 0.4;
      repeated = false;
      return;
    }
    const start = local(pos);
    s.hover = start;
    if (s.tool === 'path') {
      const end = s.map.points.at(-1);
      const extend = end && distance(end, start) < 38;
      const points = extend ? [...s.map.points] : [routePoint(start)];
      s.stroke = { points, initial: points.length };
    } else {
      // Preview on a disposable copy so pointercancel and undo are atomic.
      s.stroke = { before: s.map, last: start };
      s.map = copy(s.map);
      brush(start);
    }
  }

  function move(event) {
    if (event.isPrimary === false || (pointer !== null && event.pointerId !== pointer)) return;
    const pos = position(event);
    if (pointer === null) {
      if (event.pointerType === 'touch') return;
      s.mouse = pos;
      s.hover = contains(BOARD, pos) ? local(pos) : null;
      canvas.style.cursor = s.buttons.some(b => contains(b, pos)) ? 'pointer'
        : s.hover && !s.modal ? 'crosshair' : 'default';
    } else if (s.stroke) {
      s.hover = local(pos);
      brush(s.hover);
    } else if (s.press && !contains(s.press, pos)) {
      s.press = null;
    }
  }

  function reset() {
    const id = pointer;
    pointer = null;
    s.press = s.stroke = s.hover = s.mouse = null;
    if (id !== null && canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
  }

  function cancel(event) {
    if (event?.pointerId != null && event.pointerId !== pointer) return;
    if (s.stroke?.before) {
      s.map = s.stroke.before;
      s.tilesDirty = true;
    }
    reset();
  }

  function up(event) {
    if (pointer !== event.pointerId) return;
    const pos = position(event);
    const { stroke, press } = s;
    if (stroke) brush(local(pos));
    reset();
    if (stroke?.points) {
      const points = simplify(stroke.points);
      if (stroke.points.length <= stroke.initial || getPathLength(points) < 80) {
        act.notify('Drag farther to draw a path.');
      } else {
        act.path(points);
      }
    } else if (stroke) {
      const preview = s.map;
      s.map = stroke.before;
      act.commit(preview);
    } else if (press && !repeated && contains(press, pos)) {
      press.action();
    }
  }

  function keydown(event) {
    if (s.modal !== 'keyboard' || event.ctrlKey || event.metaKey || event.altKey || pointer !== null) return;
    if (event.key === 'Enter' || event.key === 'Backspace' || event.key.length === 1) {
      event.preventDefault();
      act.key(event.key);
    }
  }

  const handlers = {
    pointerdown: down, pointermove: move, pointerup: up, pointercancel: cancel,
    lostpointercapture: cancel, blur: cancel, keydown,
  };
  return {
    setActive(value) {
      if (value === active) return;
      active = value;
      if (value) oldCursor = canvas.style.cursor;
      else {
        cancel();
        canvas.style.cursor = oldCursor;
      }
      for (const [name, fn] of Object.entries(handlers)) {
        if (value) canvas.addEventListener(name, fn);
        else canvas.removeEventListener(name, fn);
      }
    },
    update(dt, input) {
      if (input?.isPressed('Escape')) {
        if (pointer !== null) cancel();
        else if (s.modal) act.close();
        else act.back();
      } else if (s.press?.repeat) {
        repeatTime -= dt;
        if (repeatTime <= 0) {
          repeated = true;
          repeatTime = 0.08;
          s.press.action();
        }
      }
    },
  };
}
