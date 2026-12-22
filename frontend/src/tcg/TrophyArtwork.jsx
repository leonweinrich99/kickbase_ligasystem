import React, { useId } from 'react';

/**
 * Hochauflösende, 3D-metallisch schattierte Vektor-Trophäen im geometrischen
 * Kickbase-Ligasystem-Oktagon-Stil (angelehnt an pokal_logo.png & logo.png):
 *  - liga1: Meisterschale Liga 1 (24k Gold, Titan & Liga-1-Saphirblau + Krone)
 *  - liga2: Meisterschale Liga 2 (Platin-Silber, Gunmetal & Liga-2-Coral)
 *  - liga3: Meisterschale Liga 3 (Champagner-Bronze, Stahl & Liga-3-Smaragd)
 *  - pokal: Ligasystem-Pokal (Dunkel-Titan, Chrom, Amethyst-Violett & Gold-Krone)
 *  - milestone-*: Season-1-Sondermedaillen (Meister, Pokalsieger, Top-Trader, Rekord)
 */

const SHIELD_THEMES = {
  liga1: {
    rimLight: '#fff4c2',
    rimMid: '#eab308',
    rimDark: '#854d0e',
    plateCenter: '#fef08a',
    plateMid: '#ca8a04',
    plateOuter: '#422006',
    gemBright: '#93c5fd',
    gemMid: '#2563eb',
    gemDark: '#1e3a8a',
    accent: '#4ba6ff',
    glow: 'rgba(234, 179, 8, 0.36)',
    tier: 1,
  },
  liga2: {
    rimLight: '#ffffff',
    rimMid: '#cbd5e1',
    rimDark: '#475569',
    plateCenter: '#f1f5f9',
    plateMid: '#94a3b8',
    plateOuter: '#1e293b',
    gemBright: '#ffb4a2',
    gemMid: '#ff5c3e',
    gemDark: '#9a2410',
    accent: '#ff5c3e',
    glow: 'rgba(255, 92, 62, 0.34)',
    tier: 2,
  },
  liga3: {
    rimLight: '#fde6c4',
    rimMid: '#c2844c',
    rimDark: '#593315',
    plateCenter: '#f5d0a9',
    plateMid: '#9c6232',
    plateOuter: '#2d1808',
    gemBright: '#86efac',
    gemMid: '#22c55e',
    gemDark: '#14532d',
    accent: '#22c55e',
    glow: 'rgba(34, 197, 94, 0.32)',
    tier: 3,
  },
};

