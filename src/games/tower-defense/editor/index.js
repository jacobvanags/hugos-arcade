import { copy, HEIGHT, WIDTH, isPlayable, MAX_NAME, newMap, roadMask, setPath, toMapDef } from './model.js';
import { GREEN, GOLD, RED } from './art.js';
import { createEditorInput } from './input.js';
import { renderEditor } from './view.js';

const KEY = '_workshop';

export function createEditor(canvas, api, { onBack, onPlay }) {
  const layer = canvas.ownerDocument?.createElement('canvas');
  if (layer) {
    layer.width = WIDTH;
    layer.height = HEIGHT;
  }
  const s = {
    map: newMap(), maps: [], buttons: [], layer, time: 0, size: 3,
  };
  let baseline;
  let active = false;
  let destroyed = false;
  let unavailable = false;
  const unknownMaps = [];

  function notify(label, color = GOLD) {
    s.notice = { label, color, remaining: 2.4 };
  }

  function open(modal = null) {
    s.modal = modal;
    s.buttons = [];
    s.notice = null;
    s.mouse = s.hover = null;
  }

  function display(map) {
    s.map = map;
    s.mask = roadMask(map.points);
    s.tilesDirty = true;
    s.dirty = JSON.stringify(map) !== baseline;
  }

  function load(map) {
    open();
    s.tool = 'path';
    s.undo = [];
    s.redo = [];
    baseline = JSON.stringify(map);
    display(map);
  }

  function commit(map) {
    if (JSON.stringify(s.map) === JSON.stringify(map)) return;
    s.undo.push(s.map);
    if (s.undo.length > 40) s.undo.shift();
    s.redo = [];
    display(map);
  }

  function write(maps) {
    // Profile progress shallow-merges objects. Replace one array so deletions stick.
    try {
      if (unavailable || api.progress.save(KEY, { maps: [...maps, ...unknownMaps] }) === false) {
        notify('Could not save to this profile.', RED);
        return false;
      }
      s.maps = maps;
      return true;
    } catch {
      notify('Could not save to this profile.', RED);
      return false;
    }
  }

  function confirm(title, detail, label, accept) {
    s.confirm = { title, detail, label, accept, previous: s.modal };
    open('confirm');
  }

  function leave(next) {
    if (!s.dirty) return next();
    confirm('Discard changes?', 'Your unsaved edits will be lost.', 'Discard', next);
  }

  function ready() {
    if (isPlayable(s.map)) return true;
    s.tool = 'path';
    notify('Draw a robot path first.');
    return false;
  }

  function nameDialog(saving) {
    s.saving = saving;
    s.name = s.map.name;
    s.upper = true;
    open('keyboard');
  }

  function submit(asCopy = false) {
    const name = s.name.trim();
    if (!name) return;
    const map = { ...s.map, name };
    if (!s.saving) {
      commit(map);
      open();
      return;
    }
    if (asCopy) map.id = newMap().id;
    if (!write([map, ...s.maps.filter(m => m.id !== map.id)])) return;
    if (asCopy) load(map);
    else {
      open();
      baseline = JSON.stringify(map);
      display(map);
    }
    notify(`Saved ${name}`, GREEN);
  }

  const act = {
    notify, commit,
    undo() {
      s.redo.push(s.map);
      display(s.undo.pop());
    },
    redo() {
      s.undo.push(s.map);
      display(s.redo.pop());
    },
    path(points) {
      const next = { ...s.map };
      setPath(next, points);
      commit(next);
    },
    clear() {
      confirm('Clear the board?', 'Your waves, cash and lives will stay the same.', 'Clear board', () => {
        commit({ ...s.map, points: [], tiles: s.map.tiles.map(() => 0) });
        s.tool = 'path';
        open();
      });
    },
    back() {
      leave(() => { s.pending = onBack; });
    },
    test() {
      if (ready()) s.pending = () => onPlay(toMapDef(s.map), true);
    },
    play(map) {
      s.pending = () => onPlay(toMapDef(map), false);
    },
    close() {
      if (s.modal === 'confirm') open(s.confirm.previous);
      else if (s.modal === 'enemies') open('battle');
      else open();
    },
    library() {
      s.page = 0;
      open('library');
      if (unavailable) notify('Could not load this profile.', RED);
    },
    newMap() { leave(() => load(newMap())); },
    edit(map) { leave(() => load(map)); },
    remove(map) {
      confirm(`Delete ${map.name}?`, 'This removes the saved map from this profile.', 'Delete map', () => {
        if (!write(s.maps.filter(m => m.id !== map.id))) return;
        if (map.id === s.map.id) {
          if (s.dirty) baseline = null; // keep the unsaved draft
          else load(newMap());
        }
        s.page = Math.max(0, Math.min(s.page, Math.ceil(s.maps.length / 4) - 1));
        open('library');
      });
    },
    rename() { nameDialog(false); },
    save() { if (ready()) nameDialog(true); },
    key(key) {
      if (key === 'Backspace') s.name = s.name.slice(0, -1);
      else if (key === 'Shift') s.upper = !s.upper;
      else if (key === 'Clear') s.name = '';
      else if (key === 'Enter') submit();
      else if (key.length === 1 && s.name.length < MAX_NAME) s.name += key;
    },
    submit: () => submit(),
    duplicate: () => submit(true),
    battle() {
      s.draft = copy(s.map);
      s.wave = 0;
      open('battle');
    },
    apply() {
      commit(s.draft);
      open();
    },
    enemies(group) {
      s.group = group;
      s.page = 0;
      open('enemies');
    },
    pick(type) {
      const groups = s.draft.waves[s.wave].groups;
      groups[s.group] = { type, count: groups[s.group]?.count || 1 };
      open('battle');
    },
  };

  load(s.map);
  try {
    const stored = api.progress.load(KEY)?.maps ?? [];
    for (const map of stored) {
      if (isPlayable(map) && typeof map.name === 'string' && typeof map.id === 'string') s.maps.push(map);
      else unknownMaps.push(map); // preserve maps from other formats when rewriting the list
    }
  } catch {
    unavailable = true;
    notify('Could not load this profile.', RED);
  }

  const pointers = createEditorInput(canvas, s, act);
  function setActive(value) {
    if (destroyed || active === value) return;
    active = value;
    s.pending = null;
    pointers.setActive(value);
  }
  setActive(true);
  return {
    setActive,
    update(dt, input) {
      if (!active) return;
      s.time += dt;
      if (s.notice && (s.notice.remaining -= dt) <= 0) s.notice = null;
      if (!s.pending) pointers.update(dt, input);
      // Hand off in the game loop, not inside pointerup: the shared input manager
      // can then consume its synthetic tap before the next scene gets input.
      if (s.pending) {
        const next = s.pending;
        s.pending = null;
        next();
      }
    },
    render(ctx) {
      if (active) renderEditor(ctx, s, act);
    },
    destroy() {
      setActive(false);
      destroyed = true;
      if (layer) layer.width = layer.height = 0;
    },
  };
}
