import { useEffect, useRef } from 'react';
import { renderPlayer } from '../../games/cheese-run/rendering/player-renderer';

export function Marquee() {
  return (
    <h1 className="room-title" aria-label="Hugo's Arcade">
      <svg viewBox="0 0 960 165" aria-hidden="true">
        <defs>
          {['pink', 'blue'].map((name, i) => (
            <linearGradient key={name} id={name} x2="0" y2="1">
              <stop stopColor="white" />
              <stop offset=".43" stopColor={i ? '#b5ffff' : '#ffeafd'} />
              <stop offset=".48" stopColor={i ? '#43eaff' : '#ff56b4'} />
              <stop offset="1" stopColor={i ? '#348bff' : '#fc247b'} />
            </linearGradient>
          ))}
          <path id="spark" d="M-4-18h8v9h5v5h9v8h-9v5H4v9h-8V9h-5V4h-9v-8h9v-5h5z" fill="#ffe86d" />
        </defs>
        <g transform="translate(13 0) skewX(-8)">
          {['HUGO’S', 'ARCADE'].map((name, i) => (
            <g key={name} fontFamily="Bungee" fontSize="110" strokeLinejoin="round" paintOrder="stroke">
              <text x={i ? 486 : 106} y="127" textLength={i ? 370 : 352} lengthAdjust="spacingAndGlyphs"
                fill="#300c62" stroke="#100728" strokeWidth="23">{name}</text>
              <text x={i ? 486 : 106} y="119" textLength={i ? 370 : 352} lengthAdjust="spacingAndGlyphs"
                fill={i ? '#2556c7' : '#c00667'} stroke={i ? '#21bcff' : '#ff42a9'} strokeWidth="12">{name}</text>
              <text x={i ? 486 : 106} y="111" textLength={i ? 370 : 352} lengthAdjust="spacingAndGlyphs"
                fill={`url(#${i ? 'blue' : 'pink'})`} stroke="#190f47" strokeWidth="9">{name}</text>
            </g>
          ))}
        </g>
        {[false, true].map(right => (
          <g key={String(right)} transform={right ? 'translate(960 0) scale(-1 1)' : ''}>
            <path d="M24 26H62L69 59H84L72 132L35 76H52Z" fill="#ff8125" stroke="#741065" strokeWidth="6" />
            <path d="M23 22H59L66 55H81L71 115L42 70H59Z" fill="#ffe75a" stroke="#fff9cd" strokeWidth="3" />
            <use href="#spark" transform="translate(16 90) scale(.56)" />
            <use href="#spark" transform="translate(85 28) scale(.4)" />
          </g>
        ))}
      </svg>
    </h1>
  );
}

function Cup({ item, index }) {
  const fill = item ? '#ffb52b' : '#413165';
  const shine = item ? '#fff28e' : '#685087';
  return (
    <g transform={`translate(${index % 2 ? 124 : 56} ${Math.floor(index / 2) * 73 + 73})`}>
      <path d="M-16 5H-24Q-24 22-9 22M16 5H24Q24 22 9 22" fill="none" stroke={fill} strokeWidth="5" />
      <path d="M-16 0H16V10Q16 23 4 27V34H10V38H-10V34H-4V27Q-16 24-16 10Z" fill={fill} />
      <path d="M-18 0H18M-10 4V15" stroke={shine} strokeWidth="4" />
      <path d="M-15 39H15V47H-15Z" fill="#1a1437" stroke={shine} strokeWidth="2" />
      {item && <text textAnchor="middle" y="18" fontSize="14">{item.icon}</text>}
    </g>
  );
}

export function TrophyCase({ earned, total, onClick }) {
  return (
    <button className="room-trophies" onClick={onClick} aria-label={`Trophy case: ${earned.length} of ${total} unlocked`}>
      <svg viewBox="0 0 180 337" aria-hidden="true" textAnchor="middle">
        <rect x="6" y="9" width="168" height="316" rx="5" fill="#261d48" stroke="#07051b" strokeWidth="9" />
        <rect x="13" y="16" width="154" height="296" fill="#100d2e" stroke="#8b569b" strokeWidth="3" />
        <rect x="6" y="8" width="168" height="43" rx="5" fill="#361936" stroke="#f39243" strokeWidth="3" />
        <text x="90" y="37" fontFamily="Bungee" fontSize="23" fill="#ffd96b">TROPHIES</text>
        {[0, 1, 2].map(row => <g key={row} transform={`translate(0 ${row * 73})`}>
          <rect x="18" y="57" width="144" height="66" fill="#291943" />
          <path d="M23 57H157L133 110H47Z" fill="#ffb77c0d" />
          <path d="M20 58H160" stroke="#ffb657" strokeWidth="3" />
          <path d="M14 124H166" stroke="#9869ce" strokeWidth="4" />
          <Cup index={0} item={earned[row * 2]} />
          <Cup index={1} item={earned[row * 2 + 1]} />
        </g>)}
        <path d="M21 144L73 56H94L21 190ZM159 146L90 269H79L159 131Z" fill="#93ecff0c" />
        <text x="90" y="302" fontFamily="Silkscreen" fontSize="22" fill="#ffd589">{earned.length}/{total}</text>
        <path d="M17 325H48M132 325H163" stroke="#090720" strokeWidth="15" />
      </svg>
    </button>
  );
}

