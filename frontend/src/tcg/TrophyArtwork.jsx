import React from 'react';
import ligaLogo from '../assets/logo.png';

/**
 * Trophäen-Artworks (alle 4 Hauptpokale als 1:1 abgestimmte Nano-Banana-3D-Renders):
 *  - liga1 / s1-champion: Meisterpokal Liga 1 (Pyramide, Top-Stufe Blau + Gold-Krone)
 *  - liga2:               Meisterpokal Liga 2 (Pyramide, Mittel-Stufe Orange + Silber-Krone)
 *  - liga3:               Meisterpokal Liga 3 (Pyramide, Basis-Stufe Grün + Bronze-Krone)
 *  - pokal / s1-pokal:    Ligasystem-Pokal (Oktagon-Sockel, blaue/orange/grüne Facetten)
 */

const TROPHY_IMAGE_MAP = {
  liga1: { src: '/tcg/trophy-liga1.jpg?v=2', alt: 'Meisterpokal Liga 1' },
  liga2: { src: '/tcg/trophy-liga2.jpg?v=2', alt: 'Meisterpokal Liga 2' },
  liga3: { src: '/tcg/trophy-liga3.jpg?v=2', alt: 'Meisterpokal Liga 3' },
  pokal: { src: '/tcg/trophy-pokal.jpg', alt: 'Ligasystem-Pokal' },
  's1-champion': { src: '/tcg/trophy-liga1.jpg?v=2', alt: 'Season 1 Meister' },
  's1-pokal': { src: '/tcg/trophy-pokal.jpg', alt: 'Season 1 Pokalsieger' },
};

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
  return <MilestoneSvg variant={artKey} className={className} />;
}
