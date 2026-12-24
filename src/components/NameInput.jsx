import { useRef, useState } from 'react';
import { DECK } from '../shared/gamepad';

const keys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 'Case', 'Space', 'Erase', 'Done'];

export default function NameInput({ value, onValue, ...props }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState('');
  const [upper, setUpper] = useState(true);

  function choose(key) {
    if (key === 'Done') {
      onValue(draft);
      dialog.current.close();
    } else if (key === 'Case') setUpper(!upper);
    else if (key === 'Erase') setDraft(draft.slice(0, -1));
    else if (draft.length < props.maxLength) {
      setDraft(draft + (key === 'Space' ? ' ' : key));
    }
  }

  return (
    <>
      <input {...props} value={value} onChange={e => onValue(e.target.value)}
        onClick={DECK ? e => {
          // Programmatic activation from A. Real taps/clicks retain native typing.
          if (e.detail !== 0) return;
          setDraft(value);
          dialog.current.showModal();
        } : undefined} />
      {DECK && (
        <dialog ref={dialog} className="deck-keyboard" aria-label="Enter name">
          <output>{draft}▏</output>
          <div>
            {keys.map(key => {
              const label = !upper && key.length === 1 ? key.toLowerCase() : key;
              return <button key={key} onClick={() => choose(label)}>{label}</button>;
            })}
          </div>
        </dialog>
      )}
    </>
  );
}