function MeisterschaleSvg({ variant = 'liga1', className = '' }) {
  const uid = useId().replace(/[:]/g, '');
  const t = SHIELD_THEMES[variant] || SHIELD_THEMES.liga1;

  // 8 facettierte Edelstein-Inlays im Ring rund um die Schale
  const gemAngles = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <svg viewBox="0 0 220 220" className={className} role="img" aria-label={`Meisterschale ${variant}`}>
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={t.glow} />
          <stop offset="70%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor={t.rimLight} />
          <stop offset="28%" stopColor={t.rimMid} />
          <stop offset="52%" stopColor={t.rimDark} />
          <stop offset="76%" stopColor={t.rimLight} />
          <stop offset="100%" stopColor={t.rimDark} />
        </linearGradient>
        <radialGradient id={`${uid}-plate`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor={t.plateCenter} />
          <stop offset="48%" stopColor={t.plateMid} />
          <stop offset="100%" stopColor={t.plateOuter} />
        </radialGradient>
        <linearGradient id={`${uid}-inner-bevel`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#07080d" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#171a26" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#05060a" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={`${uid}-gem`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={t.gemBright} />
          <stop offset="48%" stopColor={t.gemMid} />
          <stop offset="100%" stopColor={t.gemDark} />
        </linearGradient>
        <linearGradient id={`${uid}-sheen`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
          <stop offset="40%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${uid}-shadow`} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000000" floodOpacity="0.72" />
        </filter>
      </defs>

      {/* Studio-Halo */}
      <circle cx="110" cy="110" r="102" fill={`url(#${uid}-glow)`} />

      <g filter={`url(#${uid}-shadow)`}>
        {/* Äußere 16-fach facettierte Meisterschale */}
        <polygon
          points="110,12 147,20 179,41 200,73 208,110 200,147 179,179 147,200 110,208 73,200 41,179 20,147 12,110 20,73 41,41 73,20"
          fill={`url(#${uid}-rim)`}
        />
        {/* Schalen-Körper mit metallischer Tiefe */}
        <polygon
          points="110,20 144,27 173,47 193,76 200,110 193,144 173,173 144,193 110,200 76,193 47,173 27,144 20,110 27,76 47,47 76,27"
          fill={`url(#${uid}-plate)`}
        />

        {/* Gravierte Facetten-Strahlen auf dem Schalen-Rand */}
        {gemAngles.map((deg) => (
          <g key={`ray-${deg}`} transform={`rotate(${deg} 110 110)`}>
            <line x1="110" y1="22" x2="110" y2="54" stroke={t.rimLight} strokeOpacity="0.35" strokeWidth="1.2" />
            <polygon
              points="110,27 117,36 110,46 103,36"
              fill={`url(#${uid}-gem)`}
              stroke={t.rimLight}
              strokeOpacity="0.65"
              strokeWidth="0.9"
            />
            <polygon points="110,27 117,36 110,36" fill="#ffffff" opacity="0.4" />
          </g>
        ))}

        {/* Erhabener innerer Gravur-Ring */}
        <polygon
          points="110,50 152,68 170,110 152,152 110,170 68,152 50,110 68,68"
          fill={`url(#${uid}-rim)`}
        />
        <polygon
          points="110,56 148,72 164,110 148,148 110,164 72,148 56,110 72,72"
          fill={`url(#${uid}-inner-bevel)`}
        />

        {/* Zentrales 3D-Isometrie-Emblem (angelehnt an logo.png!) */}
        {t.tier === 1 && (
          <g>
            {/* Liga-1-Krone & oberstes Podest */}
            <polygon points="110,73 121,90 134,80 128,105 92,105 86,80 99,90" fill={`url(#${uid}-gem)`} />
            <polygon points="110,73 121,90 134,80 128,105 110,105" fill="#ffffff" opacity="0.24" />
            <rect x="92" y="108" width="36" height="4" fill={`url(#${uid}-rim)`} />
            {/* Isometrischer Gold-/Saphir-Sockel */}
            <polygon points="110,117 142,130 110,144 78,130" fill={`url(#${uid}-rim)`} />
            <polygon points="78,130 110,144 110,152 78,138" fill={t.rimMid} />
            <polygon points="142,130 110,144 110,152 142,138" fill={t.rimDark} />
          </g>
        )}

        {t.tier === 2 && (
          <g>
            {/* Liga-2 Aufstiegs-Doppel-Chevron im 3D-Blockstil */}
            <polygon points="110,74 140,94 110,114 80,94" fill={`url(#${uid}-gem)`} />
            <polygon points="80,94 110,114 110,123 80,103" fill={t.gemMid} />
            <polygon points="140,94 110,114 110,123 140,103" fill={t.gemDark} />
            <polygon points="110,106 144,126 110,146 76,126" fill={`url(#${uid}-rim)`} />
            <polygon points="76,126 110,146 110,154 76,134" fill={t.rimMid} />
            <polygon points="144,126 110,146 110,154 144,134" fill={t.rimDark} />
          </g>
        )}

        {t.tier === 3 && (
          <g>
            {/* Liga-3 3-Stufen-Pyramide (Basis des Ligasystems) */}
            <polygon points="110,74 128,85 110,96 92,85" fill={`url(#${uid}-rim)`} />
            <polygon points="110,94 136,108 110,122 84,108" fill={`url(#${uid}-gem)`} />
            <polygon points="84,108 110,122 110,130 84,116" fill={t.gemMid} />
            <polygon points="136,108 110,122 110,130 136,116" fill={t.gemDark} />
            <polygon points="110,121 144,137 110,152 76,137" fill={`url(#${uid}-rim)`} />
            <polygon points="76,137 110,152 110,158 76,143" fill={t.rimDark} />
          </g>
        )}

        {/* Spekular-Lichtreflex diagonal über die Schale */}
        <polygon
          points="41,41 110,12 147,20 47,173 20,147 12,110 20,73"
          fill={`url(#${uid}-sheen)`}
        />
      </g>
    </svg>
  );
}

function PokalTrophySvg({ className = '' }) {
  const uid = useId().replace(/[:]/g, '');

  return (
    <svg viewBox="0 0 220 220" className={className} role="img" aria-label="Ligasystem-Pokal">
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="46%" r="52%">
          <stop offset="0%" stopColor="rgba(168, 85, 247, 0.44)" />
          <stop offset="55%" stopColor="rgba(234, 179, 8, 0.14)" />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
        </radialGradient>
        <linearGradient id={`${uid}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="30%" stopColor="#94a3b8" />
          <stop offset="60%" stopColor="#334155" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id={`${uid}-amethyst`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#e9d5ff" />
          <stop offset="40%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="45%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#854d0e" />
        </linearGradient>
        <filter id={`${uid}-shadow`} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="10" stdDeviation="6" floodColor="#000000" floodOpacity="0.78" />
        </filter>
      </defs>

      <circle cx="110" cy="105" r="98" fill={`url(#${uid}-glow)`} />

      {/* Feines äußeres Hexagon-Signet (wie pokal_logo.png) */}
      <polygon
        points="110,12 192,58 192,162 110,208 28,162 28,58"
        fill="none"
        stroke="url(#${uid}-gold)"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />

      <g filter={`url(#${uid}-shadow)`}>
        {/* Geometrische Gold-Krone über dem Pokal */}
        <polygon points="110,24 122,42 137,31 131,55 89,55 83,31 98,42" fill={`url(#${uid}-gold)`} />
        <polygon points="110,24 122,42 137,31 131,55 110,55" fill="#ffffff" opacity="0.28" />

        {/* Facettierte Henkel links & rechts */}
        <path
          d="M 68,62 L 42,62 L 48,104 L 74,122 L 77,112 L 58,98 L 54,72 L 69,72 Z"
          fill={`url(#${uid}-metal)`}
        />
        <path
          d="M 152,62 L 178,62 L 172,104 L 146,122 L 143,112 L 162,98 L 166,72 L 151,72 Z"
          fill={`url(#${uid}-metal)`}
        />

        {/* Oberer Kelch-Block (Silber/Titan) */}
        <polygon points="66,60 110,60 110,94 72,88" fill={`url(#${uid}-metal)`} />
        <polygon points="154,60 110,60 110,94 148,88" fill="#475569" />
        <polygon points="66,60 154,60 148,68 72,68" fill="#ffffff" opacity="0.32" />

        {/* Zentraler Amethyst-Violett-Kelch */}
        <polygon points="72,88 110,94 110,148 84,126" fill={`url(#${uid}-amethyst)`} />
        <polygon points="148,88 110,94 110,148 136,126" fill="#581c87" />
        <polygon points="72,88 110,94 110,104 75,97" fill="#ffffff" opacity="0.25" />

        {/* Goldene Taille & Schaft */}
        <polygon points="96,144 124,144 118,168 102,168" fill={`url(#${uid}-gold)`} />
        <polygon points="110,144 124,144 118,168 110,168" fill="#000000" opacity="0.22" />

        {/* Gestufter Oktagon-Sockel */}
        <polygon points="82,168 138,168 144,180 76,180" fill={`url(#${uid}-metal)`} />
        <polygon points="70,180 150,180 156,194 64,194" fill={`url(#${uid}-gold)`} />
        <polygon points="110,180 150,180 156,194 110,194" fill="#000000" opacity="0.24" />
      </g>
    </svg>
  );
}

function MilestoneEmblemSvg({ variant = 's1-champion', className = '' }) {
  const uid = useId().replace(/[:]/g, '');
  const palettes = {
    's1-champion': { c1: '#fef08a', c2: '#eab308', c3: '#713f12', accent: '#4ba6ff', icon: 'crown' },
    's1-pokal': { c1: '#e9d5ff', c2: '#a855f7', c3: '#3b0764', accent: '#f4c542', icon: 'cup' },
    's1-trader': { c1: '#a7f3d0', c2: '#10b981', c3: '#064e3b', accent: '#34d399', icon: 'chart' },
    's1-record': { c1: '#fecdd3', c2: '#ff5c3e', c3: '#7f1d1d', accent: '#fb923c', icon: 'bolt' },
  };
  const p = palettes[variant] || palettes['s1-champion'];

  return (
    <svg viewBox="0 0 220 220" className={className} role="img" aria-label={variant}>
      <defs>
        <radialGradient id={`${uid}-bg`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={p.c2} stopOpacity="0.34" />
          <stop offset="100%" stopColor={p.c2} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-hex`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.c1} />
          <stop offset="48%" stopColor={p.c2} />
          <stop offset="100%" stopColor={p.c3} />
        </linearGradient>
      </defs>

      <circle cx="110" cy="110" r="96" fill={`url(#${uid}-bg)`} />

      {/* Äußeres facettiertes Sammler-Medaillon */}
      <polygon points="110,18 188,63 188,157 110,202 32,157 32,63" fill={`url(#${uid}-hex)`} />
      <polygon points="110,27 180,68 180,152 110,193 40,152 40,68" fill="#090b12" />
      <polygon
        points="110,36 172,72 172,148 110,184 48,148 48,72"
        fill="none"
        stroke={p.c1}
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />

      {p.icon === 'crown' && (
        <g>
          <polygon points="110,66 128,94 148,78 140,126 80,126 72,78 92,94" fill={`url(#${uid}-hex)`} />
          <rect x="80" y="132" width="60" height="8" fill={p.accent} />
        </g>
      )}
      {p.icon === 'cup' && (
        <g>
          <polygon points="78,74 142,74 134,118 110,132 86,118" fill={`url(#${uid}-hex)`} />
          <rect x="103" y="132" width="14" height="16" fill={p.accent} />
          <polygon points="86,148 134,148 140,158 80,158" fill={`url(#${uid}-hex)`} />
        </g>
      )}
      {p.icon === 'chart' && (
        <g>
          <rect x="74" y="116" width="18" height="36" fill={p.c2} opacity="0.65" />
          <rect x="101" y="96" width="18" height="56" fill={p.c2} opacity="0.85" />
          <rect x="128" y="72" width="18" height="80" fill={`url(#${uid}-hex)`} />
          <polygon points="72,102 104,80 122,90 148,64 148,76 122,100 104,90 72,112" fill={p.c1} />
        </g>
      )}
      {p.icon === 'bolt' && (
        <g>
          <polygon points="122,60 76,116 108,116 98,162 146,104 114,104" fill={`url(#${uid}-hex)`} />
          <polygon points="122,60 114,104 108,116" fill="#ffffff" opacity="0.4" />
        </g>
      )}
    </svg>
  );
}

export default function TrophyArtwork({ artKey, className = 'w-full h-full' }) {
  if (artKey === 'liga1' || artKey === 'liga2' || artKey === 'liga3') {
    return <MeisterschaleSvg variant={artKey} className={className} />;
  }
  if (artKey === 'pokal') {
    return <PokalTrophySvg className={className} />;
  }
  return <MilestoneEmblemSvg variant={artKey} className={className} />;
}
