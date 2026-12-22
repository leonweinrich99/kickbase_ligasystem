import React, { useId } from 'react';
import ligaLogo from '../assets/logo.png';

/**
 * Trophäen-Artworks:
 *  - pokal / s1-pokal: Nano Banana 3 3D-Ligasystem-Pokal (/tcg/trophy-pokal.jpg)
 *  - liga1 / liga2 / liga3: 3D-Pyramiden-Meisterpokale auf Oktagon-Sockel
 *    (exakt angelehnt an die 3-Stufen-Pyramide aus logo.png & die Silhouette
 *    von trophy-pokal.jpg — kann 1:1 durch Nano-Banana-3-Renders ersetzt werden,
 *    sobald Server-Kapazität wieder frei ist).
 */

const TROPHY_IMAGE_MAP = {
  pokal: { src: '/tcg/trophy-pokal.jpg', alt: 'Ligasystem-Pokal' },
  's1-pokal': { src: '/tcg/trophy-pokal.jpg', alt: 'Season 1 Pokalsieger' },
};

const PYRAMID_PALETTES = {
  liga1: {
    metalLight: '#fef08a',
    metalMid: '#d4a017',
    metalDark: '#6b4c08',
    tierLight: '#38b6ff',
    tierMid: '#0088e8',
    tierDark: '#004f94',
    glow: 'rgba(234, 179, 8, 0.36)',
    crown: true,
    steps: 3,
  },
  liga2: {
    metalLight: '#f8fafc',
    metalMid: '#94a3b8',
    metalDark: '#334155',
    tierLight: '#ff8a6b',
    tierMid: '#ff5c3e',
    tierDark: '#9e260f',
    glow: 'rgba(255, 92, 62, 0.34)',
    crown: false,
    steps: 2,
  },
  liga3: {
    metalLight: '#f5d0a9',
    metalMid: '#b87a3d',
    metalDark: '#4a2b0f',
    tierLight: '#86efac',
    tierMid: '#22c55e',
    tierDark: '#14532d',
    glow: 'rgba(34, 197, 94, 0.32)',
    crown: false,
    steps: 3,
  },
};

