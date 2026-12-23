import React, { useId } from 'react';
import ligaLogo from '../assets/logo.png';

/**
 * Trophäen- & Season-1-Hall-of-Fame-Artworks:
 *  - liga1 / liga2 / liga3 / pokal: Die 4 3D-Studio-Pokale (cutout-*.png)
 *  - s1-champion / s1-pokal / s1-record / s1-trader:
 *      Edle Hall-of-Fame Ehren-Medaillons mit dem echten Gewinner-Portrait,
 *      gekröntem Hexagon-Rahmen, Mini-Pokal- bzw. Trading-Emblem und
 *      gravierter Saison-1-Stat-Plakette (100 % CQW-proportional!).
 */

const TROPHY_IMAGE_MAP = {
  liga1: { src: '/tcg/cutout-liga1.png', alt: 'Meisterpokal Liga 1' },
  liga2: { src: '/tcg/cutout-liga2.png', alt: 'Meisterpokal Liga 2' },
  liga3: { src: '/tcg/cutout-liga3.png', alt: 'Meisterpokal Liga 3' },
  pokal: { src: '/tcg/cutout-pokal.png', alt: 'Ligasystem-Pokal' },
};

const HEX_CLIP = 'polygon(50% 0%, 96% 25%, 96% 75%, 50% 100%, 4% 75%, 4% 25%)';

function HonorMedallion({ card, className = '' }) {
  const uid = useId().replace(/[:]/g, '');
  const accent = card?.accent || '#eab308';
  const sec = card?.secondaryAccent || '#fde047';
  const initials = String(card?.winnerName || 'S1')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={`relative flex flex-col items-center justify-center ${className}`}>
      {/* Kleine goldene Sieger-Krone über dem Medaillon */}
      <svg
        viewBox="0 0 64 28"
        aria-hidden="true"
        className="relative z-20 shrink-0"
        style={{
          width: '22cqw',
          height: '10cqw',
          marginBottom: '-1.5cqw',
          filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
        }}
      >
        <defs>
          <linearGradient id={`crn-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="50%" stopColor={accent} />
            <stop offset="100%" stopColor={sec} />
          </linearGradient>
        </defs>
        <polygon
          points="6,23 11,8 22,16 32,3 42,16 53,8 58,23"
          fill={`url(#crn-${uid})`}
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="8" y="24" width="48" height="3" rx="1.2" fill={`url(#crn-${uid})`} />
      </svg>

      {/* Metallisches Hexagon-Portrait-Medaillon */}
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: '58cqw', height: '64cqw' }}
      >
        {/* Äußerer leuchtender Metall-Hexagon-Rahmen */}
        <svg
          viewBox="0 0 140 156"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full z-20"
          style={{ filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.65))' }}
        >
          <defs>
            <linearGradient id={`med-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="30%" stopColor={accent} />
              <stop offset="70%" stopColor={sec} />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>
          <polygon
            points="70,3 135,40 135,116 70,153 5,116 5,40"
            fill="none"
            stroke={`url(#med-${uid})`}
            strokeWidth="5"
          />
          <polygon
            points="70,11 127,44 127,112 70,145 13,112 13,44"
            fill="none"
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="1.2"
          />
        </svg>

        {/* Echtes Gewinner-Portrait im Hexagon */}
        <div
          className="relative z-10 w-[86%] h-[86%] overflow-hidden flex items-center justify-center"
          style={{
            clipPath: HEX_CLIP,
            background: `radial-gradient(circle at 50% 35%, ${accent}44 0%, #090b12 85%)`,
          }}
        >
          {card?.winnerImageUrl ? (
            <img
              src={card.winnerImageUrl}
              alt={card.winnerName || card.name}
              loading="lazy"
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <span
              className="font-black text-white/85 tracking-tight"
              style={{ fontSize: '18cqw' }}
            >
              {initials}
            </span>
          )}
        </div>

        {/* Schwebendes 3D-Trophäen- oder Trading-Emblem rechts unten am Medaillon */}
        {card?.trophyCutout ? (
          <img
            src={card.trophyCutout}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="pointer-events-none absolute z-30 object-contain"
            style={{
              width: '27cqw',
              height: '27cqw',
              right: '-6cqw',
              bottom: '-2cqw',
              filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.8))',
            }}
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-30 flex items-center justify-center"
            style={{
              width: '20cqw',
              height: '22cqw',
              right: '-3cqw',
              bottom: '0cqw',
              filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.75))',
            }}
          >
            <svg viewBox="0 0 60 66" className="w-full h-full">
              <defs>
                <linearGradient id={`trd-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="50%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
              </defs>
              <polygon
                points="30,2 57,17 57,49 30,64 3,49 3,17"
                fill="#051c16"
                stroke={`url(#trd-${uid})`}
                strokeWidth="3.2"
              />
              <polyline
                points="14,42 24,33 32,37 45,22"
                fill="none"
                stroke="#fef08a"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="36,22 45,22 45,31"
                fill="none"
                stroke="#fef08a"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}
      </div>

      {/* Gravierte Saison-1-Stat-Plakette unter dem Medaillon */}
      {card?.honorStat && (
        <div
          className="relative z-30 font-black uppercase tabular-nums tracking-[0.12em] whitespace-nowrap"
          style={{
            marginTop: '3.5cqw',
            fontSize: '4.5cqw',
            padding: '1.4cqw 4.5cqw',
            backgroundColor: 'rgba(7, 9, 16, 0.88)',
            color: '#fef9c3',
            border: `1.5px solid ${accent}`,
            clipPath: 'polygon(8% 0%, 92% 0%, 100% 50%, 92% 100%, 8% 100%, 0% 50%)',
            boxShadow: '0 6px 14px rgba(0,0,0,0.55)',
          }}
        >
          {card.honorStat}
        </div>
      )}
    </div>
  );
}

export default function TrophyArtwork({ artKey, card = null, className = 'w-full h-full' }) {
  // 1. Die 4 eigenständigen 3D-Pokale (Meisterpokal L1/L2/L3 + Ligasystem-Pokal)
  const img = TROPHY_IMAGE_MAP[artKey];
  if (img) {
    return (
      <div className={`relative flex items-center justify-center overflow-hidden ${className}`}>
        <img
          src={img.src}
          alt={img.alt}
          loading="lazy"
          className="w-[88%] h-[88%] object-contain select-none"
          style={{ filter: 'drop-shadow(0 12px 22px rgba(0,0,0,0.68))' }}
        />
      </div>
    );
  }

  // 2. Die 4 Season-1-Hall-of-Fame-Ehrenkarten mit echtem Gewinner-Portrait & Medaillon
  if (card?.isHonor || String(artKey || '').startsWith('s1-')) {
    return <HonorMedallion card={card} className={className} />;
  }

  // Fallback: Ligasystem-Logo
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <img src={ligaLogo} alt="Kickbase Ligasystem" className="w-[74%] h-[74%] object-contain" />
    </div>
  );
}
