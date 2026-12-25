import { useEffect, useRef } from 'react';
import { drawDemo } from './demos';
import { drawCover } from '../../games/starhaven/cover';

const themes = {
  'tower-defense': ['#baffff', '#29eaff', '#1189fc', '#224abc', '#142961', '#0a1635'],
  'cheese-run': ['#fff7ad', '#ffca38', '#ff7226', '#cb3046', '#6a1942', '#2e122c'],
  starhaven: ['#ebfff9', '#61ffe0', '#29b2be', '#7657d9', '#41277d', '#181239'],
};

function Screen({ id }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    // Stagger attract loops so at least one cabinet always displays its cover.
    function tick() {
      const t = ((performance.now() - start) / 1000 + (id === 'cheese-run' ? 12 : 0)) % 24;
      if (id === 'starhaven') {
        if (!document.hidden) drawCover(ctx, motion.matches ? 0 : t);
        return;
      }
      const active = !motion.matches && !document.hidden && t > 18;
      if (active) drawDemo(ctx, id, t - 18);
      canvas.style.opacity = active && t < 23.6 ? '1' : '0';
    }
    tick();
    const interval = setInterval(tick, 1000 / 24);
    return () => clearInterval(interval);
  }, [id]);

  return (
    <span className="cabinet-screen">
      {id !== 'starhaven' && <img src={`/${id === 'tower-defense' ? 'robot-defense' : 'cheese-run'}.webp`} alt="" />}
      <canvas width="480" height="360" ref={ref} />
    </span>
  );
}

function Controls({ color }) {
  return (
    <g>
      <path d="M19 333H341L357 379H3Z" fill={color[4]} />
      <path d="M25 335H335L347 374H13Z" fill={color[5]} />
      <path d="M26 338H334M18 370H342" stroke={color[2]} strokeWidth="2" />
      {[0, 1, 2, 3].map(i => (
        <path key={i} d={`M${126 + i * 9} 343l-10 22h5l10-22z`} fill={color[3]} />
      ))}
      <ellipse cx="73" cy="357" rx="29" ry="9" fill="#080817" stroke={color[3]} strokeWidth="3" />
      <ellipse cx="73" cy="355" rx="18" ry="6" fill="#55527c" />
      <path d="M68 323h10v32H68z" fill="#524a74" stroke="#080a1d" strokeWidth="3" />
      <path d="M71 324v30" stroke="white" strokeWidth="3" />
      <circle cx="73" cy="322" r="17" fill="#740f46" stroke="#0e0a22" strokeWidth="3" />
      <circle cx="73" cy="318" r="14" fill="#fc3458" />
      <ellipse cx="68" cy="313" rx="6" ry="4" fill="#ffe9cf" />
      {['#27e7ff', '#ffca27', '#ff4164'].map((fill, i) => (
        <g key={fill} transform={`translate(${210 + i * 41} ${351 - (i % 2) * 6})`}>
          <ellipse cy="6" rx="20" ry="10" fill="#06071b" />
          <ellipse cy="3" rx="16" ry="9" fill={fill} />
          <ellipse cy="3" rx="16" ry="9" fill="#02051966" />
          <ellipse cy="-2" rx="16" ry="8" fill={fill} />
          <path d="M-10-4q5-4 16-3" fill="none" stroke="#fff" strokeWidth="2.5" />
        </g>
      ))}
    </g>
  );
}