function PyramidTrophySvg({ variant = 'liga1', className = '' }) {
  const uid = useId().replace(/[:]/g, '');
  const p = PYRAMID_PALETTES[variant] || PYRAMID_PALETTES.liga1;

  return (
    <svg viewBox="0 0 220 240" className={className} role="img" aria-label={`Meisterpokal ${variant}`}>
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="46%" r="48%">
          <stop offset="0%" stopColor={p.glow} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <linearGradient id={`${uid}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.metalLight} />
          <stop offset="48%" stopColor={p.metalMid} />
          <stop offset="100%" stopColor={p.metalDark} />
        </linearGradient>
        <linearGradient id={`${uid}-tier`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.tierLight} />
          <stop offset="50%" stopColor={p.tierMid} />
          <stop offset="100%" stopColor={p.tierDark} />
        </linearGradient>
        <linearGradient id={`${uid}-ped`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1e2430" />
          <stop offset="45%" stopColor="#475569" />
          <stop offset="55%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0f131c" />
        </linearGradient>
        <filter id={`${uid}-sh`} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="10" stdDeviation="6" floodColor="#000000" floodOpacity="0.8" />
        </filter>
      </defs>

      <circle cx="110" cy="112" r="96" fill={`url(#${uid}-glow)`} />

      <g filter={`url(#${uid}-sh)`}>
        {/* Schwebende 3-Zacken-Krone (Liga 1) oder Kristall-Spitze (Liga 2/3) */}
        {p.crown ? (
          <g>
            <polygon points="110,16 123,37 140,25 133,52 87,52 80,25 97,37" fill={`url(#${uid}-metal)`} />
            <polygon points="110,16 123,37 140,25 133,52 110,52" fill="#000000" opacity="0.22" />
            <polygon points="110,27 117,45 103,45" fill={p.tierLight} opacity="0.9" />
          </g>
        ) : (
          <g>
            <polygon points="110,20 124,44 110,56 96,44" fill={`url(#${uid}-tier)`} />
            <polygon points="110,20 124,44 110,56" fill="#000000" opacity="0.25" />
            <polygon points="110,20 96,44 110,44" fill="#ffffff" opacity="0.32" />
          </g>
        )}

        {/* 3-stufige isometrische Ligasystem-Pyramide als skulpturaler 3D-Pokalkörper */}
        {/* Stufe 1 (oben) */}
        <polygon points="110,60 144,76 110,92 76,76" fill={p.metalLight} />
        <polygon points="76,76 110,92 110,112 76,96" fill={`url(#${uid}-tier)`} />
        <polygon points="144,76 110,92 110,112 144,96" fill={p.tierDark} />

        {/* Stufe 2 (mitte) */}
        <polygon points="110,96 158,118 110,140 62,118" fill={`url(#${uid}-metal)`} />
        <polygon points="62,118 110,140 110,158 62,136" fill={p.metalMid} />
        <polygon points="158,118 110,140 110,158 158,136" fill={p.metalDark} />
        <polygon points="68,125 110,144 110,151 68,132" fill={p.tierLight} opacity="0.92" />
        <polygon points="152,125 110,144 110,151 152,132" fill={p.tierMid} opacity="0.88" />

        {/* Stufe 3 (breiter Pyramiden-Fuß) */}
        <polygon points="110,142 172,170 110,196 48,170" fill={`url(#${uid}-tier)`} />
        <polygon points="48,170 110,196 110,208 48,182" fill={p.tierMid} />
        <polygon points="172,170 110,196 110,208 172,182" fill={p.tierDark} />

        {/* Dunkler gebürsteter Oktagon-Sockel (wie bei trophy-pokal.jpg!) */}
        <polygon points="68,196 152,196 164,210 56,210" fill={`url(#${uid}-ped)`} />
        <polygon points="56,210 164,210 170,224 50,224" fill={`url(#${uid}-ped)`} />
        <line x1="68" y1="196" x2="152" y2="196" stroke={p.metalLight} strokeOpacity="0.65" strokeWidth="1.5" />
        <line x1="56" y1="210" x2="164" y2="210" stroke={p.metalMid} strokeOpacity="0.5" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

const BrokenHexCrest = ({ stroke = '#94a3b8' }) => (
  <g fill="none" stroke={stroke} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="84,26 110,11 136,26" />
    <polyline points="148,33 196,61 196,134" />
    <polyline points="196,149 196,161 110,210 24,161 24,149" />
    <polyline points="24,134 24,61 72,33" />
  </g>
);

function MilestoneSvg({ variant = 's1-trader', className = '' }) {
  const styles = {
    's1-trader': { stroke: '#4ade80', l: '#52c41a', d: '#288c22', accentL: '#f8d568', accentD: '#c89412', kind: 'bars' },
    's1-record': { stroke: '#ff7d5c', l: '#ff6a00', d: '#d94300', accentL: '#f8d568', accentD: '#c89412', kind: 'bolt' },
  };
  const s = styles[variant];
  if (!s) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img src={ligaLogo} alt="Kickbase Ligasystem" className="w-[82%] h-[82%] object-contain" />
      </div>
    );
  }

  return (
    <svg viewBox="0 0 220 222" className={className} role="img" aria-label={variant}>
      <BrokenHexCrest stroke={s.stroke} />
      {s.kind === 'bars' && (
        <g>
          <polygon points="62,158 62,120 76,120 76,158" fill={s.l} />
          <polygon points="76,158 76,120 88,126 88,158" fill={s.d} />
          <polygon points="97,158 97,98 111,98 111,158" fill={s.l} />
          <polygon points="111,158 111,98 123,104 123,158" fill={s.d} />
          <polygon points="132,158 132,70 146,70 146,158" fill={s.accentL} />
          <polygon points="146,158 146,70 158,76 158,158" fill={s.accentD} />
          <polygon points="56,164 164,164 156,174 64,174" fill={s.d} />
        </g>
      )}
      {s.kind === 'bolt' && (
        <g>
          <polygon points="122,48 70,118 106,118 96,174 114,150 114,104" fill={s.l} />
          <polygon points="122,48 114,104 150,104 96,174 106,118" fill={s.d} />
          <polygon points="122,48 114,104 106,118 118,104" fill={s.accentL} />
        </g>
      )}
    </svg>
  );
}

export default function TrophyArtwork({ artKey, className = 'w-full h-full' }) {
  const img = TROPHY_IMAGE_MAP[artKey];
  if (img) {
    return (
      <div className={`relative flex items-center justify-center overflow-hidden ${className}`}>
        <img
          src={img.src}
          alt={img.alt}
          loading="lazy"
          className="w-full h-full object-contain select-none"
          style={{
            mixBlendMode: 'lighten',
            WebkitMaskImage:
              'radial-gradient(circle at 50% 50%, #000000 58%, rgba(0,0,0,0.88) 76%, transparent 98%)',
            maskImage:
              'radial-gradient(circle at 50% 50%, #000000 58%, rgba(0,0,0,0.88) 76%, transparent 98%)',
          }}
        />
      </div>
    );
  }
  if (artKey === 'liga1' || artKey === 'liga2' || artKey === 'liga3' || artKey === 's1-champion') {
    return <PyramidTrophySvg variant={artKey === 's1-champion' ? 'liga1' : artKey} className={className} />;
  }
  return <MilestoneSvg variant={artKey} className={className} />;
}