export function Workshop() {
  return (
    <svg aria-hidden="true" className="room-workshop" viewBox="0 0 300 540">
      <g className="room-door">
        <rect x="94" y="29" width="172" height="414" fill="#08091e" stroke="#46235b" strokeWidth="10" />
        <rect x="105" y="41" width="150" height="400" fill="#1b1436" stroke="#932977" strokeWidth="3" />
        <rect x="124" y="66" width="112" height="108" fill="#090822" stroke="#452761" strokeWidth="5" />
        <path d="M165 114V104a15 15 0 0 1 30 0v10" stroke="#fc6fb7" strokeWidth="7" fill="none" />
        <rect x="156" y="111" width="48" height="37" rx="4" fill="#e34890" />
        <path d="M180 122V137" stroke="#3e103a" strokeWidth="7" />
        <circle cx="233" cy="244" r="9" fill="#d497c1" />
        <path d="M105 442H255" stroke="#ff4cab" strokeWidth="6" />
      </g>
      <ellipse cx="137" cy="484" rx="132" ry="19" fill="#04041ba8" />
      <g stroke="#08081e" strokeWidth="7" strokeLinejoin="round">
        <path d="M10 203H160L181 220V481H19V404H4V365L18 332V257H10Z" fill="#342854" />
        <path d="M156 205L181 221V480H154V407L138 386V236Z" fill="#1d1836" />
        <rect x="14" y="206" width="143" height="42" fill="#5d3876" />
        <rect x="29" y="261" width="112" height="78" fill="#0c1025" />
        <path d="M17 344H138L154 371H7Z" fill="#513773" />
        <path d="M9 378H147V402H9Z" fill="#f0aa3b" />
        <rect x="36" y="414" width="85" height="53" fill="#100c22" />
      </g>
      <text x="85" y="235" textAnchor="middle" fontFamily="Silkscreen" fontSize="23" fill="#c28bda">???</text>
      <path d="M89 261L78 289L103 280L75 315L87 339M76 314L42 326" stroke="#66447b" strokeWidth="3" fill="none" />
      {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${14 + 26 * i} 399l14-18`} stroke="#241431" strokeWidth="12" />)}
      <path d="M52 423Q38 521 100 472T169 468M90 439Q117 501 154 460" stroke="#ad396c" strokeWidth="5" fill="none" />
      <g className="room-bot" stroke="#100c29" strokeWidth="6">
        <path d="M203 378l7-42" stroke="#9da0dc" />
        <circle cx="211" cy="337" r="10" fill="#20f9c4" />
        <rect x="166" y="413" width="72" height="68" rx="19" fill="#6580c8" />
        <rect x="161" y="465" width="79" height="23" rx="11" fill="#342555" />
        <rect x="140" y="363" width="110" height="68" rx="24" fill="#c5dcff" />
        <rect x="146" y="375" width="83" height="44" rx="18" fill="#0b1733" />
        <path d="M166 390v13M197 390v13" stroke="#5efbdf" strokeWidth="8" strokeLinecap="round" />
        <path d="M177 446l-40 9-19-17" fill="none" stroke="#829bd6" strokeWidth="14" />
      </g>
      <path className="repair-sparks" d="M105 433l-17-13M113 424l-3-19M98 441l-19 6" stroke="#fff799" strokeWidth="5" />
    </svg>
  );
}

export function Runner() {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    const interval = setInterval(() => {
      const bounds = ctx.canvas.getBoundingClientRect();
      if (bounds.right < 0 || bounds.left > innerWidth || document.hidden) return;
      ctx.clearRect(0, 0, 140, 96);
      renderPlayer(ctx, { x: 78, y: 53, width: 50, height: 60, alive: true, vx: 200,
        grounded: true, animTime: performance.now() / 1000 });
    }, 50);
    return () => clearInterval(interval);
  }, []);
  return <canvas className="room-runner" width="140" height="96" ref={ref} aria-hidden="true" />;
}
