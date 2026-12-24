import { useEffect, useRef } from 'react';
import { connectPad } from '../shared/gamepad';
import '../styles/deck.css';

function focus(item) {
  item?.focus({ preventScroll: true });
  if (!item?.closest('.arcade')) item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function moveFocus(root, current, direction) {
  const horizontal = direction === 'left' || direction === 'right';
  const step = direction === 'left' || direction === 'up' ? -1 : 1;
  if (current.type === 'range' && horizontal) {
    current.stepUp(step);
    current.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }

  // The trophy case and cabinets share a logical row despite different heights.
  const room = root.matches('.arcade');
  const rows = [];
  for (const el of root.querySelectorAll('button:enabled, a[href], input:enabled')) {
    if (!el.getClientRects().length) continue;
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    // The back link is outside the scroller; keep it ahead of clipped rows.
    const y = el.matches('.room-back') ? -Infinity :
      room ? (el.closest('nav') ? 0 : 100) : rect.top + rect.height / 2;
    let row = rows.find(r => Math.abs(r.y - y) < 14);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push({ el, x });
  }
  rows.sort((a, b) => a.y - b.y);
  const index = rows.findIndex(r => r.items.some(i => i.el === current));
  if (index < 0) return;
  const items = rows[index].items.sort((a, b) => a.x - b.x);
  const col = items.findIndex(i => i.el === current);
  if (horizontal) focus(items[col + step]?.el);
  else {
    const distance = item => Math.abs(item.x - items[col].x);
    focus(rows[index + step]?.items.sort((a, b) => distance(a) - distance(b))[0].el);
  }
}

export default function DeckMenu({ children }) {
  const ref = useRef(null);
  useEffect(() => {
    const menu = ref.current;
    const controller = connectPad();
    let frame;
    let cabinet;
    let lastTime = 0;
    function tick(now) {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      const page = menu.firstElementChild;
      if (page.hasAttribute('data-launch')) return;
      const dialog = page.querySelector('dialog[open], [data-deck-confirm]');
      const root = dialog || page;
      const room = page.matches('.arcade');
      let current = document.activeElement;
      if (!root.contains(current) || current.disabled) {
        current = root.querySelector('[data-deck-confirm] [data-deck-back], .machine') ||
          root.querySelector('button:enabled, input:enabled, a[href]');
        focus(current);
      }
      if (!current) return;
      if (current.matches('.machine')) cabinet = current;
      const pad = controller.poll(now, root);
      if (!pad) return;
      const { pressed, held, move, ry } = pad;
      if (pressed.b) {
        if (dialog?.open) dialog.close();
        else if (room) focus(cabinet?.isConnected ? cabinet : root.querySelector('.machine'));
        else (root.querySelector('[data-deck-back]') || root.querySelector('.room-back'))?.click();
      } else if (pressed.a) {
        focus(current);
        current.click();
      } else if (move) {
        moveFocus(root, current, move);
      } else if (!dialog && !room) {
        const speed = ry || Number(held.rb) - Number(held.lb);
        if (speed) {
          const scroll = page.querySelector('.room-panel > div') || page;
          scroll.scrollTop += speed * dt * .85;
        }
      }
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      controller.destroy();
    };
  }, []);

  return (
    <div className="deck-menu" ref={ref}>
      {children}
      <div className="deck-hint" aria-hidden="true">
        <span className="room-hint">D-pad / L Choose · A Select · ↑ Tools · B Cabinets</span>
        <span className="page-hint">D-pad / L Move · A Select · B Back · R / LB RB Scroll</span>
      </div>
    </div>
  );
}
