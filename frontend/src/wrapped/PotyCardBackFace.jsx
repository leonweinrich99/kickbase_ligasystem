import React, { useId } from 'react';
import { PRISM_CARD_PATH } from '../ui/FifaManagerCard';
import ligaLogo from '../assets/logo.png';
import { formatPoints } from './wrappedData';

const PRISM_W = 340;
const PRISM_H = 490;
const PRISM_INNER_PATH = 'M 60,33 L 280,33 L 307,60 L 307,410 L 260,457 L 80,457 L 33,410 L 33,60 Z';

/**
 * Minimalistische Royal-Sapphire + 24K-Gold-Rückseite der Player-of-the-Year-Karte.
 * Wird sowohl im Hinrunde Wrapped Pack Reveal als auch im Sammelalbum verwendet.
 */
export default function PotyCardBackFace({
  name,
  editionLabel = 'PLAYER OF THE YEAR · 26/27',
  rank,
  points,
  pokalLabel = '—',
  wert = '—',
  tradingProfit = '—',
}) {
  const uid = useId().replace(/[:]/g, '');

  const rows = [
    { label: 'PLATZIERUNG', value: rank != null ? `#${rank}` : '—' },
    { label: 'PUNKTE', value: formatPoints(points) },
    { label: 'POKAL', value: pokalLabel || '—' },
    { label: 'WERT', value: wert || '—' },
    { label: 'TRADING PROFIT', value: tradingProfit || '—' },
  ];

  const nameLen = (name || '').length;
  const nameSize = nameLen > 17 ? 17 : nameLen > 13 ? 20 : 23;

  return (
    <div className="w-full flex justify-center py-2">
      <div
        className="relative"
        style={{
          width: 'min(340px, calc(100vw - 2rem))',
          aspectRatio: `${PRISM_W} / ${PRISM_H}`,
        }}
      >
        <svg
          viewBox={`0 0 ${PRISM_W} ${PRISM_H}`}
          className="w-full h-full block"
          style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
        >
          <defs>
            <linearGradient id={`pback-bg-${uid}`} x1="10%" y1="0%" x2="90%" y2="100%">
              <stop offset="0%" stopColor="#071130" />
              <stop offset="45%" stopColor="#102563" />
              <stop offset="100%" stopColor="#050b21" />
            </linearGradient>
            <radialGradient id={`pback-glow-${uid}`} cx="50%" cy="22%" r="54%">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#050b21" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`pback-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff3bd" />
              <stop offset="32%" stopColor="#f0c24b" />
              <stop offset="68%" stopColor="#c58d1b" />
              <stop offset="100%" stopColor="#fbe28a" />
            </linearGradient>
            <linearGradient id={`pback-gold-h-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a67414" />
              <stop offset="50%" stopColor="#f8dc82" />
              <stop offset="100%" stopColor="#a67414" />
            </linearGradient>
            <linearGradient id={`pback-band-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#060e26" />
              <stop offset="50%" stopColor="#122866" />
              <stop offset="100%" stopColor="#060e26" />
            </linearGradient>
            <clipPath id={`pback-clip-${uid}`}>
              <path d={PRISM_CARD_PATH} />
            </clipPath>
          </defs>

          <g clipPath={`url(#pback-clip-${uid})`}>
            {/* Ruhige Royal-Sapphire-Grundfläche */}
            <path d={PRISM_CARD_PATH} fill={`url(#pback-bg-${uid})`} />
            <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#pback-glow-${uid})`} />
            <path d={PRISM_INNER_PATH} fill="#040819" fillOpacity="0.32" />

            {/* Kopfzeile */}
            <image href={ligaLogo} x="151" y="42" width="38" height="38" preserveAspectRatio="xMidYMid meet" />
            <text
              x="170"
              y="97"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="8.8"
              fontWeight="800"
              letterSpacing="2.4"
              fill="#e9c462"
            >
              {editionLabel}
            </text>

            {/* Schlichtes Namensband mit feiner Gold-Linie */}
            <rect x="24" y="114" width="292" height="42" fill={`url(#pback-band-${uid})`} />
            <line x1="24" y1="114.5" x2="316" y2="114.5" stroke={`url(#pback-gold-h-${uid})`} strokeOpacity="0.85" strokeWidth="1.2" />
            <line x1="24" y1="155.5" x2="316" y2="155.5" stroke={`url(#pback-gold-h-${uid})`} strokeOpacity="0.85" strokeWidth="1.2" />
            <text
              x="170"
              y="136"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={nameSize}
              fontWeight="900"
              letterSpacing="1.3"
              fill="#fff9e8"
            >
              {(name || '').toUpperCase()}
            </text>

            {/* 5 reine Zahlen-Zeilen */}
            {rows.map((row, idx) => {
              const y = 194 + idx * 46;
              return (
                <g key={row.label}>
                  {idx > 0 && (
                    <line
                      x1="54"
                      y1={y - 23}
                      x2="286"
                      y2={y - 23}
                      stroke="#e9c462"
                      strokeOpacity="0.22"
                      strokeWidth="0.9"
                    />
                  )}
                  <text
                    x="54"
                    y={y}
                    textAnchor="start"
                    dominantBaseline="central"
                    fontSize="11"
                    fontWeight="800"
                    letterSpacing="1.3"
                    fill="#e9c462"
                  >
                    {row.label}
                  </text>
                  <text
                    x="286"
                    y={y}
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize="21"
                    fontWeight="900"
                    letterSpacing="-0.3"
                    fill="#ffffff"
                  >
                    {row.value}
                  </text>
                </g>
              );
            })}

            {/* Dezentes Hexagon-Emblem unten */}
            <g transform="translate(170, 434)">
              <polygon
                points="0,-9.5 8,-4.8 8,4.8 0,9.5 -8,4.8 -8,-4.8"
                fill="none"
                stroke="#e9c462"
                strokeWidth="1.4"
              />
              <circle cx="0" cy="0" r="2.3" fill="#e9c462" />
            </g>
          </g>

          {/* Klarer, minimalistischer Gold-Rahmen */}
          <path
            d={PRISM_INNER_PATH}
            fill="none"
            stroke={`url(#pback-gold-${uid})`}
            strokeOpacity="0.38"
            strokeWidth="0.95"
            strokeLinejoin="miter"
          />
          <path
            d={PRISM_CARD_PATH}
            fill="none"
            stroke={`url(#pback-gold-${uid})`}
            strokeWidth="2.8"
            strokeLinejoin="miter"
          />
        </svg>
      </div>
    </div>
  );
}