function Fascia({ id, title }) {
  const color = themes[id];
  const paint = name => `url(#${id}-${name})`;
  const cool = id === 'tower-defense';
  return (
    <svg viewBox="0 0 360 550" className="cabinet-art">
      <defs>
        <linearGradient id={`${id}-rail`} x2="0" y2="1">
          {color.map((fill, i) => <stop key={fill} offset={i / 5} stopColor={fill} />)}
        </linearGradient>
        <linearGradient id={`${id}-type`} x2="0" y2="1">
          <stop stopColor="white" /><stop offset=".45" stopColor={color[0]} />
          <stop offset=".48" stopColor={color[1]} /><stop offset="1" stopColor={color[2]} />
        </linearGradient>
        <linearGradient id={`${id}-panel`} x2="0" y2="1">
          <stop stopColor={color[4]} /><stop offset=".15" stopColor={color[5]} />
          <stop offset="1" stopColor="#08091d" />
        </linearGradient>
      </defs>
      <g stroke="#060819" strokeWidth="6" strokeLinejoin="round">
        <path d="M25 519H335V544H25z" fill="#08071a" />
        <path d="M15 18L30 4H330L345 18V78L337 93V330L357 378V401L341 416V532H19V416L3 401V378L23 330V93L15 78Z" fill={color[4]} />
        <path d="M25 47H335V360H25z" fill={paint('panel')} />
        <path d="M19 394H341V529H19z" fill={color[3]} />
        <path d="M31 394H329V525H31z" fill={paint('panel')} />
      </g>
      {[false, true].map(flip => (
        <g key={String(flip)} transform={flip ? 'translate(360 0) scale(-1 1)' : ''}>
          <path d="M20 58H34V327L16 378H5L23 330V91Z" fill={paint('rail')} />
          <path d="M28 95V324L10 374M23 408V524" stroke={color[1]} strokeWidth="4" fill="none" />
          <path d="M32 412L91 483V502L32 436Z" fill={color[2]} />
          <path d="M32 445L87 506H70L32 464Z" fill={color[3]} />
          <path d="M33 414L89 479" stroke={color[0]} strokeWidth="3" />
          {[0, 1, 2, 3].map(i => <rect key={i} x="52" y={82 + 4 * i} width="73" height="2" fill="#070b19" />)}
        </g>
      ))}
      <path d="M18 17L31 6H329L342 17V76H18Z" fill={color[3]} stroke={color[1]} strokeWidth="3" />
      <rect x="24" y="12" width="312" height="57" rx="4" fill={color[5]} stroke={color[0]} strokeWidth="2" />
      {[0, 1, 2].map(i => (
        <path key={i} d={`M25 ${27 + i * 12}H335`} stroke={color[3]} strokeWidth="5" />
      ))}
      <text x="180" y="55" textAnchor="middle" textLength={cool ? 286 : 254} lengthAdjust="spacingAndGlyphs"
        fontFamily="Bungee" fontSize="37" transform="translate(7 0) skewX(-10)"
        paintOrder="stroke" stroke="#090a22" strokeWidth="8" fill={paint('type')}>{title.toUpperCase()}</text>
      <rect x="37" y="102" width="286" height="216" rx="20" fill="#01031b" stroke={color[3]} strokeWidth="3" />
      <Controls color={color} />
      <path d="M5 378H355V397H5z" fill={color[3]} />
      <path d="M6 379H354" stroke={color[0]} strokeWidth="4" />
      <path d="M8 394H352" stroke={color[2]} strokeWidth="4" />
      <rect x="94" y="413" width="172" height="64" rx="10" fill="#070718" stroke={color[3]} strokeWidth="3" />
      <g className="push-start">
        <rect x="101" y="421" width="158" height="49" rx="6" fill={color[2]} />
        <rect x="101" y="418" width="158" height="45" rx="6" fill={color[1]} stroke={color[0]} strokeWidth="3" />
        <path d="M125 429v23l18-11z" fill={color[5]} />
        <text x="194" y="451" fontFamily="Bungee" fontSize="28" textAnchor="middle" fill={color[5]}>PLAY</text>
      </g>
      <rect x="135" y="487" width="90" height="28" rx="4" fill="#030618" stroke="#373650" strokeWidth="2" />
      {[148, 190].map(x => <g key={x}>
        <rect x={x} y="493" width="22" height="15" rx="2" fill="#bf2741" stroke="#ff7144" strokeWidth="2" />
        <rect x={x + 9} y="494" width="4" height="12" fill="#140619" />
      </g>)}
      <path stroke={color[2]} strokeWidth="3" d="M32 530H328" />
    </svg>
  );
}

export default function Cabinet({ game, onPlay }) {
  const { id, title } = game.manifest;
  return (
    <button className={`machine ${id}`} onClick={onPlay} aria-label={`Play ${title}`}>
      <span className="machine-front" aria-hidden="true">
        <Screen id={id} />
        <Fascia id={id} title={title} />
      </span>
    </button>
  );
}
